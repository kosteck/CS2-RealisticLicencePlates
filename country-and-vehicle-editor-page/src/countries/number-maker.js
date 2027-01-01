// Makes the numbers of one country, version 1 of the algorithm. Same as NumberMaker.cs; the country comes from country-checks.js.

import { hashOf, roundHalfToEven, StableRandom } from './stable-random.js';

const MAX_TRIES = 100;
const SHARE_STEPS = 10000;

export const KINDS = ['standard', 'narrow', 'motorcycle'];

export const KIND_OF_SLOT = { Front: 'standard', Rear: 'standard', NarrowFront: 'narrow', NarrowRear: 'narrow', Motorcycle: 'motorcycle' };

const NOTHING = { whole: '', row1: '', row2: '', pattern: null };

export const allows = (pattern, code) => !pattern.codeLength || code !== null && pattern.codeLength.includes(code.length);

export const codeListOf = pattern => pattern.parts.find(part => part.code !== undefined)?.code;

export class NumberMaker {
  /**
   * @param {object} country  country.json with parts in every pattern
   * @param {Map<string, {entries: object[]}>} lists  code lists by their name
   * @param {RegExp[]} forbidden
   * @param {string} [homeRegion]  name of an entry; an unknown one is replaced by the country's default
   */
  constructor(country, lists, forbidden, homeRegion) {
    this.country = country;
    this.lists = lists;
    this.forbidden = forbidden;
    this.hashes = new Map();
    this.weights = new Map([...lists].map(([name, list]) => [name, list.entries.map(entry => entry.weight)]));
    const home = country.homeRegion;
    if (home) {
      const entries = lists.get(home.list).entries;
      this.home = entries.find(entry => entry.name === homeRegion) ?? entries.find(entry => entry.name === home.default);
      this.homeSteps = roundHalfToEven(home.share * SHARE_STEPS);
    }
  }

  /** @returns {{whole: string, row1: string, row2: string, pattern: object|null}} */
  make(seed, vehicle, kind) {
    const patterns = this.country.numbers[kind];
    if (!patterns) return NOTHING;
    const list = patterns.map(codeListOf).find(name => name !== undefined);
    let entry = null;
    let code = null;
    if (list !== undefined) {
      entry = this.lists.get(list).entries[this.series('entry:' + list, seed, vehicle).weighted(this.weights.get(list))];
      if (this.home && list === this.country.homeRegion.list && this.series('home', seed, vehicle).below(SHARE_STEPS) < this.homeSteps) entry = this.home;
      code = entry.codes[this.series('code:' + list, seed, vehicle).below(entry.codes.length)];
    }
    const fitting = patterns.filter(pattern => allows(pattern, code));
    const pattern = fitting[this.series('pattern', seed, vehicle).weighted(fitting.map(p => p.weight ?? 1))];
    return this.fillUntilAllowed(pattern, entry, code, this.series('characters', seed, vehicle)).number;
  }

  /** Can this pattern give a number that the country allows? */
  canGiveNumber(pattern, entry, code) {
    return this.fillUntilAllowed(pattern, entry, code, this.series('check', 0, code ?? '')).isAllowed;
  }

  series(purpose, seed, vehicle) {
    const key = `${this.country.code}|${vehicle}|${purpose}`;
    let hash = this.hashes.get(key);
    if (hash === undefined) this.hashes.set(key, hash = hashOf(key));
    return new StableRandom(hash, seed);
  }

  fillUntilAllowed(pattern, entry, code, random) {
    for (let i = 1; ; i++) {
      const number = this.fill(pattern, entry, code, random);
      const isAllowed = !this.forbidden.some(rule => rule.test(number.whole));
      if (isAllowed || i === MAX_TRIES) return { number, isAllowed };
    }
  }

  fill(pattern, entry, code, random) {
    let whole = '';
    let firstGap = -1;
    let rowBreak = -1;
    for (const part of pattern.parts) {
      if (part.text !== undefined) whole += part.text;
      else if (part.code !== undefined) {
        const text = part.value === undefined ? code : entry.values.get(part.value);
        if (text === undefined) throw new Error(`no column ${part.value}`);   // the mod fails here too
        whole += text;
      } else if (part.digits !== undefined) {
        const count = 10 ** part.digits;
        whole += String(part.allowZero ? random.below(count) : random.below(count - 1) + 1).padStart(part.digits, '0');
      } else if (part.from !== undefined) whole += part.from + random.below(part.to - part.from + 1);
      else if (part.letters !== undefined) {
        const set = part.set ?? this.country.letters;
        for (let i = 0; i < part.letters; i++) whole += set[random.below(set.length)];
      } else {
        if (part.rowBreak && rowBreak < 0) rowBreak = whole.length;
        if (firstGap < 0) firstGap = whole.length;
        whole += ' ';
      }
    }
    const split = rowBreak >= 0 ? rowBreak : firstGap;
    return split < 0 ? { whole, row1: whole, row2: '', pattern } : { whole, row1: whole.slice(0, split), row2: whole.slice(split + 1), pattern };
  }
}
