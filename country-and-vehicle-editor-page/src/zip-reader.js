// Reads a ZIP without a library; the browser unpacks the data itself (research R2 and R10 of specification 003).

import { texts } from './texts-en.js';

export class UnusableZip extends Error {}

const MAX_SIZE = 64 * 1024 * 1024;

/** @returns {Promise<Map<string, Uint8Array>>} files by path, folders left out */
export async function readZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const broken = () => { throw new UnusableZip(texts.zipBroken); };
  let end = bytes.length - 22;
  while (end >= 0 && end >= bytes.length - 22 - 0xFFFF && view.getUint32(end, true) !== 0x06054B50) end--;
  if (end < 0 || view.getUint32(end, true) !== 0x06054B50) broken();

  const files = new Map();
  let total = 0;
  try {
    let at = view.getUint32(end + 16, true);
    for (let i = 0, count = view.getUint16(end + 10, true); i < count; i++) {
      if (view.getUint32(at, true) !== 0x02014B50) broken();
      const flags = view.getUint16(at + 8, true);
      const method = view.getUint16(at + 10, true);
      const packed = view.getUint32(at + 20, true);
      const size = view.getUint32(at + 24, true);
      const [nameLength, extraLength, commentLength] = [28, 30, 32].map(o => view.getUint16(at + o, true));
      const local = view.getUint32(at + 42, true);
      // Old programs do not mark UTF-8; a name of plain letters is the same either way.
      const path = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nameLength)).replaceAll('\\', '/');
      at += 46 + nameLength + extraLength + commentLength;
      if (path.endsWith('/')) continue;
      if (path.startsWith('/') || path.includes(':') || path.split('/').includes('..')) throw new UnusableZip(texts.zipPath(path));
      if (flags & 1) throw new UnusableZip(texts.zipPassword);
      if ((total += size) > MAX_SIZE) throw new UnusableZip(texts.zipTooLarge);
      if (view.getUint32(local, true) !== 0x04034B50) broken();
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + packed);
      if (data.length !== packed || method !== 0 && method !== 8) broken();
      const content = method === 0 ? data.slice() : await unpack(data, size);
      if (content.length !== size) broken();
      files.set(path, content);
    }
  } catch (e) {
    if (e instanceof UnusableZip) throw e;
    broken();
  }
  return files;
}

/** For the method "deflate". Stops as soon as there is more than the ZIP said, so a prepared file cannot fill the memory. */
export async function unpack(data, size) {
  const reader = new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const content = new Uint8Array(size);
  let at = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) return content.subarray(0, at);
    if (at + value.length > size) { await reader.cancel(); throw new UnusableZip(texts.zipBroken); }
    content.set(value, at);
    at += value.length;
  }
}
