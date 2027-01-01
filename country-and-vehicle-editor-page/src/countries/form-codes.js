// Tab "Codes": the code lists as tables.

import { FIXED_COLUMNS } from './editable-country.js';
import { button, group, iconButton, make, nameAndButton, note, renameInput } from './form-fields.js';
import { texts } from '../texts-en.js';

export function codesForm(context) {
  const { country } = context;
  const lists = country.names(['codeLists']);
  let name = texts.newList;
  for (let i = 2; lists.includes(name); i++) name = texts.newList + i;
  return [
    ...lists.length === 0 ? [note(texts.noLists)] : lists.map(list => codeList(context, list, lists)),
    make('div', { className: 'buttons' }, button(texts.addList, () => context.restructure(() => { country.addList(name); country.addRow(name); }, `codeLists.${name}@2`))),
  ];
}

function codeList(context, list, lists) {
  const { country } = context;
  const table = country.table(list);
  const section = group(list,
    make('div', { className: 'row' },
      make('label', { className: 'field' }, make('span', { className: 'label', textContent: texts.listName }),
        renameInput(list, lists, name => context.restructure(() => country.renameList(list, name), `codeLists.${name}`))),
      button(texts.remove(texts.aList), () => context.restructure(() => country.removeList(list), 'codeLists'))));
  section.dataset.place = `codeLists.${list}`;
  if (!table) { section.append(note(texts.listFileMissing)); return section; }

  const { columns } = table;
  const body = make('tbody', {}, ...table.rows.map(row => line(context, list, row)));
  section.append(note(texts.listHelp(list)),
    make('div', { className: 'table' }, make('table', {},
      make('thead', {}, make('tr', {}, ...columns.map((_, i) => heading(context, list, i)), make('th', {}))), body)),
    make('div', { className: 'buttons' }, button(texts.addLine, () => context.restructure(() => country.addRow(list), `codeLists.${list}@${table.rows.length + 2}`))),
    nameAndButton(texts.column, texts.addColumn, name => {
      if (columns.includes(name)) return texts.nameTaken(name);
      context.restructure(() => country.addColumn(list, name), `codeLists.${list}`);
      return null;
    }));
  return section;
}

/** Name, weight and codes have a meaning in the format; the other columns belong to the author. */
function heading(context, list, i) {
  const { country } = context;
  const { columns } = country.table(list);
  const cell = make('th', { scope: 'col', className: `column-${FIXED_COLUMNS.includes(columns[i]) ? columns[i] : 'other'}` });
  if (columns[i] === 'name' || columns[i] === 'codes') { cell.append(texts.columnNames[columns[i]]); return cell; }
  const input = renameInput(columns[i], columns, name => context.restructure(() => country.renameColumn(list, i, name), `codeLists.${list}`));
  input.setAttribute('aria-label', texts.column);
  cell.append(make('span', { className: 'heading-of-column' }, columns[i] === 'weight' ? texts.columnNames.weight : input,
    iconButton('×', texts.remove(texts.aColumn), () => context.restructure(() => country.removeColumn(list, i), `codeLists.${list}`))));
  return cell;
}

function line(context, list, row) {
  const { country } = context;
  const { columns, rows } = country.table(list);
  const node = make('tr', {}, ...row.fields.map((text, i) => {
    const input = make('input', { type: 'text', value: text, spellcheck: false, autocomplete: 'off' });
    input.setAttribute('aria-label', texts.cell(texts.columnNames[columns[i]] ?? columns[i] ?? '?', row.line));
    input.oninput = () => { country.setField(list, rows.indexOf(row), i, input.value); context.changed(); };
    input.onchange = () => { input.value = row.fields[i] ?? ''; };       // shows what a comma became
    return make('td', {}, input);
  }), make('td', {}, iconButton('×', texts.remove(texts.aLine), () => context.restructure(() => country.removeRow(list, rows.indexOf(row)), `codeLists.${list}`))));
  node.dataset.place = `codeLists.${list}@${row.line}`;
  return node;
}
