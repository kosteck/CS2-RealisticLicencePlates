// Reads the models of a vehicle as they stand in the game: metres, x to the right, y up, z to the front
// (research R2 and R3).

import { MeshoptDecoder } from '../../node_modules/meshoptimizer/meshopt_decoder_reference.js';
import { texts } from '../texts-en.js';
import { text, UnreadableVehicle, viewOf } from './vehicle-package.js';
import { unpackFrames } from './zstd-frames.js';

const LEFT_HAND_TRAFFIC = 13;        // Game.Prefabs.ObjectState (game 1.7.0f1): mirrored buses, drawn instead of the usual mesh
const MAX_FRAME = 256 * 1024 * 1024;
const MAX_LENGTH = 40;               // m

// A .Geometry file: 10 bytes, then a header of 88 bytes per part: number formats (4 bits per stream), dimensions - 1 (2 bits per
// stream), 14 stream sizes (0 = none), 8 bytes unknown to us, number of points, number of triangle corners. Then the zstd frames: the
// triangles of each part, and after them stream by stream, part by part.
const HEAD = 10, PART = 88, STREAMS = 14;
const POSITION = 0, UV0 = 4, BONE_INDEX = 13;
const half = (view, at) => view.getFloat16 ? view.getFloat16(at, true) : halfFloat(view.getUint16(at, true));
const NUMBER_FORMATS = [
  [4, (view, at) => view.getFloat32(at, true)],
  [2, half],
  [1, (view, at) => view.getUint8(at) / 255],
  [1, (view, at) => view.getInt8(at) / 127],
  [2, (view, at) => view.getUint16(at, true) / 65535],
  [2, (view, at) => view.getInt16(at, true) / 32767],
  [1, (view, at) => view.getUint8(at)],
  [1, (view, at) => view.getInt8(at)],
  [2, (view, at) => view.getUint16(at, true)],
  [2, (view, at) => view.getInt16(at, true)],
  [4, (view, at) => view.getUint32(at, true)],
  [4, (view, at) => view.getInt32(at, true)],
];

export function halfFloat(bits) {
  const [sign, exponent, fraction] = [bits & 0x8000 ? -1 : 1, bits >> 10 & 31, bits & 1023];
  if (exponent === 31) return fraction ? NaN : sign * Infinity;
  return sign * (exponent ? 2 ** (exponent - 15) * (1 + fraction / 1024) : 2 ** -14 * fraction / 1024);
}

/** Parts of a .Geometry file as stored: points, triangles, texture coordinates and bone of each point, the last two null if missing. */
export function readGeometry(data, name = '') {
  const broken = reason => { throw new UnreadableVehicle(texts.modelBroken(name, reason)); };
  let frames;
  try {
    frames = unpackFrames(data, MAX_FRAME);
  } catch {
    broken(texts.modelTooLarge);
  }
  const count = frames.findIndex(frame => (frame[0] & 0xF0) !== 0xE0);   // packed triangles start with 0xE.
  if (count < 1 || HEAD + PART * count > data.length) broken(texts.modelNoParts);
  const view = viewOf(data);
  const has = (part, stream) => view.getUint32(HEAD + PART * part + 12 + 4 * stream, true) !== 0;
  const order = [];
  for (let stream = 0; stream < STREAMS; stream++) for (let part = 0; part < count; part++) if (has(part, stream)) order.push(stream * count + part);

  return Array.from({ length: count }, (_, part) => {
    const head = HEAD + PART * part;
    const formats = view.getBigUint64(head, true);
    const dimensions = view.getUint32(head + 8, true);
    const [points, corners] = [view.getUint32(head + 76, true), view.getUint32(head + 80, true)];
    if (points > MAX_FRAME / 12 || corners > MAX_FRAME / 4) broken(texts.modelTooLarge);
    if (points === 0 || corners === 0 || corners % 3 !== 0) broken(texts.modelNoParts);

    const stream = (number, wanted) => {
      const at = order.indexOf(number * count + part);
      if (at < 0) return null;
      const format = Number(formats >> BigInt(4 * number) & 15n);
      const size = (dimensions >> 2 * number & 3) + 1;
      if (!NUMBER_FORMATS[format] || size < wanted || number === POSITION && format !== 0) broken(texts.modelFormat);
      const [bytes, get] = NUMBER_FORMATS[format];
      const stored = new Uint8Array(points * bytes * size);
      const frame = frames[count + at];
      if (!frame) broken(texts.modelUnpacking);
      try {
        MeshoptDecoder.decodeVertexBuffer(stored, points, bytes * size, frame);
      } catch {
        broken(texts.modelUnpacking);
      }
      const from = viewOf(stored);
      const out = new Float64Array(points * wanted);
      for (let i = 0; i < points; i++) for (let k = 0; k < wanted; k++) out[i * wanted + k] = get(from, (i * size + k) * bytes);
      return out;
    };

    const triangles = new Uint32Array(corners);
    try {
      MeshoptDecoder.decodeIndexBuffer(new Uint8Array(triangles.buffer), corners, 4, frames[part]);
    } catch {
      broken(texts.modelUnpacking);
    }
    if (triangles.some(corner => corner >= points)) broken(texts.modelTriangles);
    const position = stream(POSITION, 3) ?? broken(texts.modelFormat);
    if (!position.every(Number.isFinite)) broken(texts.modelNumbers);
    return { points: position, triangles, uv: stream(UV0, 2), bone: stream(BONE_INDEX, 1) };
  });
}

// Matrices: 16 numbers, row by row.

/** From a position, a quaternion x y z w and a scale. */
export function matrix([px, py, pz], [x, y, z, w], [sx, sy, sz] = [1, 1, 1]) {
  return [
    (1 - 2 * (y * y + z * z)) * sx, 2 * (x * y - z * w) * sy, 2 * (x * z + y * w) * sz, px,
    2 * (x * y + z * w) * sx, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z - x * w) * sz, py,
    2 * (x * z - y * w) * sx, 2 * (y * z + x * w) * sy, (1 - 2 * (x * x + y * y)) * sz, pz,
    0, 0, 0, 1];
}

const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => {
  const [row, column] = [i >> 2, i & 3];
  return a[row * 4] * b[column] + a[row * 4 + 1] * b[4 + column] + a[row * 4 + 2] * b[8 + column] + a[row * 4 + 3] * b[12 + column];
});

/** matrixOf: which matrix moves the point with this number. */
function move(points, matrixOf) {
  const out = new Float64Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const m = matrixOf(i / 3);
    const [x, y, z] = [points[i], points[i + 1], points[i + 2]];
    for (let row = 0; row < 3; row++) out[i + row] = m[row * 4] * x + m[row * 4 + 1] * y + m[row * 4 + 2] * z + m[row * 4 + 3];
  }
  return out;
}

const NUMBER = /-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?/g;

/** The numbers of a small object such as "m_Position": {"$type": 3, "x": 0, "y": 0, "z": 0}, in their order; null if it is not there. */
export function numbersOf(prefab, key, count) {
  const found = new RegExp(String.raw`"${key}":\s*\{((?:[^{}]|\{[^{}]*\})*)\}`).exec(prefab)?.[1];
  const values = found?.replace(/"\$(?:type|id)":\s*(?:"[^"]*"|\d+)|"\w+":/g, '').match(NUMBER)?.map(Number);
  return values?.length === count ? values : null;
}

/** Per bone of a render prefab the matrix that moves its stored points to their place at rest; null if the bones cannot be read. */
export function boneMatrices(prefab) {
  const at = prefab.indexOf('"m_Bones"');
  if (at < 0) return [];
  const bones = prefab.slice(at);
  const bind = [], parents = [], local = [];
  for (const bone of bones.split(/(?="bindPose":)/).slice(1)) {
    const values = new Map([...bone.split('}')[0].matchAll(/"m(\d\d)":\s*([-+.\deE]+)/g)].map(([, place, value]) => [place, Number(value)]));
    const pose = Array.from({ length: 16 }, (_, i) => values.get(`${i >> 2}${i & 3}`));
    const parent = /"parentId":\s*(-?\d+)/.exec(bone);
    if (!pose.every(Number.isFinite) || !parent) return null;
    bind.push(pose);
    parents.push(Number(parent[1]));
  }
  for (const bone of bones.split(/(?="name":)/).slice(1, bind.length + 1)) {
    const [position, rotation, scale] = [numbersOf(bone, 'position', 3), numbersOf(bone, 'rotation', 4), numbersOf(bone, 'scale', 3)];
    if (!position || !rotation || !scale) return null;
    local.push(matrix(position, rotation, scale));
  }
  if (local.length !== bind.length) return null;
  return local.map((own, i) => {
    let world = own;
    for (let parent = parents[i], steps = 0; parent >= 0 && parent < local.length && steps < local.length; parent = parents[parent], steps++) world = multiply(local[parent], world);
    return multiply(world, bind[i]);
  });
}

/** Content ids a prefab refers to. */
const references = prefab => [...prefab.matchAll(/:([0-9a-f]{32})"/g)].map(([, id]) => id);

/** Surfaces of a render prefab, one per part; null for those of the game. */
function surfacesOf(prefab, ids) {
  const at = prefab.indexOf('"m_SurfaceAssets"');
  const start = at < 0 ? -1 : prefab.indexOf('"$rcontent"', at);     // the type name before it has brackets of its own
  return start < 0 ? [] : references(prefab.slice(start, prefab.indexOf(']', start))).map(id => ids.get(id) ?? null);
}

/**
 * The models of a vehicle (data-model.md, Model). Some mods store a model lying down or shifted along the vehicle, and only the
 * bones of its render prefab put it right.
 * @param {import('./vehicle-package.js').PackageWithDependencies} source
 * @returns {Promise<{ parts: { points: Float64Array, triangles: Uint32Array, uv: Float64Array|null, surface: string|null, geometry: string }[], gameModels: string[][] }>}
 *   gameModels: for each mesh that is not in the package the ids by which the game may know it
 */
export async function readVehicleModel(source, prefab) {
  const [ids, vehicle] = await Promise.all([source.ids(), source.prefabOf(prefab)]);
  const parts = [], gameModels = [];
  const meshes = vehicle.indexOf('"m_Meshes"');
  for (const part of meshes < 0 ? [] : vehicle.slice(meshes).split(/(?="m_Mesh":)/).slice(1)) {
    const id = /^"m_Mesh":\s*\$fstrref:"\w+:([0-9a-f]+)"/.exec(part)?.[1];
    if (!id || Number(/"m_RequireState":\s*(\d+)/.exec(part)?.[1]) === LEFT_HAND_TRAFFIC) continue;
    if (!ids.has(id)) { gameModels.push([id]); continue; }
    const render = text(await source.read(ids.get(id)));
    const used = references(render);
    const geometry = used.map(one => ids.get(one)).find(name => name?.endsWith('.Geometry'));
    if (!geometry) { gameModels.push([id, ...used.filter(one => !ids.has(one))]); continue; }

    const broken = reason => { throw new UnreadableVehicle(texts.modelBroken(geometry, reason)); };
    const given = (key, count, otherwise) => part.includes(`"${key}":`) ? numbersOf(part, key, count) ?? broken(texts.modelPlace) : otherwise;
    const place = matrix(given('m_Position', 3, [0, 0, 0]), given('m_Rotation', 4, [0, 0, 0, 1]));
    const stored = readGeometry(await source.read(geometry), geometry);
    const bones = boneMatrices(render) ?? broken(texts.modelBones);
    const surfaces = surfacesOf(render, ids);
    const isMoved = bones.length > 0 && stored.every(({ bone }) => bone);
    stored.forEach(({ points, triangles, uv, bone }, i) => {
      const standing = isMoved ? move(points, point => bones[Math.min(bone[point], bones.length - 1)]) : points;
      parts.push({ points: move(standing, () => place), triangles, uv, surface: surfaces[Math.min(i, surfaces.length - 1)] ?? null, geometry });
    });
  }
  checkSize(parts, prefab);
  return { parts, gameModels };
}

function checkSize(parts, prefab) {
  const least = [Infinity, Infinity, Infinity], most = [-Infinity, -Infinity, -Infinity];
  for (const { points } of parts) for (let i = 0; i < points.length; i++) {
    if (points[i] < least[i % 3]) least[i % 3] = points[i];
    if (points[i] > most[i % 3]) most[i % 3] = points[i];
    if (!Number.isFinite(points[i])) throw new UnreadableVehicle(texts.modelBroken(prefab, texts.modelNumbers));
  }
  const size = Math.max(...most.map((value, axis) => value - least[axis]));
  if (parts.length > 0 && size >= MAX_LENGTH) throw new UnreadableVehicle(texts.modelBroken(prefab, texts.modelSize(Math.round(size))));
}
