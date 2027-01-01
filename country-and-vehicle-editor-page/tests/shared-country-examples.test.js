// The examples that the C# tests of the mod read too. A new example needs no change here.

import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { test } from 'node:test';
import { checkCountry } from '../src/countries/country-checks.js';
import { NumberMaker } from '../src/countries/number-maker.js';
import { applyChanges, BUILT_IN, readExamples, readFolder, ROOT, SCHEMA } from './country-files.js';

const usedCodes = new Map(BUILT_IN.map(code => [code, 'the built-in country']));

for (const example of readExamples('country-check-examples.json')) {
  test(`check: ${example.name}`, () => {
    const files = applyChanges(readFolder(example.start), example.changes);
    const folder = example.folder ?? example.start.split('/').at(-1);
    const { verdict, findings } = checkCountry({ files, schema: SCHEMA, folder, usedCodes: example.beside === 'builtIn' ? usedCodes : undefined });
    const mistakes = findings.filter(f => f.kind === 'mistake');
    const { usable, files: expectedFiles, mentions, page } = example.expected;
    assert.equal(verdict, !usable ? 'left out' : page === 'unknown' ? 'uncertain' : 'usable', JSON.stringify(findings));
    assert.deepEqual([...new Set(mistakes.map(f => f.file))].sort(), [...expectedFiles].sort());
    if (mentions) assert.ok(mistakes.some(f => f.reason.includes(mentions)), JSON.stringify(mistakes));
  });
}

readExamples('number-examples.json').forEach((example, i) => {
  test(`number ${i + 1}: ${example.whole}`, () => {
    const files = applyChanges(readFolder(example.country), example.changes);
    const { verdict, country, lists, forbidden } = checkCountry({ files, schema: SCHEMA });
    assert.equal(verdict, 'usable');
    const { whole, row1, row2 } = new NumberMaker(country, lists, forbidden, example.home).make(example.seed, example.vehicle, example.kind);
    assert.deepEqual({ whole, row1, row2 }, { whole: example.whole, row1: example.row1, row2: example.row2 });
  });
});

test('every folder in countries has checksums', () => {
  const countries = readdirSync(ROOT + 'countries', { withFileTypes: true }).filter(e => e.isDirectory()).map(e => 'countries/' + e.name);
  assert.deepEqual([...new Set(readExamples('number-checksums-all-seeds.json').map(e => e.country))].sort(), [...countries, 'tests/countries/TEST'].sort());
});
