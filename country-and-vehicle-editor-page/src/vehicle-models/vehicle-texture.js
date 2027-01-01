// Reads the colour texture of a surface as packed tiles (BC7), which the graphics card or a tool unpacks
// (research R3; data-model.md, Texture).

import { texts } from '../texts-en.js';
import { viewOf } from './vehicle-package.js';
import { DamagedFrame, unpackFrame } from './zstd-frames.js';

const SIZE = 1024;                   // px; the smallest stored size with a side of at least this
export const BORDER = 8;             // px around every tile
const TILE_MARKER = 0x7FFFFFFF, ZSTD = 0xFD2FB528;
const GROUPS = [[26, 50], [66, 90]]; // .VTSurface: places of (width, height) and of the number of textures, for both groups of tiles
const MAX_TILE = 4096, MAX_STACKED = 16;

/** One character per byte, so that names and hashes can be searched together. */
function byteText(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 32768) out += String.fromCharCode(...bytes.subarray(i, i + 32768));
  return out;
}

const bareName = path => path.split('/').at(-1).replace(/\.Surface$/, '');

/**
 * @param {import('./vehicle-package.js').PackageWithDependencies} source
 * @param {string} surface  .Surface file
 * @returns {Promise<{ texture: null | { width: number, height: number, tile: number, side: number, columns: number, rows: number, blocks: Uint8Array[] }, note: string|null }>}
 *   blocks: the tiles row by row, each side x side pixels in BC7, side = tile + 2 x BORDER. Without a texture the note says why.
 */
export async function readBaseColour(source, surface) {
  try {
    const texture = await findBaseColour(source, surface);
    return { texture, note: texture ? null : texts.textureNotOwn(bareName(surface)) };
  } catch (e) {
    return { texture: null, note: texts.textureBroken(bareName(surface), e instanceof RangeError || e instanceof DamagedFrame ? texts.modelUnpacking : e.message) };
  }
}

async function findBaseColour(source, surface) {
  const data = byteText(await source.read(surface));
  const hash = /_BaseColorMap\xFF([\s\S]{16})/.exec(data)?.[1];
  if (!hash) return null;

  const single = (await textureFiles(source)).get(hash);
  if (single) {
    const texture = await source.read(single);
    const [tile, width, height] = [21, 23, 25].map(at => viewOf(texture).getUint16(at, true));
    return readTiles(texture, { width, height, tile, slot: 0, stacked: 1 });
  }

  // Textures used by one surface only are stacked in a file of their own.
  const name = `StreamingData~/VT/${bareName(surface)}.VTSurface`;
  if (!source.owner.has(name)) return null;
  const texture = await source.read(name);
  const view = viewOf(texture);
  const head = byteText(texture.subarray(0, 2000));
  const used = new Set([...data.matchAll(/[\x03-\x40]_[A-Za-z0-9]+\xFF([\s\S]{16})/g)].map(([, one]) => one));
  const order = [...used].filter(one => head.includes(one)).sort((a, b) => head.indexOf(a) - head.indexOf(b));
  let slot = order.indexOf(hash);
  if (slot < 0) return null;
  const counts = GROUPS.map(([, at]) => view.getUint32(at, true));
  const group = slot < counts[0] ? 0 : 1;
  if (group === 1) slot -= counts[0];
  if (slot >= counts[group] || counts[group] > MAX_STACKED) throw new Error(texts.textureOrder);
  const [at] = GROUPS[group];
  return readTiles(texture, { width: view.getUint32(at, true), height: view.getUint32(at + 4, true), tile: view.getUint16(18, true), slot, stacked: counts[group] });
}

/** Files with one texture by its hash; only their first bytes are read, once per package. */
const filesOf = new WeakMap();
function textureFiles(source) {
  if (!filesOf.has(source)) filesOf.set(source, Promise.all(source.names('.VTTexture').map(async name => [byteText((await source.read(name, 19)).subarray(3)), name])).then(pairs => new Map(pairs)));
  return filesOf.get(source);
}

/** Every tile is followed by its half-size version; the sizes of a texture come one after another, the largest first. */
function readTiles(data, { width, height, tile, slot, stacked }) {
  if (tile > MAX_TILE) throw new Error(texts.textureTiles);
  const levels = [];
  for (let m = 0; tile && m < 16 && width >> m >= tile && height >> m >= tile; m++) levels.push([width >> m, height >> m]);
  if (levels.length === 0) throw new Error(texts.textureSmall(width, height));
  const level = Math.max(0, levels.findLastIndex(size => Math.max(...size) >= SIZE));
  const [columns, rows] = levels[level].map(size => Math.floor(size / tile));
  const skip = levels.slice(0, level).reduce((sum, [w, h]) => sum + Math.floor(w / tile) * Math.floor(h / tile), 0);

  const side = tile + 2 * BORDER;
  const stored = side * side * 5 / 4;
  const view = viewOf(data);
  const found = [];
  for (let p = data.indexOf(0xFF); p >= 0 && p + 16 <= data.length && found.length < skip + columns * rows; p = data.indexOf(0xFF, p)) {
    const packed = view.getInt32(p + 8, true);
    if (view.getUint32(p, true) !== TILE_MARKER || view.getUint32(p + 12, true) !== ZSTD || packed <= 0 || packed > data.length - p) { p++; continue; }
    if (view.getInt32(p + 4, true) === stored * stacked) found.push(data.subarray(p + 12, p + 12 + packed));
    p += 12 + packed;
  }
  if (found.length < skip + columns * rows) throw new Error(texts.textureTiles);
  const blocks = found.slice(skip).map(one => {
    const content = unpackFrame(one, stored * stacked);
    if (content.length !== stored * stacked) throw new Error(texts.textureTiles);
    return content.slice(slot * stored, slot * stored + side * side);
  });
  return { width: columns * tile, height: rows * tile, tile, side, columns, rows, blocks };
}
