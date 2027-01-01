// Code lists: comma separated, with a header. Same rules as CodeListReader.cs.

import { texts } from '../texts-en.js';

/** Spaces as .NET sees them; JavaScript's trim() differs for two characters. */
const EDGES = /^[\t-\r \x85\xA0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+|[\t-\r \x85\xA0\u1680\u2000-\u200A\u2028\u2029\u202F\u205F\u3000]+$/g;

export const trim = text => text.replace(EDGES, '');

const split = line => line.split(',').map(trim);

/** @param {(reason: string, line?: number) => void} mistake */
export function readCodeList(text, mistake) {
  const lines = text.split(/\r\n|\r|\n/);
  if (lines[lines.length - 1] === '') lines.pop();
  const columns = lines.length === 0 ? [] : split(lines[0]);
  for (const needed of ['name', 'codes']) if (!columns.includes(needed)) mistake(texts.columnMissing(needed));
  const isDouble = new Set(columns).size !== columns.length;
  if (isDouble || columns.includes('')) mistake(texts.columnNameBad);
  if (!columns.includes('name') || !columns.includes('codes') || isDouble) return { columns, entries: [] };

  const entries = [];
  const names = new Set();
  for (let i = 1; i < lines.length; i++) {
    if (trim(lines[i]) === '') continue;
    const line = i + 1;
    const fields = split(lines[i]);
    if (fields.length !== columns.length) { mistake(texts.lineFields(line, fields.length, columns.length), line); continue; }
    const values = new Map(columns.map((column, at) => [column, fields[at]]));
    const entry = { name: values.get('name'), codes: values.get('codes').split(' ').filter(code => code), weight: 1, values };
    if (entry.name === '') mistake(texts.lineNoName(line), line);
    else if (names.has(entry.name)) mistake(texts.lineNameTwice(line, entry.name), line);
    names.add(entry.name);
    if (entry.codes.length === 0) mistake(texts.lineNoCode(line), line);
    const weight = values.get('weight');
    if (weight) {
      entry.weight = /^(?:\d+\.?\d*|\.\d+)$/.test(weight) ? Number(weight) : NaN;
      if (!(entry.weight > 0 && entry.weight < Infinity)) mistake(texts.lineWeight(line, weight), line);
    }
    for (const own of ['name', 'codes', 'weight']) values.delete(own);
    entries.push(entry);
  }
  if (entries.length === 0) mistake(texts.noEntries);
  return { columns, entries };
}
