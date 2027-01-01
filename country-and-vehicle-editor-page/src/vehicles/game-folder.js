// The game's folder and single packages, as the browser gives them. Only read, never changed (FR-003).

import { VehiclePackage } from '../vehicle-models/vehicle-package.js';
import { findModsFolder, listVehicles, packagesOf, readMod } from '../vehicle-models/vehicle-list.js';
import { texts } from '../texts-en.js';

export const GAME_FOLDER = '%USERPROFILE%\\AppData\\LocalLow\\Colossal Order\\Cities Skylines II';

export const canOpenFolders = () => typeof window.showDirectoryPicker === 'function';

/** null if the player closed the window. */
export async function chooseFolder() {
  try {
    return await window.showDirectoryPicker({ id: 'cs2-mods', mode: 'read' });
  } catch (e) {
    if (e.name === 'AbortError') return null;
    throw e;
  }
}

export class GameFolder {
  static async open(folder) {
    const found = await findModsFolder(folder);
    if (!found) throw new Error(texts.wrongFolder(folder.name));
    const opened = new GameFolder();
    opened.found = found;
    return opened;
  }

  get hasList() {
    return this.found.known !== null;
  }

  list(options) {
    return listVehicles(this.found, options);
  }

  /** One mod by its ID, whatever its tags say; null if it is not there. */
  async readMod(id) {
    const mod = this.found.mods.get(id);
    return mod ? readMod(mod, this.found.known) : null;
  }

  async packagesOf(id) {
    const mod = this.found.mods.get(id);
    return mod ? packagesOf(mod.folder) : null;
  }
}

/** Vehicles of a package the player chose by itself. */
export async function readSinglePackage(file) {
  return (await (await VehiclePackage.open(file)).vehicles()).map(({ prefab, type }) => ({ prefab, type, modId: null, modName: null, modAuthor: null, thumbnail: null, file }));
}

/** Packages of the mods a package depends on, by their ID; without the folder there are none. */
export async function dependenciesOf(file, folder) {
  const ids = folder ? await (await VehiclePackage.open(file)).dependencies() : [];
  return new Map(await Promise.all(ids.map(async id => [id, await folder.packagesOf(id)])));
}
