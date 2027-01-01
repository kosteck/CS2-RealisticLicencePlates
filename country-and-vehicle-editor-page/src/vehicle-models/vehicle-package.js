// Reads packages of the game (.cok, a ZIP) without unpacking them as a whole: some have more than 100 MB. Works in the browser and
// in Node.js, on a File or Blob. Format: research R3.

import { texts } from '../texts-en.js';
import { unpack } from '../zip-reader.js';

/** The message says what is wrong, for the player. */
export class UnreadableVehicle extends Error {}

const MAX_ENTRY = 512 * 1024 * 1024;
const PREFAB_START = 1500;           // bytes, enough for type and name
const TYPES = { CarPrefab: 'car', CarTrailerPrefab: 'trailer', MotorcyclePrefab: 'motorcycle' };

export const text = bytes => new TextDecoder().decode(bytes);        // leaves out a byte order mark
export const viewOf = bytes => new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

const typeOf = prefab => TYPES[/\|Game\.Prefabs\.(CarPrefab|CarTrailerPrefab|MotorcyclePrefab)\b/.exec(prefab.slice(0, 300))?.[1]];

/** Letters such as "Š" are written as escapes. */
function nameOf(prefab) {
  const found = /"name":\s*("(?:[^"\\]|\\.)*")/.exec(prefab)?.[1];
  try {
    return found ? JSON.parse(found) : null;
  } catch {
    return null;
  }
}

// Many packages use the extension of ZIP for large files, also small ones: a number that is all ones is then written elsewhere with 8 bytes.
const IN_ZIP64 = 0xFFFFFFFF;
const long = (view, at) => Number(view.getBigUint64(at, true));

/** Where the numbers of 8 bytes of an entry start; null if they are not there. */
function zip64Field(view, start, length, count) {
  for (let p = start; p + 4 <= start + length; p += 4 + view.getUint16(p + 2, true)) {
    if (view.getUint16(p, true) !== 1) continue;
    const size = view.getUint16(p + 2, true);
    return size >= 8 * count && p + 4 + size <= start + length ? p + 4 : null;
  }
  return null;
}

/** One .cok file. */
export class VehiclePackage {
  /** @param {Blob} blob */
  static async open(blob) {
    const opened = new VehiclePackage();
    opened.blob = blob;
    opened.entries = await opened.#directory();
    return opened;
  }

  async #part(from, to) {
    return new Uint8Array(await this.blob.slice(from, to).arrayBuffer());
  }

  async #directory() {
    const broken = () => { throw new UnreadableVehicle(texts.packageBroken); };
    const tail = await this.#part(Math.max(0, this.blob.size - 22 - 0xFFFF), this.blob.size);
    const end = viewOf(tail);
    let at = tail.length - 22;
    while (at >= 0 && end.getUint32(at, true) !== 0x06054B50) at--;
    if (at < 0) broken();
    let [count, size, start] = [end.getUint16(at + 10, true), end.getUint32(at + 12, true), end.getUint32(at + 16, true)];
    if (count === 0xFFFF || size === IN_ZIP64 || start === IN_ZIP64) {
      if (at < 20 || end.getUint32(at - 20, true) !== 0x07064B50) broken();
      const large = viewOf(await this.#part(long(end, at - 12), long(end, at - 12) + 56));
      if (large.byteLength < 56 || large.getUint32(0, true) !== 0x06064B50) broken();
      [count, size, start] = [32, 40, 48].map(o => long(large, o));
    }
    if (start + size > this.blob.size) broken();
    const bytes = await this.#part(start, start + size);
    const view = viewOf(bytes);
    const entries = new Map();
    for (let i = 0, p = 0; i < count; i++) {
      if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014B50) broken();
      const [nameLength, extraLength, commentLength] = [28, 30, 32].map(o => view.getUint16(p + o, true));
      const next = p + 46 + nameLength + extraLength + commentLength;
      if (next > bytes.length) broken();
      const numbers = { size: view.getUint32(p + 24, true), packed: view.getUint32(p + 20, true), at: view.getUint32(p + 42, true) };
      const inZip64 = Object.keys(numbers).filter(name => numbers[name] === IN_ZIP64);
      if (inZip64.length > 0) {
        const from = zip64Field(view, p + 46 + nameLength, extraLength, inZip64.length) ?? broken();
        inZip64.forEach((name, k) => { numbers[name] = long(view, from + 8 * k); });
      }
      entries.set(text(bytes.subarray(p + 46, p + 46 + nameLength)), { flags: view.getUint16(p + 8, true), method: view.getUint16(p + 10, true), ...numbers });
      p = next;
    }
    return entries;
  }

  /** @param {number} [limit]  only that many bytes from the start */
  async read(name, limit = Infinity) {
    const entry = this.entries.get(name);
    if (!entry) throw new UnreadableVehicle(texts.packageNoFile(name));
    const broken = () => { throw new UnreadableVehicle(texts.packageBroken); };
    if (entry.size > MAX_ENTRY) throw new UnreadableVehicle(texts.packageTooLarge(name));
    if (entry.flags & 1 || entry.method !== 0 && entry.method !== 8) broken();
    const head = await this.#part(entry.at, entry.at + 30);
    if (head.length < 30 || viewOf(head).getUint32(0, true) !== 0x04034B50) broken();
    const start = entry.at + 30 + viewOf(head).getUint16(26, true) + viewOf(head).getUint16(28, true);
    const wanted = entry.method === 0 ? Math.min(limit, entry.packed) : entry.packed;
    const data = await this.#part(start, start + wanted);
    if (data.length !== wanted) broken();
    if (entry.method === 0) return data;
    let content;
    try {
      content = await unpack(data, entry.size);
    } catch {
      broken();
    }
    if (content.length !== entry.size) broken();
    return content.subarray(0, Math.min(limit, content.length));
  }

  names(ending) {
    return [...this.entries.keys()].filter(name => name.endsWith(ending));
  }

  /** The road vehicles in it, from the start of each prefab only: { prefab, type, entry }. */
  async vehicles() {
    const found = await Promise.all(this.names('.Prefab').map(async entry => {
      const start = text(await this.read(entry, PREFAB_START));
      const type = typeOf(start);
      if (!type) return null;
      const prefab = nameOf(start) ?? nameOf(text(await this.read(entry)));
      if (!prefab) throw new UnreadableVehicle(texts.vehicleNoName(entry));
      return { prefab, type, entry };
    }));
    return found.filter(vehicle => vehicle);
  }

  /** Paradox Mods IDs of the mods whose models this one may use. */
  async dependencies() {
    if (!this.entries.has('package.deps')) return [];
    try {
      return (JSON.parse(text(await this.read('package.deps'))).modDependencies ?? []).map(String);
    } catch {
      return [];                     // models of others then count as unknown, which the vehicle says itself
    }
  }
}

/** A package together with those of the mods it depends on. If a name is there twice, the first package counts. */
export class PackageWithDependencies {
  /**
   * @param {Blob} blob
   * @param {(id: string) => Promise<Blob[] | null>} [findMod]  the packages of the newest version of another mod, null if it is not there
   */
  static async open(blob, findMod = async () => null) {
    const opened = new PackageWithDependencies();
    const own = await VehiclePackage.open(blob);
    opened.packages = [own];
    opened.missingMods = [];
    for (const id of await own.dependencies()) {
      const files = await findMod(id);
      if (!files) { opened.missingMods.push(id); continue; }
      for (const file of files) {
        try {
          opened.packages.push(await VehiclePackage.open(file));
        } catch {
          opened.missingMods.push(id);
        }
      }
    }
    opened.owner = new Map();
    for (const one of opened.packages) for (const name of one.entries.keys()) if (!opened.owner.has(name)) opened.owner.set(name, one);
    return opened;
  }

  async read(name, limit) {
    const owner = this.owner.get(name);
    if (!owner) throw new UnreadableVehicle(texts.packageNoFile(name));
    return owner.read(name, limit);
  }

  names(ending) {
    return [...this.owner.keys()].filter(name => name.endsWith(ending));
  }

  vehicles() {
    return this.packages[0].vehicles();
  }

  /** Name of a file by its content id, as prefabs refer to it. */
  ids() {
    return this.#ids ??= Promise.all(this.names('.cid').map(async name => [text(await this.read(name)).trim(), name.slice(0, -4)])).then(pairs => new Map(pairs));
  }

  #ids;

  /** The whole prefab of a vehicle as text. */
  async prefabOf(prefab) {
    const vehicle = (await this.vehicles()).find(one => one.prefab === prefab);
    if (!vehicle) throw new UnreadableVehicle(texts.vehicleUnknown(prefab));
    return text(await this.packages[0].read(vehicle.entry));
  }
}
