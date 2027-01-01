// From a click to a file the mod takes (T025 to T029), on simple bodies.

import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { after, test } from 'node:test';
import { bodyOf } from '../src/vehicle-models/plate-measuring.js';
import { EditablePosition } from '../src/vehicles/editable-position.js';
import { firstHit, spotOf } from '../src/vehicles/place-by-click.js';
import { checkPositions } from '../src/vehicles/position-checks.js';
import { PositionEntries } from '../src/vehicles/position-entries.js';
import { entryOf, fileNameAt, writePositionFile } from '../src/vehicles/write-positions.js';
import { ROOT } from './country-files.js';
import { box } from './make-vehicle-package.js';

const bodyFrom = (...boxes) => bodyOf(boxes.map(({ points, triangles }) => ({ points: points.flat(), triangles })));
const car = bodyFrom(box([-1, 0, -2], [1, 1.5, 2]));
/** The upper half of the front stands back by 0.4 m. */
const stepped = bodyFrom(box([-1, 0, -2], [1, 0.7, 2]), box([-1, 0.7, -2], [1, 1.5, 1.6]));
const near = (found, wanted) => found.forEach((value, i) => assert.ok(Math.abs(value - wanted[i]) < 1e-9, `${found} instead of ${wanted}`));
const values = ({ x, y, z, tilt, turn }) => [x, y, z, tilt, turn];

// Click

test('click: the first surface on the way of sight, with its normal towards the viewer', () => {
  const front = firstHit(car, { origin: [0.3, 0.5, 100], direction: [0, 0, -1] });
  near([...front.point, ...front.normal], [0.3, 0.5, 2, 0, 0, 1]);
  const rear = firstHit(car, { origin: [0.3, 0.5, -100], direction: [0, 0, 1] });
  near([...rear.point, ...rear.normal], [0.3, 0.5, -2, 0, 0, -1]);
  const slanted = firstHit(car, { origin: [5, 5, 7], direction: [-1, -0.9, -1] });
  near(slanted.point, [0, 0.5, 2]);
  assert.equal(firstHit(car, { origin: [3, 0.5, 100], direction: [0, 0, -1] }), null);
  assert.equal(firstHit(car, { origin: [0, 0.5, 100], direction: [0, 0, 1] }), null);
});

test('click: side and spot, in the straight and in the free view', () => {
  const straight = (x, side) => spotOf(car, { origin: [x, 0.5, side === 'front' ? 100 : -100], direction: [0, 0, side === 'front' ? -1 : 1], side });
  assert.deepEqual(straight(0.3, 'front'), { side: 'front', x: 0.3, y: 0.5 });
  assert.deepEqual(straight(0.3, 'rear'), { side: 'rear', x: 0.3, y: 0.5 });
  assert.deepEqual(straight(-0.03, 'rear'), { side: 'rear', x: 0, y: 0.5 });
  assert.deepEqual(straight(1.2, 'front'), { reason: 'besideBody' });
  const free = (origin, direction) => spotOf(car, { origin, direction, side: null });
  assert.deepEqual([free([5, 0.5, 7], [-1, 0, -1]).side, free([5, 0.5, -7], [-1, 0, 1]).side], ['front', 'rear']);
  assert.deepEqual(free([10, 0.5, 0], [-1, 0, 0]), { reason: 'notFrontOrRear' });
  assert.deepEqual(free([0, 10, 0], [0, -1, 0]), { reason: 'notFrontOrRear' });
});

// Editing

test('placing: nothing is there before the player does something (FR-018)', () => {
  for (const type of ['car', 'trailer', 'motorcycle']) {
    const edited = new EditablePosition(car, type, null);
    assert.deepEqual([edited.hasPlates, edited.isNone, edited.kind], [false, false, type === 'motorcycle' ? 'motorcycle' : 'standard']);
  }
});

test('placing: measured on the body, and depth and tilt follow it until they are fixed', () => {
  const edited = new EditablePosition(stepped, 'car', null);
  assert.ok(edited.placeAt('front', 0, 0.4));
  assert.deepEqual(values(edited.place('front')), [0, 0.4, 2, 0, 0]);
  edited.set('front', 'y', 1);
  assert.equal(edited.place('front').z, 1.6);
  edited.set('front', 'z', 1.7);
  edited.set('front', 'y', 0.4);
  assert.deepEqual([edited.place('front').z, edited.place('front').bodyDepth], [1.7, 2]);
  edited.fix('front', 'isDepthFixed', false);
  assert.equal(edited.place('front').z, 2);
  edited.set('front', 'tilt', 10);
  assert.ok(edited.place('front').z > 2 && edited.place('front').tilt === 10);
  edited.set('front', 'x', 0.2);
  assert.deepEqual([edited.place('front').x, edited.place('front').tilt], [0.2, 10]);
  edited.fix('front', 'isTiltFixed', false);
  assert.deepEqual(values(edited.place('front')), [0.2, 0.4, 2, 0, 0]);
});

test('placing: a turned plate does not wander while something else changes', () => {
  const edited = new EditablePosition(car, 'car', null);
  edited.placeAt('front', 0.3, 0.5);
  edited.set('front', 'turn', 20);
  const before = values(edited.place('front'));
  for (let i = 0; i < 20; i++) edited.set('front', 'y', i % 2 ? 0.5 : 0.6);
  assert.deepEqual(values(edited.place('front')), before);
});

test('placing: beside the body nothing happens; values stay inside the format', () => {
  const edited = new EditablePosition(car, 'car', null);
  assert.equal(edited.placeAt('front', 0, 4), false);
  assert.equal(edited.hasPlates, false);
  edited.placeAt('rear', 0, 0.5);
  for (const [field, value, wanted] of [['z', -99, -30], ['tilt', 200, 60], ['turn', -200, -90], ['y', -1, 0], ['x', 9, 3]]) {
    edited.set('rear', field, value);
    assert.equal(edited.place('rear')[field], wanted, field);
  }
  edited.set('rear', 'z', NaN);
  assert.equal(edited.place('rear').z, -30);
});

test('placing: kinds, a side left out, no plates, a plate without a click', () => {
  const edited = new EditablePosition(car, 'car', null);
  assert.ok(edited.add('front') && edited.add('rear'));
  assert.deepEqual(values(edited.place('rear')), [0, 0.5, -2, 0, 0]);
  edited.setKind('motorcycle');
  assert.deepEqual([edited.place('front'), edited.place('rear').kind, edited.placeAt('front', 0, 0.5)], [null, 'motorcycle', false]);
  edited.setKind('narrow');
  assert.equal(edited.place('front').kind, 'narrow');
  edited.setKind('none');
  assert.ok(edited.isNone && !edited.hasPlates);
  assert.deepEqual(entryOf('A', null, edited), { prefab: 'A', plates: false, source: 'placed on the page' });
  edited.setKind('narrow');
  edited.remove('front');
  assert.deepEqual([edited.place('front'), edited.hasPlates], [null, true]);
  assert.ok(new EditablePosition(bodyFrom(box([-1, 2, -2], [1, 3, 2])), 'car', null).add('front'));
});

test('placing: a place of the mod stays as it is until it changes; what was fixed is remembered', () => {
  const place = { side: 'front', kind: 'narrow', x: 0, y: 0.4, z: 2.013, tilt: -1.71, turn: 0 };
  const edited = new EditablePosition(car, 'car', { places: { front: place } });
  assert.deepEqual([edited.kind, ...values(edited.place('front'))], ['narrow', 0, 0.4, 2.013, -1.71, 0]);
  edited.add('rear');
  assert.equal(edited.place('front').z, 2.013);
  edited.set('front', 'z', 2.05);
  const again = new EditablePosition(car, 'car', { places: { front: { ...place, z: 2.05 } } }, edited.fixed);
  again.set('front', 'y', 0.6);
  assert.deepEqual([again.place('front').z, again.place('front').tilt], [2.05, -1.71]);        // both differ from the body, so they were set by hand
  again.fix('front', 'isTiltFixed', false);
  assert.equal(again.place('front').tilt, 0);
});

test('placing: warnings of each side', () => {
  const edited = new EditablePosition(car, 'car', null);
  edited.placeAt('front', 0, 0.5);
  assert.deepEqual([edited.warnings('front'), edited.warnings('rear')], [[], []]);
  edited.set('front', 'z', 1.9);
  assert.deepEqual(edited.warnings('front').map(({ warning }) => warning), ['covered']);
  edited.fix('front', 'isDepthFixed', false);
  edited.set('front', 'x', 0.9);
  assert.deepEqual(edited.warnings('front').map(({ warning }) => warning), ['noBody', 'tooWide']);
});

// Entries

const CURATED = JSON.parse(readFileSync(ROOT + 'vehicle-plate-positions/vehicle-plate-positions.json', 'utf8')).vehicles;

test('entries: a change comes before the mod, also for those that follow, and goes away again', () => {
  const base = CURATED.find(({ sameAs }) => sameAs).sameAs;
  const positions = new PositionEntries(CURATED);
  const [follower] = positions.followersOf(base);
  const before = positions.positionOf(base);
  const edited = new EditablePosition(car, 'car', null);
  edited.placeAt('rear', 0, 0.9);
  positions.set([base, entryOf(base, null, edited)]);
  assert.deepEqual([positions.stateOf(base), positions.stateOf(follower), positions.positionOf(follower).places.rear.y, positions.positionOf('Prop_' + base).places.rear.y], ['changed', 'inMod', 0.9, 0.9]);
  positions.set([base, { prefab: base, plates: false }]);
  assert.deepEqual([positions.stateOf(base), positions.stateOf(follower)], ['noPlates', 'noPlates']);
  positions.set([base, null]);
  assert.deepEqual([positions.stateOf(base), positions.positionOf(base)], ['inMod', before]);
});

// Files; the tests of the mod read them (VehiclePositionFilesOfPageTests.cs)

const files = new Map();

function write(name, vehicles) {
  const entries = vehicles.map(([prefab, modId, edited]) => entryOf(prefab, modId, edited));
  const text = writePositionFile(entries);
  const { mistakes, placesOf } = checkPositions([], text);
  assert.deepEqual(mistakes, []);
  assert.deepEqual(JSON.parse(text), JSON.parse(JSON.stringify({ formatVersion: 1, vehicles: entries })));
  const result = vehicles.map(([prefab, , edited]) => {
    const places = placesOf(prefab);
    const sides = Object.fromEntries(['front', 'rear'].map(side => {
      const place = edited.place(side);
      assert.deepEqual(places?.[side] ? values(places[side]) : null, place && values(place), `${prefab} ${side}`);
      return [side, place && values(place)];
    }));
    return { prefab, kind: edited.hasPlates ? edited.kind : null, ...sides };
  });
  files.set(name, { text, result });
}

test('file: every kind, turned, one side, no plates, strange names', () => {
  const full = new EditablePosition(car, 'car', null);
  full.placeAt('front', 0.1234567, 0.4567891);
  full.set('front', 'turn', -12.34);
  full.set('front', 'tilt', 7.25);
  full.add('rear');
  const bike = new EditablePosition(car, 'motorcycle', null);
  bike.add('rear');
  const narrow = new EditablePosition(stepped, 'car', null);
  narrow.setKind('narrow');
  narrow.placeAt('front', 0, 0.7);
  const none = new EditablePosition(car, 'car', null);
  none.setKind('none');
  write('several-vehicles.json', [['Car A', '123456', full], ['Zażółć "Ω" 1', null, bike], ['Van', '7', narrow], ['Truck', '8', none]].map(([name, ...rest]) => [name.replaceAll('"', '’'), ...rest]));
  assert.match(files.get('several-vehicles.json').text, /"front": \{ "position": \[0\.\d+, 0\.457, /);
});

test('file: the name has date and time, and later files come later', () => {
  assert.equal(fileNameAt(new Date(2026, 11, 30, 2, 38)), 'my-vehicle-plate-positions-202612300238.json');
  assert.ok(fileNameAt(new Date(2026, 8, 5, 9, 7)) < fileNameAt(new Date(2026, 10, 1, 0, 0)));
});

test('file: nothing in it is still a file', () => {
  assert.deepEqual(JSON.parse(writePositionFile([])), { formatVersion: 1, vehicles: [] });
  write('no-vehicles.json', []);
});

test('file: a name the mod cannot use is told before the download', () => {
  const edited = new EditablePosition(car, 'car', null);
  edited.add('rear');
  const { mistakes } = checkPositions([], writePositionFile([entryOf('A/B', null, edited), entryOf('Good', null, edited)]));
  assert.deepEqual(mistakes.map(({ prefab }) => prefab), ['A/B']);
});

after(() => {
  const folder = ROOT + 'artifacts/vehicle-position-files-of-page/';
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const [name, { text }] of files) writeFileSync(folder + name, text);
  writeFileSync(folder + 'expected-places.json', JSON.stringify([...files].map(([file, { result }]) => ({ file, result })), null, 1));
});
