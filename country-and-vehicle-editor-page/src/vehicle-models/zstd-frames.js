// Finds and unpacks the zstd frames in a file of the game. Their lengths are not written anywhere else, so they are read from the
// frames themselves (RFC 8878).

import { decompress } from 'fzstd';

const MAGIC = 0xFD2FB528;

export class DamagedFrame extends Error {}

/** End of the frame that starts at this place, and the size it says it has; null if none starts there. */
export function measureFrame(data, at) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
  if (at + 6 > data.length || view.getUint32(at, true) !== MAGIC) return null;
  const descriptor = data[at + 4];
  if (descriptor & 8) return null;                                    // reserved
  const isSingle = (descriptor & 32) !== 0;
  let p = at + 5 + (isSingle ? 0 : 1) + [0, 1, 2, 4][descriptor & 3];
  const bytes = [isSingle ? 1 : 0, 2, 4, 8][descriptor >> 6];
  if (p + bytes > data.length) return null;
  let size = null;
  if (bytes === 1) size = data[p];
  else if (bytes === 2) size = view.getUint16(p, true) + 256;
  else if (bytes === 4) size = view.getUint32(p, true);
  else if (bytes === 8) size = Number(view.getBigUint64(p, true));
  p += bytes;
  for (let isLast = false; !isLast;) {
    if (p + 3 > data.length) return null;
    const block = data[p] | data[p + 1] << 8 | data[p + 2] << 16;
    const type = block >> 1 & 3;
    if (type === 3) return null;                                      // reserved
    isLast = (block & 1) === 1;
    p += 3 + (type === 1 ? 1 : block >> 3);
  }
  p += descriptor & 4 ? 4 : 0;
  return p <= data.length ? { end: p, size } : null;
}

/** @param {number} maxSize  a frame that says it is larger is refused, so that a prepared file cannot fill the memory */
export function unpackFrame(data, maxSize) {
  const frame = measureFrame(data, 0);
  if (!frame || frame.size === null || frame.size > maxSize) throw new DamagedFrame();
  const content = new Uint8Array(frame.size);
  let result;
  try {
    result = decompress(data.subarray(0, frame.end), content);
  } catch {
    throw new DamagedFrame();
  }
  if (result.length !== frame.size) throw new DamagedFrame();
  return content;
}

/** All frames of a file in their order, unpacked. The first four bytes of a frame can also turn up inside other data. */
export function unpackFrames(data, maxSize) {
  const frames = [];
  for (let at = data.indexOf(0x28); at >= 0; at = data.indexOf(0x28, at)) {
    const frame = measureFrame(data, at);
    if (!frame) { at++; continue; }
    if (frame.size > maxSize) throw new DamagedFrame();
    try {
      frames.push(unpackFrame(data.subarray(at, frame.end), maxSize));
      at = frame.end;
    } catch {
      at++;
    }
  }
  return frames;
}
