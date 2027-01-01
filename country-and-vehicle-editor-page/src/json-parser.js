// Reads JSON into nodes that keep what JSON.parse drops: fields given twice, how a number is written, and the line.
// Also reads what the mod tolerates beyond JSON, such as comments, and says so (research R7 of specification 003).

import { texts } from './texts-en.js';

/** No JSON: the mod leaves the country out. */
export class BrokenJson extends Error {}

/** Outside JSON, and this page does not know what the mod makes of it. */
export class UnknownJson extends Error {}

/**
 * Nodes: { type: 'object', entries: [{ key, node }] }, { type: 'array', items }, { type: 'string', value },
 * { type: 'number', value, raw }, { type: 'boolean', value }, { type: 'null' }.
 * @returns {{node: object, beyondJson: string|null}} beyondJson names the first thing that is no JSON
 */
export function parseJson(text) {
  let at = 0;
  let beyondJson = null;
  const line = () => text.slice(0, at).split('\n').length;
  const broken = (what = text[at] === undefined ? texts.jsonEnd : texts.jsonSign(text[at])) => { throw new BrokenJson(texts.jsonLine(line(), what)); };
  const unknown = what => { throw new UnknownJson(texts.jsonLine(line(), what)); };
  const beyond = what => { beyondJson ??= texts.jsonLine(line(), what); };

  function skip() {
    for (;;) {
      if (/[ \t\r\n]/.test(text[at] ?? '')) at++;
      else if (/\s/.test(text[at] ?? '')) { beyond(texts.jsonSpace); at++; }
      else if (text[at] === '/') {
        beyond(texts.jsonComment);
        const end = text[at + 1] === '/' ? /[\r\n]|$/g : text[at + 1] === '*' ? /\*\//g : broken();
        end.lastIndex = at + 2;
        const match = end.exec(text) ?? broken(texts.jsonEnd);
        at = match.index + match[0].length;
      } else return;
    }
  }

  function string() {
    const quote = text[at];
    if (quote === "'") beyond(texts.jsonQuotes);
    let value = '';
    for (at++; text[at] !== quote; at++) {
      const sign = text[at];
      if (sign === undefined) broken();
      if (sign < ' ') beyond(texts.jsonLineBreak);
      if (sign !== '\\') { value += sign; continue; }
      const escaped = text[++at];
      if (escaped === 'u') {
        const code = /^[0-9A-Fa-f]{4}/.exec(text.slice(at + 1, at + 5)) ?? broken();
        value += String.fromCharCode(parseInt(code[0], 16));
        at += 4;
      } else {
        const known = { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '\\': '\\', '"': '"', '/': '/', "'": "'" }[escaped] ?? broken();
        if (escaped === "'") beyond(texts.jsonQuotes);
        value += known;
      }
    }
    at++;
    return value;
  }

  function value() {
    const start = { line: line() };
    const sign = text[at];
    if (sign === '"' || sign === "'") return { ...start, type: 'string', value: string() };
    if (sign === '{') return { ...start, type: 'object', entries: list('}', member) };
    if (sign === '[') return { ...start, type: 'array', items: list(']', value) };
    const word = /^[-+.\w]*/.exec(text.slice(at, at + 400))[0];
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(word)) { at += word.length; return { ...start, type: 'number', value: Number(word), raw: word }; }
    if (word === 'true' || word === 'false') { at += word.length; return { ...start, type: 'boolean', value: word === 'true' }; }
    if (word === 'null') { at += word.length; return { ...start, type: 'null' }; }
    if (/^(?:NaN|-?Infinity)$/.test(word)) { beyond(word); at += word.length; return { ...start, type: 'number', value: Number(word), raw: word }; }
    if (word === 'undefined' || word === 'new' || /^[-+]?\.?\d/.test(word)) unknown(word);
    return broken();
  }

  function member() {
    let key;
    if (text[at] === '"' || text[at] === "'") key = string();
    else {
      key = /^[\w$]*/.exec(text.slice(at))[0] || broken();
      beyond(texts.jsonNameWithoutQuotes);
      at += key.length;
    }
    skip();
    if (text[at] !== ':') broken();
    at++;
    skip();
    return { key, node: value() };
  }

  function list(end, item) {
    const items = [];
    at++;
    for (;;) {
      skip();
      if (text[at] === end) {
        if (items.length > 0) beyond(texts.jsonLastComma);
        at++;
        return items;
      }
      if (text[at] === ',' && end === ']') unknown(texts.jsonTwoCommas);
      items.push(item());
      skip();
      if (text[at] === end) { at++; return items; }
      if (text[at] !== ',') broken();
      at++;
    }
  }

  skip();
  const node = value();
  skip();
  if (at < text.length) broken(texts.jsonAfterEnd);
  return { node, beyondJson };
}
