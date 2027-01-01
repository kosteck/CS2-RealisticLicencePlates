// Step 2. Finds the flat plate area at the front and rear of every listed vehicle -> vehicle-plate-positions/detected-vehicle-plates.csv.
//
//     node cs2-detect-vehicle-plate-positions.mjs [<other output file>]
//
// front/rear = [score, [x, y, z] of the centre on the outermost plane, width, height, tilt in degrees (positive: faces up), triangles].
// Metres. Score is the distance of width/height from 4.6 (European plate), lower is better. Results are candidates: check them by eye.

import { findPlates } from '../../country-and-vehicle-editor-page/src/vehicle-models/plate-finder.js';
import { DETECTED_PLATES, nameOfGameModel, openVehicle, readCsv, ROAD_VEHICLES, writeCsv } from './cs2-installed-vehicle-files.mjs';

async function detect(row) {
  try {
    const { parts, gameModels } = await openVehicle(row.prefab, row.id);
    if (parts.length > 0) return { status: 'own', geometry: [...new Set(parts.map(({ geometry }) => geometry))], plates: findPlates(parts) };
    return { status: 'vanilla', geometry: gameModels.length ? [await nameOfGameModel(gameModels[0]) ?? gameModels[0].join(' ')] : [], plates: {} };
  } catch (e) {                      // one broken vehicle must not stop the run; it is reported in the status column
    return { status: 'ERR', geometry: e.message, plates: {} };
  }
}

const asList = plate => JSON.stringify(plate ? [plate.score, plate.position, plate.width, plate.height, plate.tilt, plate.triangles] : null);

const totals = {};
const rows = [];
for (const row of readCsv(ROAD_VEHICLES)) {
  const { status, geometry, plates } = await detect(row);
  const sides = Object.keys(plates);
  const total = status !== 'own' ? status : 'own:' + (sides.length === 2 ? 'both' : sides[0] ?? 'none');
  totals[total] = (totals[total] ?? 0) + 1;
  rows.push({ ...row, we: row.has_we, status, geometry: JSON.stringify(geometry), front: asList(plates.front), rear: asList(plates.rear) });
}
writeCsv(process.argv[2] ?? DETECTED_PLATES, 'author mod id type prefab roles we status geometry front rear'.split(' '), rows);
console.log(totals);
