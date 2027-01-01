// A list of the built-in countries to choose from, for both parts. It stays one field, however many countries there are.

import { make } from './countries/form-fields.js';
import { texts } from './texts-en.js';

const nameOf = files => {
  const { name } = JSON.parse(new TextDecoder().decode(files.get('country.json')).replace(/^\uFEFF/, ''));
  return typeof name === 'string' ? name : name.en;
};

/** @param {{ folder: string, isFictional: boolean, files: Map<string, Uint8Array> }[]} countries  @param {string} [first]  shown while none is chosen */
export function fillCountryChoice(select, countries, first) {
  const groups = [[texts.realCountries, countries.filter(one => !one.isFictional)], [texts.fictionalCountries, countries.filter(one => one.isFictional)]];
  select.replaceChildren(...first ? [make('option', { value: '', textContent: first, disabled: true, hidden: true })] : [],
    ...groups.filter(([, ones]) => ones.length > 0).map(([label, ones]) => make('optgroup', { label }, ...ones.map(({ folder, files }) => make('option', { value: folder, textContent: nameOf(files) })))));
  select.value = first ? '' : countries[0].folder;
}
