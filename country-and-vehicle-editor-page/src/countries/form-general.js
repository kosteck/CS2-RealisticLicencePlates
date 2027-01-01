// Tab "General": code, names and home region.

import { checkbox, explain, group, languageFields, note, selectField, textField } from './form-fields.js';
import { texts } from '../texts-en.js';

export function generalForm(context) {
  const code = textField(context, texts.code, ['code'], { help: texts.codeHelp, className: 'code' });
  const input = code.querySelector('input');
  const change = input.oninput;
  input.oninput = () => {                      // the format knows only capitals
    const at = input.selectionStart;
    input.value = input.value.toUpperCase();
    input.setSelectionRange(at, at);
    change();
  };
  return [
    group(texts.general, code, languageFields(context, ['name'], texts.name, texts.nameIn)),
    homeRegion(context),
    group(texts.fileFields, textField(context, texts.formatVersion, ['formatVersion'], { isNumber: true, className: 'number-field' }),
      textField(context, texts.schemaPath, ['$schema'], { mayBeMissing: true })),
  ];
}

function homeRegion(context) {
  const { country } = context;
  const path = ['homeRegion'];
  const lists = country.names(['codeLists']);
  const isOn = country.node(path)?.type === 'object';
  const section = group(texts.homeRegion, note(explain(country.schema, path)), checkbox(texts.hasHomeRegion, isOn, on => context.restructure(() => {
    if (on) country.set(path, { list: lists[0], label: { en: texts.homeRegion }, default: namesOf(country, lists[0])[0] ?? '', share: 0.8 });
    else country.remove(path);
  }, 'homeRegion'), !isOn && lists.length === 0));
  section.dataset.place = 'homeRegion';
  if (!isOn) {
    if (lists.length === 0) section.append(note(texts.homeNeedsList));
    return section;
  }
  section.append(
    selectField(context, texts.homeListField, [...path, 'list'], lists, { onChange: () => context.rebuild('homeRegion.list') }),
    selectField(context, texts.homeDefaultField, [...path, 'default'], namesOf(country, country.value([...path, 'list']))),
    textField(context, texts.homeShare, [...path, 'share'], { isNumber: true, className: 'number-field' }),
    languageFields(context, [...path, 'label'], texts.homeLabel, texts.homeLabelIn));
  return section;
}

function namesOf(country, list) {
  const table = country.table(list);
  const column = table?.columns.indexOf('name') ?? -1;
  return column < 0 ? [] : [...new Set(table.rows.map(row => row.fields[column]).filter(name => name))];
}
