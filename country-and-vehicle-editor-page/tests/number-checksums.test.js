// All numbers of all countries, as in the C# tests of the mod. The expected values come from a third implementation in Python.

import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { checkCountry } from '../src/countries/country-checks.js';
import { NumberMaker } from '../src/countries/number-maker.js';
import { readExamples, readFolder, SCHEMA } from './country-files.js';

if (isMainThread) {
  test('all seeds give the numbers of the checksums', { concurrency: true }, async t => {
    await Promise.all(readExamples('number-checksums-all-seeds.json').map(example => t.test(`${example.country} ${example.vehicle} ${example.kind}`, async () => {
      const worker = new Worker(new URL(import.meta.url), { workerData: example });
      const actual = await new Promise((resolve, reject) => worker.once('message', resolve).once('error', reject));
      assert.equal(actual, example.sha256, 'After a change to a country run python tests/shared-country-examples/calculate-number-checksums.py');
    })));
  });
} else {
  const { country, lists, forbidden } = checkCountry({ files: readFolder(workerData.country), schema: SCHEMA });
  const maker = new NumberMaker(country, lists, forbidden);
  let text = '';
  for (let seed = 0; seed < 65536; seed++) text += maker.make(seed, workerData.vehicle, workerData.kind).whole + '\n';
  parentPort.postMessage(createHash('sha256').update(text).digest('hex'));
}
