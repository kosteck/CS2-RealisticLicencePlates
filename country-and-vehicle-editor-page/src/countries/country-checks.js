// Checks a country like the mod (CountryReader.cs): the same stages, the same mistakes in the same files. What the mod would do is
// the verdict; hints and "unknown" are this page's own (data-model.md of specification 003, Finding).

import { readCodeList } from './code-list.js';
import { readDescription } from './country-description.js';
import { readRule } from './forbidden-rules.js';
import { BrokenJson, parseJson, UnknownJson } from '../json-parser.js';
import { allows, codeListOf, KIND_OF_SLOT, NumberMaker } from './number-maker.js';
import { readShortPattern } from './short-pattern.js';
import { texts } from '../texts-en.js';
import { DamagedFont, TrueTypeFont } from '../truetype-font.js';

export const DESCRIPTION = 'country.json';
export const FORMAT_VERSION = 1;
const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const MAX_NAME_BYTES = 29;
const MAX_FONT_NAME = 12;
const MAX_IMAGE = 2046;
const MAX_PLATE = 2000;

/** Room on the vehicles in mm; larger plates are allowed. */
export const ROOM = { Front: [520, 114], Rear: [520, 114], NarrowFront: [305, 114], NarrowRear: [305, 114], Motorcycle: [190, 150] };

/** Text of a file as .NET reads it: a mark at the start may say UTF-16. */
export function decodeText(bytes) {
  const mark = bytes[0] << 8 | bytes[1];
  return new TextDecoder(mark === 0xFFFE ? 'utf-16le' : mark === 0xFEFF ? 'utf-16be' : 'utf-8').decode(bytes);
}

const normalise = path => path.split('/').filter(part => part !== '' && part !== '.').join('/').toLowerCase();

/** Finds files by the path in country.json. Windows does not care about upper and lower case. */
export function fileFinder(files) {
  const byPath = new Map([...files.keys()].map(path => [normalise(path), path]));
  return path => byPath.get(normalise(path));
}

/**
 * @param {object} input
 * @param {Map<string, Uint8Array>} input.files  by path
 * @param {object} input.schema  the JSON Schema of the country format
 * @param {string|null} [input.folder]  name of the folder, if there is one
 * @param {Map<string, string>} [input.usedCodes]  code in capitals -> who has it
 * @param {Set<string>} [input.slowRules]  rules in "forbidden" that took too long and are left out
 * @param {(rule: string) => void} [input.onRule]  told before a rule is used, so that a slow one can be named
 * @returns {{verdict: 'usable'|'uncertain'|'left out', findings: object[], country: object|null, lists: Map, fonts: Map, forbidden: RegExp[], canMakeNumbers: boolean}}
 */
export function checkCountry({ files, schema, folder = null, usedCodes = new Map(), slowRules = new Set(), onRule }) {
  const findings = [];
  const result = { findings, country: null, lists: new Map(), fonts: new Map(), images: new Map(), forbidden: [], canMakeNumbers: false };
  const find = (kind, reason, place = '', file = DESCRIPTION) => {
    if (!findings.some(f => f.kind === kind && f.reason === reason && f.file === file)) findings.push({ kind, file, reason, place });
  };
  const hasMistake = () => findings.some(f => f.kind === 'mistake');
  const mistake = (reason, place, file) => find('mistake', reason, place, file);

  const country = readStage();
  if (country) {
    result.country = country;
    // The mod stops after the first stage. This page goes on for the preview, but keeps these findings to itself.
    const isReadable = !hasMistake();
    const before = findings.length;
    try {
      new Checker(country, { files, result, find, folder, slowRules, onRule }).checkAll(hasMistake);
      const code = country.code;
      if (isReadable && !hasMistake() && usedCodes.has(code.toUpperCase())) mistake(texts.codeUsed(code, usedCodes.get(code.toUpperCase())), 'code');
    } catch (e) {
      if (isReadable) mistake(texts.cannotBeUsed(e.message));
    }
    // Except for the code, so that a new country shows at once that it needs a name and a code.
    if (!isReadable) findings.push(...findings.splice(before).filter(f => f.place === 'code' && f.file === DESCRIPTION));
    addHints();
  }
  result.verdict = hasMistake() ? 'left out' : findings.some(f => f.kind === 'unknown') ? 'uncertain' : 'usable';
  return result;

  function readStage() {
    const bytes = files.get(fileFinder(files)(DESCRIPTION));
    if (!bytes) { mistake(texts.missing); return null; }
    let json;
    try {
      json = parseJson(decodeText(bytes));
    } catch (e) {
      if (e instanceof BrokenJson) mistake(e.message);
      else if (e instanceof UnknownJson) find('unknown', texts.beyondJson(e.message));
      else throw e;
      return null;
    }
    if (json.beyondJson) find('unknown', texts.beyondJson(json.beyondJson));
    const version = json.node.type === 'object' && json.node.entries.findLast(e => e.key === 'formatVersion')?.node;
    if (version?.type === 'number' && /^-?\d+$/.test(version.raw) && version.value > FORMAT_VERSION) {
      mistake(texts.formatNewer(version.raw, FORMAT_VERSION), 'formatVersion');
      return null;
    }
    return readDescription(schema, json.node, (kind, reason, place) => find(kind, reason, place)) ?? null;
  }

  function addHints() {
    for (const [slot, name] of Object.entries(country.slots ?? {})) {
      const design = country.designs?.[name];
      const [width, height] = ROOM[slot];
      if (design && (design.width > width || design.height > height)) find('hint', texts.plateLarger(slot, name, width, height), `designs.${name}.width`);
    }
    for (const [name, design] of Object.entries(country.designs ?? {})) {
      const image = result.images.get(design?.background);
      if (!image) continue;
      const mask = design.background.replace(/\.png$/, '_MaskMap.png');
      const file = fileFinder(files)(mask);
      const size = file === undefined || mask === design.background ? null : inspectPicture(mask, files.get(file)).size;
      if (!size) { if (design.mask === undefined) find('hint', texts.maskMissing(name, mask), `designs.${name}.mask`); }
      else if (size.width !== image.width || size.height !== image.height) find('hint', texts.maskSize(name, mask, image), `designs.${name}.mask`);
      if (!(design.width > 0 && design.height > 0)) continue;
      const width = design.height * image.width / image.height;
      if (Math.abs(width - design.width) > design.width * 0.01) find('hint', texts.pictureShape(name, Math.round(width), design.width), `designs.${name}.width`);
    }
    if (![...files.keys()].some(path => /(?:sources|licen[cs]e|ofl|readme)[^/]*$/i.test(path) && !/\.(?:ttf|png|csv|json)$/i.test(path))) find('hint', texts.noSources);
  }
}

class Checker {
  constructor(country, given) {
    Object.assign(this, given, { country, lists: given.result.lists, fonts: given.result.fonts });
    this.findPath = fileFinder(this.files);
    country.codeLists ??= {};
    country.letters ??= ALL_LETTERS;
    country.forbidden ??= [];
  }

  mistake(reason, place, file) { this.find('mistake', reason, place, file); }

  checkAll(hasMistake) {
    const { country } = this;
    for (const field of ['fonts', 'designs', 'slots', 'numbers']) country[field] ??= {};   // only after a mistake
    if (country.formatVersion !== FORMAT_VERSION) this.mistake(texts.formatUnknown(country.formatVersion), 'formatVersion');
    if (!/^[A-Z0-9_]{2,10}$/.test(country.code)) this.mistake(texts.codeBad(country.code), 'code');
    if (this.folder !== null && this.folder !== country.code) this.mistake(texts.codeNotFolder(country.code, this.folder), 'code');

    for (const [id, font] of Object.entries(country.fonts)) this.checkFont(id, font);
    for (const [id, design] of Object.entries(country.designs)) this.checkDesign(id, design);
    this.checkImageNames();
    for (const [slot, design] of Object.entries(country.slots))
      if (design === null || !Object.hasOwn(country.designs, design)) this.mistake(texts.slotDesign(slot, design), `slots.${slot}`);
    for (const [name, list] of Object.entries(country.codeLists)) this.checkCodeList(name, list);
    this.checkHomeRegion();
    this.checkPatterns();
    this.checkForbidden();
    if (hasMistake()) {
      this.result.canMakeNumbers = this.triesNumbers();
      return;   // the rest builds on correct data
    }
    this.result.canMakeNumbers = true;
    this.checkNumbers();
    this.checkFontCharacters();
  }

  /** With mistakes elsewhere, e.g. in a picture, the numbers may still work and can be shown. */
  triesNumbers() {
    try {
      const { country } = this;
      const maker = new NumberMaker(country, this.lists, this.result.forbidden);
      for (const kind of Object.keys(country.numbers)) for (let seed = 0; seed < 50; seed++) maker.make(seed, 'Car01', kind);
      return true;
    } catch {
      return false;
    }
  }

  checkCodeList(name, list) {
    const where = `codeLists.${name}`;
    if (list === null) { this.mistake(texts.isEmpty(where), where); return; }
    const path = this.findFile(list.file, where);
    this.lists.set(name, path === null
      ? { columns: [], entries: [] }
      : readCodeList(decodeText(this.files.get(path)), (reason, line) => this.mistake(reason, line ? `${where}@${line}` : where, list.file)));
  }

  /** Whether a rule can be vouched for depends on the characters of the numbers, so this comes after lists and patterns. */
  checkForbidden() {
    const { country } = this;
    const parts = Object.values(country.numbers).flatMap(patterns => patterns ?? []).flatMap(pattern => pattern?.parts ?? []).filter(part => part);
    const columns = new Set(parts.map(part => part.value));
    const characters = [country.letters, ...parts.flatMap(part => [part.text, part.set]),
      ...[...this.lists.values()].flatMap(list => list.entries).flatMap(entry => [...entry.codes, ...[...entry.values].filter(([c]) => columns.has(c)).map(([, v]) => v)])];
    const onlyAscii = characters.every(text => !/[^\x20-\x7E]/.test(text ?? ''));
    country.forbidden.forEach((rule, i) => {
      const place = `forbidden[${i}]`;
      if (this.slowRules.has(rule)) { this.find('unknown', texts.ruleSlow(place, rule), place); return; }
      const read = rule === null ? { kind: 'broken' } : readRule(rule, onlyAscii);
      if (read.kind === 'usable') this.result.forbidden.push(this.onRule ? { test: text => { this.onRule(rule); return read.regex.test(text); } } : read.regex);
      else if (read.kind === 'broken') this.mistake(texts.ruleBroken(place), place);
      else this.find('unknown', texts.ruleUnknown(place, read.sign), place);
    });
  }

  /** Every code needs a pattern, and every pattern must be able to give an allowed number. */
  checkNumbers() {
    const { country } = this;
    const maker = new NumberMaker(country, this.lists, this.result.forbidden);
    for (const [kind, patterns] of Object.entries(country.numbers)) {
      const where = `numbers.${kind}`;
      if (patterns === null) throw new Error(texts.isEmpty(where));
      const lists = [...new Set(patterns.map(codeListOf).filter(name => name !== undefined))];
      if (lists.length > 1) { this.mistake(texts.severalLists(where, lists), where); continue; }
      const codes = lists.length === 0 ? [[null, null]] : this.lists.get(lists[0]).entries.flatMap(entry => entry.codes.map(code => [entry, code]));
      for (const [entry, code] of codes) {
        const fitting = patterns.filter(pattern => allows(pattern, code));
        if (fitting.length === 0) this.mistake(texts.noPatternForCode(where, code), where);
        for (const pattern of fitting)
          if (!maker.canGiveNumber(pattern, entry, code)) {
            const place = `${where}[${patterns.indexOf(pattern)}]`;
            this.mistake(texts.allForbidden(place, code), place);
          }
      }
    }
  }

  checkFont(id, font) {
    const where = `fonts.${id}`;
    if (!new RegExp(`^[A-Za-z0-9_]{1,${MAX_FONT_NAME}}$`).test(id)) this.mistake(texts.fontName(where, MAX_FONT_NAME), where);
    if (font === null) { this.mistake(texts.isEmpty(where), where); return; }
    if (!(font.capitalToJ > 0.1 && font.capitalToJ < 10)) this.mistake(texts.range(`${where}.capitalToJ`, font.capitalToJ, 0.1, 10), `${where}.capitalToJ`);
    const path = this.findFile(font.file, where);
    if (path === null) return;
    const data = this.files.get(path);
    const { problems, characters } = inspectFont(data);
    for (const problem of problems) this.mistake(problem, where, font.file);
    if (characters) this.fonts.set(id, characters);
  }

  /** Every font must have all characters that its text fields can show. */
  checkFontCharacters() {
    const { country } = this;
    const needed = new Map();
    for (const [slot, design] of Object.entries(country.slots))
      for (const text of country.designs[design].texts) {
        if (!needed.has(text.font)) needed.set(text.font, new Set());
        for (const pattern of country.numbers[KIND_OF_SLOT[slot]])
          for (const characters of this.charactersOf(pattern, text.show)) for (const c of characters.split('')) needed.get(text.font).add(c);
      }
    for (const [id, characters] of needed) {
      const missing = [...characters].sort().filter(c => !this.fonts.get(id).has(c.charCodeAt(0)));
      if (missing.length > 0) this.mistake(texts.fontLacks(missing.map(c => c === ' ' ? texts.space : c)), `fonts.${id}`, country.fonts[id].file);
    }
  }

  charactersOf(pattern, shown) {
    let split = pattern.parts.findIndex(part => part.rowBreak);
    if (split < 0) split = pattern.parts.findIndex(part => part.gap);
    if (split < 0) split = pattern.parts.length;
    const parts = shown === 'row1' ? pattern.parts.slice(0, split) : shown === 'row2' ? pattern.parts.slice(split + 1) : pattern.parts;
    return parts.flatMap(part => {
      if (part.text !== undefined) return [part.text];
      if (part.letters !== undefined) return [part.set ?? this.country.letters];
      if (part.code === undefined) return [part.gap || part.rowBreak ? ' ' : '0123456789'];
      return this.lists.get(part.code).entries.filter(entry => entry.codes.some(code => allows(pattern, code)))
        .flatMap(entry => part.value !== undefined ? [entry.values.get(part.value)] : entry.codes.filter(code => allows(pattern, code)));
    });
  }

  checkDesign(id, design) {
    const where = `designs.${id}`;
    if (design === null) { this.mistake(texts.isEmpty(where), where); return; }
    this.checkRange(design.width, 1, MAX_PLATE, `${where}.width`);
    this.checkRange(design.height, 1, MAX_PLATE, `${where}.height`);
    this.checkImage(design.background, `${where}.background`);
    if (design.mask !== undefined) {
      this.checkImage(design.mask, `${where}.mask`);
      const expected = (design.background ?? '').replace(/\.png$/, '_MaskMap.png');
      if (design.mask !== expected) this.mistake(texts.maskName(`${where}.mask`, expected), `${where}.mask`);
    }
    (design.texts ?? []).forEach((text, i) => {
      const field = `${where}.texts[${i}]`;
      if (text === null) { this.mistake(texts.isEmpty(field), field); return; }
      if (!Object.hasOwn(this.country.fonts, text.font)) this.mistake(texts.fontNotDefined(field, text.font), `${field}.font`);
      this.checkRange(text.left, 0, design.width, `${field}.left`);
      this.checkRange(text.right, 0, design.width, `${field}.right`);
      if (text.right <= text.left) this.mistake(texts.rightBeforeLeft(field), `${field}.right`);
      this.checkRange(text.middle, 0, design.height, `${field}.middle`);
      this.checkRange(text.capitalHeight, 1, design.height, `${field}.capitalHeight`);
      if (!/^#[0-9A-Fa-f]{6}$/.test(text.colour)) this.mistake(texts.colour(`${field}.colour`), `${field}.colour`);
    });
  }

  /** All images of a country share one atlas, where only the file name counts. */
  checkImageNames() {
    const byName = new Map();
    for (const file of new Set(Object.values(this.country.designs).filter(design => design?.background !== undefined).map(design => design.background))) {
      const name = nameWithoutEnding(file).toLowerCase();
      byName.set(name, [...byName.get(name) ?? [], file]);
    }
    for (const same of byName.values()) if (same.length > 1) this.mistake(texts.sameImageName(same), 'designs');
  }

  checkHomeRegion() {
    const { homeRegion: home, codeLists } = this.country;
    if (!home) return;
    if (!Object.hasOwn(codeLists, home.list)) this.mistake(texts.homeList(home.list), 'homeRegion.list');
    else if (this.lists.has(home.list) && this.lists.get(home.list).entries.every(entry => entry.name !== home.default))
      this.mistake(texts.homeDefault(home.default, home.list), 'homeRegion.default');
    this.checkRange(home.share, 0, 1, 'homeRegion.share');
  }

  checkPatterns() {
    const { slots, numbers } = this.country;
    for (const kind of new Set(Object.keys(slots).map(slot => KIND_OF_SLOT[slot])))
      if (!numbers[kind]?.length) this.mistake(texts.noPatterns(`numbers.${kind}`), `numbers.${kind}`);
    for (const [kind, patterns] of Object.entries(numbers)) (patterns ?? []).forEach((pattern, i) => this.checkPattern(pattern, `numbers.${kind}[${i}]`));
  }

  checkPattern(pattern, where) {
    if (pattern === null) { this.mistake(texts.isEmpty(where), where); return; }
    const weight = pattern.weight ?? 1;
    if (!(weight > 0 && weight < Infinity)) this.mistake(texts.weight(`${where}.weight`), `${where}.weight`);
    if ((pattern.pattern === undefined) === (pattern.parts === undefined)) { this.mistake(texts.patternOrParts(where), where); pattern.parts ??= []; return; }
    if (pattern.pattern !== undefined) {
      const { parts, rest } = readShortPattern(pattern.pattern);
      pattern.parts = parts;
      if (rest !== null) { this.mistake(rest === '' ? texts.patternEmpty(where) : texts.patternNotUnderstood(where, pattern.pattern, rest), where); return; }
    }
    if (pattern.parts.length === 0) this.mistake(texts.noParts(where), where);
    pattern.parts.forEach((part, i) => this.checkPart(part, `${where}.parts[${i}]`));
    if (pattern.codeLength && pattern.parts.every(part => part?.code === undefined)) this.mistake(texts.codeLengthWithoutCode(where), `${where}.codeLength`);
  }

  checkPart(part, field) {
    if (part === null) { this.mistake(texts.isEmpty(field), field); return; }
    const isRange = part.from !== undefined || part.to !== undefined;
    const kinds = [part.text !== undefined, part.digits !== undefined, isRange, part.letters !== undefined, part.code !== undefined, part.gap, part.rowBreak];
    if (kinds.filter(kind => kind).length !== 1) { this.mistake(texts.partKinds(field), field); return; }
    if (part.digits !== undefined) this.checkRange(part.digits, 1, 9, `${field}.digits`);
    if (part.letters !== undefined) {
      this.checkRange(part.letters, 1, 9, `${field}.letters`);
      if ((part.set ?? this.country.letters).length === 0) this.mistake(texts.lettersEmpty(field), field);
    }
    if (isRange && !(part.from >= 0 && part.to >= part.from)) this.mistake(texts.fromTo(field), field);
    if (part.code !== undefined) this.checkCode(part, field);
  }

  checkCode(part, where) {
    const { codeLists } = this.country;
    if (!Object.hasOwn(codeLists, part.code)) { this.mistake(texts.listNotDefined(where, part.code), where); return; }
    if (part.value === undefined || !this.lists.has(part.code)) return;
    for (const entry of this.lists.get(part.code).entries)
      if (!entry.values.get(part.value)) this.mistake(texts.columnEmpty(entry.name, part.value, where), where, codeLists[part.code].file);
  }

  checkRange(value, min, max, where) {
    if (!(value >= min && value <= max)) this.mistake(texts.range(where, value, min, max), where);
  }

  checkImage(file, where) {
    const path = this.findFile(file, where);
    if (path === null) return;
    const { problems, size } = inspectPicture(file, this.files.get(path));
    for (const problem of problems) this.mistake(problem, where, file);
    if (size) this.result.images.set(file, { path, ...size });
  }

  /** Real path of a file of the country, or null with an entry in the findings. */
  findFile(file, where) {
    if (!/\S/.test(file ?? '')) { this.mistake(texts.noFile(where), where); return null; }
    if (/[\0-\x1F"<>|\\:]/.test(file) || file.startsWith('/') || file.split('/').includes('..')) { this.mistake(texts.pathOutside(where, file), where); return null; }
    const path = this.findPath(file);
    if (path === undefined) { this.mistake(texts.fileMissing(where), where, file); return null; }
    if (path !== file) this.find('hint', texts.pathCase(file, path), where);
    return path;
  }
}

/** What the mod would say about a picture, wherever it is used. @returns {{problems: string[], size: {width: number, height: number}|null}} */
export function inspectPicture(file, data) {
  const problems = [];
  if (new TextEncoder().encode(nameWithoutEnding(file)).length > MAX_NAME_BYTES) problems.push(texts.imageName(MAX_NAME_BYTES));
  const isPng = /\.png$/i.test(file) && data.length >= 24 && [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A].every((byte, i) => data[i] === byte);
  if (!isPng) return { problems: [...problems, texts.noPng], size: null };
  const view = new DataView(data.buffer, data.byteOffset);
  const [width, height] = [view.getUint32(16), view.getUint32(20)];
  if (width < 1 || height < 1 || width > MAX_IMAGE || height > MAX_IMAGE) problems.push(texts.imageSize(width, height, MAX_IMAGE));
  return { problems, size: { width, height } };
}

/** The same for a font. @returns {{problems: string[], characters: TrueTypeFont|null}} */
export function inspectFont(data) {
  const start = String.fromCharCode(...data.slice(0, 4));
  if (start !== '\0\x01\0\0' && start !== 'true') return { problems: [texts.noTrueType], characters: null };
  try {
    const characters = new TrueTypeFont(data);
    return { problems: characters.hasShape('j'.charCodeAt(0)) ? [] : [texts.noSmallJ], characters };
  } catch (e) {
    if (!(e instanceof DamagedFont)) throw e;
    return { problems: [texts.fontDamaged(e.message)], characters: null };
  }
}

/** All characters the numbers of a country can have, for a font that no plate uses yet. */
export function charactersOfNumbers(country, lists) {
  const checker = new Checker(country, { files: new Map(), result: { lists, fonts: new Map() } });
  return new Set(Object.values(country.numbers).flatMap(patterns => patterns ?? []).flatMap(pattern => checker.charactersOf(pattern, 'number')).join(''));
}

function nameWithoutEnding(file) {
  const name = file.slice(file.lastIndexOf('/') + 1);
  const dot = name.lastIndexOf('.');
  return dot < 0 ? name : name.slice(0, dot);
}
