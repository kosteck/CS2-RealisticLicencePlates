// The positions that count while the page is open: those of the mod, those of opened files, and what the player changes
// (data-model.md, What the page keeps while it is open).

import { checkPositions } from './position-checks.js';

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

export class PositionEntries {
  /** @param {object[]} curated  "vehicles" of the curated file */
  constructor(curated) {
    this.curated = curated;
    this.inMod = new Set(checkPositions(curated, null).entries.keys());
    this.kept = { file: new Map(), opened: new Map(), names: [] };
    this.#check();
  }

  /** Entries of the file to download, by prefab and in the form of the file: all opened and changed ones. */
  get file() { return this.kept.file; }

  /** Entries as they were in the opened files. */
  get opened() { return this.kept.opened; }

  /** Names of the opened files. */
  get names() { return this.kept.names; }

  #check() {
    this.checked = checkPositions(this.curated, [...this.file.values()]);
  }

  /** To go back to it later. */
  snapshot() {
    return { file: new Map(this.file), opened: new Map(this.opened), names: [...this.names] };
  }

  restore({ file, opened, names }) {
    this.kept = { file: new Map(file), opened: new Map(opened), names: [...names] };
    this.#check();
  }

  /** @param {[prefab: string, entry: object|null][]} changes  in the form of the file; null: the position of the mod counts again */
  set(...changes) {
    for (const [prefab, entry] of changes) if (entry) this.file.set(prefab, entry); else this.file.delete(prefab);
    this.#check();
  }

  /**
   * Takes over the entries of a file. An entry that is here already stays, so nothing the player did is lost.
   * @param {string} text
   * @returns {{ taken: number, stayed: string[], mistakes: object[] }}  mistakes: with prefab null, nothing was taken
   */
  open(name, text) {
    // The mod reads all files together, so "same as" may lead to an entry that is here already.
    const others = [...this.curated.filter(({ prefab }) => !this.file.has(prefab)), ...this.file.values()];
    const { mistakes, entries } = checkPositions(others, text);
    if (mistakes.some(({ prefab }) => prefab === null)) return { taken: 0, stayed: [], mistakes };
    const found = [...entries.values()].filter(entry => entry.isOwn);
    const stayed = [];
    for (const { prefab, raw } of found) {
      if (!this.opened.has(prefab)) this.opened.set(prefab, raw);
      if (this.file.has(prefab)) stayed.push(prefab); else this.file.set(prefab, raw);
    }
    this.names.push(name);
    this.#check();
    return { taken: found.length - stayed.length, stayed, mistakes };
  }

  /** @returns {{ places: { front?: object, rear?: object } | null, sameAs: string|null } | null}  places null: no plates; null: nothing set */
  positionOf(prefab) {
    const entry = this.checked.entries.get(prefab);
    return entry ? { places: this.checked.placesOf(prefab), sameAs: entry.sameAs } : null;
  }

  /** @returns {'noPlates' | 'changed' | 'inFile' | 'inMod' | 'nothing'} */
  stateOf(prefab) {
    const entry = this.checked.entries.get(prefab);
    if (!entry) return 'nothing';
    if (!this.checked.placesOf(prefab)) return 'noPlates';
    if (!entry.isOwn) return 'inMod';
    return same(this.file.get(prefab), this.opened.get(prefab)) ? 'inFile' : 'changed';
  }

  #leadsTo(from, to) {
    const { entries } = this.checked;
    for (let next = entries.get(from); next?.sameAs; next = entries.get(next.sameAs)) if (next.sameAs === to) return true;
    return false;
  }

  /** Vehicles that take their places from this one, props left out. */
  followersOf(prefab) {
    return [...this.checked.entries.values()].filter(entry => !entry.isRule && this.#leadsTo(entry.prefab, prefab)).map(entry => entry.prefab);
  }

  /** @returns {'free' | 'given' | 'inMod' | 'circle'}  whether another vehicle can take its places from this one, or does so already */
  canGive(prefab, other) {
    if (this.#leadsTo(prefab, other)) return 'circle';
    const entry = this.checked.entries.get(other);
    if (entry?.sameAs !== prefab) return 'free';
    return entry.isOwn ? 'given' : 'inMod';
  }
}
