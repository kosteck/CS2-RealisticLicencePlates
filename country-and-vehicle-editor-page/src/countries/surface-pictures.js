// Surface pictures (WE: mask maps). WE takes the file named like the background plus _MaskMap, if it has the same size in pixels.
// Without one it takes zeros: no ambient light and no smoothness (Entry in the atlas of WE, code read 2026-12-29). So every
// background gets a neutral one, like those of the built-in countries, until the author brings another.

import { fileFinder, inspectPicture } from './country-checks.js';
import { maskOf } from './editable-country.js';
import { texts } from '../texts-en.js';
import { crc32 } from '../zip-writer.js';

const NEUTRAL = [0, 255, 0, 255];     // no metal, full ambient light, no detail, full smoothness (scaled by the layout of the mod)
const isMask = path => /_MaskMap\.png$/i.test(path);

/** A PNG of one colour. */
export async function neutralSurfacePicture(width, height) {
  const row = new Uint8Array(1 + width * 4);                                    // starts with the filter, 0 for none
  for (let x = 0; x < width; x++) row.set(NEUTRAL, 1 + x * 4);
  const rows = new Uint8Array(row.length * height);
  for (let y = 0; y < height; y++) rows.set(row, y * row.length);
  const packed = await new Response(new Blob([rows]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer();
  const header = new Uint8Array(13);
  new DataView(header.buffer).setUint32(0, width);
  new DataView(header.buffer).setUint32(4, height);
  header.set([8, 6, 0, 0, 0], 8);                                               // 8 bits, RGBA
  const parts = [new Uint8Array([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]), chunk('IHDR', header), chunk('IDAT', new Uint8Array(packed)), chunk('IEND', new Uint8Array())];
  return new Uint8Array(await new Blob(parts).arrayBuffer());
}

function chunk(type, data) {
  const bytes = new Uint8Array(12 + data.length);
  const view = new DataView(bytes.buffer);
  view.setUint32(0, data.length);
  bytes.set(new TextEncoder().encode(type), 4);
  bytes.set(data, 8);
  view.setUint32(8 + data.length, crc32(bytes.subarray(4, 8 + data.length)));
  return bytes;
}

/** Whether a background can have a surface picture: its name must leave room for the ending, which WE knows only in small letters. */
export const canHaveSurface = background => maskOf(background) !== background && inspectName(maskOf(background));
const inspectName = path => new TextEncoder().encode(path.split('/').at(-1).replace(/\.png$/i, '')).length <= 29;

/** Makes the neutral surface picture of a background, in place of the one there may be. */
export async function makeSurface(country, background) {
  const { size } = inspectPicture(background, country.files.get(background));
  const path = maskOf(background);
  const old = fileFinder(country.files)(path);
  const picture = await neutralSurfacePicture(size.width, size.height);
  if (old !== undefined) country.files.delete(old);
  country.files.set(path, picture);
  country.madeSurfaces.add(path);
  country.useSurfaceOf(background);
}

/** @returns {Promise<string|null>} why the picture was not taken */
async function addPicture(country, { name, bytes }) {
  const file = name.replace(/\.png$/i, '.png');
  const { problems } = inspectPicture(file, bytes);
  if (problems.length > 0) return texts.doesNotFit(name, problems);
  if (!isMask(file) && !canHaveSurface(file)) return texts.doesNotFit(name, [texts.noRoomForMask]);
  const there = [...country.madeSurfaces].find(path => path.toLowerCase().endsWith('/' + file.toLowerCase()));
  if (there !== undefined) await replacePicture(country, there, bytes);         // the author's own comes in place of ours
  else if (!country.addFile('images', file, bytes)) return texts.nameExists(name);
  const path = `images/${file}`;
  if (!isMask(file) && fileFinder(country.files)(maskOf(path)) === undefined) await makeSurface(country, path);
  return null;
}

/** Surface pictures first, so that none is made for a background that brings its own. @returns {Promise<(string|null)[]>} */
export async function addPictures(country, files) {
  const results = [];
  for (const file of [...files.filter(f => isMask(f.name)), ...files.filter(f => !isMask(f.name))]) results.push(await addPicture(country, file));
  return results;
}

/** @returns {Promise<string|null>} why the picture was not taken */
export async function replacePicture(country, path, bytes, name = path) {
  const { problems } = inspectPicture(path, bytes);
  if (problems.length > 0) return texts.doesNotFit(name, problems);
  country.replaceFile(path, bytes);
  country.madeSurfaces.delete(path);
  if (country.madeSurfaces.has(maskOf(path))) await makeSurface(country, path);   // the size may be another one
  return null;
}

/** A surface picture made here goes with its background. */
export function removePicture(country, path) {
  country.files.delete(path);
  if (country.madeSurfaces.delete(maskOf(path))) country.files.delete(maskOf(path));
  country.madeSurfaces.delete(path);
}
