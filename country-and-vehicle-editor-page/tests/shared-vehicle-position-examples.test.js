// The page comes to the same verdict on position files as the mod (specs/005-vehicle-plate-position-page/contracts).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { checkPositions } from '../src/vehicles/position-checks.js';
import { ROOT } from './country-files.js';

const { examples } = JSON.parse(readFileSync(ROOT + 'tests/shared-vehicle-position-examples/position-check-examples.json', 'utf8'));
const numbers = place => place ? [place.x, place.y, place.z, place.tilt, place.turn] : null;
const byName = (a, b) => String(a.prefab) < String(b.prefab) ? -1 : 1;

for (const { name, curated, file, mistakes, result } of examples) test(`position file: ${name}`, () => {
  const found = checkPositions(curated.vehicles, file);
  assert.deepEqual([...found.mistakes].sort(byName).map(({ prefab }) => prefab), [...mistakes].sort(byName).map(({ prefab }) => prefab));
  for (const { prefab, field } of mistakes) {
    const mistake = found.mistakes.find(one => one.prefab === prefab);
    assert.ok(mistake.reason.length > 0);
    if (field !== null) assert.ok(mistake.reason.includes(`"${field}"`) || mistake.field === field, `${field}: ${mistake.reason}`);
  }
  for (const [prefab, wanted] of Object.entries(result)) {
    const places = found.placesOf(prefab);
    if (wanted === false) assert.equal(places, null, prefab);
    else assert.deepEqual({ kind: (places.front ?? places.rear).kind, front: numbers(places.front), rear: numbers(places.rear) }, wanted, prefab);
  }
  for (const prefab of found.entries.keys()) assert.ok(prefab in result || prefab.startsWith('Prop_'), `not expected: ${prefab}`);
});

test('position file: names from the file cannot disturb the page', () => {
  const text = '{ "formatVersion": 1, "vehicles": [{ "prefab": "__proto__", "plates": false }, { "prefab": "constructor", "sameAs": "toString" }, { "__proto__": 1, "prefab": "X", "plates": false }] }';
  const { mistakes, entries } = checkPositions([], text);
  assert.deepEqual([...entries.keys()], ['__proto__', 'Prop___proto__']);
  assert.deepEqual(mistakes.map(({ prefab }) => prefab), ['X', 'constructor']);
});
