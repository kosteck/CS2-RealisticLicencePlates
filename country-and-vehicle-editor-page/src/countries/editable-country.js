// A country that is being changed. "files" always holds what a download would give: every change is written there at once, and checks
// and preview read it from there. What nobody changed keeps its bytes (FR-022). Without a browser, so tests can use it.

import { trim } from './code-list.js';
import { DESCRIPTION, decodeText, fileFinder, FORMAT_VERSION } from './country-checks.js';
import { parseJson } from '../json-parser.js';
import { writeCodeList, writeDescription } from './write-country.js';

const encode = text => new TextEncoder().encode(text);
export const FIXED_COLUMNS = ['name', 'weight', 'codes'];

export class EditableCountry {
  /** @param {Map<string, Uint8Array>} files */
  constructor(files, schema) {
    this.files = new Map(files);
    this.schema = schema;
    this.path = fileFinder(files)(DESCRIPTION) ?? DESCRIPTION;
    this.root = null;           // null: country.json cannot be read, so there is nothing to change
    this.beyondJson = null;     // what will be lost, e.g. comments
    this.tables = new Map();
    this.madeSurfaces = new Set();   // paths of neutral surface pictures made on this page
    this.hasNewFiles = false;   // pictures, fonts or others the author brought
    try {
      const { node, beyondJson } = parseJson(decodeText(files.get(this.path)));
      if (node.type !== 'object') return;
      const version = node.entries.findLast(entry => entry.key === 'formatVersion')?.node;
      if (version?.type === 'number' && version.value > FORMAT_VERSION) return;
      normalise(node, schema, schema);
      this.root = node;
      this.beyondJson = beyondJson;
    } catch {
      // the checks say what is wrong with it
    }
  }

  // Reading. A path is a list of names and positions, e.g. ['numbers', 'standard', 0, 'weight'].

  node(path) {
    let node = this.root;
    for (const step of path) node = typeof step === 'number' ? node?.items?.[step] : node?.entries?.findLast(entry => entry.key === step)?.node;
    return node;
  }

  /** A text, number or true/false; undefined for everything else. */
  value(path) {
    const node = this.node(path);
    return node?.raw ?? node?.value;
  }

  has(path) { return this.node(path) !== undefined; }
  names(path) { return [...new Set((this.node(path)?.entries ?? []).map(entry => entry.key))]; }
  count(path) { return this.node(path)?.items?.length ?? 0; }

  // Changing

  set(path, value) {
    let node = this.root;
    path.forEach((step, i) => {
      const isLast = i === path.length - 1;
      const next = isLast ? toNode(value) : typeof path[i + 1] === 'number' ? { type: 'array', items: [] } : { type: 'object', entries: [] };
      const mayStay = old => !isLast && old?.type === next.type;
      if (typeof step === 'number') node = mayStay(node.items[step]) ? node.items[step] : node.items[step] = next;
      else {
        const entry = node.entries.findLast(e => e.key === step);
        if (!entry) node.entries.push({ key: step, node: next });
        else if (!mayStay(entry.node)) entry.node = next;
        node = entry?.node ?? next;
      }
    });
    this.write();
  }

  remove(path) {
    const [parent, last] = [this.node(path.slice(0, -1)), path.at(-1)];
    if (typeof last === 'number') parent?.items?.splice(last, 1);
    else if (parent?.entries) parent.entries = parent.entries.filter(entry => entry.key !== last);
    this.write();
  }

  add(path, value) { this.set([...path, this.count(path)], value); }

  move(path, by) {
    const { items } = this.node(path.slice(0, -1));
    const from = path.at(-1);
    if (from + by < 0 || from + by >= items.length) return;
    items.splice(from + by, 0, ...items.splice(from, 1));
    this.write();
  }

  write() { this.files.set(this.path, encode(writeDescription(this.root))); }

  // Code lists

  /** @returns {{path: string, columns: string[], rows: {line: number, fields: string[]}[]}|null}  null without a file */
  table(list) {
    const file = this.value(['codeLists', list, 'file']);
    const path = typeof file === 'string' ? fileFinder(this.files)(file) : undefined;
    if (path === undefined) return null;
    if (!this.tables.has(path)) {
      const lines = decodeText(this.files.get(path)).split(/\r\n|\r|\n/).map(line => line.split(',').map(trim));
      const columns = lines[0];
      const rows = lines.map((fields, i) => ({ line: i + 1, fields })).slice(1).filter(({ fields }) => fields.length > 1 || fields[0] !== '');
      for (const { fields } of rows) while (fields.length < columns.length) fields.push('');
      this.tables.set(path, { path, columns, rows });
    }
    return this.tables.get(path);
  }

  /** @returns {string} what the field holds now: a comma would start a new column, so it cannot stay */
  setField(list, row, column, text) {
    const { columns, rows } = this.table(list);
    const isCodes = columns[column] === 'codes';
    const kept = trim(text.replace(isCodes ? /[\s,;]+/g : /[\s,]+/g, ' '));
    const old = rows[row].fields[column];
    rows[row].fields[column] = kept;
    const home = ['homeRegion', 'default'];
    if (columns[column] === 'name' && old !== '' && kept !== '' && this.value(['homeRegion', 'list']) === list && this.value(home) === old
      && !rows.some(r => r.fields[column] === old)) this.set(home, kept);
    this.writeTable(list);
    return kept;
  }

  addRow(list) {
    const { columns, rows } = this.table(list);
    rows.push({ line: 0, fields: columns.map(() => '') });
    this.writeTable(list);
  }

  removeRow(list, row) {
    this.table(list).rows.splice(row, 1);
    this.writeTable(list);
  }

  addColumn(list, name) {
    const { columns, rows } = this.table(list);
    columns.push(name);
    for (const { fields } of rows) fields.splice(columns.length - 1, 0, '');
    this.writeTable(list);
  }

  removeColumn(list, column) {
    const { columns, rows } = this.table(list);
    columns.splice(column, 1);
    for (const { fields } of rows) fields.splice(column, 1);
    this.writeTable(list);
  }

  /** Patterns that use the column follow. */
  renameColumn(list, column, name) {
    const { columns } = this.table(list);
    const old = columns[column];
    columns[column] = name;
    this.writeTable(list);
    this.renameInPatterns(part => part.code === list && part.value === old ? { value: name } : null, `{${list}.${old}}`, `{${list}.${name}}`);
  }

  writeTable(list) {
    const table = this.table(list);
    for (const { fields } of table.rows) while (fields.length > table.columns.length && fields.at(-1) === '') fields.pop();
    table.rows.forEach((row, i) => { row.line = i + 2; });
    this.files.set(table.path, encode(writeCodeList(table)));
  }

  addList(name) {
    const finder = fileFinder(this.files);
    let file = `codes/${name}.csv`;
    for (let i = 2; finder(file) !== undefined; i++) file = `codes/${name}${i}.csv`;
    this.files.set(file, encode(writeCodeList({ columns: FIXED_COLUMNS, rows: [] })));
    this.set(['codeLists', name], { file });
  }

  /** The file goes too, unless another list uses it. */
  removeList(name) {
    const path = this.table(name)?.path;
    this.remove(['codeLists', name]);
    if (path === undefined || this.names(['codeLists']).some(other => this.table(other)?.path === path)) return;
    this.files.delete(path);
    this.tables.delete(path);
  }

  /** Patterns and the home region follow. */
  renameList(old, name) {
    for (const entry of this.node(['codeLists']).entries) if (entry.key === old) entry.key = name;
    if (this.value(['homeRegion', 'list']) === old) this.set(['homeRegion', 'list'], name);
    this.renameInPatterns(part => part.code === old ? { code: name } : null, `{${old}}`, `{${name}}`);
    this.renameInPatterns(() => null, `{${old}.`, `{${name}.`);
  }

  // Plates, pictures and fonts. Paths of files are compared like Windows does.

  isFile(path, file) { return typeof file === 'string' && fileFinder(this.files)(file) === path; }

  pictures() { return [...this.files.keys()].filter(path => /\.png$/i.test(path)).sort(); }

  /** Names of the plates that show a picture, as background or surface. */
  usersOfPicture(path) {
    return this.names(['designs']).filter(id => {
      const [background, mask] = ['background', 'mask'].map(field => this.value(['designs', id, field]));
      return [background, mask, maskOf(String(background ?? ''))].some(file => this.isFile(path, file));     // WE looks for the mask itself
    });
  }

  usersOfFont(id) {
    return this.names(['designs']).filter(design => Array.from({ length: this.count(['designs', design, 'texts']) }, (_, i) => this.value(['designs', design, 'texts', i, 'font'])).includes(id));
  }

  placesOf(design) { return this.names(['slots']).filter(slot => this.value(['slots', slot]) === design); }

  /** Files that are neither country.json, code list, picture nor font of the country. */
  otherFiles() {
    const known = [this.path, ...this.names(['codeLists']).map(list => this.table(list)?.path), ...this.pictures(),
      ...this.names(['fonts']).map(id => fileFinder(this.files)(String(this.value(['fonts', id, 'file']) ?? '')))];
    return [...this.files.keys()].filter(path => !known.includes(path)).sort();
  }

  /** @returns {boolean} false if there is a file of that name already, in any folder: pictures share one atlas in the game */
  addFile(folder, name, bytes) {
    if ([...this.files.keys()].some(path => path.toLowerCase().split('/').at(-1) === name.toLowerCase())) return false;
    this.files.set(folder ? `${folder}/${name}` : name, bytes);
    this.hasNewFiles = true;
    return true;
  }

  replaceFile(path, bytes) {
    this.files.set(path, bytes);
    this.hasNewFiles = true;
  }

  /** @returns {string|null} the name the font got, or null if there is a file of that name already */
  addFont(name, bytes, capitalToJ) {
    if (!this.addFile('fonts', name, bytes)) return null;
    const short = name.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9_]/g, '').slice(0, 10) || 'font';
    let id = short;
    for (let i = 2; this.names(['fonts']).includes(id); i++) id = short + i;
    this.set(['fonts', id], { file: `fonts/${name}`, capitalToJ });
    return id;
  }

  /** The file goes too, unless another font uses it. */
  removeFont(id) {
    const path = fileFinder(this.files)(String(this.value(['fonts', id, 'file']) ?? ''));
    this.remove(['fonts', id]);
    if (path !== undefined && !this.names(['fonts']).some(other => this.isFile(path, this.value(['fonts', other, 'file'])))) this.files.delete(path);
  }

  setBackground(design, path) {
    this.set(['designs', design, 'background'], path);
    this.useSurface(design);
  }

  /** The surface picture has a fixed name, so it is not a choice of its own: WE uses the file if it is there. */
  useSurface(design) {
    const path = maskOf(String(this.value(['designs', design, 'background']) ?? ''));
    if (fileFinder(this.files)(path) !== undefined) this.set(['designs', design, 'mask'], path); else this.remove(['designs', design, 'mask']);
  }

  useSurfaceOf(background) {
    for (const id of this.names(['designs'])) if (this.isFile(background, this.value(['designs', id, 'background']))) this.useSurface(id);
  }

  copyDesign(design, name) {
    const entries = this.node(['designs']).entries;
    entries.push({ key: name, node: structuredClone(this.node(['designs', design])) });
    this.write();
  }

  /** Places follow. */
  renameDesign(old, name) {
    const places = this.placesOf(old);
    for (const entry of this.node(['designs']).entries) if (entry.key === old) entry.key = name;
    for (const slot of places) this.set(['slots', slot], name);
    this.write();
  }

  /** Texts on the plates follow. */
  renameFont(old, name) {
    for (const entry of this.node(['fonts']).entries) if (entry.key === old) entry.key = name;
    for (const design of this.names(['designs'])) for (let i = 0; i < this.count(['designs', design, 'texts']); i++)
      if (this.value(['designs', design, 'texts', i, 'font']) === old) this.set(['designs', design, 'texts', i, 'font'], name);
    this.write();
  }

  renameInPatterns(change, oldText, newText) {
    for (const kind of this.names(['numbers'])) for (let i = 0; i < this.count(['numbers', kind]); i++) {
      const at = ['numbers', kind, i];
      const short = this.value([...at, 'pattern']);
      if (typeof short === 'string' && short.includes(oldText)) this.set([...at, 'pattern'], short.replaceAll(oldText, () => newText));
      for (let p = 0; p < this.count([...at, 'parts']); p++) {
        const part = [...at, 'parts', p];
        const changed = change({ code: this.value([...part, 'code']), value: this.value([...part, 'value']) });
        for (const [field, value] of Object.entries(changed ?? {})) this.set([...part, field], value);
      }
    }
    this.write();
  }
}

export const maskOf = background => background.replace(/\.png$/, '_MaskMap.png');

/** What a text field for a number means: a number, or the text as it is, which the checks then name. */
export function readNumberField(text) {
  const plain = text.trim().replace(/^(\d+),(\d+)$/, '$1.$2').replace(/^\+|^0+(?=\d)/, '');
  return /^-?\d+(?:\.\d+)?$/.test(plain) ? Number(plain) : text.trim();
}

function toNode(value) {
  if (value === null) return { type: 'null' };
  if (Array.isArray(value)) return { type: 'array', items: value.map(toNode) };
  if (typeof value === 'object') return { type: 'object', entries: Object.entries(value).map(([key, inner]) => ({ key, node: toNode(inner) })) };
  return typeof value === 'number' ? { type: 'number', value, raw: String(value) } : { type: typeof value, value };
}

/** Writes names and types as the schema has them, where the mod understands both (research R7). Leaves everything else alone. */
function normalise(node, part, schema) {
  if (part.$ref) part = schema.definitions[part.$ref.replace('#/definitions/', '')];
  if (node.type === 'null') return;
  if (part.anyOf) {
    for (const { node: text } of node.entries ?? []) normalise(text, { type: 'string' }, schema);
  } else if (part.type === 'object' && node.type === 'object') {
    for (const entry of node.entries) {
      const names = Object.keys(part.properties ?? {});
      if (part.properties && !names.includes(entry.key))
        entry.key = names.find(name => name.toLowerCase() === entry.key.toLowerCase() || name.toLowerCase() === entry.key.trim().toLowerCase() && 'Front' in part.properties) ?? entry.key;
      const inner = part.properties ? part.properties[entry.key] : part.additionalProperties;
      if (inner) normalise(entry.node, inner, schema);
    }
  } else if (part.type === 'array') {
    for (const item of node.items ?? []) normalise(item, part.items, schema);
  } else {
    const text = node.type === 'string' ? node.value.trim() : null;
    const become = value => { delete node.raw; Object.assign(node, toNode(value)); };
    if (typeof part.enum?.[0] === 'string') {
      const choice = part.enum.find(c => c.toLowerCase() === text?.toLowerCase());
      if (choice) become(choice);
    } else if (part.type === 'boolean' || part.enum?.[0] === true) {
      if (node.type === 'number') become(node.value !== 0);
      else if (/^(?:true|false)$/i.test(text ?? '')) become(text.toLowerCase() === 'true');
    } else if (part.type === 'integer' || part.enum) {
      if (/^[-+]?\d+$/.test(text ?? '')) become(Number(text));
    } else if (part.type === 'number') {
      if (/^[-+]?(?:\d[\d,]*\.?\d*|\.\d+)(?:[eE][-+]?\d+)?$/.test(text ?? '')) become(Number(text.replaceAll(',', '')));
    } else if (node.type === 'number' || node.type === 'boolean') become(node.raw ?? String(node.value));
  }
}
