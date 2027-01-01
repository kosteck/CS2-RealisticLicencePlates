import assert from 'node:assert/strict';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkCountry, inspectFont, inspectPicture } from '../src/countries/country-checks.js';
import { addPictures, makeSurface, removePicture, replacePicture } from '../src/countries/surface-pictures.js';
import { EditableCountry, readNumberField } from '../src/countries/editable-country.js';
import { KINDS, NumberMaker } from '../src/countries/number-maker.js';
import { findCountries } from '../src/countries/open-country.js';
import { readZip } from '../src/zip-reader.js';
import { writeZip } from '../src/zip-writer.js';
import { applyChanges, BUILT_IN, readExamples, readFolder, ROOT, SCHEMA, SHARED } from './country-files.js';

const TEMPLATE = 'country-and-vehicle-editor-page/neutral-template';
const FOLDERS = [...BUILT_IN.map(code => 'countries/' + code), 'tests/countries/TEST', TEMPLATE];
const text = (country, path) => new TextDecoder().decode(country.files.get(path));
const check = (files, folder = null) => checkCountry({ files, folder, schema: SCHEMA });
const mistakes = files => check(files).findings.filter(finding => finding.kind === 'mistake').map(finding => finding.reason);
const open = folder => new EditableCountry(readFolder(folder), SCHEMA);
const plain = value => JSON.parse(JSON.stringify(value));

/** For the test of the mod, CountryEditorPageZipTests.cs: ZIPs of the page and the numbers the page shows for them. */
const zips = new Map();
function remember(name, files) {
  const code = JSON.parse(new TextDecoder().decode(files.get('country.json'))).code;
  const zip = writeZip(new Map([...files].map(([path, bytes]) => [`${code}/${path}`, bytes])));
  const { country, lists, forbidden, verdict } = check(files);
  assert.equal(verdict, 'usable', name);
  const maker = new NumberMaker(country, lists, forbidden);
  const numbers = KINDS.flatMap(kind => Array.from({ length: 40 }, (_, i) => ({ kind, vehicle: 'Car01', seed: i * 1637, ...maker.make(i * 1637, 'Car01', kind), pattern: undefined })));
  zips.set(name, { code, zip, numbers });
  return zip;
}

for (const folder of FOLDERS) {
  test(`${folder}: ZIP opened again is the same, byte for byte (FR-022)`, async () => {
    const country = open(folder);
    if (folder === TEMPLATE) { country.set(['code'], 'NEUTRAL'); country.set(['name'], 'Neutral'); }      // all it needs (SC-010)
    const zip = remember(folder.split('/').at(-1), country.files);
    const [found, ...others] = findCountries(await readZip(zip));
    assert.equal(others.length, 0);
    assert.equal(found.folder, zips.get(folder.split('/').at(-1)).code);
    assert.deepEqual([...found.files], [...country.files]);
  });

  test(`${folder}: written anew it means the same`, () => {
    const country = open(folder);
    country.write();
    for (const list of country.names(['codeLists'])) country.writeTable(list);
    const [before, after] = [readFolder(folder), country.files].map(files => check(files));
    assert.deepEqual(plain(after.country), plain(before.country));
    assert.deepEqual([...after.lists], [...before.lists]);
    assert.deepEqual(after.findings, before.findings);
  });
}

test('template: only code and name are missing', () => {
  const { findings } = check(readFolder(TEMPLATE));
  assert.deepEqual([...new Set(findings.map(finding => finding.place))].sort(), ['code', 'name']);
});

test('all shared examples: written anew they get the same verdict and mean the same', () => {
  let count = 0;
  for (const example of readExamples('country-check-examples.json')) {
    const files = applyChanges(readFolder(example.start ?? example.country), example.changes);
    const country = new EditableCountry(files, SCHEMA);
    if (country.root === null) continue;
    const [before] = [check(files)];
    country.write();
    const after = check(country.files);
    // What could not be told before may be told now, e.g. without comments.
    if (before.verdict !== 'uncertain') assert.equal(after.verdict, before.verdict, example.name);
    if (before.verdict === 'usable') assert.deepEqual(plain(after.country), plain(before.country), example.name);
    count++;
  }
  assert.ok(count > 100);
});

test('own country with three codes from a built-in one (user story 2)', async () => {
  const country = open('countries/' + BUILT_IN.find(code => open('countries/' + code).has(['homeRegion'])));
  const [list] = country.names(['codeLists']);
  while (country.table(list).rows.length > 3) country.removeRow(list, 3);
  country.set(['code'], 'MINE');
  country.set(['name'], { en: 'Mine', pl: 'Moje, "własne"' });
  country.table(list).rows.forEach((_, i) => {
    const { columns } = country.table(list);
    country.setField(list, i, columns.indexOf('name'), `Place, ${i}`);          // a comma would be a new column
    country.setField(list, i, columns.indexOf('codes'), ` X${i},Y${i} `);
  });
  country.set(['homeRegion', 'default'], 'Place 2');
  for (const kind of KINDS) {
    while (country.count(['numbers', kind])) country.remove(['numbers', kind, 0]);
    country.add(['numbers', kind], { weight: 2.5, pattern: `{${list}} 99` });
    country.add(['numbers', kind], { parts: [{ code: list }, { rowBreak: true }, { text: '-' }, { digits: 2 }] });
  }
  for (const id of country.names(['designs'])) for (let i = 0; i < country.count(['designs', id, 'texts']); i++) country.set(['designs', id, 'texts', i, 'colour'], '#001122');
  const problems = mistakes(country.files);
  assert.ok(problems.every(reason => reason.includes('lacks characters')), problems.join());      // "-" is in few fonts
  for (const kind of KINDS) country.remove(['numbers', kind, 1, 'parts', 2]);
  assert.deepEqual(mistakes(country.files), []);
  assert.match(text(country, country.table(list).path), /^Place 1,.*X1 Y1/m);
  remember('changed', country.files);
});

test('names of lists and columns: patterns and home region follow', () => {
  const code = BUILT_IN.find(c => open('countries/' + c).table(open('countries/' + c).names(['codeLists'])[0])?.columns.length > 3);
  const country = open('countries/' + code);
  const [list] = country.names(['codeLists']);
  const { columns, rows } = country.table(list);
  const other = columns.findIndex(column => !['name', 'weight', 'codes'].includes(column));
  country.renameColumn(list, other, 'province');
  country.renameList(list, 'towns');
  assert.deepEqual(mistakes(country.files), []);
  assert.match(text(country, 'country.json'), /\{towns\.province\}/);
  assert.equal(country.value(['homeRegion', 'list']), 'towns');
  const at = rows.findIndex(row => row.fields[0] === country.value(['homeRegion', 'default']));
  country.setField('towns', at, 0, 'Renamed');
  assert.equal(country.value(['homeRegion', 'default']), 'Renamed');
  country.addColumn('towns', 'note');
  assert.equal(country.table('towns').rows[0].fields.length, country.table('towns').columns.length);
  country.removeColumn('towns', country.table('towns').columns.indexOf('note'));
  assert.deepEqual(mistakes(country.files), []);
});

test('own picture, own font and moved text (user story 4)', () => {
  const country = open(TEMPLATE);
  country.set(['code'], 'LOOK');
  country.set(['name'], 'Look');
  country.set(['letters'], 'ABC');
  const other = readFolder('tests/countries/TEST');
  const [picture, fontFile] = ['images/TestRearYellow.png', [...other.keys()].find(path => path.endsWith('.ttf'))];
  assert.ok(country.addFile('images', 'Yellow.png', other.get(picture)));
  assert.ok(!country.addFile('', 'yellow.PNG', other.get(picture)));                    // one atlas in the game
  const id = country.addFont('My own, long font-name.ttf', other.get(fontFile), 1);
  assert.equal(id, 'Myownlongf');
  country.copyDesign('long', 'back');
  country.setBackground('back', 'images/Yellow.png');
  assert.ok(!country.has(['designs', 'back', 'mask']));                                 // there is no surface picture for it yet
  country.set(['designs', 'back', 'texts', 0, 'font'], id);
  country.set(['designs', 'back', 'texts', 0, 'left'], 60);
  country.set(['slots', 'Rear'], 'back');
  assert.deepEqual(mistakes(country.files), []);
  country.renameFont(id, 'mine');
  country.renameDesign('back', 'yellow');
  assert.deepEqual(country.placesOf('yellow'), ['Rear']);
  assert.deepEqual(country.usersOfFont('mine'), ['yellow']);
  assert.deepEqual(country.usersOfPicture('images/Yellow.png'), ['yellow']);
  assert.deepEqual(mistakes(country.files), []);
  assert.equal(check(country.files).country.designs.long.texts[0].left, 16);            // the copy is one
  remember('look', country.files);

  country.setBackground('yellow', 'images/PlateLong.png');
  country.set(['designs', 'yellow', 'texts', 0, 'font'], 'plate');
  country.removeFont('mine');
  assert.ok(!country.files.has('fonts/My own, long font-name.ttf'));
  assert.deepEqual(mistakes(country.files), []);
});

test('neutral surface pictures', async () => {
  const country = open(TEMPLATE);
  country.set(['code'], 'MASK');
  country.set(['name'], 'Mask');
  const picture = name => new Uint8Array(readFileSync(`${SHARED}files/${name}`));
  const hints = () => check(country.files).findings.filter(f => f.kind === 'hint').map(f => f.reason).join();
  const sizeOf = path => inspectPicture(path, country.files.get(path)).size;
  const template = readFolder(TEMPLATE).get('images/PlateLong.png');
  assert.deepEqual(await addPictures(country, [{ name: 'Mine.PNG', bytes: picture('white-52x11.png') }]), [null]);
  assert.deepEqual(sizeOf('images/Mine_MaskMap.png'), { width: 52, height: 11 });
  country.setBackground('long', 'images/Mine.png');
  assert.equal(country.value(['designs', 'long', 'mask']), 'images/Mine_MaskMap.png');
  assert.deepEqual(country.usersOfPicture('images/Mine_MaskMap.png'), ['long']);
  assert.deepEqual(mistakes(country.files), []);

  assert.equal(await replacePicture(country, 'images/Mine.png', template), null);                  // ours follows the size
  assert.deepEqual(sizeOf('images/Mine_MaskMap.png'), { width: 1040, height: 228 });
  remember('mask', country.files);

  assert.deepEqual(await addPictures(country, [{ name: 'Mine_MaskMap.png', bytes: template }]), [null]);   // the author's own comes in place of ours
  assert.equal(country.files.get('images/Mine_MaskMap.png'), template);
  assert.match((await addPictures(country, [{ name: 'Mine_MaskMap.png', bytes: template }]))[0], /Use Replace/);
  await replacePicture(country, 'images/Mine.png', picture('white-52x11.png'));                      // and is never changed by the page
  assert.equal(country.files.get('images/Mine_MaskMap.png'), template);
  assert.match(hints(), /must be 52 x 11 px/);
  await makeSurface(country, 'images/Mine.png');
  assert.doesNotMatch(hints(), /_MaskMap/);

  await addPictures(country, [{ name: 'Two.png', bytes: template }, { name: 'Two_MaskMap.png', bytes: template }]);
  assert.equal(country.files.get('images/Two_MaskMap.png'), template);                              // brought together
  await addPictures(country, [{ name: 'Gone.png', bytes: template }]);
  removePicture(country, 'images/Gone.png');
  assert.ok(![...country.files.keys()].some(path => path.includes('Gone')));
  assert.match((await addPictures(country, [{ name: 'x'.repeat(22) + '.png', bytes: template }]))[0], /21 characters/);
});

test('a country without a surface picture stays usable, with a hint', () => {
  const country = open(TEMPLATE);
  country.set(['code'], 'MASK');
  country.set(['name'], 'Mask');
  country.files.delete('images/PlateLong_MaskMap.png');
  country.remove(['designs', 'long', 'mask']);
  assert.deepEqual(mistakes(country.files), []);
  assert.ok(check(country.files).findings.some(f => f.kind === 'hint' && /no surface picture/.test(f.reason)));
});

test('surface picture goes with the background', () => {
  const country = open(TEMPLATE);
  country.setBackground('long', 'images/PlateShort.png');
  assert.equal(country.value(['designs', 'long', 'mask']), 'images/PlateShort_MaskMap.png');
});

test('other files: sources and licences, nothing the country uses', () => {
  assert.deepEqual(open(TEMPLATE).otherFiles(), ['SOURCES.md', 'fonts/SourceSansPro-LICENSE.md']);
});

test('pictures and fonts that do not fit are named with the reason', () => {
  const file = name => new Uint8Array(readFileSync(`${SHARED}files/${name}`));
  assert.deepEqual(inspectPicture('a.png', file('white-52x11.png')), { problems: [], size: { width: 52, height: 11 } });
  assert.match(inspectPicture('a.png', file('white-2047x1.png')).problems[0], /2047 x 1 px/);
  assert.match(inspectPicture('a.png', new Uint8Array(3)).problems[0], /no PNG/);
  assert.match(inspectPicture('x'.repeat(30) + '.png', file('white-52x11.png')).problems[0], /longer than 29/);
  assert.match(inspectFont(file('font-without-small-j.ttf')).problems[0], /small "j"/);
  assert.match(inspectFont(file('font-with-opentype-outlines-header.ttf')).problems[0], /no TrueType/);
  assert.match(inspectFont(readFolder(TEMPLATE).get('fonts/SourceSansPro-Regular.ttf').slice(0, 5000)).problems[0], /damaged/);
});

test('lists: added and removed with their file', () => {
  const country = open(TEMPLATE);
  country.addList('codes');
  country.addRow('codes');
  assert.ok(country.files.has('codes/codes.csv'));
  country.removeList('codes');
  assert.ok(!country.files.has('codes/codes.csv'));
});

test('parts: moved and removed', () => {
  const country = open(TEMPLATE);
  const path = ['numbers', 'standard', 0];
  country.set(path, { parts: [{ digits: 1 }, { gap: true }, { letters: 2 }] });
  country.move([...path, 'parts', 2], -1);
  country.move([...path, 'parts', 0], -1);          // stays
  assert.match(text(country, 'country.json'), /\{ "parts": \[\{"digits": 1\}, \{"letters": 2\}, \{"gap": true\}\] \}/);
});

test('what the mod tolerates is written as the schema wants it, the rest stays (research R7)', () => {
  const files = readFolder(TEMPLATE);
  const changed = new TextDecoder().decode(files.get('country.json')).replace('"width": 520', '/* x */ "Width": "520"').replace('"slots"', '"wheels": 4, "slots"');
  files.set('country.json', new TextEncoder().encode(changed));
  const country = new EditableCountry(files, SCHEMA);
  assert.ok(country.beyondJson);
  country.write();
  assert.match(text(country, 'country.json'), /"width": 520,/);
  assert.match(text(country, 'country.json'), /"wheels": 4,/);
});

test('a broken or newer country.json is left alone', () => {
  for (const content of ['{', '[]', '{"formatVersion": 2}']) assert.equal(new EditableCountry(new Map([['country.json', new TextEncoder().encode(content)]]), SCHEMA).root, null);
  assert.equal(new EditableCountry(new Map(), SCHEMA).root, null);
});

test('numbers as people type them', () => {
  assert.deepEqual(['5', ' 0,8 ', '007', '1.50', '-1', '0', 'x', '1,2,3'].map(readNumberField), [5, 0.8, 7, 1.5, -1, 0, 'x', '1,2,3']);
});

test('ZIPs for the test of the mod', () => {
  const folder = ROOT + 'artifacts/country-editor-page-zips/';
  assert.equal(zips.size, FOLDERS.length + 3);
  rmSync(folder, { recursive: true, force: true });
  mkdirSync(folder, { recursive: true });
  for (const [name, { zip }] of zips) writeFileSync(`${folder}${name}.zip`, zip);
  writeFileSync(folder + 'expected-numbers.json', JSON.stringify([...zips].map(([name, { code, numbers }]) => ({ zip: name + '.zip', code, numbers })), null, 1));
});
