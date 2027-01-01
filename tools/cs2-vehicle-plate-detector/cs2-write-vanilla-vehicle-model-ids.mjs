// Writes vehicle-plate-positions/vanilla-vehicle-model-ids.json: which vehicle of the game a model belongs to. Mods that repaint a
// vehicle of the game name its model by such an id. Only vehicles with a position of ours are in it, and only ids and names are written, no part of the game (research R7 of
// specification 005). Read-only for the game; run it again after an update of the game.
//
//     node tools/cs2-vehicle-plate-detector/cs2-write-vanilla-vehicle-model-ids.mjs [<folder of the game>]

import { openAsBlob, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { text, VehiclePackage } from '../../country-and-vehicle-editor-page/src/vehicle-models/vehicle-package.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const GAME = process.argv[2] ?? process.env.CS2_GAME_FOLDER ?? 'C:/Program Files (x86)/Steam/steamapps/common/Cities Skylines II';
const RESULT = path.join(ROOT, 'vehicle-plate-positions/vanilla-vehicle-model-ids.json');
const MONO_BEHAVIOUR = 114;
const HEAD = 28;                     // bytes of a MonoBehaviour before its name: game object, enabled, script

/** The objects of a Unity file (serialized file version 22, without type trees): where each one is, and its script. */
class UnityFile {
  constructor(file) {
    const bytes = this.bytes = readFileSync(file);
    if (bytes.readUInt32BE(8) !== 22) throw new Error(`${file}: version ${bytes.readUInt32BE(8)} of the format, only 22 is known`);
    const data = Number(bytes.readBigInt64BE(32));
    let p = bytes.indexOf(0, 48) + 1 + 4;
    if (bytes[p++]) throw new Error(`${file}: has type trees, which are not read here`);
    const scripts = [];
    for (let count = bytes.readInt32LE(p), i = (p += 4, 0); i < count; i++) {
      const kind = bytes.readInt32LE(p);
      scripts.push(kind === MONO_BEHAVIOUR ? bytes.readInt16LE(p + 5) : null);
      p += 7 + (kind === MONO_BEHAVIOUR ? 16 : 0) + 16;
    }
    this.objects = new Map();
    for (let count = bytes.readInt32LE(p), i = (p += 4, 0); i < count; i++) {
      p = p + 3 & ~3;
      this.objects.set(Number(bytes.readBigInt64LE(p)), { start: data + Number(bytes.readBigInt64LE(p + 8)), size: bytes.readUInt32LE(p + 16), script: scripts[bytes.readInt32LE(p + 20)] });
      p += 24;
    }
  }

  /** Text at a place, and where it ends. */
  text(at) {
    const end = at + 4 + this.bytes.readInt32LE(at);
    return [this.bytes.toString('utf8', at + 4, end), end + 3 & ~3];
  }

  /** Name of an object with a script. */
  name({ start }) {
    return this.text(start + HEAD)[0];
  }

  /** Objects of this file an object refers to. A reference is the number of the file, 0 for this one, and that of the object. */
  *references({ start, size }) {
    const end = start + size - 12;
    for (let p = this.text(start + HEAD)[1]; p <= end; p += 4) {
      if (this.bytes.readInt32LE(p) !== 0) continue;
      const id = Number(this.bytes.readBigInt64LE(p + 4));
      if (id > 0 && this.objects.has(id)) yield id;
    }
  }
}

const file = new UnityFile(path.join(GAME, 'Cities2_Data/resources.assets'));

// The game's list of prefabs: all ids, then an object for each.
const list = [...file.objects.values()].find(one => one.script !== null && one.size > 1000 && file.name(one) === 'PrefabsMap');
if (!list) throw new Error('The game has no PrefabsMap any more');
const idOf = new Map();
let [, at] = file.text(list.start + HEAD);
const count = file.bytes.readInt32LE(at);
const ids = [];
for (at += 4; ids.length < count;) { const [id, end] = file.text(at); ids.push(id); at = end; }
if (file.bytes.readInt32LE(at) !== count || !ids.every(id => /^[0-9a-f]{32}$/.test(id))) throw new Error('PrefabsMap is built in another way');
ids.forEach((id, i) => idOf.set(Number(file.bytes.readBigInt64LE(at + 4 + 12 * i + 4)), id));

const prefabs = [...idOf.keys()].map(id => ({ id, ...file.objects.get(id) })).filter(({ script }) => script !== undefined && script !== null);
const { vehicles: curated } = JSON.parse(readFileSync(path.join(ROOT, 'vehicle-plate-positions/vehicle-plate-positions.json'), 'utf8'));
const ofGame = new Set(curated.filter(({ pdxModId }) => pdxModId === undefined).map(({ prefab }) => prefab));
const kinds = new Set(prefabs.filter(one => ofGame.has(file.name(one))).map(({ script }) => script));
const vehicles = prefabs.filter(({ script }) => kinds.has(script)).map(one => ({ ...one, name: file.name(one) })).filter(({ name }) => ofGame.has(name));

// A mod names either the game's prefab of a model, or in a copy of that prefab the geometry. The prefab holds the id of its geometry
// as 16 bytes with their halves swapped; which ones are ids, the game's package tells.
const packed = await VehiclePackage.open(await openAsBlob(path.join(GAME, 'Cities2_Data/Content/Game/Blob.cok')));
const geometries = new Set();
const names = packed.names('.Geometry.cid');
for (let i = 0; i < names.length; i += 200) for (const id of await Promise.all(names.slice(i, i + 200).map(name => packed.read(name)))) geometries.add(text(id).trim());

function geometryOf({ start, size }) {
  for (let p = file.text(start + HEAD)[1]; p + 16 <= start + size; p += 4) {
    const id = file.bytes.toString('hex', p, p + 16).replace(/(.)(.)/g, '$2$1');
    if (geometries.has(id)) return id;
  }
  return null;
}

const users = new Map();             // id: [{ vehicle, isOwn }], isOwn: the model has the name of the vehicle
for (const vehicle of vehicles) for (const id of new Set(file.references(vehicle))) {
  const model = file.objects.get(id);
  if (!idOf.has(id) || !file.name(model).endsWith(' Mesh')) continue;
  for (const one of [idOf.get(id), geometryOf(model)]) if (one) {
    if (!users.has(one)) users.set(one, []);
    users.get(one).push({ vehicle: vehicle.name, isOwn: file.name(model) === `${vehicle.name} Mesh` });
  }
}

// Several vehicles may share a model: the one it is named after counts first.
const rank = ({ isOwn }) => isOwn ? 0 : 1;
const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const models = Object.fromEntries([...users].map(([id, all]) => [id, all.sort((a, b) => rank(a) - rank(b) || order(a.vehicle, b.vehicle))[0].vehicle])
  .sort(([a, one], [b, other]) => order(one, other) || order(a, b)));

const settings = readFileSync(path.join(GAME, 'Cities2_Data/globalgamemanagers')).toString('latin1');
const gameVersion = [...settings.matchAll(/\d+\.\d+\.\d+f\d+/g)].map(([version]) => version).find(version => !version.startsWith('20'));
if (!gameVersion) throw new Error('The version of the game was not found');
writeFileSync(RESULT, JSON.stringify({ gameVersion, models }, null, 2) + '\n');

const found = new Set(Object.values(models));
console.log(`game ${gameVersion}: ${Object.keys(models).length} ids of ${found.size} vehicles`);
console.log('vehicles with a position but no model:', [...ofGame].filter(name => !found.has(name)).join(', ') || 'none');
console.log('shared models:', [...users.values()].filter(all => new Set(all.map(({ vehicle }) => vehicle)).size > 1).map(all => all.map(({ vehicle }) => vehicle).join(' = ')).join('; ') || 'none');
