// The plates of one vehicle while the player places them (data-model.md, Place). Depth and tilt follow the body until the player
// fixes them. A place of the mod stays exactly as it is until something about it changes.

import { checkPlace, measurePlace, SIDES } from '../vehicle-models/plate-measuring.js';
import { RANGES } from './position-checks.js';

const DIGITS = { x: 3, y: 3, z: 3, tilt: 1, turn: 1 };
const SAME = { tilt: 0.06, depth: 0.0015 };        // degrees and m; less comes from rounding
const ADDED_HEIGHT = 0.5;            // m; where a plate appears that is added without a click
const fit = (field, value) => Number(Math.max(RANGES[field][0], Math.min(RANGES[field][1], value)).toFixed(DIGITS[field])) + 0;

export class EditablePosition {
  #places = {};                      // also a front plate that the kind hides

  /**
   * @param {Float64Array} body
   * @param {'car'|'trailer'|'motorcycle'} type
   * @param {{ places: object|null } | null} position  from PositionEntries
   * @param {object} [fixed]  that of an earlier one for the same vehicle
   */
  constructor(body, type, position, fixed = {}) {
    this.body = body;
    this.isNone = position !== null && position.places === null;
    this.kind = type === 'motorcycle' ? 'motorcycle' : 'standard';
    for (const side of Object.keys(SIDES)) {
      const place = position?.places?.[side];
      if (!place) continue;
      this.kind = place.kind;
      this.#places[side] = { ...place, ...this.#howPlaced(place), ...fixed[side] };
    }
  }

  /** A file does not say what was fixed by hand: that shows in the difference from the body. */
  #howPlaced(place) {
    const at = tilt => measurePlace(this.body, { side: place.side, kind: place.kind, x: place.x, y: place.y, turn: place.turn, tilt });
    const free = at();
    if (!free) return { spotX: place.x, bodyDepth: place.z, isDepthFixed: true, isTiltFixed: true };
    const isTiltFixed = Math.abs(free.tilt - place.tilt) > SAME.tilt;
    const measured = isTiltFixed ? at(place.tilt) ?? free : free;
    const isDepthFixed = Math.abs(measured.z - place.z) > SAME.depth;
    // A turned plate stands a little beside the spot it was measured from.
    return { spotX: isDepthFixed ? place.x : 2 * place.x - measured.x, bodyDepth: measured.z, isDepthFixed, isTiltFixed };
  }

  /** What the player fixed, by side. */
  get fixed() {
    return Object.fromEntries(Object.entries(this.#places).map(([side, { isDepthFixed, isTiltFixed }]) => [side, { isDepthFixed, isTiltFixed }]));
  }

  canHave(side) {
    return !(this.kind === 'motorcycle' && side === 'front');
  }

  /** null: no plate on this side */
  place(side) {
    return this.isNone || !this.canHave(side) ? null : this.#places[side] ?? null;
  }

  get hasPlates() {
    return Object.keys(SIDES).some(side => this.place(side));
  }

  /** @param {'standard'|'narrow'|'motorcycle'|'none'} kind */
  setKind(kind) {
    this.isNone = kind === 'none';
    if (this.isNone || kind === this.kind) return;
    this.kind = kind;
    for (const side of Object.keys(SIDES)) if (this.#places[side]) this.#follow(side);
  }

  /** @returns {boolean}  false: there is no body, or no plate on this side */
  placeAt(side, x, y) {
    if (!this.canHave(side)) return false;
    const [spotX, height] = [fit('x', x), fit('y', y)];
    const old = this.#places[side];
    const turn = old?.turn ?? 0;
    const measured = measurePlace(this.body, { side, kind: this.kind, x: spotX, y: height, turn });
    if (!measured) return false;
    this.isNone = false;
    // A new spot: what was fixed for the old one does not fit any more.
    this.#places[side] = { side, turn, y: height, spotX, isDepthFixed: false, isTiltFixed: false };
    this.#follow(side, measured);
    return true;
  }

  /** Without a click: in the middle, half a metre high, or where the body is. */
  add(side) {
    let [least, most] = [Infinity, -Infinity];
    for (let i = 1; i < this.body.length; i += 3) { least = Math.min(least, this.body[i]); most = Math.max(most, this.body[i]); }
    return [ADDED_HEIGHT, (least + most) / 2, least + (most - least) / 3].some(height => this.placeAt(side, 0, height));
  }

  remove(side) {
    delete this.#places[side];
  }

  /** @param {'x'|'y'|'z'|'tilt'|'turn'} field */
  set(side, field, value) {
    const place = this.place(side);
    if (!place || !Number.isFinite(value)) return;
    place[field] = fit(field, value);
    if (field === 'x') place.spotX = place.x;
    if (field === 'z') place.isDepthFixed = true;
    if (field === 'tilt') place.isTiltFixed = true;
    this.#follow(side);
  }

  /** @param {'isDepthFixed'|'isTiltFixed'} what */
  fix(side, what, isFixed) {
    const place = this.place(side);
    if (!place) return;
    place[what] = isFixed;
    if (!isFixed) this.#follow(side);
  }

  #follow(side, measured) {
    const place = this.#places[side];
    place.kind = this.kind;
    measured ??= measurePlace(this.body, { side, kind: this.kind, x: place.spotX, y: place.y, turn: place.turn, tilt: place.isTiltFixed ? place.tilt : undefined });
    if (!measured) return;           // no body here: depth and tilt stay, and the warning tells it
    place.bodyDepth = measured.z;
    place.x = fit('x', place.isDepthFixed ? place.spotX : measured.x);
    if (!place.isDepthFixed) place.z = fit('z', measured.z);
    if (!place.isTiltFixed) place.tilt = fit('tilt', measured.tilt);
  }

  warnings(side) {
    const place = this.place(side);
    return place ? checkPlace(this.body, place) : [];
  }
}
