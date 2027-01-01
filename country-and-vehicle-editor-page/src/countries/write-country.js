// Writes country.json and code lists the way the built-in countries are written.

const INDENT = '  ';

/** Nodes of json-parser.js as text. Numbers stay as the author wrote them; patterns take one line each. */
export function writeDescription(node) {
  return write(node, '', 0, []) + '\n';
}

function write(node, indent, depth, path) {
  if (node.type !== 'object' && node.type !== 'array') return writeScalar(node);
  const inner = indent + INDENT;
  const [open, close] = node.type === 'object' ? '{}' : '[]';
  const isPattern = path[0] === 'numbers' && depth === 3;
  const items = node.type === 'object'
    ? node.entries.map(({ key, node: value }) => `${JSON.stringify(key)}: ${isPattern ? writeInLine(value) : write(value, inner, depth + 1, [...path, key])}`)
    : node.items.map(item => write(item, inner, depth + 1, [...path, '']));
  if (items.length === 0) return open + close;
  if (isPattern && node.type === 'object') return `{ ${items.join(', ')} }`;
  return `${open}\n${inner}${items.join(`,\n${inner}`)}\n${indent}${close}`;
}

function writeInLine(node) {
  if (node.type === 'object') return `{${node.entries.map(({ key, node: value }) => `${JSON.stringify(key)}: ${writeInLine(value)}`).join(', ')}}`;
  if (node.type === 'array') return `[${node.items.map(writeInLine).join(', ')}]`;
  return writeScalar(node);
}

const writeScalar = node => node.type === 'null' ? 'null' : node.type === 'number' ? node.raw : JSON.stringify(node.value);

/** @param {{columns: string[], rows: {fields: string[]}[]}} table */
export function writeCodeList({ columns, rows }) {
  return [columns, ...rows.map(row => row.fields)].map(fields => fields.join(',') + '\n').join('');
}
