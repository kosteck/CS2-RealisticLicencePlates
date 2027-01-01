// Expected values: calculate-font-examples.py, with fontTools.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { placeText } from '../src/text-places.js';
import { TrueTypeFont } from '../src/truetype-font.js';
import { ROOT } from './country-files.js';

const examples = JSON.parse(readFileSync(new URL('font-examples.json', import.meta.url), 'utf8'));
const readFont = file => new TrueTypeFont(new Uint8Array(readFileSync(ROOT + file)));
const near = (actual, expected, what) => assert.ok(Math.abs(actual - expected) < 0.01, `${what}: ${actual} instead of ${expected}`);

for (const example of examples.fonts) {
  test(`font ${example.file}`, () => {
    const font = readFont(example.file);
    assert.equal(font.ascent, example.ascent);
    assert.equal(font.descent, example.descent);
    assert.equal(Array.from({ length: 0x250 }, (_, c) => font.has(c) ? String.fromCharCode(c) : '').join(''), example.characters);
    assert.equal(font.proposeCapitalToJ(), example.capitalToJ);
    const { left, bottom, right, top } = font.box(font.glyph(65));
    assert.deepEqual([font.advance(font.glyph(65)), left, bottom, right, top], example.A);
  });
}

for (const example of examples.places) {
  test(`places of "${example.text}" in ${example.folder}`, () => {
    const file = JSON.parse(readFileSync(`${ROOT}${example.folder}/country.json`, 'utf8')).fonts[example.font].file;
    const actual = placeText(readFont(`${example.folder}/${file}`), example.text, example.field, example.capitalToJ);
    near(actual.squeeze, example.squeeze, 'squeeze');
    near(actual.baseline, example.baseline, 'baseline');
    actual.characters.forEach((c, i) => near(c.x, example.x[i], c.character));
    assert.equal(actual.characters.length, example.x.length);
  });
}
