// Tab "Plates": which plate goes where, and size, background and texts of each plate.

import { fileFinder, inspectPicture } from './country-checks.js';
import { maskOf } from './editable-country.js';
import { SLOTS } from './country-view.js';
import { button, explain, group, iconButton, label, make, note, placeOf, renameInput, select, selectField, textField } from './form-fields.js';
import { canHaveSurface, makeSurface } from './surface-pictures.js';
import { texts } from '../texts-en.js';

export function platesForm(context) {
  const { country } = context;
  const designs = country.names(['designs']);
  let name = texts.newPlate;
  for (let i = 2; designs.includes(name); i++) name = texts.newPlate + i;
  return [places(context, designs), ...designs.map(design => plate(context, design, designs, name)),
    make('div', { className: 'buttons' }, button(texts.addPlate, () => context.restructure(() => {
      country.set(['designs', name], { width: 520, height: 114, background: '', texts: [newText(country)] });
      country.setBackground(name, country.pictures().find(path => !/_MaskMap\.png$/i.test(path)) ?? '');
    }, `designs.${name}`)))];
}

const newText = country => ({ show: 'number', font: country.names(['fonts'])[0] ?? '', left: 20, right: 500, middle: 57, capitalHeight: 80, colour: '#121212' });

function places(context, designs) {
  const { country } = context;
  const section = group(texts.placesTitle, make('div', { className: 'places' }, ...SLOTS.map(slot => {
    const path = ['slots', slot];
    const node = select([['', texts.noPlateHere], ...designs], country.value(path) ?? '', value => context.restructure(() => {
      if (value) country.set(path, value); else country.remove(path);
    }, placeOf(path)));
    node.dataset.place = placeOf(path);
    return label(texts.places[slot], node, explain(country.schema, path));
  })));
  section.dataset.place = 'slots';
  return section;
}

function plate(context, design, designs, freeName) {
  const { country } = context;
  const path = ['designs', design];
  const used = country.placesOf(design).map(slot => texts.places[slot] ?? slot);
  const count = country.count([...path, 'texts']);
  const remove = button(texts.remove(texts.aPlate), () => context.restructure(() => country.remove(path), 'designs'));
  if (used.length > 0) Object.assign(remove, { disabled: true, title: texts.plateInUse });
  const size = (text, name) => textField(context, text, [...path, name], { isNumber: true, help: null, className: 'number-field' });
  const section = group(design,
    note(texts.usedIn(used)),
    make('div', { className: 'row' },
      label(texts.plateName, renameInput(design, designs, name => context.restructure(() => country.renameDesign(design, name), `designs.${name}`))),
      button(texts.copyPlate, () => context.restructure(() => country.copyDesign(design, freeName), `designs.${freeName}`)), remove),
    make('div', { className: 'pair' }, size(texts.width, 'width'), size(texts.height, 'height')),
    background(context, path),
    note(texts.rowsHelp),
    ...Array.from({ length: count }, (_, i) => plateText(context, [...path, 'texts', i])),
    make('div', { className: 'buttons' }, button(texts.addText, () => context.restructure(() => country.add([...path, 'texts'], fittingText(country, path)), `${placeOf(path)}.texts[${count}]`))));
  section.dataset.place = placeOf(path);
  return section;
}

/** A new text in the middle of the plate. */
function fittingText(country, path) {
  const [width, height] = ['width', 'height'].map(name => Number(country.value([...path, name])));
  if (!(width > 40 && height > 10)) return newText(country);
  return { ...newText(country), left: 20, right: width - 20, middle: height / 2, capitalHeight: Math.min(80, Math.round(height * 0.7)) };
}

function background(context, path) {
  const { country } = context;
  const [file, mask] = [[...path, 'background'], [...path, 'mask']];
  const pictures = country.pictures().filter(picture => !/_MaskMap\.png$/i.test(picture));
  const chosen = String(country.value(file) ?? '');
  const node = select(pictures, pictures.includes(chosen) ? chosen : fileFinder(country.files)(chosen) ?? chosen,
    value => context.restructure(() => country.setBackground(path[1], value), placeOf(file)));
  node.dataset.place = placeOf(file);
  const surface = make('div', {}, ...surfaceOf(context, path[1], pictures.includes(chosen) ? chosen : fileFinder(country.files)(chosen)));
  surface.dataset.place = placeOf(mask);
  return make('div', { className: 'languages' }, label(texts.background, node), surface);
}

/** Tells which surface picture the background has, and offers a neutral one if it has none that fits. */
function surfaceOf(context, design, background) {
  const { country } = context;
  if (background === undefined) return [];
  const wanted = maskOf(background);
  if (!canHaveSurface(background)) return [note(texts.noRoomForMask)];
  const file = fileFinder(country.files)(wanted);
  const place = `designs.${design}.mask`;
  const [size, needed] = [file, background].map(path => path === undefined ? null : inspectPicture(path, country.files.get(path)).size);
  if (size && needed && size.width === needed.width && size.height === needed.height) {
    const mask = country.value(['designs', design, 'mask']);
    if (mask === undefined || mask === maskOf(String(country.value(['designs', design, 'background'])))) return [note(texts.hasMask(file))];
    return [button(texts.useMask(file), () => context.restructure(() => country.useSurface(design), place))];
  }
  if (!needed) return [];
  return [note(texts.noMask(wanted)), button(texts.makeMask, async () => {
    await makeSurface(country, background);
    context.restructure(() => {}, place);
  })];
}

function plateText(context, path) {
  const { country } = context;
  const tip = name => explain(country.schema, [...path, name]) ?? explain(country.schema, path);
  const number = (text, name) => textField(context, text, [...path, name], { isNumber: true, help: null, tip: tip(name), className: 'number-field' });
  const box = make('div', { className: 'pattern-box' },
    make('div', { className: 'row' }, make('span', { className: 'parts-title', textContent: texts.plateText(path.at(-1) + 1) }),
      iconButton('×', texts.remove(texts.aText), () => context.restructure(() => country.remove(path), placeOf(path.slice(0, -2))))),
    make('div', { className: 'pair' },
      selectField(context, texts.show, [...path, 'show'], Object.entries(texts.shows), { help: null, tip: tip('show') }),
      selectField(context, texts.font, [...path, 'font'], country.names(['fonts']), { help: null }),
      colour(context, [...path, 'colour'])),
    make('div', { className: 'pair' }, number(texts.left, 'left'), number(texts.right, 'right'), number(texts.middle, 'middle'), number(texts.capitalHeight, 'capitalHeight')));
  box.dataset.place = placeOf(path);
  return box;
}

function colour(context, path) {
  const field = textField(context, texts.colourField, path, { help: null, className: 'number-field' });
  const input = field.querySelector('input');
  const isColour = text => /^#[0-9A-Fa-f]{6}$/.test(text);
  const picker = make('input', { type: 'color', value: isColour(input.value) ? input.value : '#000000' });
  picker.setAttribute('aria-label', texts.colourField);
  picker.oninput = () => { input.value = picker.value; input.oninput(); };
  input.addEventListener('input', () => { if (isColour(input.value)) picker.value = input.value; });
  return make('div', { className: 'row' }, field, picker);
}
