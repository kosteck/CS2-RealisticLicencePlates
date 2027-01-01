// Building blocks of the forms. Every field carries the place that the checks use, e.g. "numbers.standard[0].weight", so that a
// finding can lead to it. Changing a value never builds a form anew, so the cursor stays; only adding, removing and moving does.

import { readNumberField } from './editable-country.js';
import { texts } from '../texts-en.js';

export function make(tag, properties = {}, ...children) {
  const node = Object.assign(document.createElement(tag), properties);
  node.append(...children);
  return node;
}

export const placeOf = path => path.reduce((place, step) => typeof step === 'number' ? `${place}[${step}]` : place ? `${place}.${step}` : step, '');

/** Explanation of a field in the schema of the country format (FR-017). */
export function explain(schema, path) {
  let part = schema;
  let explanation;
  for (const step of path) {
    part = typeof step === 'number' ? part?.items : part?.properties?.[step] ?? part?.additionalProperties;
    explanation = part?.description;
    if (part?.$ref) part = schema.definitions[part.$ref.replace('#/definitions/', '')];
    explanation ??= part?.description;
  }
  return explanation;
}

/**
 * What the forms work with: the country, "changed" to tell that a value changed, "rebuild" to show the form anew, and
 * "pictureUrl" for showing a picture of the country.
 */
export class FormContext {
  constructor(country, changed, rebuild, pictureUrl) { Object.assign(this, { country, changed, rebuild, pictureUrl }); }

  /** For everything that changes which fields there are. focus: the place that gets the cursor. */
  restructure(action, focus) {
    action();
    this.changed();
    this.rebuild(focus);
  }
}

/** help is shown below the field, tip only when the mouse rests on its name. */
export function label(text, control, help, tip) {
  const node = make('label', { className: 'field' }, make('span', { className: tip ? 'label with-tip' : 'label', textContent: text, title: tip ?? '' }), control);
  if (help) node.append(make('small', { textContent: help }));
  return node;
}

/**
 * A text or number.
 * @param {object} [options]
 * @param {boolean} [options.isNumber]
 * @param {boolean} [options.mayBeMissing]  empty removes the field
 * @param {string|null} [options.help]  instead of the explanation in the schema; null for none
 * @param {string} [options.tip]
 */
export function textField(context, text, path, { isNumber = false, mayBeMissing = false, help, tip, className = '', placeholder = '' } = {}) {
  const { country } = context;
  const input = make('input', { type: 'text', value: String(country.value(path) ?? ''), className, placeholder, spellcheck: false, autocomplete: 'off' });
  if (isNumber) input.inputMode = 'decimal';
  input.dataset.place = placeOf(path);
  input.oninput = () => {
    if (input.value === '' && mayBeMissing) country.remove(path);
    else country.set(path, isNumber ? readNumberField(input.value) : input.value);
    context.changed();
  };
  return label(text, input, help === undefined ? explain(country.schema, path) : help, tip);
}

/** choices: names, or [name, text] pairs. A value that is not among them stays visible. */
export function select(choices, chosen, onChoose) {
  const pairs = choices.map(choice => Array.isArray(choice) ? choice : [choice, choice]);
  if (!pairs.some(([value]) => value === chosen)) pairs.unshift([chosen, chosen ? texts.notDefined(chosen) : texts.nothing]);
  const node = make('select', { onchange: () => onChoose(node.value) }, ...pairs.map(([value, text]) => make('option', { value, textContent: text, selected: value === chosen })));
  return node;
}

export function selectField(context, text, path, choices, { help, tip, onChange } = {}) {
  const { country } = context;
  const node = select(choices, String(country.value(path) ?? ''), value => {
    country.set(path, value);
    context.changed();
    onChange?.();
  });
  node.dataset.place = placeOf(path);
  return label(text, node, help === undefined ? explain(country.schema, path) : help, tip);
}

export function checkbox(text, checked, onChange, isDisabled = false) {
  const input = make('input', { type: 'checkbox', checked, disabled: isDisabled });
  input.onchange = () => onChange(input.checked);
  return make('label', { className: 'check' }, input, make('span', { textContent: text }));
}

export const button = (text, onclick, className = '') => make('button', { type: 'button', textContent: text, onclick, className });

export function iconButton(sign, text, onclick, disabled = false) {
  const node = make('button', { type: 'button', textContent: sign, title: text, onclick, disabled, className: 'icon' });
  node.setAttribute('aria-label', text);
  return node;
}

export const group = (title, ...children) => make('section', { className: 'group-of-fields' }, make('h3', { textContent: title }), ...children);
export const note = text => make('p', { className: 'note', textContent: text });

/** A text, or one for each language. */
export function languageFields(context, path, text, textIn) {
  const { country } = context;
  const languages = country.names(path);
  const isPlain = country.node(path)?.type !== 'object';
  const box = make('div', { className: 'languages' });
  box.dataset.place = placeOf(path);
  if (isPlain) box.append(textField(context, text, path));
  else for (const language of languages) {
    const row = make('div', { className: 'row' }, textField(context, textIn(language), [...path, language], { help: null }));
    if (language !== 'en') row.append(iconButton('×', texts.remove(textIn(language)), () => context.restructure(() => country.remove([...path, language]), placeOf(path))));
    box.append(row);
  }
  box.append(nameAndButton(texts.language, texts.addLanguage, name => {
    if (languages.includes(name)) return texts.nameTaken(name);
    context.restructure(() => {
      if (isPlain) country.set(path, { en: String(country.value(path) ?? '') });
      if (name !== 'en') country.set([...path, name], '');
    }, placeOf([...path, name]));
    return null;
  }));
  return box;
}

/** A small field and a button that adds something by that name. onAdd returns what is wrong, or null. */
export function nameAndButton(text, buttonText, onAdd) {
  const input = make('input', { type: 'text', placeholder: text, className: 'short', spellcheck: false });
  input.setAttribute('aria-label', text);
  const wrong = make('small', { className: 'wrong-name' });
  wrong.setAttribute('role', 'alert');
  const add = () => { wrong.textContent = checkName(input.value.trim()) ?? onAdd(input.value.trim()) ?? ''; };
  input.onkeydown = event => { if (event.key === 'Enter') add(); };
  return make('div', { className: 'row' }, input, button(buttonText, add), wrong);
}

/** Names of lists, columns and languages: they have to work inside { } of a pattern and in a line with commas. */
export const checkName = name => name === '' || /[{}., \t]/.test(name) ? texts.nameSigns : null;

/** A button that lets the author choose files. onChoose gets [{ name, bytes }]. */
export function fileButton(text, accept, onChoose, isMultiple = false) {
  const input = make('input', { type: 'file', accept, multiple: isMultiple, hidden: true });
  input.onchange = async () => {
    const files = await Promise.all([...input.files].map(async file => ({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) })));
    input.value = '';                   // the same file can be chosen again
    onChoose(files);
  };
  return make('span', {}, input, button(text, () => input.click()));
}

/** A name that other places refer to: changes only when the author leaves the field, and goes back if it is not possible. */
export function renameInput(current, taken, onRename, check = checkName) {
  const input = make('input', { type: 'text', value: current, spellcheck: false, autocomplete: 'off' });
  input.onchange = () => {
    const name = input.value.trim();
    if (name === current) { input.value = current; return; }
    const wrong = check(name) ?? (taken.includes(name) ? texts.nameTaken(name) : null);
    input.setCustomValidity(wrong ?? '');
    if (wrong) { input.reportValidity(); input.value = current; input.oninput = () => input.setCustomValidity(''); } else onRename(name);
  };
  return input;
}
