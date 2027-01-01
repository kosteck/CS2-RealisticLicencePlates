// Finds the road vehicles of the installed mods (research R4; data-model.md, Mod and Vehicle). Folders are those of the browser
// (FileSystemDirectoryHandle) or anything that behaves like them. Nothing is written.

import { UnreadableVehicle, VehiclePackage } from './vehicle-package.js';

const WAY = ['.cache', 'Mods', 'pdx_mods'];
const LIST = 'pdx_mods_cache.json';
const ROAD = new Set(['PersonalCar', 'CarTractor', 'CarTrailer', 'DeliveryTruck', 'PostVan', 'PoliceCar', 'FireEngine', 'Ambulance', 'GarbageTruck', 'Hearse',
  'MaintenanceVehicle', 'PublicTransportBus', 'PublicTransportTaxi']);
const AT_ONCE = 6;

const tryTo = async action => { try { return await action(); } catch { return null; } };

/** The folder of the mods and the game's list of them, from any folder on the way there; null if this is another folder. */
export async function findModsFolder(chosen) {
  let folder = chosen;
  let list = null;
  for (const step of [...WAY, null]) {
    list ??= await tryTo(async () => (await (await folder.getFileHandle(LIST)).getFile()).text());
    if (step) folder = await tryTo(() => folder.getDirectoryHandle(step)) ?? folder;
  }
  const mods = await newestMods(folder);
  return mods.size > 0 ? { mods, known: readList(list) } : null;
}

/** Mods by id, only their newest version. */
async function newestMods(folder) {
  const mods = new Map();
  for await (const entry of folder.values()) {
    const [, id, version] = entry.kind === 'directory' ? /^(\d+)_(\d+)$/.exec(entry.name) ?? [] : [];
    if (id && !(mods.get(id)?.version > Number(version))) mods.set(id, { id, version: Number(version), folder: entry });
  }
  return mods;
}

/** Name, author and tags of each mod; null if there is no list that can be read. */
function readList(text) {
  try {
    return new Map(JSON.parse(text.replace(/^\uFEFF/, '')).items.map(({ id, displayName, author, tags }) => [String(id), { name: String(displayName ?? ''), author: String(author ?? ''), tags: (tags ?? []).map(tag => tag.id) }]));
  } catch {
    return null;
  }
}

/** Packages of a mod, also those in folders inside it. */
export async function packagesOf(folder) {
  const files = [];
  for await (const entry of folder.values()) {
    if (entry.kind === 'file' && entry.name.endsWith('.cok')) files.push(await entry.getFile());
    else if (entry.kind === 'directory' && !entry.name.startsWith('.')) files.push(...await packagesOf(entry));
  }
  return files;
}

const thumbnailOf = folder => tryTo(async () => (await (await folder.getDirectoryHandle('.metadata')).getFileHandle('thumbnail.png')).getFile());

/** The road vehicles of one mod, and what could not be read. */
export async function readMod({ id, folder }, known) {
  const vehicles = [], unreadable = [];
  const files = await tryTo(() => packagesOf(folder)) ?? [];
  for (const file of files) {
    try {
      for (const { prefab, type } of await (await VehiclePackage.open(file)).vehicles()) vehicles.push({ prefab, type, modId: id, modName: known?.get(id)?.name || null, modAuthor: known?.get(id)?.author || null, file });
    } catch (e) {
      if (!(e instanceof UnreadableVehicle) && !(e instanceof DOMException)) throw e;
      unreadable.push({ modId: id, name: file.name, reason: e.message });
    }
  }
  if (vehicles.length > 0) {
    const thumbnail = await thumbnailOf(folder);
    for (const vehicle of vehicles) vehicle.thumbnail = thumbnail;
  }
  return { vehicles, unreadable };
}

/**
 * @param {{ mods: Map, known: Map|null }} found  from findModsFolder
 * @param {{ onProgress?: (done: number, all: number) => void, signal?: AbortSignal }} [options]  stopping gives what was found so far
 * @returns {Promise<{ vehicles: object[], unreadable: object[], opened: number, notOpened: number, isStopped: boolean }>}
 *   notOpened: mods left out because the game's tags name no road vehicle
 */
export async function listVehicles({ mods, known }, { onProgress = () => {}, signal } = {}) {
  const wanted = [...mods.values()].filter(({ id }) => {
    const tags = known?.get(id)?.tags;
    return !tags?.length || tags.some(tag => ROAD.has(tag));
  });
  const vehicles = [], unreadable = [];
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (next < wanted.length && !signal?.aborted) {
      const found = await readMod(wanted[next++], known);
      vehicles.push(...found.vehicles);
      unreadable.push(...found.unreadable);
      onProgress(++done, wanted.length);
    }
  }));
  return { vehicles: sortVehicles(vehicles), unreadable, opened: done, notOpened: mods.size - wanted.length, isStopped: done < wanted.length };
}

const titleOf = ({ modName, prefab }) => modName ?? prefab;

export function sortVehicles(vehicles) {
  const order = new Intl.Collator('en', { numeric: true, ignorePunctuation: true });
  return vehicles.sort((a, b) => order.compare(titleOf(a), titleOf(b)) || order.compare(a.prefab, b.prefab) || a.modId - b.modId);
}
