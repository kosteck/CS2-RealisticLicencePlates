// Which entries of position files count, and why others do not. Same rules as VehiclePositionReader.cs; both are tested with
// tests/shared-vehicle-position-examples (research R8).

import { trim } from '../countries/code-list.js';
import { parseJson } from '../json-parser.js';
import { texts } from '../texts-en.js';

const FORMAT_VERSION = 1;
export const RANGES = { x: [-3, 3], y: [0, 6], z: [-30, 30], tilt: [-60, 60], turn: [-90, 90] };
const PROP_PREFIX = 'Prop_';
const MAX_NAME_LENGTH = 150;
const FORBIDDEN = /[\x00-\x1F<>:"/\\|?*]/;       // the mod names a file after the prefab
const KINDS = ['standard', 'narrow', 'motorcycle'];
const FILE_FIELDS = ['$schema', 'formatVersion', 'vehicles'];
const ENTRY_FIELDS = ['prefab', 'kind', 'front', 'rear', 'sameAs', 'plates', 'source', 'pdxModId', 'comment'];
const PLACE_FIELDS = ['position', 'tiltUpDegrees', 'turnRightDegrees', 'measuredSizeMeters'];

class Mistake extends Error {
  constructor(field, reason) { super(reason); this.field = field; }
}
const fail = (field, reason) => { throw new Mistake(field, reason); };

/** Plain values from the nodes of the reader. A field that is there twice spoils the file, as in the mod. */
function plain(node) {
  if (node.type === 'array') return node.items.map(plain);
  if (node.type !== 'object') return node.type === 'null' ? null : node.value;
  const result = Object.create(null);
  for (const { key, node: child } of node.entries) {
    if (key in result) fail(null, texts.positionFieldTwice(key));
    result[key] = plain(child);
  }
  return result;
}

const isObject = value => typeof value === 'object' && value !== null && !Array.isArray(value);

function checkFields(object, known, prefix = '') {
  const unknown = Object.keys(object).filter(field => !known.includes(field));
  if (unknown.length > 0) fail(prefix + unknown[0], texts.positionFieldUnknown(unknown.map(field => prefix + field)));
}

/** The list of a file; throws a Mistake or an error of the reader. */
function readList(text) {
  const { node } = parseJson(text);
  const content = plain(node);
  if (!isObject(content)) fail(null, texts.positionFileObject);
  if (content.formatVersion === undefined) fail('formatVersion', texts.positionNoVersion);
  if (node.entries.find(({ key }) => key === 'formatVersion').node.raw !== String(FORMAT_VERSION)) fail('formatVersion', texts.positionVersion(content.formatVersion, FORMAT_VERSION));
  checkFields(content, FILE_FIELDS);
  if (!Array.isArray(content.vehicles)) fail('vehicles', texts.positionVehiclesList);
  return content.vehicles;
}

function readName(object, field) {
  const name = object[field];
  if (typeof name !== 'string' || trim(name) === '') fail(field, texts.positionNoName(field));
  if (name.length > MAX_NAME_LENGTH) fail(field, texts.positionNameLong(field, MAX_NAME_LENGTH));
  if (FORBIDDEN.test(name)) fail(field, texts.positionNameSigns(field));
  return name;
}

function readNumber(value, range, field) {
  if (typeof value !== 'number' || !(value >= range[0] && value <= range[1])) fail(field, texts.positionNumber(field, ...range));
  return value;
}

function readPlace(entry, side, kind) {
  const place = entry[side];
  if (place === undefined) return undefined;
  if (!isObject(place)) fail(side, texts.positionSideObject(side));
  checkFields(place, PLACE_FIELDS, side + '.');
  if (!Array.isArray(place.position) || place.position.length !== 3) fail(side + '.position', texts.positionThreeNumbers(side + '.position'));
  const [x, y, z] = ['x', 'y', 'z'].map((axis, i) => readNumber(place.position[i], RANGES[axis], `${side}.position ${axis}`));
  const tilt = readNumber(place.tiltUpDegrees, RANGES.tilt, side + '.tiltUpDegrees');
  const turn = place.turnRightDegrees === undefined ? 0 : readNumber(place.turnRightDegrees, RANGES.turn, side + '.turnRightDegrees');
  return { side, kind, x, y, z, tilt, turn };
}

/** @returns {{ prefab: string, sameAs: string|null, places: object|null, raw: object }}  places null: "same as", or no plates */
function readEntry(raw) {
  if (!isObject(raw)) fail(null, texts.positionEntryObject);
  checkFields(raw, ENTRY_FIELDS);
  const prefab = readName(raw, 'prefab');
  const forms = ['kind', 'sameAs', 'plates'].filter(form => raw[form] !== undefined);
  if (forms.length !== 1) fail(forms[1] ?? 'kind', texts.positionOneForm);
  const [form] = forms;
  if (form !== 'kind' && (raw.front !== undefined || raw.rear !== undefined)) fail(form, texts.positionNoSides(form));
  if (form === 'sameAs') return { prefab, sameAs: readName(raw, 'sameAs'), places: null, raw };
  if (form === 'plates') {
    if (raw.plates !== false) fail('plates', texts.positionPlatesFalse);
    return { prefab, sameAs: null, places: null, raw };
  }
  if (!KINDS.includes(raw.kind)) fail('kind', texts.positionKind);
  const places = { front: readPlace(raw, 'front', raw.kind), rear: readPlace(raw, 'rear', raw.kind) };
  if (!places.front && !places.rear) fail('front', texts.positionNoSide);
  if (raw.kind === 'motorcycle' && places.front) fail('front', texts.positionMotorcycleFront);
  return { prefab, sameAs: null, places, raw };
}

/** Upper and lower case as .NET compares names: sign by sign. */
const keyOf = name => [...Array(name.length).keys()].map(i => { const upper = name[i].toUpperCase(); return upper.length === 1 ? upper : name[i]; }).join('');

/**
 * All entries that count, from the mod's own file and one of the player.
 * @param {object[]} curated  "vehicles" of the curated file
 * @param {string|object[]|null} own  content of the player's file, or its "vehicles"
 * @returns {{ mistakes: { prefab: string|null, field: string|null, reason: string }[], entries: Map<string, object>,
 *   placesOf: (prefab: string) => object|null|undefined }}  entries: by prefab, with isOwn; placesOf: null means no plates, undefined
 *   nothing set
 */
export function checkPositions(curated, own) {
  const mistakes = [];
  const all = new Map();             // by name in capitals: names that differ only in case would share one file
  const find = prefab => { const entry = all.get(keyOf(prefab)); return entry?.prefab === prefab ? entry : undefined; };

  const add = (list, isOwn) => list.forEach((item, i) => {
    try {
      const entry = { ...readEntry(item), isOwn };
      const key = keyOf(entry.prefab);
      const first = all.get(key);
      if (first && first.prefab !== entry.prefab) fail(null, texts.positionOnlyCase(first.prefab));
      if (first && first.isOwn === isOwn) return;            // the first entry counts
      all.set(key, first ? { ...entry, replaced: first } : entry);
    } catch (e) {
      if (!(e instanceof Mistake)) throw e;
      const name = isObject(item) && typeof item.prefab === 'string' && item.prefab !== '' ? item.prefab : `entry ${i + 1}`;
      mistakes.push({ prefab: name, field: e.field, reason: e.message });
    }
  });
  add(curated, false);
  if (own !== null) {
    let list = own;
    if (typeof own === 'string') try {
      list = readList(own);
    } catch (e) {
      mistakes.push({ prefab: null, field: e.field ?? null, reason: e.message });
      list = [];
    }
    add(list, true);
  }

  // The prop of each vehicle takes over its configuration. An entry for the prop itself comes first.
  for (const { prefab } of [...all.values()].filter(entry => !keyOf(entry.prefab).startsWith(keyOf(PROP_PREFIX)))) {
    const rule = { prefab: PROP_PREFIX + prefab, sameAs: prefab, places: null, isOwn: false, isRule: true };
    if (rule.prefab.length > MAX_NAME_LENGTH) continue;
    let entry = all.get(keyOf(rule.prefab));
    if (!entry) all.set(keyOf(rule.prefab), rule);
    else if (entry.prefab === rule.prefab) {
      while (entry.replaced) entry = entry.replaced;
      entry.replaced = rule;
    }
  }

  // Entries whose "same as" leads nowhere go out, those of the player first; what they replaced comes back and may repair others.
  const whyUnresolved = entry => {
    if (entry.sameAs === null) return null;
    if (!find(entry.sameAs)) return texts.positionSameAsMissing(entry.sameAs);
    const seen = new Set();
    for (let next = find(entry.sameAs); next && !seen.has(next); next = next.sameAs === null ? undefined : find(next.sameAs)) {
      if (next === entry) return texts.positionSameAsCircle;
      seen.add(next);
    }
    return null;
  };
  for (;;) {
    let faulty = [...all.values()].map(entry => ({ entry, reason: whyUnresolved(entry) })).filter(({ reason }) => reason);
    if (faulty.length === 0) break;
    if (faulty.some(({ entry }) => entry.isOwn)) faulty = faulty.filter(({ entry }) => entry.isOwn);
    for (const { entry, reason } of faulty) {
      if (!entry.isRule) mistakes.push({ prefab: entry.prefab, field: 'sameAs', reason });
      if (entry.replaced) all.set(keyOf(entry.prefab), entry.replaced); else all.delete(keyOf(entry.prefab));
    }
  }

  const entries = new Map([...all.values()].map(entry => [entry.prefab, entry]));
  const placesOf = prefab => {
    let entry = entries.get(prefab);
    while (entry && entry.sameAs !== null) entry = entries.get(entry.sameAs);
    return entry && entry.places;
  };
  return { mistakes, entries, placesOf };
}
