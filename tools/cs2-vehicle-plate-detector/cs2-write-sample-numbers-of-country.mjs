// Writes one sample number of a country for each kind of plate, as JSON on the standard output:
// { "standard": { "whole", "row1", "row2" }, ... }. A kind without patterns is missing.
//
//     node cs2-write-sample-numbers-of-country.mjs <country folder>
//
// It is the widest number of the first 200 seeds, so that a picture shows if characters are squeezed.

import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { checkCountry } from '../../country-and-vehicle-editor-page/src/countries/country-checks.js';
import { KIND_OF_SLOT, KINDS, NumberMaker } from '../../country-and-vehicle-editor-page/src/countries/number-maker.js';
import { placeText } from '../../country-and-vehicle-editor-page/src/text-places.js';
import { ROOT } from './cs2-installed-vehicle-files.mjs';

const SEEDS = 200;

const [folder] = process.argv.slice(2);
if (!folder) {
  console.error('Usage: node cs2-write-sample-numbers-of-country.mjs <country folder>');
  process.exit(2);
}
const files = new Map(readdirSync(folder, { recursive: true, withFileTypes: true }).filter(entry => entry.isFile()).map(entry => {
  const file = path.join(entry.parentPath, entry.name);
  return [path.relative(folder, file).replaceAll('\\', '/'), new Uint8Array(readFileSync(file))];
}));
const schema = JSON.parse(readFileSync(ROOT + 'countries/country-format-v1.schema.json', 'utf8'));
const { country, lists, fonts, forbidden, canMakeNumbers, findings } = checkCountry({ files, schema });
if (!canMakeNumbers) {
  console.error(`${folder} gives no numbers: ${findings.map(({ file, reason }) => `${file}: ${reason}`).join('; ')}`);
  process.exit(1);
}

const maker = new NumberMaker(country, lists, forbidden);
const samples = {};
for (const kind of KINDS.filter(one => country.numbers[one]?.length)) {
  const designs = new Set(Object.entries(country.slots).filter(([slot]) => KIND_OF_SLOT[slot] === kind).map(([, design]) => design));
  const texts = [...designs].flatMap(design => country.designs[design].texts);
  const widthOf = number => texts.reduce((sum, text) => {
    const { left, right, squeeze } = placeText(fonts.get(text.font), number[text.show === 'number' ? 'whole' : text.show], text, country.fonts[text.font].capitalToJ);
    return sum + (right - left) / squeeze;
  }, 0);
  let widest = -Infinity;
  for (let seed = 0; seed < SEEDS; seed++) {
    const { whole, row1, row2 } = maker.make(seed, 'Car01', kind), width = widthOf({ whole, row1, row2 });
    if (width > widest) [widest, samples[kind]] = [width, { whole, row1, row2 }];
  }
}
console.log(JSON.stringify(samples));
