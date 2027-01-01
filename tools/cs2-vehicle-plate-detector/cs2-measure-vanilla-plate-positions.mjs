// Measures depth and tilt of plates on vanilla vehicles and writes them to vehicle-plate-positions.json.
//
//     node cs2-measure-vanilla-plate-positions.mjs [--check]     (--check: writes nothing, says which entries would change)
//
// Input: vehicle-plate-positions/vanilla-plate-heights-chosen-by-eye.json: kind and height of the plate centre per side, chosen on
// the pictures of cs2-draw-vanilla-vehicles-height-grid.py. Basis: "outline" or "recess" = the mesh shows the place, "smooth" = a guess.
// The plate gets the tilt at which it lies closest to the body without entering it, unless the input fixes tiltUpDegrees.
// Optional per side: "x" = plate centre off the middle (metres, + is the vehicle's right), "bodyEndsAt" = ignore everything further out
// than this |z|, such as a plough blade. A side that is left out gets no plate (trailers have no front plate). Entries of other vehicles are kept.

import { readFileSync, writeFileSync } from 'node:fs';
import { bodyOf, measurePlace, SIDES } from '../../country-and-vehicle-editor-page/src/vehicle-models/plate-measuring.js';
import { bodyWithin, openVehicle, readJson, ROOT } from './cs2-installed-vehicle-files.mjs';

const POSITIONS = ROOT + 'vehicle-plate-positions/vehicle-plate-positions.json';
const chosen = readJson(ROOT + 'vehicle-plate-positions/vanilla-plate-heights-chosen-by-eye.json');

const entries = [];
for (const [prefab, { kind, ...sides }] of Object.entries(chosen)) {
  const body = bodyOf((await openVehicle(prefab)).parts);
  const entry = { prefab, kind, source: null }, report = [], bases = [];
  for (const side of Object.keys(SIDES).filter(one => sides[one])) {
    const { height, x = 0, tiltUpDegrees, bodyEndsAt, basis } = sides[side];
    const place = measurePlace(bodyEndsAt === undefined ? body : bodyWithin(body, side, bodyEndsAt), { side, kind, x, y: height, tilt: tiltUpDegrees });
    if (!place) throw new Error(`${prefab}, ${side}: there is no body at x=${x}, y=${height}`);
    entry[side] = { position: [place.x, place.y, place.z], tiltUpDegrees: place.tilt };
    bases.push(`${side}: ${basis}`);
    report.push(`${side}: z ${place.z.toFixed(3)}, tilt ${place.tilt}, mean gap ${Math.round(place.gap * 1000)} mm`);
  }
  entry.source = `vanilla mesh; height chosen by eye (${bases.join(', ')}), depth and tilt measured`;
  entries.push(entry);
  console.log(prefab.padEnd(26), report.join('  '));
}

const old = readFileSync(POSITIONS, 'utf8');
const positions = JSON.parse(old);
if (process.argv.includes('--check')) {
  const now = new Map(positions.vehicles.map(one => [one.prefab, JSON.stringify(one)]));
  const changed = entries.filter(one => now.get(one.prefab) !== JSON.stringify(one)).map(({ prefab }) => prefab);
  console.log(`\n${entries.length} vehicles, would change: ${changed.join(', ') || 'none'}`);
} else {
  const measured = new Map(entries.map(one => [one.prefab, one]));
  positions.vehicles = positions.vehicles.map(one => { const found = measured.get(one.prefab); measured.delete(one.prefab); return found ?? one; });
  positions.vehicles.push(...measured.values());
  // Numbers keep the look they have in the file: 0.0 stays 0.0, so that only real changes show.
  writeFileSync(POSITIONS, withDecimals(JSON.stringify(positions, null, 2)) + '\n');
}

/** Whole numbers of places are written with ".0", as in the entries already there. */
function withDecimals(text) {
  return text.replace(/("position": \[)([^\]]*)(\])|("(?:tiltUpDegrees|turnRightDegrees)": )(-?\d+)(?=[,\n])/g,
    (_, open, numbers, close, name, number) => open ? open + numbers.replace(/-?\d+(?:\.\d+)?/g, one => one.includes('.') ? one : one + '.0') + close : `${name}${number}.0`);
}
