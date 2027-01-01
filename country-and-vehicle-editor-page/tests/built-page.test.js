import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { buildPage } from '../build-country-and-vehicle-editor-page.mjs';
import { checkCountry } from '../src/countries/country-checks.js';
import { buildView, SLOTS } from '../src/countries/country-view.js';
import { KIND_OF_SLOT, NumberMaker } from '../src/countries/number-maker.js';
import { placeText } from '../src/text-places.js';
import { texts } from '../src/texts-en.js';
import { BUILT_IN, readFolder, ROOT, SCHEMA } from './country-files.js';

const vehicles = { standard: ['Car01', 'Bus01'], narrow: ['MuscleCar01'], motorcycle: ['Motorbike01'] };

test('the built page is one file that connects to nothing (SC-005)', async () => {
  const page = await buildPage();
  const [, policy] = /Content-Security-Policy" content="([^"]+)"/.exec(page);
  assert.match(policy, /^default-src 'none';/);
  assert.doesNotMatch(policy, /https?:|\*|unsafe|connect-src/);
  const script = page.slice(page.lastIndexOf('<script>') + 8, page.lastIndexOf('</script>'));
  assert.ok(policy.includes(createHash('sha256').update(script).digest('base64')), 'the rule must allow the script');
  assert.doesNotMatch(page, /\{\{\w+\}\}|<link|<script[^>]+src=/);
  const [, data] = /id="embedded-data">(.*?)<\/script>/s.exec(page);
  const addresses = page.replace(data, '').match(/(?:https?:)?\/\/[a-z0-9-]+\.[a-z0-9./-]+/gi) ?? [];
  assert.deepEqual([...new Set(addresses)], ['http://www.w3.org/2000/svg']);      // a name, not an address to load from
  assert.deepEqual(JSON.parse(data).countries.map(c => c.folder).sort(), [...BUILT_IN].sort());
});

test('real countries come before fictional ones, each group by name', async () => {
  const [, data] = /id="embedded-data">(.*?)<\/script>/s.exec(await buildPage());
  const { countries } = JSON.parse(data);
  const { fictional } = JSON.parse(readFileSync(new URL('../countries-shown-last.json', import.meta.url), 'utf8'));
  assert.deepEqual(countries.filter(one => one.isFictional).map(one => one.folder).sort(), [...fictional].sort(), 'every named folder is there');
  assert.deepEqual(countries.map(one => one.isFictional), countries.map(one => one.isFictional).sort((a, b) => a - b));
});

test('every text, tip and icon the page names is there', async () => {
  const html = readFileSync(new URL('../country-and-vehicle-editor-page.html', import.meta.url), 'utf8');
  const named = attribute => [...html.matchAll(new RegExp(`data-${attribute}="([^"]+)"`, 'g'))].map(([, name]) => name);
  for (const name of [...named('text'), ...named('label')]) assert.equal(typeof texts[name], 'string', name);
  for (const name of named('tip')) assert.equal(typeof texts.tips[name], 'string', name);
  const icons = readFileSync(new URL('../src/icons.js', import.meta.url), 'utf8');
  for (const name of named('icon')) assert.match(icons, new RegExp(`^  ${name}: '`, 'm'), name);
});

test('no country is named in the code (FR-005)', () => {
  const names = BUILT_IN.flatMap(folder => {
    const { code, name } = JSON.parse(readFileSync(`${ROOT}countries/${folder}/country.json`, 'utf8'));
    return [`['"\`]${code}['"\`]`, ...Object.values(typeof name === 'string' ? { name } : name)];
  });
  const folder = ROOT + 'country-and-vehicle-editor-page/';
  for (const file of [...readdirSync(folder + 'src', { recursive: true }).filter(f => f.endsWith('.js')).map(f => 'src/' + f), 'country-and-vehicle-editor-page.html', 'country-and-vehicle-editor-page.css', 'build-country-and-vehicle-editor-page.mjs'])
    assert.doesNotMatch(readFileSync(folder + file, 'utf8'), new RegExp(names.join('|')), file);
});

for (const folder of [...BUILT_IN.map(code => 'countries/' + code), 'tests/countries/TEST']) {
  test(`view of ${folder}: all places, texts inside the plate`, () => {
    const view = buildView({ files: readFolder(folder), folder: folder.split('/').at(-1), schema: SCHEMA, vehicles, seed: 4711 });
    assert.equal(view.verdict, 'usable');
    assert.deepEqual(view.plates.map(plate => plate.slot), SLOTS);
    for (const plate of view.plates) {
      assert.ok(plate.picture && plate.texts.length > 0, plate.slot);
      for (const text of plate.texts) assert.ok(text.left >= -2 && text.right <= plate.width + 2 && text.baseline < plate.height, plate.slot);
    }
    for (const samples of Object.values(view.samples)) assert.equal(samples.length, 8);
    structuredClone(view);                              // has to pass from the background to the page
  });
}

for (const folder of BUILT_IN) test(`countries/${folder}: no number is squeezed much, not even one with a long code`, () => {
  // FR-004 and SC-002 of specification 006: the font of the American plates is made for their size.
  const isSqueezed = squeeze => folder.startsWith('US_') ? squeeze < 1 : squeeze <= 0.85;
  const { country, lists, fonts, forbidden } = checkCountry({ files: readFolder('countries/' + folder), folder, schema: SCHEMA });
  const maker = new NumberMaker(country, lists, forbidden);
  for (const slot of SLOTS) for (let seed = 0; seed < 65536; seed += 97) {
    const number = maker.make(seed, 'Car01', KIND_OF_SLOT[slot]);
    for (const text of country.designs[country.slots[slot]].texts) {
      const shown = number[{ number: 'whole' }[text.show] ?? text.show];
      assert.ok(!isSqueezed(placeText(fonts.get(text.font), shown, text, country.fonts[text.font].capitalToJ).squeeze), `${slot}: ${shown}`);
    }
  }
});

test('a picture with other proportions is shown as the game shows it', () => {
  const files = readFolder('tests/countries/TEST');
  files.set('images/TestFrontWhite.png', files.get('images/TestRearYellow.png'));
  const view = buildView({ files, folder: null, schema: SCHEMA, vehicles });
  assert.ok(Math.abs(view.plates[0].picture.width - 520) < 1);
  assert.ok(view.findings.some(f => f.kind === 'hint' && f.reason.includes('520 mm wide instead of 440 mm')));
});

test('a broken country still shows what can be shown (FR-006)', () => {
  const files = readFolder('tests/countries/TEST');
  files.delete('images/TestFrontWhite.png');
  files.set('country.json', new TextEncoder().encode(new TextDecoder().decode(files.get('country.json')).replace('"width": 440', '"width": 440, "wheels": 4')));
  const view = buildView({ files, folder: null, schema: SCHEMA, vehicles });
  assert.equal(view.verdict, 'left out');
  assert.deepEqual(view.findings.filter(f => f.kind === 'mistake').map(f => f.reason), ['designs.front.wheels is not known']);   // as the mod, which stops here
  assert.equal(view.plates[0].picture, null);
  assert.ok(view.plates[0].texts.length > 0);
});

test('the libraries for packages of the game: exact versions, notices in the page, no WebAssembly', async () => {
  const { dependencies } = JSON.parse(readFileSync(ROOT + 'country-and-vehicle-editor-page/package.json', 'utf8'));
  const page = await buildPage();
  for (const [name, version] of Object.entries(dependencies)) {
    assert.match(version, /^\d+\.\d+\.\d+$/, name);
    assert.ok(page.includes(`${name} ${version}\n\nMIT License\n\nCopyright (c)`), name);
  }
  for (const file of ['fzstd/esm/index.mjs', 'meshoptimizer/meshopt_decoder_reference.js'])
    assert.doesNotMatch(readFileSync(`${ROOT}country-and-vehicle-editor-page/node_modules/${file}`, 'utf8'), /WebAssembly|\beval\(|new Function/, file);
});
