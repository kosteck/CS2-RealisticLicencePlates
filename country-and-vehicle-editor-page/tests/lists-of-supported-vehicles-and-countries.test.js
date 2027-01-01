// The public lists and numbers must follow the data of the mod. Offline.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { listsAndNumbers } from '../../tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs';

const read = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');

for (const [file, wanted] of Object.entries(listsAndNumbers())) test(`${file} is up to date`, () => {
  assert.ok(read(file) === wanted, 'Run: node tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs');
});

test('the lists hold every entry that is a vehicle, and every country', () => {
  const { 'docs/supported-vehicles.md': vehicles, 'docs/supported-countries.md': countries } = listsAndNumbers();
  const entries = JSON.parse(read('vehicle-plate-positions/vehicle-plate-positions.json')).vehicles.filter(({ prefab, plates }) => plates !== false && !/_?Prop\d*$/.test(prefab));
  for (const { prefab, pdxModId } of entries) assert.ok(vehicles.includes(pdxModId ? `/mods/${pdxModId}/Windows)` : `\`${prefab}\``), prefab);
  for (const code of ['PL', 'DE', 'GB', 'UA', 'CHIRP', 'CHIRP_BAND', 'US_CA']) assert.ok(countries.includes(`\`${code}\``), code);
});

test('README and guides name the button in the options as the mod does', () => {
  const [, label] = read('src/RealisticLicencePlates/RealisticLicencePlatesSetting.cs').match(/GetOptionLabelLocaleID\(nameof\(OpenEditor\)\)\] = "([^"]+)"/);
  for (const file of ['README.md', 'docs/vehicle-positions-guide.md', 'docs/country-format-guide.md', 'src/RealisticLicencePlates/Properties/PublishConfiguration.xml']) assert.ok(read(file).includes(`"${label}"`), file);
});
