// Fields for the plates of one vehicle: kind, and for each side place, depth, tilt and turn as slider and number (FR-015, FR-016).
// The fields stay the same while a slider is drawn; only their values change.

import { button, make } from '../countries/form-fields.js';
import { icon } from '../icons.js';
import { readNumberField } from '../countries/editable-country.js';
import { texts } from '../texts-en.js';
import { SIDES } from '../vehicle-models/plate-measuring.js';
import { RANGES } from './position-checks.js';

const KINDS = ['standard', 'narrow', 'motorcycle', 'none'];
const FIELDS = {                     // step of the slider, and of the number shown
  y: { step: 0.005, digits: 3, unit: 'm' }, x: { step: 0.005, digits: 3, unit: 'm' }, z: { step: 0.001, digits: 3, unit: 'm', fixed: 'isDepthFixed' },
  tilt: { step: 0.5, digits: 1, unit: '°', fixed: 'isTiltFixed' }, turn: { step: 0.5, digits: 1, unit: '°' },
};
const DEPTH_ROOM = 0.3;              // m on both sides of the body
const LEAST_WIDTH = 0.3;             // m; the slider of a very narrow body still moves

export class PlaceForm {
  /**
   * @param {HTMLElement} root
   * @param {{ onKind: (kind: string) => void, onSet: (side: string, field: string, value: number) => void, onSettled: () => void,
   *   onFix: (side: string, what: string, isFixed: boolean) => void, onAdd: (side: string) => void, onRemove: (side: string) => void }} on
   */
  constructor(root, on) {
    this.kinds = KINDS.map(kind => Object.assign(button(texts.plateKinds[kind], () => on.onKind(kind)), { value: kind }));
    for (const one of this.kinds) one.dataset.tip = `kind-${one.value}`;
    const group = make('div', { className: 'buttons', role: 'group' }, make('span', { className: 'label', textContent: texts.plateKind }), ...this.kinds);
    group.setAttribute('aria-label', texts.plateKind);
    this.sides = Object.fromEntries(Object.keys(SIDES).map(side => [side, this.#makeSide(side, on)]));
    this.nonePlates = make('p', { className: 'note', textContent: texts.noPlatesHelp });
    this.columns = make('div', { className: 'sides' }, ...Object.values(this.sides).map(({ section }) => section));
    root.replaceChildren(group, this.nonePlates, this.columns);
  }

  #makeSide(side, on) {
    const title = make('h3', { textContent: texts.sides[side] });
    const remove = button(texts.removeHere, () => on.onRemove(side));
    const add = button(texts.addHere, () => on.onAdd(side));
    remove.setAttribute('aria-label', texts.removePlateOf[side]);
    add.setAttribute('aria-label', texts.addPlateOf[side]);
    const hint = make('p', { className: 'note', textContent: texts.clickToPlace[side] });
    const cannot = make('p', { className: 'note', textContent: texts.motorcycleFront });
    const warnings = make('ul', { className: 'warnings' });
    const fields = Object.fromEntries(Object.entries(FIELDS).map(([field, { step, unit, fixed }]) => {
      const slider = make('input', { type: 'range', step, onchange: on.onSettled, oninput: () => on.onSet(side, field, slider.valueAsNumber) });
      const number = make('input', { type: 'text', inputMode: 'decimal', autocomplete: 'off', className: 'number-field' });
      // While someone writes, the field is left alone; what is no number changes nothing.
      number.oninput = () => { const value = readNumberField(number.value.trim().replace(',', '.').replace('−', '-')); if (typeof value === 'number') on.onSet(side, field, value); };
      number.onblur = () => { on.onSettled(); this.show(this.edited, this.size); };
      for (const input of [slider, number]) input.setAttribute('aria-label', texts.fieldOfSide(texts.placeFields[field], texts.sides[side]));
      const follows = fixed && make('input', { type: 'checkbox', onchange: () => on.onFix(side, fixed, !follows.checked) });
      const row = make('div', { className: 'place-field' }, make('span', { textContent: texts.placeFields[field] }), slider, make('span', { className: 'with-unit' }, number, ` ${unit}`));
      if (follows) {
        const label = make('label', { className: 'check' }, follows, make('span', { textContent: texts.followsBody }));
        label.dataset.tip = `follows-${field}`;
        row.append(label);
      }
      return [field, { row, slider, number, follows }];
    }));
    const all = make('div', { className: 'place-fields' }, ...Object.values(fields).map(({ row }) => row));
    const section = make('section', {}, make('div', { className: 'heading' }, title, remove, add), warnings, hint, cannot, all);
    return { section, remove, add, hint, cannot, warnings, all, fields };
  }

  /**
   * @param {import('./editable-position.js').EditablePosition} edited
   * @param {{ least: number[], most: number[] }} size  of the vehicle
   * @param {Record<string, object[]>} [warnings]  by side
   */
  show(edited, size, warnings) {
    if (!edited) return;
    Object.assign(this, { edited, size });
    for (const one of this.kinds) one.setAttribute('aria-pressed', String(one.value === (edited.isNone ? 'none' : edited.kind)));
    this.nonePlates.hidden = !edited.isNone;
    this.columns.hidden = edited.isNone;
    for (const [side, parts] of Object.entries(this.sides)) {
      const place = edited.place(side);
      const canHave = edited.canHave(side);
      parts.all.hidden = parts.remove.hidden = !place;
      parts.hint.hidden = parts.add.hidden = !!place || !canHave;
      parts.cannot.hidden = canHave;
      if (warnings) parts.warnings.replaceChildren(...warnings[side].map(warning => make('li', {}, icon('warning'), make('span', { textContent: texts.placeWarnings[warning.warning](warning, !place.isDepthFixed && !place.isTiltFixed) }))));
      if (place) this.#showPlace(place, parts.fields, size);
    }
  }

  #showPlace(place, fields, { least, most }) {
    const half = Math.max(LEAST_WIDTH, -least[0], most[0]);
    const ranges = { x: [-half, half], y: [least[1], most[1]], z: [place.bodyDepth - DEPTH_ROOM, place.bodyDepth + DEPTH_ROOM], tilt: [-30, 30], turn: [-45, 45] };
    for (const [field, { slider, number, follows }] of Object.entries(fields)) {
      const value = place[field];
      const { digits, fixed, step } = FIELDS[field];
      // The number may lie outside of what the slider usually covers, but never outside of the format.
      // Steps count from the least value, so that has to be a round one.
      slider.min = (Math.floor(Math.max(RANGES[field][0], Math.min(ranges[field][0], value)) / step + 1e-9) * step).toFixed(3);
      slider.max = Math.min(RANGES[field][1], Math.max(ranges[field][1], value)).toFixed(3);
      if (document.activeElement !== slider || Math.abs(slider.valueAsNumber - value) > step) slider.value = value;
      if (document.activeElement !== number) number.value = value.toFixed(digits);
      if (follows) follows.checked = !place[fixed];
    }
  }
}
