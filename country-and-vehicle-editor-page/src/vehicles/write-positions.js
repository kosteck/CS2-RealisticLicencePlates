// The player's entries as a position file, format version 1 (specification 002, contracts/vehicle-positions-format-v1.md).

const two = number => String(number).padStart(2, '0');

/** With date and time, so that a new file never takes the place of an older one unasked. */
export const fileNameAt = date => `my-vehicle-plate-positions-${date.getFullYear()}${[date.getMonth() + 1, date.getDate(), date.getHours(), date.getMinutes()].map(two).join('')}.json`;

export const PLAYER_FOLDER = '%USERPROFILE%\\AppData\\LocalLow\\Colossal Order\\Cities Skylines II\\ModsData\\RealisticLicencePlates\\vehicles';
const SOURCE = 'placed on the page';

const placeEntry = ({ x, y, z, tilt, turn }) => ({ position: [x, y, z], tiltUpDegrees: tilt, ...turn ? { turnRightDegrees: turn } : {} });

/**
 * @param {string} prefab  @param {string|null} modId
 * @param {import('./editable-position.js').EditablePosition} edited
 * @param {object} [old]  the entry until now; its comment stays, and what it says about a place that has not changed
 */
export function entryOf(prefab, modId, edited, old) {
  const [about, end] = around(prefab, modId, old);
  if (!edited.hasPlates) return { ...about, plates: false, ...end };
  const sides = ['front', 'rear'].filter(side => edited.place(side)).map(side => {
    const place = placeEntry(edited.place(side));
    const before = old?.kind === edited.kind ? old[side] : null;
    const isSame = before && String(before.position) === String(place.position) && before.tiltUpDegrees === place.tiltUpDegrees && (before.turnRightDegrees ?? 0) === (place.turnRightDegrees ?? 0);
    return [side, isSame ? before : place];
  });
  return { ...about, kind: edited.kind, ...Object.fromEntries(sides), ...end };
}

/** The same places as another vehicle. */
export function sameEntryOf(prefab, modId, sameAs, old) {
  const [about, end] = around(prefab, modId, old);
  return { ...about, sameAs, ...end };
}

function around(prefab, modId, old) {
  const id = modId ? Number(modId) : old?.pdxModId;
  return [{ prefab, ...id === undefined ? {} : { pdxModId: id } }, { source: SOURCE, ...old?.comment === undefined ? {} : { comment: old.comment } }];
}

/** On one line, readable. */
function line(value) {
  if (Array.isArray(value)) return `[${value.map(line).join(', ')}]`;
  if (typeof value !== 'object' || value === null) return JSON.stringify(value);
  const fields = Object.entries(value).map(([field, inner]) => `${JSON.stringify(field)}: ${line(inner)}`);
  return fields.length > 0 ? `{ ${fields.join(', ')} }` : '{}';
}

/** One line for each side, so that people can read and compare the file. */
export function writePositionFile(entries) {
  const vehicles = entries.map(entry => `    {\n${Object.entries(entry).map(([field, value]) => `      ${JSON.stringify(field)}: ${line(value)}`).join(',\n')}\n    }`);
  return `{\n  "formatVersion": 1,\n  "vehicles": [${vehicles.length > 0 ? `\n${vehicles.join(',\n')}\n  ` : ''}]\n}\n`;
}
