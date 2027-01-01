// Makes small packages of the game in memory, with a made-up vehicle: no part of a mod is in this repository (FR-030).
// Layout after research R3; written on its own, not with the code it tests.

import { deflateRawSync, zstdCompressSync } from 'node:zlib';
import { MeshoptEncoder } from 'meshoptimizer/encoder';
import { crc32 } from '../src/zip-writer.js';

await MeshoptEncoder.ready;

export const id = number => number.toString(16).padStart(32, '0');
const bytes = value => typeof value === 'string' ? new TextEncoder().encode(value) : new Uint8Array(value.buffer ?? value, value.byteOffset ?? 0, value.byteLength);
const u16 = (...values) => bytes(new Uint16Array(values));
const u32 = (...values) => bytes(new Uint32Array(values));
export const join = (...parts) => new Uint8Array(Buffer.concat(parts.map(bytes)));

const u64 = (...values) => bytes(new BigUint64Array(values.map(BigInt)));

/** @param {Record<string, string|Uint8Array>} files  isZip64: written as for large files, as many mods are */
export function makeZip(files, { isPacked = false, isZip64 = false } = {}) {
  const chunks = [], directory = [];
  let at = 0;
  for (const [path, content] of Object.entries(files)) {
    const [name, data] = [bytes(path), bytes(content)];
    const stored = isPacked ? deflateRawSync(data) : data;
    const fields = join(u16(20, 0x0800, isPacked ? 8 : 0, 0, 0), u32(crc32(data), stored.length, data.length), u16(name.length, 0));
    chunks.push(u32(0x04034B50), fields, name, stored);
    if (isZip64) {
      const numbers = join(u16(0x5455, 1), new Uint8Array(1), u16(1, 24), u64(data.length, stored.length, at));
      directory.push(u32(0x02014B50), u16(45, 45, 0x0800, isPacked ? 8 : 0, 0, 0), u32(crc32(data), 0xFFFFFFFF, 0xFFFFFFFF), u16(name.length, numbers.length, 0, 0, 0), u32(0, 0xFFFFFFFF), name, numbers);
    } else directory.push(u32(0x02014B50), u16(20), fields, u16(0, 0, 0), u32(0, at), name);
    at += 30 + name.length + stored.length;
  }
  const list = join(...directory);
  const count = Object.keys(files).length;
  if (isZip64) return new Blob([join(...chunks, list, u32(0x06064B50), u64(44), u16(45, 45), u32(0, 0), u64(count, count, list.length, at),
    u32(0x07064B50, 0), u64(at + list.length), u32(1), u32(0x06054B50), u16(0, 0, 0xFFFF, 0xFFFF), u32(0xFFFFFFFF, 0xFFFFFFFF), u16(0))]);
  return new Blob([join(...chunks, list, u32(0x06054B50), u16(0, 0, count, count), u32(list.length, at), u16(0))]);
}

/** A box as triangles. from, to: opposite corners in metres. */
export function box(from, to) {
  const points = Array.from({ length: 8 }, (_, i) => [0, 1, 2].map(axis => i >> axis & 1 ? to[axis] : from[axis]));
  return {
    points,
    triangles: [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5],
    uv: points.map(([x, , z]) => [x > 0 ? 1 : 0, z > 0 ? 0.5 : 0.25]),
    bones: points.map(() => 0),
  };
}

/** A .Geometry file. parts: as box() gives them; uv and bones may be missing. */
export function makeGeometry(parts) {
  const head = Buffer.alloc(10 + 88 * parts.length), triangles = [], streams = [];
  parts.forEach(({ points, triangles: corners, uv, bones }, part) => {
    const at = 10 + 88 * part;
    let formats = 0n, dimensions = 0;
    const add = (stream, format, size, data) => {
      const packed = MeshoptEncoder.encodeVertexBuffer(bytes(data), points.length, data.byteLength / points.length);
      formats |= BigInt(format) << BigInt(4 * stream);
      dimensions |= size - 1 << 2 * stream;
      head.writeUInt32LE(packed.length, at + 12 + 4 * stream);
      streams.push([stream, part, packed]);
    };
    add(0, 0, 3, new Float32Array(points.flat()));
    if (uv) add(4, 5, 2, new Int16Array(uv.flat().map(value => Math.round(value * 32767))));
    if (bones) add(13, 6, 4, new Uint8Array(bones.flatMap(bone => [bone, 0, 0, 0])));
    head.writeBigUInt64LE(formats, at);
    head.writeUInt32LE(dimensions, at + 8);
    head.writeUInt32LE(points.length, at + 76);
    head.writeUInt32LE(corners.length, at + 80);
    triangles.push(MeshoptEncoder.encodeIndexBuffer(bytes(new Uint32Array(corners)), corners.length, 4));
  });
  streams.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return join(head, ...[...triangles, ...streams.map(([, , packed]) => packed)].map(frame => zstdCompressSync(frame)));
}

const UPRIGHT = [0, 0, 0, 1];
const NO_CHANGE = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];     // row by row

/** bones: { position, rotation, scale, bindPose, parentId }, all but the position may be missing. */
export function makeRenderPrefab({ name = 'Testcar Mesh', geometry, surfaces = [], bones }) {
  const list = bones?.map(({ position, rotation = UPRIGHT, scale = [1, 1, 1], bindPose = NO_CHANGE, parentId = -1 }, i) => `{
    "$id": ${20 + i}, "$type": "13|Game.Prefabs.ProceduralAnimationProperties+BoneInfo, Game", "name": "Bone ${i}",
    "position": { "$type": "14|UnityEngine.Vector3, UnityEngine.CoreModule", ${position.join(', ')} },
    "rotation": { "$type": "15|UnityEngine.Quaternion, UnityEngine.CoreModule", ${rotation.join(', ')} },
    "scale": { "$type": 14, ${scale.join(', ')} },
    "bindPose": { "$type": "16|UnityEngine.Matrix4x4, UnityEngine.CoreModule", ${bindPose.map((value, k) => `"m${k >> 2}${k & 3}": ${value}`).join(', ')} },
    "parentId": ${parentId} }`);
  return `{ "$id": 0, "$type": "0|Game.Prefabs.RenderPrefab, Game", "name": "${name}",
    ${list ? `"m_Bones": { "$id": 15, "$type": "12|Game.Prefabs.ProceduralAnimationProperties+BoneInfo[], Game", "$rcontent": [${list.join(',')}] },` : ''}
    ${geometry ? `"m_GeometryAsset": $fstrref:"CID:${geometry}",` : ''}
    "m_SurfaceAssets": { "$id": 42, "$type": "31|Colossal.IO.AssetDatabase.AssetReference\`1[[Colossal.IO.AssetDatabase.SurfaceAsset, X]][], X",
      "$rcontent": [${surfaces.map(surface => `$fstrref:"CID:${surface}"`).join(', ')}] } }`;
}

/** meshes: { mesh, position, rotation, state }. */
export function makeVehiclePrefab({ name = 'Testcar', type = 'CarPrefab', meshes }) {
  const list = meshes.map(({ mesh, position = [0, 0, 0], rotation = UPRIGHT, state = 0 }) => `{ "$id": 21, "$type": "19|Game.Prefabs.ObjectMeshInfo, Game",
    "m_Mesh": $fstrref:"CID:${mesh}",
    "m_Position": { "$type": 9, "x": ${position[0]}, "y": ${position[1]}, "z": ${position[2]} },
    "m_Rotation": { "$type": 10, "value": { "$type": 11, "x": ${rotation[0]}, "y": ${rotation[1]}, "z": ${rotation[2]}, "w": ${rotation[3]} } },
    "m_RequireState": ${state} }`);
  return `{ "$id": 0, "$type": "0|Game.Prefabs.${type}, Game", "name": ${JSON.stringify(name).replace(/[^\x20-\x7E]/g, c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'))},
    "m_Meshes": { "$id": 20, "$type": "18|Game.Prefabs.ObjectMeshInfo[], Game", "$rcontent": [${list.join(',')}] }, "m_MaxSpeed": 160 }`;
}

export const HASHES = { base: new Uint8Array(16).fill(0x41), mask: new Uint8Array(16).fill(0x42), normal: new Uint8Array(16).fill(0x43) };

/** A .Surface file that names the textures by their hashes. */
export const makeSurface = (hashes = HASHES) => join(new Uint8Array(20), ...[['_ControlMask', new Uint8Array(16).fill(0x44)], ['_BaseColorMap', hashes.base], ['_MaskMap', hashes.mask], ['_NormalMap', hashes.normal]]
  .filter(([, hash]) => hash).flatMap(([name, hash]) => [[name.length], name, [0xFF], hash]).map(part => typeof part === 'string' ? part : new Uint8Array(part)));

const TILE = 512, SIDE = TILE + 16;

/** Tiles of all sizes, the largest first. Each stacked texture is filled with mark(size, tile, texture), so that a test can tell them apart. */
function makeTiles(width, height, stacked, mark) {
  const out = [];
  for (let m = 0; width >> m >= TILE && height >> m >= TILE; m++) {
    for (let i = 0; i < (width >> m) / TILE * ((height >> m) / TILE); i++) {
      const content = new Uint8Array(SIDE * SIDE * 5 / 4 * stacked);
      for (let slot = 0; slot < stacked; slot++) content.fill(mark(m, i, slot), SIDE * SIDE * 5 / 4 * slot, SIDE * SIDE * 5 / 4 * (slot + 1));
      const packed = zstdCompressSync(content);
      out.push(u32(0x7FFFFFFF, content.length, packed.length), packed);
    }
  }
  return out;
}

export const makeTexture = ({ hash = HASHES.base, width, height, mark }) => join(new Uint8Array(3), hash, new Uint8Array(2), u16(TILE, width, height), new Uint8Array(3), ...makeTiles(width, height, 1, mark));

/** Textures of one surface in one file: the first group has as many as hashes are given, the second one more, its own. */
export function makeStackedTextures({ hashes = [HASHES.base, HASHES.mask], width, height, mark }) {
  const head = Buffer.alloc(200);
  head.writeUInt16LE(TILE, 18);
  head.writeUInt32LE(width, 26);
  head.writeUInt32LE(height, 30);
  head.writeUInt32LE(hashes.length, 50);
  return join(head, ...hashes, ...makeTiles(width, height, hashes.length, mark));
}

/** Files of a whole package: one vehicle, one model, one surface. Everything can be replaced. */
export function makeVehicleFiles({ vehicle = {}, parts = [box([-1, 0, -2], [1, 1.5, 2])], render = {}, others = {} } = {}) {
  return {
    'Testcar.Prefab': makeVehiclePrefab({ meshes: [{ mesh: id(1) }], ...vehicle }),
    'Testcar Mesh.Prefab': makeRenderPrefab({ geometry: id(2), surfaces: [id(3)], ...render }),
    'Testcar Mesh.Prefab.cid': id(1),
    'Testcar.Geometry': makeGeometry(parts),
    'Testcar.Geometry.cid': id(2),
    'Testcar.Surface': makeSurface(),
    'Testcar.Surface.cid': id(3),
    ...others,
  };
}
