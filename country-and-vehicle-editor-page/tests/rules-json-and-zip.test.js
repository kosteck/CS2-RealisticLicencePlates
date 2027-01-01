import assert from 'node:assert/strict';
import { test } from 'node:test';
import { deflateRawSync } from 'node:zlib';
import { checkSchemaKeywords } from '../src/countries/country-description.js';
import { readRule } from '../src/countries/forbidden-rules.js';
import { BrokenJson, parseJson, UnknownJson } from '../src/json-parser.js';
import { findCountries } from '../src/countries/open-country.js';
import { readZip, UnusableZip } from '../src/zip-reader.js';
import { SCHEMA } from './country-files.js';

test('every keyword of the schema is known', () => {
  checkSchemaKeywords(SCHEMA);
  assert.throws(() => checkSchemaKeywords({ properties: { a: { format: 'uri' } } }), /unknown keyword format/);
});

test('rules: allowed signs work', () => {
  const matches = (rule, text) => readRule(rule, true).regex.test(text);
  assert.ok(matches('^(?:SS|SA)$', 'SS'));
  assert.ok(matches('^A$', 'A\n'));                 // as in .NET
  assert.ok(!matches('^A$', 'A\nB'));
  assert.ok(matches('[^A-C0-2-]{2}', 'A3D'));
  assert.ok(matches('a{x}', 'a{x}'));
  assert.ok(matches('(?=.*66)(?!.*Z)\\d+?', 'A 66'));
  assert.ok(matches('[A\\-Z]\\]', '-]'));
});

test('rules: broken ones', () => {
  for (const rule of ['[', '[A', '(', '(A', 'A)', '*A', 'A**', 'A{2}{3}', 'A{3,2}', '[Z-A]', '\\', 'A|*', '(?:', '{2}A']) assert.equal(readRule(rule, true).kind, 'broken', rule);
});

test('rules: signs without a vouch', () => {
  for (const rule of ['(?i)a', '\\Aa', 'a\\z', '\\p{L}', '(?<n>a)', '(a)\\1', '[a-z-[aeiou]]', '[[:alpha:]]', '[]a]', '^*', '(?=a)+', '\\x41', '(?#x)'])
    assert.equal(readRule(rule, true).kind, 'unknown', rule);
  assert.equal(readRule('\\d', false).kind, 'unknown');
  assert.equal(readRule('\\S', false).kind, 'usable');
});

test('JSON: same values as JSON.parse', () => {
  const plain = node => ({ object: () => Object.fromEntries(node.entries.map(e => [e.key, plain(e.node)])), array: () => node.items.map(plain), null: () => null })[node.type]?.() ?? node.value ?? null;
  for (const text of [JSON.stringify(SCHEMA), '{"a":[],"b":{},"c":-1.5e3,"d":"\\u00e9\\n\\"","e":[true,false,null]}', ' [ 1 , 2 ] ']) {
    const { node, beyondJson } = parseJson(text);
    assert.deepEqual(plain(node), JSON.parse(text));
    assert.equal(beyondJson, null);
  }
});

test('JSON: place of a mistake, and what is beyond JSON', () => {
  assert.throws(() => parseJson('{\n"a": 1\n"b": 2}'), e => e instanceof BrokenJson && e.message.startsWith('line 3:'));
  for (const text of ['', '{', '{"a"}', '{"a":}', '[1] 2', '{"a":black}', '"a', '/* a', '"\\q"']) assert.throws(() => parseJson(text), BrokenJson, text);
  for (const text of ['[01]', '[.5]', '[0x1]', '[1,,2]', '[undefined]']) assert.throws(() => parseJson(text), UnknownJson, text);
  for (const text of ['[1,]', "['a']", '{a:1}', '[NaN]', '// a\n1', '["a\nb"]']) assert.ok(parseJson(text).beyondJson, text);
});

/** A small ZIP; pack chooses the method. */
function makeZip(files, { pack = false, size } = {}) {
  const [parts, directory] = [[], []];
  let at = 0;
  for (const [path, text] of Object.entries(files)) {
    const name = Buffer.from(path);
    const data = pack ? deflateRawSync(text) : Buffer.from(text);
    const head = Buffer.alloc(30);
    head.writeUInt32LE(0x04034B50, 0); head.writeUInt16LE(name.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014B50, 0); entry.writeUInt16LE(pack ? 8 : 0, 10); entry.writeUInt32LE(data.length, 20);
    entry.writeUInt32LE(size ?? Buffer.byteLength(text), 24); entry.writeUInt16LE(name.length, 28); entry.writeUInt32LE(at, 42);
    parts.push(head, name, data);
    directory.push(entry, name);
    at += 30 + name.length + data.length;
  }
  const list = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054B50, 0); end.writeUInt16LE(Object.keys(files).length, 10); end.writeUInt32LE(list.length, 12); end.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...parts, list, end]));
}

test('ZIP: packed or not, with one folder, several or none', async () => {
  const content = 'x'.repeat(5000);
  for (const pack of [false, true]) {
    const files = await readZip(makeZip({ 'AB/country.json': '{}', 'AB/images/ż.png': content }, { pack }));
    const [country, ...others] = findCountries(files);
    assert.equal(others.length, 0);
    assert.equal(country.folder, 'AB');
    assert.deepEqual([...country.files.keys()], ['country.json', 'images/ż.png']);
    assert.equal(new TextDecoder().decode(country.files.get('images/ż.png')), content);
  }
  const names = async files => findCountries(await readZip(makeZip(files))).map(c => c.folder);
  assert.deepEqual(await names({ 'country.json': '{}' }), [null]);
  assert.deepEqual(await names({ 'x/AB/country.json': '{}', 'x/CD/country.json': '{}', '__MACOSX/x/AB/country.json': '' }), ['AB', 'CD']);
  assert.deepEqual(await names({ 'AB/font.ttf': '' }), ['AB']);
});

test('ZIP: refused ones', async () => {
  await assert.rejects(readZip(new Uint8Array(100)), UnusableZip);
  await assert.rejects(readZip(makeZip({ 'a/../../b': '' })), /leaves its folder/);
  await assert.rejects(readZip(makeZip({ a: 'x' }, { size: 1e9 })), /64 MB/);
  await assert.rejects(readZip(makeZip({ a: 'x'.repeat(1e6) }, { pack: true, size: 10 })), UnusableZip);
  await assert.rejects(readZip(makeZip({ a: 'x'.repeat(1000) }).slice(0, 500)), UnusableZip);
});
