// Several vehicles in one file: opening, changing, giving places to others, going back (T031 to T034).

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { bodyOf } from '../src/vehicle-models/plate-measuring.js';
import { EditablePosition } from '../src/vehicles/editable-position.js';
import { checkPositions } from '../src/vehicles/position-checks.js';
import { PositionEntries } from '../src/vehicles/position-entries.js';
import { PositionHistory } from '../src/vehicles/position-history.js';
import { entryOf, sameEntryOf, writePositionFile } from '../src/vehicles/write-positions.js';
import { ROOT } from './country-files.js';
import { box } from './make-vehicle-package.js';

const CURATED_TEXT = readFileSync(ROOT + 'vehicle-plate-positions/vehicle-plate-positions.json', 'utf8');
const CURATED = JSON.parse(CURATED_TEXT).vehicles;
const { examples } = JSON.parse(readFileSync(ROOT + 'tests/shared-vehicle-position-examples/position-check-examples.json', 'utf8'));
const car = bodyOf([box([-1, 0, -2], [1, 1.5, 2])].map(({ points, triangles }) => ({ points: points.flat(), triangles })));
const written = positions => writePositionFile([...positions.file.values()]);
const file = (...vehicles) => JSON.stringify({ formatVersion: 1, vehicles });
const place = (x, y, z, more) => ({ position: [x, y, z], tiltUpDegrees: 0, ...more });
const placesIn = ({ entries, placesOf }) => Object.fromEntries([...entries.keys()].map(prefab => [prefab, placesOf(prefab)]));

test('round trip: the curated file opened and written keeps every place and all information (SC-007)', () => {
  const positions = new PositionEntries([]);
  const { taken, stayed, mistakes } = positions.open('curated.json', CURATED_TEXT);
  assert.deepEqual([taken, stayed, mistakes], [CURATED.length, [], []]);
  assert.deepEqual(JSON.parse(written(positions)).vehicles, JSON.parse(JSON.stringify(CURATED)));      // -0 becomes 0
  // The mod compares both (VehiclePositionFilesOfPageTests.cs).
  mkdirSync(ROOT + 'artifacts/vehicle-position-round-trip-of-page', { recursive: true });
  writeFileSync(ROOT + 'artifacts/vehicle-position-round-trip-of-page/curated.json', written(positions));
});

for (const { name, curated, file: text } of examples) test(`round trip: ${name}`, () => {
  const before = checkPositions(curated.vehicles, text);
  const positions = new PositionEntries(curated.vehicles);
  const { mistakes } = positions.open('example.json', text);
  assert.deepEqual(mistakes, before.mistakes);
  const after = checkPositions(curated.vehicles, written(positions));
  assert.deepEqual(after.mistakes, []);
  assert.deepEqual(placesIn(after), placesIn(before));
});

test('open: one vehicle changed, the others stay as they were', () => {
  const positions = new PositionEntries(CURATED);
  const others = [{ prefab: 'Not installed', pdxModId: 5, kind: 'narrow', front: place(0, 0.51234, 2.1, { measuredSizeMeters: [0.3, 0.1] }), source: 'someone', comment: 'a [ b ]' }, { prefab: 'Follower', sameAs: 'Mine' }];
  positions.open('old.json', file({ prefab: 'Mine', pdxModId: 7, kind: 'standard', front: place(0, 0.5, 2, { measuredSizeMeters: [0.5, 0.1] }), rear: place(0, 0.5, -2), comment: 'mine' }, ...others));
  assert.deepEqual(['Mine', 'Not installed', 'Follower'].map(prefab => positions.stateOf(prefab)), ['inFile', 'inFile', 'inFile']);
  const edited = new EditablePosition(car, 'car', positions.positionOf('Mine'));
  edited.set('rear', 'y', 0.8);
  positions.set(['Mine', entryOf('Mine', null, edited, positions.file.get('Mine'))]);
  assert.deepEqual([positions.stateOf('Mine'), positions.stateOf('Not installed')], ['changed', 'inFile']);
  const [mine, ...rest] = JSON.parse(written(positions)).vehicles;
  assert.deepEqual(rest, others);
  assert.deepEqual(mine, { prefab: 'Mine', pdxModId: 7, kind: 'standard', front: place(0, 0.5, 2, { measuredSizeMeters: [0.5, 0.1] }), rear: place(0, 0.8, -2), source: 'placed on the page', comment: 'mine' });
});

test('open: what is here already stays, and a second file adds to the first', () => {
  const positions = new PositionEntries([]);
  positions.set(['A', { prefab: 'A', plates: false }]);
  const first = positions.open('1.json', file({ prefab: 'A', kind: 'standard', rear: place(0, 0.5, -2) }, { prefab: 'B', kind: 'standard', rear: place(0, 0.6, -2) }));
  assert.deepEqual([first.taken, first.stayed], [1, ['A']]);
  const second = positions.open('2.json', file({ prefab: 'B', plates: false }, { prefab: 'C', sameAs: 'B' }));
  assert.deepEqual([second.taken, second.stayed, second.mistakes], [1, ['B'], []]);
  assert.deepEqual([...positions.file.keys()], ['A', 'B', 'C']);
  assert.deepEqual([positions.stateOf('A'), positions.stateOf('B'), positions.positionOf('C').places.rear.y, positions.names], ['noPlates', 'inFile', 0.6, ['1.json', '2.json']]);
});

test('open: faulty entries are named, the rest is taken; a broken file changes nothing', () => {
  const positions = new PositionEntries([]);
  const { taken, mistakes } = positions.open('a.json', file({ prefab: 'Bad', kind: 'huge' }, { prefab: 'Lost', sameAs: 'Nobody' }, { prefab: 'Good', plates: false }));
  assert.deepEqual([taken, mistakes.map(({ prefab }) => prefab), [...positions.file.keys()]], [1, ['Bad', 'Lost'], ['Good']]);
  const before = positions.snapshot();
  for (const text of ['', '{', '[]', '{ "formatVersion": 2, "vehicles": [] }']) assert.equal(positions.open('b.json', text).mistakes[0].prefab, null, text);
  assert.deepEqual(positions.snapshot(), before);
});

test('reopened: a depth or tilt set by hand stays when the height changes', () => {
  const edited = new EditablePosition(car, 'car', null);
  edited.placeAt('front', 0.2, 0.5);
  edited.set('front', 'z', 2.05);
  edited.placeAt('rear', 0, 0.5);
  edited.set('rear', 'tilt', 8);
  const { placesOf } = checkPositions([], writePositionFile([entryOf('A', null, edited)]));
  const again = new EditablePosition(car, 'car', { places: placesOf('A') });
  assert.deepEqual(again.fixed, edited.fixed);
  again.set('front', 'y', 0.6);
  again.set('rear', 'y', 0.6);
  assert.deepEqual([again.place('front').z, again.place('rear').tilt], [2.05, 8]);
});

test('reopened: a turned plate stays in its place', () => {
  const edited = new EditablePosition(car, 'car', null);
  edited.placeAt('front', 0.2, 0.5);
  edited.set('front', 'turn', 30);
  const { placesOf } = checkPositions([], writePositionFile([entryOf('A', null, edited)]));
  const again = new EditablePosition(car, 'car', { places: placesOf('A') });
  again.set('front', 'y', 0.6);
  again.set('front', 'y', 0.5);
  for (const field of ['x', 'y', 'z', 'tilt', 'turn']) assert.ok(Math.abs(again.place('front')[field] - edited.place('front')[field]) < 0.0015, field);
});

test('same places: given, taken back, and never in a circle (FR-019)', () => {
  const positions = new PositionEntries([{ prefab: 'Base', kind: 'standard', rear: place(0, 0.5, -2) }, { prefab: 'InMod', sameAs: 'Base' }]);
  const can = (prefab, other) => positions.canGive(prefab, other);
  assert.deepEqual([can('Base', 'InMod'), can('Base', 'New'), can('InMod', 'Base')], ['inMod', 'free', 'circle']);
  positions.set(['New', sameEntryOf('New', '12', 'Base')], ['Next', sameEntryOf('Next', null, 'New')]);
  assert.deepEqual([can('Base', 'New'), can('Base', 'Next'), can('Next', 'Base'), can('Next', 'New')], ['given', 'free', 'circle', 'circle']);
  assert.deepEqual(positions.positionOf('Next').places, positions.positionOf('Base').places);
  assert.deepEqual(positions.file.get('New'), { prefab: 'New', pdxModId: 12, sameAs: 'Base', source: 'placed on the page' });
  assert.deepEqual(positions.followersOf('Base').sort(), ['InMod', 'New', 'Next']);
  positions.set(['Next', null]);
  assert.equal(positions.stateOf('Next'), 'nothing');
});

test('back to the mod: the entry leaves the file', () => {
  const positions = new PositionEntries(CURATED);
  const { prefab } = CURATED[0];
  const before = positions.positionOf(prefab);
  positions.set([prefab, { prefab, plates: false }]);
  positions.set([prefab, null]);
  assert.deepEqual([positions.positionOf(prefab), positions.stateOf(prefab), positions.file.size], [before, 'inMod', 0]);
});

test('steps back: a drag is one step, a snapshot does not change afterwards', () => {
  const positions = new PositionEntries([]);
  const history = new PositionHistory();
  const set = (entry, field) => { history.add(() => positions.snapshot(), field); positions.set([entry.prefab, entry]); };
  set({ prefab: 'A', plates: false });
  for (let y = 0; y < 5; y++) set({ prefab: 'B', kind: 'standard', rear: place(0, y, -2) }, 'B rear y');
  history.end();
  set({ prefab: 'B', kind: 'standard', rear: place(0, 6, -2) }, 'B rear y');
  const back = () => { const state = history.back(); if (state) positions.restore(state); return [...positions.file.values()].map(({ rear }) => rear?.position[1] ?? null); };
  assert.deepEqual([back(), back(), back(), history.isEmpty, back()], [[null, 4], [null], [], true, []]);
});
