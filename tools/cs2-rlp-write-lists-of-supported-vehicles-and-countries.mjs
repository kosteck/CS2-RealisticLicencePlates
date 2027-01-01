// Writes docs/supported-vehicles.md and docs/supported-countries.md from the data of the mod, and the numbers of vehicles
// into the README and the description for Paradox Mods. Change this script or the data, never the lists.
//
//     node tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs                       (offline)
//     node tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs --update-mod-names    (first reads names and authors from the game's list on this computer)

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const POSITIONS = 'vehicle-plate-positions/vehicle-plate-positions.json';
const MOD_NAMES = 'vehicle-plate-positions/names-and-authors-of-mods-with-plate-positions.json';
const PLACES_WITH_NUMBERS = ['README.md', 'src/RealisticLicencePlates/Properties/PublishConfiguration.xml'];
const NUMBERS = /about \d+( vehicles)?, each version counted: \d+ of the game and the rest from \d+ mods/;
const SCRIPT = 'tools/cs2-rlp-write-lists-of-supported-vehicles-and-countries.mjs';
const PLATES = [['Front', 'Front'], ['Rear', 'Rear'], ['NarrowFront', 'Narrow, front'], ['NarrowRear', 'Narrow, rear'], ['Motorcycle', 'Motorcycle']];

const read = file => readFileSync(ROOT + file, 'utf8');
const readJson = file => JSON.parse(read(file).replace(/^\uFEFF/, ''));
const byText = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' }) || (a < b ? -1 : a > b ? 1 : 0);
/** Names come from other people: they must not become markup. */
const plain = text => text.replace(/\s+/g, ' ').trim().replace(/[\\`*_[\]<>|~#&]/g, '\\$&');
const table = (head, rows) => [head, head.map(() => '---'), ...rows].map(row => `| ${row.join(' | ')} |`).join('\n');
const english = text => typeof text === 'string' ? text : text.en;

/** Vehicles by mod. Ready-made props of mod authors have entries of their own, but are no vehicles. */
function readVehicles() {
  const { vehicles } = readJson(POSITIONS);
  const withPlates = vehicles.filter(({ plates }) => plates !== false);
  const isProp = ({ prefab }) => /_?Prop\d*$/.test(prefab);
  const ofMods = withPlates.filter(one => one.pdxModId && !isProp(one));
  return {
    ofGame: withPlates.filter(one => !one.pdxModId && !isProp(one)).map(({ prefab }) => prefab).sort(byText),
    byMod: Object.groupBy(ofMods, ({ pdxModId }) => pdxModId),
    vehicles: ofMods.length,
    props: withPlates.filter(isProp).length,
  };
}

function vehicleList({ ofGame, byMod, vehicles, props }) {
  const names = readJson(MOD_NAMES).mods;
  const missing = Object.keys(byMod).filter(id => !names[id]);
  if (missing.length) throw new Error(`No name in ${MOD_NAMES} for ${missing.join(', ')}. Run: node ${SCRIPT} --update-mod-names`);
  const mods = Object.entries(byMod).map(([id, all]) => ({ id, count: all.length, ...names[id] })).sort((a, b) => byText(a.name, b.name) || a.id - b.id);
  return `# Supported Vehicles

<!-- Made by ${SCRIPT}. Do not change it by hand. -->

${ofGame.length + vehicles} vehicles have plates, each version counted: ${ofGame.length} of the game and ${vehicles} from ${mods.length} mods.
The props the mod Find It makes of them have plates too, and so do ${props} ready-made props of these mods.

Your vehicle is not here? You can [place its plates yourself](vehicle-positions-guide.md).

## Mods

The number behind each mod says how many of its vehicles have plates. A mod may hold more.

${table(['Mod', 'Author', 'Vehicles', 'ID'], mods.map(({ id, name, author, count }) => [plain(name), plain(author), count, `[${id}](https://mods.paradoxplaza.com/mods/${id}/Windows)`]))}

## Vehicles of the game

By the names the game uses for them:

${ofGame.map(name => `\`${name}\``).join(', ')}
`;
}

function countryList() {
  const { fictional } = readJson('country-and-vehicle-editor-page/countries-shown-last.json');
  const countries = readdirSync(ROOT + 'countries', { withFileTypes: true }).filter(entry => entry.isDirectory()).map(({ name }) => ({ folder: name, isFictional: fictional.includes(name), ...readJson(`countries/${name}/country.json`) }))
    .sort((a, b) => a.isFictional - b.isFictional || byText(english(a.name), english(b.name)));
  const main = readFileSync(ROOT + 'countries/default-country.txt', 'utf8').trim();
  const size = ({ slots, designs }, slot) => slots[slot] ? `${designs[slots[slot]].width} x ${designs[slots[slot]].height}` : 'none';
  const codes = ({ folder, codeLists = {} }) => Object.values(codeLists).flatMap(({ file }) => {
    const [head, ...lines] = read(`countries/${folder}/${file}`).replace(/^\uFEFF/, '').trim().split(/\r?\n/).map(line => line.split(','));
    if (lines.some(line => line.length !== head.length)) throw new Error(`countries/${folder}/${file}: a comma inside a field is not supported here`);
    return lines.map(line => line[head.indexOf('codes')].split(' ').length);
  });
  const regions = country => {
    const all = codes(country);
    return all.length ? [all.length, all.reduce((sum, one) => sum + one, 0)] : ['none', 'none'];
  };
  const home = ({ homeRegion }) => homeRegion ? `${plain(english(homeRegion.label))} (at first ${plain(homeRegion.default)})` : 'none';
  return `# Supported Countries

<!-- Made by ${SCRIPT}. Do not change it by hand. -->

You choose the country in the options of the mod. At first it is ${plain(english(countries.find(({ code }) => code === main).name))}.

${table(['Country', 'Code', 'Regions', 'Area codes', 'Choice of the home region'], countries.map(one => [plain(english(one.name)) + (one.isFictional ? ', fictional' : ''), `\`${one.code}\``, ...regions(one), home(one)]))}

A region can have several area codes. Not every real region and code is included.

## Sizes of the plates

In millimetres, width x height:

${table(['Country', ...PLATES.map(([, title]) => title)], countries.map(one => [plain(english(one.name)), ...PLATES.map(([slot]) => size(one, slot))]))}

Your country is not here? You can [make its plates yourself](country-format-guide.md).
`;
}

/** All files as they should be: path in the repository and text. */
export function listsAndNumbers() {
  const vehicles = readVehicles(), mods = Object.keys(vehicles.byMod).length;
  const about = Math.round((vehicles.ofGame.length + vehicles.vehicles) / 10) * 10;
  const files = { 'docs/supported-vehicles.md': vehicleList(vehicles), 'docs/supported-countries.md': countryList() };
  for (const file of PLACES_WITH_NUMBERS) {
    const text = read(file);
    if (!NUMBERS.test(text)) throw new Error(`${file}: the sentence with the numbers of vehicles was not found`);
    files[file] = text.replace(NUMBERS, (_, word = '') => `about ${about}${word}, each version counted: ${vehicles.ofGame.length} of the game and the rest from ${mods} mods`);
  }
  return files;
}

/** Keeps the known name of a mod that the game's list does not have any more. */
async function updateModNames() {
  const { MODS_CACHE } = await import('./cs2-vehicle-plate-detector/cs2-installed-vehicle-files.mjs');
  const { items } = JSON.parse(readFileSync(path.join(MODS_CACHE, 'pdx_mods_cache.json'), 'utf8').replace(/^\uFEFF/, ''));
  const installed = new Map(items.map(item => [String(item.id), item]));
  let known = {};
  try { known = readJson(MOD_NAMES).mods; } catch (error) { if (error.code !== 'ENOENT') throw error; }
  const mods = {};
  for (const id of Object.keys(readVehicles().byMod)) {
    const item = installed.get(id);
    if (item) mods[id] = { name: item.displayName.trim(), author: item.author || 'unknown' };
    else if (known[id]) mods[id] = known[id];
  }
  writeFileSync(ROOT + MOD_NAMES, JSON.stringify({ about: `Names and authors on Paradox Mods. Made by ${SCRIPT} --update-mod-names.`, mods }, null, 2) + '\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  if (process.argv.includes('--update-mod-names')) await updateModNames();
  for (const [file, text] of Object.entries(listsAndNumbers())) {
    let old = null;
    try { old = read(file); } catch (error) { if (error.code !== 'ENOENT') throw error; }
    if (old !== text) writeFileSync(ROOT + file, text);
    console.log(`${file}: ${old === text ? 'unchanged' : 'written'}`);
  }
}
