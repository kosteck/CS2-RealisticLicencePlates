// Writes a ZIP without a library. Files are not packed further: a country is small, and nothing can go wrong that way (research R10).

const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
  for (let i = 0; i < 8; i++) n = n & 1 ? n >>> 1 ^ 0xEDB88320 : n >>> 1;
  return n;
});

export function crc32(bytes) {
  let crc = 0xFFFFFFFF;
  for (const byte of bytes) crc = CRC[(crc ^ byte) & 0xFF] ^ crc >>> 8;
  return ~crc >>> 0;
}

/**
 * @param {Map<string, Uint8Array>} files  by path, with / as separator
 * @param {Date} [time]  written as the time of all files
 */
export function writeZip(files, time = new Date()) {
  const date = Math.max(time.getFullYear() - 1980, 0) << 9 | time.getMonth() + 1 << 5 | time.getDate();
  const clock = time.getHours() << 11 | time.getMinutes() << 5 | time.getSeconds() >> 1;
  const chunks = [];
  const directory = [];
  let at = 0;
  const add = (target, ...parts) => { for (const part of parts) { target.push(part); if (target === chunks) at += part.length; } };
  for (const [path, bytes] of files) {
    const name = new TextEncoder().encode(path);
    // version 2.0, names in UTF-8, method "stored"; the same fields stand before the file and in the directory
    const fields = numbers([2, 20], [2, 0x0800], [2, 0], [2, clock], [2, date], [4, crc32(bytes)], [4, bytes.length], [4, bytes.length], [2, name.length], [2, 0]);
    add(directory, numbers([4, 0x02014B50], [2, 20]), fields, numbers([2, 0], [2, 0], [2, 0], [4, 0], [4, at]), name);
    add(chunks, numbers([4, 0x04034B50]), fields, name, bytes);
  }
  const start = at;
  add(chunks, ...directory);
  add(chunks, numbers([4, 0x06054B50], [2, 0], [2, 0], [2, files.size], [2, files.size], [4, at - start], [4, start], [2, 0]));
  const zip = new Uint8Array(at);
  let to = 0;
  for (const chunk of chunks) { zip.set(chunk, to); to += chunk.length; }
  return zip;
}

function numbers(...given) {
  const view = new DataView(new ArrayBuffer(given.reduce((sum, [size]) => sum + size, 0)));
  let at = 0;
  for (const [size, value] of given) {
    if (size === 2) view.setUint16(at, value, true); else view.setUint32(at, value, true);
    at += size;
  }
  return new Uint8Array(view.buffer);
}
