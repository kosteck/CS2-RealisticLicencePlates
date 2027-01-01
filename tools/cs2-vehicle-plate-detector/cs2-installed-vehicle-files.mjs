// Where the vehicles of the installed mods and of the game are on this computer. Only finds and opens files; what is in them, the
// modules of the page read (country-and-vehicle-editor-page/src/vehicle-models). Writes nothing into the folders of the game.

import { existsSync, fstatSync, openSync, readdirSync, readFileSync, readSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { SIDES } from '../../country-and-vehicle-editor-page/src/vehicle-models/plate-measuring.js';
import { readGeometry, readVehicleModel } from '../../country-and-vehicle-editor-page/src/vehicle-models/vehicle-model.js';
import { PackageWithDependencies, text, UnreadableVehicle, VehiclePackage } from '../../country-and-vehicle-editor-page/src/vehicle-models/vehicle-package.js';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const WORK = fileURLToPath(new URL('./work/', import.meta.url));
export const ROAD_VEHICLES = path.join(WORK, 'road-vehicles.csv');
export const DETECTED_PLATES = path.join(ROOT, 'vehicle-plate-positions/detected-vehicle-plates.csv');
export const MODS_CACHE = path.join(homedir(), 'AppData/LocalLow/Colossal Order/Cities Skylines II/.cache/Mods');
export const GAME = process.env.CS2_GAME_FOLDER ?? 'C:/Program Files (x86)/Steam/steamapps/common/Cities Skylines II';

const MODS = path.join(MODS_CACHE, 'pdx_mods');
const LAYOUT = '.wedefault.xml';     // of Write Everywhere
const TYPE = /"\$type":\s*"0\|Game\.Prefabs\.(CarPrefab|CarTrailerPrefab|MotorcyclePrefab|BicyclePrefab)\b/;
const ROLE = /\|Game\.Prefabs\.(PersonalCar|Taxi|PublicTransport|DeliveryTruck|PoliceCar|Ambulance|FireEngine|GarbageTruck|PostVan|MaintenanceVehicle|Hearse|CarTrailer|CargoTransport|WorkVehicle),/g;
// Vehicles of the game whose model has another name
const MODEL_OF_PREFAB = { EU_GarbageTruck01: 'GarbageTruck01', EU_Snowplow01: 'SnowPlow01', EU_SnowplowMirrored01: 'SnowPlowMirrored01' };

export const readJson = file => JSON.parse(readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));

/** As much of a Blob as the page's reader needs. Node's own one gives a wrong size for files over 4 GB (24.16.0), and there are such mods. */
function openFile(file) {
  const opened = openSync(file);
  const { size } = fstatSync(opened);
  return { size, slice: (from, to) => ({ async arrayBuffer() {
    const bytes = new Uint8Array(Math.max(0, Math.min(to, size) - from));
    for (let at = 0, read; at < bytes.length; at += read) if (!(read = readSync(opened, bytes, at, bytes.length - at, from + at))) throw new Error(`${file} ended too early`);
    return bytes.buffer;
  } }) };
}

/** Rows of a CSV file as objects. */
export function readCsv(file) {
  const rows = [[]];
  for (const [, quoted, plain, end] of readFileSync(file, 'utf8').matchAll(/(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r?\n|$)/g)) {
    rows.at(-1).push(quoted?.replaceAll('""', '"') ?? plain);
    if (end !== ',') rows.push([]);
  }
  const [head, ...all] = rows;
  return all.filter(row => row.length === head.length).map(row => Object.fromEntries(head.map((name, i) => [name, row[i]])));
}

export function writeCsv(file, columns, rows) {
  const field = value => /[",\r\n]/.test(value) ? `"${String(value).replaceAll('"', '""')}"` : value;
  writeFileSync(file, [columns, ...rows.map(row => columns.map(name => row[name]))].map(row => row.map(field).join(',') + '\n').join(''));
}

/** A body without what lies further out than this, such as a plough blade. */
export function bodyWithin(body, side, end) {
  const out = SIDES[side], kept = [];
  for (let i = 0; i < body.length; i += 9) if (Math.max(out * body[i + 2], out * body[i + 5], out * body[i + 8]) <= end) kept.push(...body.subarray(i, i + 9));
  return Float64Array.from(kept);
}

/** What an expensive question gave is kept as long as the program runs. */
const once = make => { let kept; return () => kept ??= make(); };

const newest = once(() => {
  const found = new Map();
  for (const name of existsSync(MODS) ? readdirSync(MODS) : []) {
    const [, id, version] = /^(\d+)_(\d+)$/.exec(name) ?? [];
    if (id && !(found.get(id)?.version > Number(version))) found.set(id, { folder: path.join(MODS, name), version: Number(version) });
  }
  return found;
});

/** Folder of the newest version of a mod, null if it is not on this computer. */
export const folderOfMod = id => newest().get(String(id))?.folder ?? null;

const filesOf = (folder, ending) => readdirSync(folder, { recursive: true }).filter(name => name.endsWith(ending)).sort().map(name => path.join(folder, name));

async function findMod(id) {
  const folder = folderOfMod(id);
  return folder && filesOf(folder, '.cok').map(openFile);
}

/**
 * The road vehicles of a mod, bicycles too, with everything they are used for in the game.
 * @returns {Promise<{ folder: string|null, vehicles: { prefab: string, type: string, roles: string[], package: string, hasOwnLayout: boolean }[], unreadable: { package: string, reason: string }[] }>}
 */
export async function listMod(id) {
  const folder = folderOfMod(id);
  const vehicles = [], unreadable = [];
  if (!folder) return { folder, vehicles, unreadable };
  const layouts = new Set(filesOf(folder, LAYOUT).map(file => path.basename(file).slice(0, -LAYOUT.length)));
  for (const file of filesOf(folder, '.cok')) {
    try {
      const opened = await VehiclePackage.open(openFile(file));
      for (const entry of opened.names('.Prefab').filter(name => !name.includes(' Mesh'))) {
        const type = TYPE.exec(text(await opened.read(entry, 400)))?.[1];
        if (!type) continue;
        const content = text(await opened.read(entry));
        const prefab = JSON.parse(/"name":\s*("(?:[^"\\]|\\.)*")/.exec(content)[1]);
        vehicles.push({ prefab, type, roles: [...new Set([...content.matchAll(ROLE)].map(([, role]) => role))].sort(), package: file, hasOwnLayout: layouts.has(prefab) });
      }
    } catch (e) {
      if (!(e instanceof UnreadableVehicle)) throw e;
      unreadable.push({ package: file, reason: e.message });
    }
  }
  return { folder, vehicles, unreadable };
}

// Vehicles of the game

const nameOfModel = entry => entry.split('/').at(-1).replace(/(_Geom|_LOD0| Mesh)?_[0-9a-f]{28,32}\.Geometry$/, '');

/** Name of a model: its file, the most detailed one, from all packages of the game. */
const modelsOfGame = once(async () => {
  const content = path.join(GAME, 'Cities2_Data/Content');
  const files = readdirSync(content, { recursive: true }).filter(name => /(^|[\\/])Blob[^\\/]*\.cok$/.test(name)).sort((a, b) => a.toLowerCase() < b.toLowerCase() ? -1 : 1);
  const found = new Map();
  for (const file of files) {
    const opened = await VehiclePackage.open(openFile(path.join(content, file)));
    for (const entry of opened.names('.Geometry')) if (!/_LOD[1-9]/.test(entry) && !found.has(nameOfModel(entry))) found.set(nameOfModel(entry), { opened, entry });
  }
  return found;
});

/** Id of a model of the game: its file name, for models that look like vehicles by their name. */
const namesOfGame = once(async () => {
  const opened = await VehiclePackage.open(openFile(path.join(GAME, 'Cities2_Data/Content/Game/Blob.cok')));
  const wanted = opened.names('.cid').filter(name => /Car|Truck|Bus|Van|Vehicle|Trailer|Taxi|Motor|Ambul|Police|Hearse|Snow|Garb|Tractor/.test(name));
  const found = new Map();
  for (let i = 0; i < wanted.length; i += 200) await Promise.all(wanted.slice(i, i + 200).map(async name => found.set(text(await opened.read(name)).trim(), name.slice(0, -4))));
  return found;
});

export async function nameOfGameModel(ids) {
  const names = await namesOfGame();
  return ids.map(id => names.get(id)).find(name => name?.endsWith('.Geometry')) ?? ids.map(id => names.get(id)).find(name => name) ?? null;
}

/**
 * The model of a vehicle as it stands in the game.
 * @param {string} prefab
 * @param {string|number} [mod]  Paradox Mods ID; without it a vehicle of the game
 * @returns {Promise<{ parts: object[], gameModels: string[][], source: PackageWithDependencies|null }>}  source: for the textures
 */
export async function openVehicle(prefab, mod) {
  if (mod === undefined || mod === null) {
    const found = (await modelsOfGame()).get(MODEL_OF_PREFAB[prefab] ?? prefab);
    if (!found) throw new UnreadableVehicle(`The game has no model for "${prefab}".`);
    return { parts: readGeometry(await found.opened.read(found.entry), found.entry).map(part => ({ ...part, surface: null })), gameModels: [], source: null };
  }
  const folder = folderOfMod(mod);
  if (!folder) throw new UnreadableVehicle(`Mod ${mod} is not on this computer.`);
  for (const file of filesOf(folder, '.cok')) {
    const blob = openFile(file);
    if (!(await (await VehiclePackage.open(blob)).vehicles()).some(one => one.prefab === prefab)) continue;
    const source = await PackageWithDependencies.open(blob, findMod);
    return { ...await readVehicleModel(source, prefab), source };
  }
  throw new UnreadableVehicle(`Mod ${mod} has no vehicle "${prefab}".`);
}
