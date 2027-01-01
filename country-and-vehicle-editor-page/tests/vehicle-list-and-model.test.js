// The way of a vehicle from the game's folder to the view (T020), on made-up mods.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { findModsFolder, listVehicles, readMod } from '../src/vehicle-models/vehicle-list.js';
import { UnreadableVehicle } from '../src/vehicle-models/vehicle-package.js';
import { dependenciesOf, GameFolder, readSinglePackage } from '../src/vehicles/game-folder.js';
import { plateOf, SLOT } from '../src/vehicles/plate-picture.js';
import { PositionEntries } from '../src/vehicles/position-entries.js';
import { VehicleWork } from '../src/vehicles/vehicle-background-work.js';
import { normalOf, plateCorners } from '../src/vehicles/vehicle-view-3d.js';
import { readForView } from '../src/vehicles/vehicle-worker.js';
import { BUILT_IN, readFolder, ROOT, SCHEMA } from './country-files.js';
import { id, makeVehicleFiles, makeZip } from './make-vehicle-package.js';

/** Behaves like a folder of the browser. content: names with files (Blob or text) or further folders. */
function folder(name, content) {
  const entries = Object.entries(content).map(([key, value]) => value instanceof Blob || typeof value === 'string'
    ? { kind: 'file', name: key, getFile: async () => Object.assign(new Blob([value]), { name: key }) } : folder(key, value));
  const get = (kind, wanted) => { const found = entries.find(one => one.kind === kind && one.name === wanted); if (!found) throw new DOMException('missing', 'NotFoundError'); return found; };
  return { kind: 'directory', name, async* values() { yield* entries; }, getDirectoryHandle: async one => get('directory', one), getFileHandle: async one => get('file', one) };
}

const car = (options, zip) => makeZip(makeVehicleFiles(options), zip);
const named = (name, type) => car({ vehicle: { name, type } });
const modList = (...items) => JSON.stringify({ items: items.map(([modId, displayName, ...tags]) => ({ id: modId, displayName, author: `Author of ${modId}`, tags: tags.map(tag => ({ id: tag })) })) });
const game = (mods, list) => folder('Cities Skylines II', { Mods: {}, '.cache': { Mods: { ...list === undefined ? {} : { 'pdx_mods_cache.json': list }, pdx_mods: mods } } });
const namesOf = ({ vehicles }) => vehicles.map(({ modId, prefab }) => `${modId} ${prefab}`);

test('list: names, thumbnails, only the newest version, only road vehicles by the tags', async () => {
  const found = await findModsFolder(game({
    '101_1': { 'a.cok': named('Old Car') }, '101_10': { 'a.cok': named('New Car'), '.metadata': { 'thumbnail.png': 'picture' } }, '101_9': { 'a.cok': named('Car 9') },
    '102_1': { 'house.cok': named('In a House') }, '103_1': { 'inner': { 'b.cok': named('Not in the List', 'CarTrailerPrefab') } }, 'notes': { 'c.cok': named('No Mod') },
  }, '\uFEFF' + modList(['101', 'Zebra Mod', 'Vehicle', 'PersonalCar'], ['102', 'House', 'Building'])));
  const progress = [];
  const result = await listVehicles(found, { onProgress: (...at) => progress.push(at) });
  assert.deepEqual(namesOf(result), ['103 Not in the List', '101 New Car']);
  assert.deepEqual([result.opened, result.notOpened, result.isStopped, result.unreadable], [2, 1, false, []]);
  assert.equal(await result.vehicles[1].thumbnail.text(), 'picture');
  assert.equal(result.vehicles[0].thumbnail, null);
  assert.deepEqual(result.vehicles.map(({ modAuthor }) => modAuthor), [null, 'Author of 101']);
  assert.deepEqual(progress, [[1, 2], [2, 2]]);
  assert.deepEqual(namesOf(await readMod(found.mods.get('102'), found.known)), ['102 In a House']);
});

test('list: without the list of the game every mod is opened', async () => {
  for (const list of [undefined, 'no JSON', '{}']) {
    const found = await findModsFolder(game({ '1_1': { 'a.cok': named('A') }, '2_1': { 'b.cok': named('B') } }, list));
    assert.equal(found.known, null);
    assert.deepEqual(namesOf(await listVehicles(found)), ['1 A', '2 B']);
  }
});

test('list: any folder on the way there; another one is refused', async () => {
  const whole = game({ '1_1': { 'a.cok': named('A') } }, modList(['1', 'Mod A', 'PersonalCar']));
  const cache = await whole.getDirectoryHandle('.cache');
  const mods = await cache.getDirectoryHandle('Mods');
  for (const [chosen, hasList] of [[whole, true], [cache, true], [mods, true], [await mods.getDirectoryHandle('pdx_mods'), false]]) {
    const opened = await GameFolder.open(chosen);
    assert.deepEqual([namesOf(await opened.list()), opened.hasList], [['1 A'], hasList]);
  }
  await assert.rejects(GameFolder.open(folder('Documents', { 'a.txt': '' })), /Documents/);
});

test('list: a damaged package is named, the others stay; the same name twice stays twice', async () => {
  const whole = await car().arrayBuffer();
  const found = await findModsFolder(game({
    '1_1': { 'cut.cok': new Blob([whole.slice(0, whole.byteLength / 2)]), 'good.cok': named('Same') }, '2_1': { 'good.cok': named('Same') }, '3_1': { 'empty.cok': '' },
  }));
  const result = await listVehicles(found);
  assert.deepEqual(namesOf(result), ['1 Same', '2 Same']);
  assert.deepEqual(result.unreadable.map(({ modId, name }) => `${modId} ${name}`).sort(), ['1 cut.cok', '3 empty.cok']);
  assert.ok(result.unreadable.every(({ reason }) => reason.length > 0));
});

test('list: can be stopped and gives what is there', async () => {
  const mods = Object.fromEntries(Array.from({ length: 40 }, (_, i) => [`${i + 1}_1`, { 'a.cok': named(`Car ${i}`) }]));
  const stop = new AbortController();
  const result = await listVehicles(await findModsFolder(game(mods)), { signal: stop.signal, onProgress: () => stop.abort() });
  assert.ok(result.isStopped && result.vehicles.length > 0 && result.vehicles.length < 40);
});

test('single package, and one without a vehicle', async () => {
  assert.deepEqual((await readSinglePackage(named('Alone'))).map(({ prefab, modId }) => [prefab, modId]), [['Alone', null]]);
  assert.deepEqual(await readSinglePackage(makeZip({ 'house.Prefab': new TextEncoder().encode('{}') })), []);
  await assert.rejects(readSinglePackage(new Blob(['no package'])), UnreadableVehicle);
});

test('view: points, textures and measures of a vehicle', async () => {
  const model = await readForView({ file: car(), prefab: 'Testcar', others: new Map() });
  assert.deepEqual([model.least, model.most].map(corner => corner.map(value => Math.round(value * 1e6) / 1e6)), [[-1, 0, -2], [1, 1.5, 2]]);
  assert.ok(model.parts.length === 1 && model.parts[0].points instanceof Float32Array);
  assert.deepEqual([model.gameModels, model.missingMods], [[], []]);
  structuredClone(model);              // it goes from the worker to the page
});

test('view: a mod that is not there is named', async () => {
  const { 'Testcar.Prefab': vehicle, ...model } = makeVehicleFiles();
  const file = makeZip({ 'Testcar.Prefab': vehicle, 'package.deps': '{ "modDependencies": [77, 78] }' });
  const opened = await GameFolder.open(game({ '1_1': { 'a.cok': file }, '77_2': { 'model.cok': makeZip(model) } }));
  const others = await dependenciesOf(file, opened);
  assert.deepEqual([...others].map(([mod, files]) => [mod, files?.length]), [['77', 1], ['78', undefined]]);
  const found = await readForView({ file, prefab: 'Testcar', others });
  assert.deepEqual([found.parts.length, found.missingMods], [1, ['78']]);
  assert.deepEqual([...await dependenciesOf(file, null)], []);
});

// Background work

class FakeWorker {
  static made = [];
  constructor(answer) { this.answer = answer; FakeWorker.made.push(this); }
  postMessage({ id: number, input }) { const data = this.answer(input); if (data) setTimeout(() => this.onmessage({ data: { id: number, ...data } })); }
  terminate() { this.isStopped = true; }
}

test('background work: the newest vehicle wins, reasons are told, a hanging one is stopped', async () => {
  FakeWorker.made = [];
  const answer = ({ prefab }) => ({ good: { model: 'model' }, bad: { reason: 'it is broken' } })[prefab];
  const work = new VehicleWork(() => new FakeWorker(answer), 60);
  const file = { name: 'a.cok' };
  const first = work.read({ file, prefab: 'hanging' });
  assert.equal(await work.read({ file, prefab: 'good' }), 'model');
  assert.equal(await first, null);
  assert.ok(FakeWorker.made[0].isStopped && !FakeWorker.made[1].isStopped);
  await assert.rejects(work.read({ file, prefab: 'bad' }), /a\.cok.*it is broken/);
  await assert.rejects(work.read({ file, prefab: 'hanging' }), /too long/);
  assert.equal(await work.read({ file, prefab: 'good' }), 'model');
});

// Positions

const CURATED = JSON.parse(readFileSync(ROOT + 'vehicle-plate-positions/vehicle-plate-positions.json', 'utf8')).vehicles;

test('positions: every curated vehicle has places, also by "same as"', () => {
  const positions = new PositionEntries(CURATED);
  for (const { prefab, front, rear, sameAs } of CURATED) {
    const found = positions.positionOf(prefab);
    assert.equal(positions.stateOf(prefab), 'inMod', prefab);
    assert.equal(found.sameAs, sameAs ?? null);
    if (sameAs) assert.deepEqual(found.places, positions.positionOf(sameAs).places);
    else assert.deepEqual([!!found.places.front, !!found.places.rear], [!!front, !!rear]);
  }
  assert.equal(positions.stateOf('Unknown Car'), 'nothing');
});

test('positions: a prop follows its vehicle, its own entry comes first; circles end', () => {
  const kind = y => ({ kind: 'narrow', rear: { position: [0, y, -2], tiltUpDegrees: 5, turnRightDegrees: 3 } });
  const positions = new PositionEntries([{ prefab: 'A', ...kind(1) }, { prefab: 'Prop_B', ...kind(2) }, { prefab: 'B', ...kind(3) }, { prefab: 'N', plates: false },
    { prefab: 'X', sameAs: 'Y' }, { prefab: 'Y', sameAs: 'X' }, { prefab: 'Z', sameAs: 'gone' }]);
  assert.deepEqual(positions.positionOf('Prop_A').places, { front: undefined, rear: { side: 'rear', kind: 'narrow', x: 0, y: 1, z: -2, tilt: 5, turn: 3 } });
  assert.equal(positions.positionOf('Prop_B').places.rear.y, 2);
  assert.deepEqual(['N', 'Prop_N', 'X', 'Z'].map(prefab => positions.stateOf(prefab)), ['noPlates', 'noPlates', 'nothing', 'nothing']);
});

// Plate on the model

const near = (found, wanted) => found.flat().forEach((value, i) => assert.ok(Math.abs(value - wanted.flat()[i]) < 1e-9, `${JSON.stringify(found)} instead of ${JSON.stringify(wanted)}`));

test('corners of a plate: read from the front and from the rear, 6 mm before the body', () => {
  // Seen from the front the vehicle's right (+x) is at the left; seen from the rear it is at the right.
  near(plateCorners({ side: 'front', x: 0, y: 0.5, z: 2, tilt: 0 }, 0.52, 0.114), [[0.26, 0.557, 2.006], [0.26, 0.443, 2.006], [-0.26, 0.557, 2.006], [-0.26, 0.443, 2.006]]);
  near(plateCorners({ side: 'rear', x: 0, y: 0.5, z: -2, tilt: 0 }, 0.52, 0.114), [[-0.26, 0.557, -2.006], [-0.26, 0.443, -2.006], [0.26, 0.557, -2.006], [0.26, 0.443, -2.006]]);
});

test('a plate looks away from the vehicle, front and rear', () => {
  for (const [side, out] of [['front', 1], ['rear', -1]]) {
    const [x, y, z] = normalOf(plateCorners({ side, x: 0, y: 0.5, z: 2 * out, tilt: 10, turn: 20 }, 0.52, 0.114));
    assert.ok(out * z > 0 && y > 0 && x > 0, `${side}: ${x} ${y} ${z}`);
  }
});

test('corners of a plate: tilt up leans the top edge back, turn right moves the right end back', () => {
  for (const [side, out] of [['front', 1], ['rear', -1]]) {
    const [[, , top], [, , bottom]] = plateCorners({ side, x: 0, y: 0.5, z: 0, tilt: 10 }, 0.52, 0.114);
    assert.ok(out * top < out * bottom);
    const turned = plateCorners({ side, x: 0, y: 0.5, z: 0, tilt: 0, turn: 10 }, 0.52, 0.114);
    const right = turned.reduce((most, corner) => corner[0] > most[0] ? corner : most);
    const left = turned.reduce((least, corner) => corner[0] < least[0] ? corner : least);
    assert.ok(out * right[2] < out * left[2], side);
  }
});

test('plate of every built-in country: every slot, with its number and font', () => {
  for (const name of BUILT_IN) {
    const country = { folder: name, files: readFolder('countries/' + name) };
    for (const slot of new Set(Object.values(SLOT).flatMap(sides => Object.values(sides)))) {
      const { plate, fontFiles } = plateOf(country, SCHEMA, slot, 'Car01', 4711);
      assert.ok(plate.design && plate.picture && plate.texts.length > 0, `${name} ${slot}`);
      for (const text of plate.texts) assert.ok(country.files.has(fontFiles[text.font].file) && text.characters.length > 0, `${name} ${slot}`);
    }
  }
});
