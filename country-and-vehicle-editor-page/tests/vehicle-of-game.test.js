// Vehicles that use a model of the game (T035, T036).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PositionEntries } from '../src/vehicles/position-entries.js';
import { vehicleOfGame } from '../src/vehicles/vehicle-of-game.js';
import { sameEntryOf } from '../src/vehicles/write-positions.js';
import { ROOT } from './country-files.js';

const read = name => JSON.parse(readFileSync(`${ROOT}vehicle-plate-positions/${name}.json`, 'utf8'));
const { gameVersion, models } = read('vanilla-vehicle-model-ids');
const { vehicles: curated } = read('vehicle-plate-positions');

test('table of the game: only ids and vehicles that have places', () => {
  assert.match(gameVersion, /^\d+\.\d+\.\d+f\d+$/);
  const positions = new PositionEntries(curated);
  for (const [id, prefab] of Object.entries(models)) {
    assert.match(id, /^[0-9a-f]{32}$/);
    assert.notEqual(positions.stateOf(prefab), 'nothing', prefab);
  }
});

test('vehicle of the game: by the prefab of the model or by its geometry, loads are passed over', () => {
  const table = { a: 'Car08', b: 'TruckTrailer01' };
  assert.equal(vehicleOfGame([['a']], table), 'Car08');
  assert.equal(vehicleOfGame([['own copy', 'lod', 'b', 'surface']], table), 'TruckTrailer01');
  assert.equal(vehicleOfGame([['billboard'], ['lamp', 'x'], ['b']], table), 'TruckTrailer01');
  for (const unknown of [[], [['x']], [['constructor']]]) assert.equal(vehicleOfGame(unknown, table), null);
});

test('vehicle of the game: its places are taken over by one entry', () => {
  const positions = new PositionEntries(curated);
  positions.set(['My taxi', sameEntryOf('My taxi', '5', 'Car09')]);
  assert.deepEqual(positions.positionOf('My taxi').places, positions.positionOf('Car09').places);
  assert.deepEqual(positions.file.get('My taxi'), { prefab: 'My taxi', pdxModId: 5, sameAs: 'Car09', source: 'placed on the page' });
});
