// Tab "Numbers": patterns for each kind of plate, in the form their author chose, letters and forbidden numbers.

import { FIXED_COLUMNS, readNumberField } from './editable-country.js';
import { button, checkbox, explain, group, iconButton, label, make, note, placeOf, select, selectField, textField } from './form-fields.js';
import { KINDS } from './number-maker.js';
import { texts } from '../texts-en.js';

/** Fields of each kind of part, with the values of a new one. */
const PARTS = {
  text: () => ({ text: '-' }),
  digits: () => ({ digits: 3 }),
  range: () => ({ from: 1, to: 999 }),
  letters: () => ({ letters: 2 }),
  code: country => ({ code: country.names(['codeLists'])[0] ?? '' }),
  gap: () => ({ gap: true }),
  rowBreak: () => ({ rowBreak: true }),
};

export function numbersForm(context) {
  return [
    make('div', { className: 'help' }, note(texts.shortForm), note(texts.weightHelp), note(texts.lengthHelp)),
    ...KINDS.map(kind => patterns(context, kind)),
    lettersAndRules(context),
  ];
}

function patterns(context, kind) {
  const { country } = context;
  const path = ['numbers', kind];
  const section = group(texts.patternsOf[kind], ...Array.from({ length: country.count(path) }, (_, i) => pattern(context, [...path, i])),
    make('div', { className: 'buttons' },
      button(texts.addPattern, () => context.restructure(() => country.add(path, { pattern: '999 LL' }), `${placeOf(path)}[${country.count(path)}].pattern`)),
      button(texts.addParts, () => context.restructure(() => country.add(path, { parts: [{ digits: 3 }, { gap: true }, { letters: 2 }] }), `${placeOf(path)}[${country.count(path)}]`))));
  section.dataset.place = placeOf(path);
  return section;
}

function pattern(context, path) {
  const { country } = context;
  const parts = [...path, 'parts'];
  const fields = make('div', { className: 'row' });
  const box = make('div', { className: 'pattern-box' }, fields);
  box.dataset.place = placeOf(path);
  if (country.has([...path, 'pattern']) || !country.has(parts)) fields.append(textField(context, texts.pattern, [...path, 'pattern'], { help: null, tip: texts.shortForm, className: 'pattern-text' }));
  else fields.append(make('span', { className: 'label parts-title', textContent: texts.parts }));
  fields.append(
    textField(context, texts.weightField, [...path, 'weight'], { isNumber: true, mayBeMissing: true, help: null, tip: texts.weightHelp, className: 'number-field', placeholder: '1' }),
    codeLength(context, [...path, 'codeLength']),
    iconButton('×', texts.remove(texts.aPattern), () => context.restructure(() => country.remove(path), placeOf(path.slice(0, -1)))));
  if (country.has(parts)) box.append(
    make('ol', { className: 'parts' }, ...Array.from({ length: country.count(parts) }, (_, i) => part(context, [...parts, i], country.count(parts)))),
    button(texts.addPart, () => context.restructure(() => country.add(parts, { digits: 1 }), `${placeOf(parts)}[${country.count(parts)}]`)));
  return box;
}

function codeLength(context, path) {
  const { country } = context;
  const input = make('input', { type: 'text', className: 'number-field', placeholder: texts.allLengths, autocomplete: 'off', value: Array.from({ length: country.count(path) }, (_, i) => country.value([...path, i])).join(', ') });
  input.dataset.place = placeOf(path);
  input.oninput = () => {
    const lengths = input.value.split(/[\s,;]+/).filter(length => length).map(readNumberField);
    if (lengths.length === 0) country.remove(path); else country.set(path, lengths);
    context.changed();
  };
  return label(texts.codeLength, input, null, texts.lengthHelp);
}

function kindOf(country, path) {
  const kinds = Object.keys(PARTS).filter(kind => kind === 'range'
    ? country.has([...path, 'from']) || country.has([...path, 'to'])
    : country.has([...path, kind]) && country.value([...path, kind]) !== false);
  return kinds.length === 1 ? kinds[0] : '';
}

function part(context, path, count) {
  const { country } = context;
  const [at, list] = [path.at(-1), placeOf(path.slice(0, -1))];
  const kind = kindOf(country, path);
  const choice = select(Object.entries(texts.partNames), kind, value => context.restructure(() => country.set(path, PARTS[value](country)), placeOf(path)));
  choice.setAttribute('aria-label', texts.part);
  const move = by => context.restructure(() => country.move(path, by), `${list}[${at + by}]`);
  const row = make('li', { className: 'row' }, choice, ...fieldsOf(context, path, kind), make('span', { className: 'part-buttons' },
    iconButton('↑', texts.earlier, () => move(-1), at === 0), iconButton('↓', texts.later, () => move(1), at === count - 1),
    iconButton('×', texts.remove(texts.aPart), () => context.restructure(() => country.remove(path), list))));
  row.dataset.place = placeOf(path);
  return row;
}

function fieldsOf(context, path, kind) {
  const { country } = context;
  const number = (text, name) => textField(context, text, [...path, name], { isNumber: true, help: null, className: 'number-field' });
  switch (kind) {
    case 'text': return [textField(context, texts.partText, [...path, 'text'], { help: null, className: 'short' })];
    case 'digits': return [number(texts.howMany, 'digits'), checkbox(texts.allowZero, country.value([...path, 'allowZero']) === true, on => {
      if (on) country.set([...path, 'allowZero'], true); else country.remove([...path, 'allowZero']);
      context.changed();
    })];
    case 'range': return [number(texts.from, 'from'), number(texts.to, 'to')];
    case 'letters': return [number(texts.howMany, 'letters'),
      textField(context, texts.onlyFrom, [...path, 'set'], { mayBeMissing: true, help: null, className: 'short', placeholder: texts.allLetters })];
    case 'code': return [selectField(context, texts.homeListField, [...path, 'code'], country.names(['codeLists']), { help: null, onChange: () => context.rebuild(placeOf(path)) }), column(context, path)];
    default: return [];
  }
}

function column(context, path) {
  const { country } = context;
  const others = (country.table(country.value([...path, 'code']))?.columns ?? []).filter(name => !FIXED_COLUMNS.includes(name));
  const node = select([['', texts.columnNames.codes], ...others], country.value([...path, 'value']) ?? '', value => {
    if (value) country.set([...path, 'value'], value); else country.remove([...path, 'value']);
    context.changed();
  });
  return label(texts.codeColumn, node);
}

function lettersAndRules(context) {
  const { country } = context;
  const path = ['forbidden'];
  const rules = Array.from({ length: country.count(path) }, (_, i) => make('div', { className: 'row' },
    textField(context, texts.rule(i + 1), [...path, i], { help: null, className: 'pattern-text' }),
    iconButton('×', texts.remove(texts.aRule), () => context.restructure(() => country.remove(country.count(path) > 1 ? [...path, i] : path), 'forbidden'))));
  const forbidden = group(texts.forbiddenRules, note(explain(country.schema, path)), ...rules,
    make('div', { className: 'buttons' }, button(texts.addRule, () => context.restructure(() => country.add(path, '^XX'), `forbidden[${country.count(path)}]`))));
  forbidden.dataset.place = 'forbidden';
  return make('div', { className: 'forms' }, group(texts.letters, textField(context, texts.letters, ['letters'], { mayBeMissing: true })), forbidden);
}
