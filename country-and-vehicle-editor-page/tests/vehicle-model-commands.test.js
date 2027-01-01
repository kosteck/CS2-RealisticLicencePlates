// The commands for the project's own scripts (contracts/vehicle-model-commands-v1.md), on a made-up mod in a folder of its own.

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';
import { ROOT } from './country-files.js';
import { makeVehicleFiles, makeZip } from './make-vehicle-package.js';

let home;
before(async () => {
  home = mkdtempSync(path.join(tmpdir(), 'cs2-rlp-commands-'));
  const mods = path.join(home, 'AppData/LocalLow/Colossal Order/Cities Skylines II/.cache/Mods/pdx_mods');
  for (const [folder, content] of [['7_1', new Uint8Array(3)], ['7_2', new Uint8Array(await makeZip(makeVehicleFiles()).arrayBuffer())], ['8_1', new Uint8Array(3)]]) {
    mkdirSync(path.join(mods, folder, 'layouts'), { recursive: true });
    writeFileSync(path.join(mods, folder, 'Test.cok'), content);
  }
  writeFileSync(path.join(mods, '7_2/layouts/Testcar.wedefault.xml'), '');
});
after(() => rmSync(home, { recursive: true }));

function run(args, input) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [ROOT + 'tools/cs2-vehicle-plate-detector/cs2-read-and-measure-vehicle-models.mjs', ...args],
    { input, encoding: 'utf8', env: { ...process.env, USERPROFILE: home, HOME: home } });
  return { status, stderr, answer: stdout ? JSON.parse(stdout) : null };
}

test('list: vehicles of the newest version, their use and layout; damaged and missing mods are said', () => {
  const { status, answer: [car, damaged, missing] } = run(['list', '7', '8', '9']);
  assert.deepEqual(car.vehicles.map(({ prefab, type, hasOwnLayout }) => [prefab, type, hasOwnLayout]), [['Testcar', 'CarPrefab', true]]);
  assert.match(car.folder, /7_2$/);
  assert.deepEqual([damaged.vehicles, damaged.unreadable.length, missing.folder, status], [[], 1, null, 0]);
});

test('measure and check: place and warnings', () => {
  const at = ['Testcar', 'front', '--mod', '7', '--kind', 'standard', '--x=-0.1', '--y', '0.7'];
  const { status, answer } = run(['measure', ...at]);
  assert.deepEqual([status, answer.place.x, answer.place.z, answer.place.tilt, answer.warnings], [0, -0.1, 2, 0, []]);
  assert.deepEqual(run(['check', ...at, '--z', '1.9']).answer.warnings.map(({ warning }) => warning).includes('covered'), true);
});

test('export: the files hold the model', () => {
  const folder = path.join(home, 'export');
  assert.equal(run(['export', 'Testcar', folder, '--mod', '7']).status, 0);
  const { parts: [part] } = JSON.parse(readFileSync(path.join(folder, 'model.json'), 'utf8'));
  assert.deepEqual([part.points, part.triangles], [8, 12]);
  assert.equal(readFileSync(path.join(folder, 'part-0.points')).length, 8 * 3 * 8);
  assert.equal(readFileSync(path.join(folder, 'part-0.triangles')).length, 12 * 3 * 4);
});

test('batch: answers in the order of the requests, a failed one does not stop the others', () => {
  const { status, answer } = run(['batch'], JSON.stringify([{ command: 'find', prefab: 'Nothing', mod: 7 }, { command: 'find', prefab: 'Testcar', mod: 7 }]));
  assert.match(answer[0].error, /no vehicle "Nothing"/);
  assert.deepEqual([status, answer[1]], [1, { usesModelOfGame: false, plates: {} }]);
});

test('wrong use: exit code 2 and a reason', () => {
  for (const args of [[], ['fly', 'Testcar'], ['measure', 'Testcar', 'side', '--mod', '7', '--kind', 'standard', '--x', '0', '--y', '1'], ['measure', 'Testcar', 'front', '--mod', '7', '--kind', 'standard'], ['list', '--what']]) {
    const { status, stderr, answer } = run(args);
    assert.deepEqual([status, answer, stderr.length > 0], [2, null, true], args.join(' '));
  }
});
