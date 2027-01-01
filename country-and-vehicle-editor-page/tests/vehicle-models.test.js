// Reading of packages, models and textures (research R3), on made-up vehicles.

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zstdCompressSync } from 'node:zlib';
import { boneMatrices, halfFloat, readGeometry, readVehicleModel } from '../src/vehicle-models/vehicle-model.js';
import { PackageWithDependencies, UnreadableVehicle, VehiclePackage } from '../src/vehicle-models/vehicle-package.js';
import { readBaseColour } from '../src/vehicle-models/vehicle-texture.js';
import { measureFrame, unpackFrame, unpackFrames } from '../src/vehicle-models/zstd-frames.js';
import { box, HASHES, id, join, makeGeometry, makeRenderPrefab, makeStackedTextures, makeSurface, makeTexture, makeVehicleFiles, makeVehiclePrefab, makeZip } from './make-vehicle-package.js';

const open = (files, options, findMod) => PackageWithDependencies.open(makeZip(files, options), findMod);
const QUARTER = Math.SQRT1_2;

function boundsOf(parts) {
  const all = [0, 1, 2].map(axis => parts.flatMap(({ points }) => [...points].filter((_, i) => i % 3 === axis)));
  return [all.map(values => Math.min(...values)), all.map(values => Math.max(...values))];
}

function assertBounds(parts, from, to) {
  boundsOf(parts).forEach((corner, i) => corner.forEach((value, axis) => assert.ok(Math.abs(value - [from, to][i][axis]) < 1e-6, `${corner} instead of ${[from, to][i]}`)));
}

const refuses = (promise, message) => assert.rejects(promise, e => e instanceof UnreadableVehicle && message.test(e.message) || assert.fail(e.stack));

// Packages

for (const [isPacked, isZip64] of [[false, false], [true, false], [false, true], [true, true]]) test(`package, files ${isPacked ? 'packed' : 'stored'}${isZip64 ? ', as for large files' : ''}: vehicles with their type, the rest left out`, async () => {
  const meshes = [{ mesh: id(1) }];
  const source = await open(makeVehicleFiles({ others: {
    'a.Prefab': makeVehiclePrefab({ name: 'Škoda "Test"', type: 'CarTrailerPrefab', meshes }),
    'b.Prefab': makeVehiclePrefab({ name: 'Moped', type: 'MotorcyclePrefab', meshes }),
    'c.Prefab': makeVehiclePrefab({ name: 'Bike', type: 'BicyclePrefab', meshes }),
  } }), { isPacked, isZip64 });
  assert.deepEqual((await source.vehicles()).map(({ prefab, type }) => [prefab, type]), [['Testcar', 'car'], ['Škoda "Test"', 'trailer'], ['Moped', 'motorcycle']]);
  assert.equal((await source.read('Testcar.Geometry.cid', 4)).length, 4);
  assertBounds((await readVehicleModel(source, 'Testcar')).parts, [-1, 0, -2], [1, 1.5, 2]);
});

test('only the needed parts of a package are read', async () => {
  const blob = makeZip(makeVehicleFiles({ others: { 'large.bin': new Uint8Array(4_000_000) } }));
  let read = 0;
  const counting = { size: blob.size, slice: (from, to) => { read += Math.min(to, blob.size) - from; return blob.slice(from, to); } };
  await readVehicleModel(await PackageWithDependencies.open(counting), 'Testcar');
  assert.ok(read < 200_000, `${read} bytes`);
});

test('a damaged package is refused with a reason', async () => {
  const whole = makeZip(makeVehicleFiles());
  await refuses(VehiclePackage.open(new Blob(['no package'])), /no package/);
  await refuses(VehiclePackage.open(new Blob([])), /no package/);
  await refuses(VehiclePackage.open(whole.slice(200)), /no package/);
  await refuses(VehiclePackage.open(makeZip(makeVehicleFiles(), { isZip64: true }).slice(200)), /no package/);
  const source = await open(makeVehicleFiles());
  await refuses(source.read('nothing'), /nothing is missing/);
  await refuses(readVehicleModel(source, 'Other'), /no vehicle "Other"/);
});

test('models of other mods: found through package.deps, missing ones are named', async () => {
  const { 'Testcar.Prefab': vehicle, ...model } = makeVehicleFiles();
  const files = { 'Testcar.Prefab': vehicle, 'package.deps': '\uFEFF{ "modDependencies": [77, "78"] }' };
  const asked = [];
  const source = await open(files, {}, async mod => { asked.push(mod); return mod === '77' ? [makeZip(model)] : null; });
  assert.deepEqual([asked, source.missingMods], [['77', '78'], ['78']]);
  assert.equal((await readVehicleModel(source, 'Testcar')).parts.length, 1);
  assert.deepEqual(await readVehicleModel(await open(files), 'Testcar'), { parts: [], gameModels: [[id(1)]] });
});

// Frames

test('frames: lengths, content, and four bytes that only look like a start', () => {
  const contents = [new Uint8Array(0), new Uint8Array(300).fill(7), Uint8Array.from({ length: 70_000 }, (_, i) => i * i), new Uint8Array(400_000)];
  const frames = contents.map(content => zstdCompressSync(content));
  const decoy = new Uint8Array([0x28, 0xB5, 0x2F, 0xFD, 0xFF, 0xFF, 0xFF, 0xFF]);
  assert.deepEqual(frames.map(frame => measureFrame(frame, 0).end), frames.map(frame => frame.length));
  assert.deepEqual(unpackFrames(join(decoy, frames[1], decoy, frames[2], frames[3]), 1e6), contents.slice(1));
  assert.throws(() => unpackFrame(frames[2], 1000));
  assert.equal(measureFrame(frames[2].subarray(0, frames[2].length - 1), 0), null);
});

// Models

test('several parts: points, triangles, texture coordinates and surfaces stay together', async () => {
  const parts = [box([-1, 0, -2], [1, 1.5, 2]), { ...box([-0.5, 1.5, -1], [0.5, 2, 1]), uv: undefined }, box([-1, 0, 2], [1, 0.5, 2.5])];
  const source = await open(makeVehicleFiles({ parts, render: { surfaces: [id(3), id(99)] } }));
  const { parts: read } = await readVehicleModel(source, 'Testcar');
  read.forEach(({ points, triangles, uv }, i) => {
    assert.deepEqual([...points].map(Math.fround), parts[i].points.flat());
    assert.equal(triangles.length, parts[i].triangles.length);
    // The packing may turn a triangle, but not change its corners or its direction.
    const turned = list => Array.from({ length: list.length / 3 }, (_, k) => { const t = [...list.slice(3 * k, 3 * k + 3)]; while (t[0] !== Math.min(...t)) t.push(t.shift()); return t.join(); }).sort();
    assert.deepEqual(turned(triangles), turned(parts[i].triangles));
    if (parts[i].uv) parts[i].uv.flat().forEach((value, k) => assert.ok(Math.abs(uv[k] - value) < 1e-4)); else assert.equal(uv, null);
  });
  assert.deepEqual(read.map(({ surface }) => surface), ['Testcar.Surface', null, null]);
});

test('a lying model is put upright by its bones', async () => {
  // Stored with y to the front and z up; the bone turns it by -90 degrees about x.
  const source = await open(makeVehicleFiles({ parts: [box([-1, -2, 0], [1, 2, 1.5])], render: { bones: [{ position: [0, 0, 0], rotation: [-QUARTER, 0, 0, QUARTER] }] } }));
  assertBounds((await readVehicleModel(source, 'Testcar')).parts, [-1, 0, -2], [1, 1.5, 2]);
});

test('a shifted model is put right by a bone, its parent and the pose it was bound in', async () => {
  const bones = [{ position: [0, 0, -0.91] }, { position: [0, 0.5, 0], parentId: 0, bindPose: [1, 0, 0, 0, 0, 1, 0, -0.5, 0, 0, 1, 0, 0, 0, 0, 1] }];
  const part = box([-1, 0, -2], [1, 1.5, 2]);
  const source = await open(makeVehicleFiles({ parts: [{ ...part, bones: part.points.map(() => 1) }], render: { bones } }));
  assertBounds((await readVehicleModel(source, 'Testcar')).parts, [-1, 0, -2.91], [1, 1.5, 1.09]);
});

test('each point follows its own bone, scaled ones too; a number beyond the bones means the last one', async () => {
  const part = box([-1, 0, -2], [1, 1.5, 2]);
  const bones = [{ position: [0, 0, 0] }, { position: [0, 0, 0], scale: [1, 1, 2] }];
  const source = await open(makeVehicleFiles({ parts: [{ ...part, bones: part.points.map(([, , z]) => z > 0 ? 9 : 0) }], render: { bones } }));
  assertBounds((await readVehicleModel(source, 'Testcar')).parts, [-1, 0, -2], [1, 1.5, 4]);
});

test('without bone numbers the model stays as stored', async () => {
  const source = await open(makeVehicleFiles({ parts: [{ ...box([-1, 0, -2], [1, 1.5, 2]), bones: undefined }], render: { bones: [{ position: [0, 0, 5] }] } }));
  assertBounds((await readVehicleModel(source, 'Testcar')).parts, [-1, 0, -2], [1, 1.5, 2]);
});

test('place of a mesh on the vehicle, and the version for left-hand traffic is left out', async () => {
  const source = await open(makeVehicleFiles({ vehicle: { meshes: [
    { mesh: id(1), position: [0, 0.25, 3], rotation: [0, 1, 0, 0] }, { mesh: id(1), position: [9, 9, 9], state: 13 }] } }));
  const { parts } = await readVehicleModel(source, 'Testcar');
  assert.equal(parts.length, 1);
  assertBounds(parts, [-1, 0.25, 1], [1, 1.75, 5]);
});

test('models of the game are named by their ids, own ones are still read', async () => {
  const source = await open(makeVehicleFiles({ vehicle: { meshes: [{ mesh: id(1) }, { mesh: id(50) }, { mesh: id(51) }] },
    others: { 'Repaint.Prefab': makeRenderPrefab({ geometry: id(52) }), 'Repaint.Prefab.cid': id(51) } }));
  const { parts, gameModels } = await readVehicleModel(source, 'Testcar');
  assert.equal(parts.length, 1);
  assert.deepEqual(gameModels, [[id(50)], [id(51), id(52)]]);
});

test('a model that cannot be right is refused with a reason', async () => {
  const part = box([-1, 0, -2], [1, 1.5, 2]);
  const model = async options => readVehicleModel(await open(makeVehicleFiles(options)), 'Testcar');
  await refuses(model({ parts: [box([-1, 0, -50], [1, 1.5, 50])] }), /100 m/);
  await refuses(model({ parts: [{ ...part, triangles: [0, 1, 70] }] }), /does not exist/);
  await refuses(model({ parts: [{ ...part, points: part.points.with(3, [NaN, 0, 0]) }] }), /no place/);
  await refuses(model({ others: { 'Testcar.Geometry': new Uint8Array(500) } }), /no parts/);
  await refuses(model({ others: { 'Testcar.Geometry': makeGeometry([part]).subarray(0, -10) } }), /unpacked/);
  await refuses(model({ render: { bones: [{ position: ['x', 0, 0] }] } }), /bones/);
  await refuses(model({ vehicle: { meshes: [{ mesh: id(1), position: ['?', 0, 0] }] } }), /place on the vehicle/);

  // A wrong number of points in the header does not fit the packed data.
  const wrong = makeGeometry([part]);
  new DataView(wrong.buffer).setUint32(10 + 76, 5000, true);
  assert.throws(() => readGeometry(wrong), UnreadableVehicle);
  assert.throws(() => { for (let i = 10; i < 98; i++) { const data = makeGeometry([part]); data[i] ^= 0xFF; readGeometry(data); } }, UnreadableVehicle);
});

test('bones in a circle do not hang, and no bones are no mistake', () => {
  const circle = makeRenderPrefab({ bones: [{ position: [0, 0, 1], parentId: 1 }, { position: [0, 0, 1], parentId: 0 }] });
  assert.equal(boneMatrices(circle).length, 2);
  assert.deepEqual(boneMatrices(makeRenderPrefab({})), []);
});

test('numbers of half precision', () => {
  assert.deepEqual([0x3C00, 0xC000, 0x3555, 0x0001, 0x0000, 0x7C00].map(halfFloat), [1, -2, 0.333251953125, 2 ** -24, 0, Infinity]);
});

// Textures

const mark = (size, tile, texture) => 1 + size * 40 + tile * 4 + texture;

test('a texture in a file of its own: the smallest size of at least 1024 px, tiles row by row', async () => {
  const source = await open(makeVehicleFiles({ others: { 'StreamingData~/x.VTTexture': makeTexture({ width: 2048, height: 1024, mark }), 'other.VTTexture': makeTexture({ hash: HASHES.mask, width: 512, height: 512, mark }) } }));
  const { texture, note } = await readBaseColour(source, 'Testcar.Surface');
  assert.equal(note, null);
  assert.deepEqual([texture.width, texture.height, texture.tile, texture.side, texture.columns, texture.rows], [1024, 512, 512, 528, 2, 1]);
  assert.deepEqual(texture.blocks.map(block => [block.length, block[0], block.at(-1)]), [[528 * 528, mark(1, 0, 0), mark(1, 0, 0)], [528 * 528, mark(1, 1, 0), mark(1, 1, 0)]]);
});

test('stacked textures: the right one of several, whatever their order', async () => {
  for (const hashes of [[HASHES.base, HASHES.mask], [HASHES.normal, HASHES.mask, HASHES.base]]) {
    const source = await open(makeVehicleFiles({ others: { 'StreamingData~/VT/Testcar.VTSurface': makeStackedTextures({ hashes, width: 1024, height: 1024, mark }) } }));
    const { texture } = await readBaseColour(source, 'Testcar.Surface');
    assert.deepEqual(texture.blocks.map(block => block[0]), [0, 1, 2, 3].map(tile => mark(0, tile, hashes.indexOf(HASHES.base))));
  }
});

test('a missing or unreadable texture gives a note, not a failure', async () => {
  const noteFor = async (others, message) => {
    const { texture, note } = await readBaseColour(await open(makeVehicleFiles({ others })), 'Testcar.Surface');
    assert.ok(!texture, `no texture expected: ${message}`);      // not equal(): printing the difference of so many bytes takes minutes
    assert.match(note, message);
  };
  const own = data => ({ 'x.VTTexture': data });
  await noteFor({}, /no colour texture/);
  await noteFor({ 'Testcar.Surface': makeSurface({ mask: HASHES.mask }) }, /no colour texture/);
  await noteFor(own(makeTexture({ width: 256, height: 256, mark })), /smaller than one tile/);
  await noteFor(own(makeTexture({ width: 1024, height: 1024, mark }).subarray(0, -100)), /tiles are missing/);
  await noteFor(own(makeTexture({ width: 512, height: 512, mark }).subarray(0, 20)), /cannot be read/);
  const damaged = makeTexture({ width: 512, height: 512, mark });
  damaged.fill(0xEE, damaged.length - 20);
  await noteFor(own(damaged), /cannot be read/);
});
