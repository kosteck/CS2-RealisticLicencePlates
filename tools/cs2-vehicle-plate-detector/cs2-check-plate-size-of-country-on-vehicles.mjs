// Checks how the plates of a country, in the size of its country.json, fit all vehicles that have positions.
//
//     node cs2-check-plate-size-of-country-on-vehicles.mjs <country folder>
//
// Lists the places that are worse than with the usual size: vehicle, mod, side, how far the body stands in front of the place, how much of
// the plate it hides at the upper and lower edge, and how much of the plate has no body behind it. All places, and the vehicles that could
// not be read, are in artifacts/cs2-rlp-plate-size-check-<country>.json. Only reads the game and the mods.

import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { bodyOf, checkPlace, hiddenStrips } from '../../country-and-vehicle-editor-page/src/vehicle-models/plate-measuring.js';
import { openVehicle, readJson, ROOT } from './cs2-installed-vehicle-files.mjs';

const WORKERS = 4;
const SLOTS = { 'standard front': 'Front', 'standard rear': 'Rear', 'narrow front': 'NarrowFront', 'narrow rear': 'NarrowRear', 'motorcycle rear': 'Motorcycle' };
const SHOWN = ['covered', 'noBody'];   // the others are about the place, not the size

/** The vehicles with the places of the one they follow. */
function vehiclesWithPlaces() {
  const { vehicles } = readJson(ROOT + 'vehicle-plate-positions/vehicle-plate-positions.json');
  const entries = new Map(vehicles.map(vehicle => [vehicle.prefab, vehicle]));
  return vehicles.map(vehicle => {
    let source = vehicle;
    while (source.sameAs) source = entries.get(source.sameAs);
    return { prefab: vehicle.prefab, mod: vehicle.pdxModId ?? null, kind: source.kind, front: source.front, rear: source.rear };
  });
}

const valueOf = (warnings, name, field) => warnings.find(({ warning }) => warning === name)?.[field] ?? 0;
const rounded = value => Math.round(value * 10) / 10;

async function checkVehicle(vehicle, sizes) {
  const { prefab, mod, kind } = vehicle;
  const { parts } = await openVehicle(prefab, mod);
  if (!parts.length) throw new Error('the mod uses a model of the game');
  const body = bodyOf(parts);
  return Object.keys(sizes).filter(slot => slot.startsWith(kind + ' ') && vehicle[slot.split(' ')[1]]).map(slot => {
    const side = slot.split(' ')[1], { position: [x, y, z], tiltUpDegrees: tilt, turnRightDegrees: turn = 0 } = vehicle[side];
    const place = { side, kind, x, y, z, tilt, turn };
    const [usual, own] = [checkPlace(body, place), checkPlace(body, place, sizes[slot])];
    const [usualStrips, strips] = [hiddenStrips(body, place), hiddenStrips(body, place, sizes[slot])];
    const row = { prefab, mod, side, inFront: rounded(valueOf(own, 'covered', 'millimetres')), hiddenTop: rounded(strips.top), hiddenBottom: rounded(strips.bottom),
      withoutBody: rounded(valueOf(own, 'noBody', 'share') * 100), usualHiddenTop: rounded(usualStrips.top), usualHiddenBottom: rounded(usualStrips.bottom) };
    const isNew = SHOWN.some(name => own.some(one => one.warning === name) && !usual.some(one => one.warning === name));
    return { ...row, isWorse: isNew || strips.top > usualStrips.top || strips.bottom > usualStrips.bottom };
  });
}

async function work({ vehicles, sizes }) {
  const places = [], unread = [];
  for (const vehicle of vehicles) {
    try {
      places.push(...await checkVehicle(vehicle, sizes));
    } catch (e) {
      unread.push({ prefab: vehicle.prefab, mod: vehicle.mod, reason: e.message });
    }
  }
  return { places, unread };
}

const inWorker = data => new Promise((resolve, reject) => {
  new Worker(fileURLToPath(import.meta.url), { workerData: data }).once('message', resolve).once('error', reject);
});

async function main(folder) {
  const country = JSON.parse(readFileSync(path.join(folder, 'country.json'), 'utf8'));
  const sizes = {};
  for (const [place, slot] of Object.entries(SLOTS)) {
    const design = country.designs[country.slots[slot]];
    if (design) sizes[place] = [design.width / 1000, design.height / 1000];
  }
  const vehicles = vehiclesWithPlaces();
  const parts = await Promise.all(Array.from({ length: WORKERS }, (_, i) => inWorker({ vehicles: vehicles.filter((_, at) => at % WORKERS === i), sizes })));
  const order = new Map(vehicles.map(({ prefab }, at) => [prefab, at]));
  const all = name => parts.flatMap(part => part[name]).sort((a, b) => order.get(a.prefab) - order.get(b.prefab));
  const [places, unread] = [all('places'), all('unread')];

  const worse = places.filter(({ isWorse }) => isWorse);
  const highest = name => Math.max(0, ...worse.map(place => place[name]));
  console.log('vehicle | mod | side | body in front (mm) | hidden at the top (mm) | hidden at the bottom (mm) | without a body (%)');
  for (const p of worse) console.log([p.prefab, p.mod ?? 'game', p.side, p.inFront, p.hiddenTop, p.hiddenBottom, p.withoutBody].join(' | '));
  console.log(`\n${places.length} places on ${vehicles.length - unread.length} vehicles checked. Worse than with the usual size: ${worse.length} places on ${new Set(worse.map(({ prefab }) => prefab)).size} vehicles.`);
  console.log(`Hidden there at most ${highest('hiddenTop')} mm at the top and ${highest('hiddenBottom')} mm at the bottom.`);
  for (const { prefab, mod, reason } of unread) console.log(`not read: ${prefab} (${mod ?? 'game'}): ${reason}`);
  mkdirSync(ROOT + 'artifacts', { recursive: true });
  const file = ROOT + `artifacts/cs2-rlp-plate-size-check-${country.code}.json`;
  writeFileSync(file, JSON.stringify({ country: country.code, places, unread }, null, 1) + '\n');
  console.log(file);
}

if (!isMainThread) parentPort.postMessage(await work(workerData));
else if (process.argv[2]) await main(process.argv[2]);
else {
  console.error('Usage: node cs2-check-plate-size-of-country-on-vehicles.mjs <country folder>');
  process.exit(2);
}
