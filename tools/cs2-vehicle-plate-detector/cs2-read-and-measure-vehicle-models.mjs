// Lists, measures and exports the models of vehicles, with the modules of the page
// (specs/005-vehicle-plate-position-page/contracts/vehicle-model-commands-v1.md). Only reads the folders of the game.
//
//     node cs2-read-and-measure-vehicle-models.mjs list <mod id>...
//     node cs2-read-and-measure-vehicle-models.mjs find <prefab> [--mod <id>]
//     node cs2-read-and-measure-vehicle-models.mjs measure <prefab> <front|rear> --x 0 --y 0.45 --kind standard [--tilt 0] [--turn 0] [--body-ends-at 2.1] [--mod <id>]
//     node cs2-read-and-measure-vehicle-models.mjs check <prefab> <front|rear> --x 0 --y 0.45 --z 2.08 --kind standard [--tilt 0] [--turn 0] [--mod <id>]
//     node cs2-read-and-measure-vehicle-models.mjs export <prefab> <folder> [--mod <id>]
//     node cs2-read-and-measure-vehicle-models.mjs batch            (a list of such requests as JSON on the standard input)
//
// Without --mod the vehicle is one of the game. JSON on the standard output. Exit code 0: done, 1: something failed, 2: wrong use.

import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseArgs } from 'node:util';
import { bodyOf, checkPlace, measurePlace, PLATE_SIZES, SIDES } from '../../country-and-vehicle-editor-page/src/vehicle-models/plate-measuring.js';
import { findPlates } from '../../country-and-vehicle-editor-page/src/vehicle-models/plate-finder.js';
import { readBaseColour } from '../../country-and-vehicle-editor-page/src/vehicle-models/vehicle-texture.js';
import { vehicleOfGame } from '../../country-and-vehicle-editor-page/src/vehicles/vehicle-of-game.js';
import { bodyWithin, listMod, nameOfGameModel, openVehicle, readJson, ROOT } from './cs2-installed-vehicle-files.mjs';

class WrongUse extends Error {}

const NUMBERS = ['x', 'y', 'z', 'tilt', 'turn', 'bodyEndsAt'];

let last = null;                     // { key, opened }: requests about one vehicle usually follow each other
function vehicle({ prefab, mod }) {
  const key = JSON.stringify([prefab, mod ?? null]);
  if (last?.key !== key) last = { key, opened: openVehicle(prefab, mod).then(opened => ({ ...opened, body: bodyOf(opened.parts) })) };
  return last.opened;
}

async function bodyFor(request, needed) {
  const { side, kind } = request;
  if (!(side in SIDES)) throw new WrongUse(`side must be front or rear, not ${side}`);
  if (!(kind in PLATE_SIZES)) throw new WrongUse(`kind must be one of ${Object.keys(PLATE_SIZES).join(', ')}, not ${kind}`);
  for (const name of needed) if (request[name] === undefined) throw new WrongUse(`${name} is missing`);
  for (const name of NUMBERS) if (request[name] !== undefined && !Number.isFinite(request[name])) throw new WrongUse(`${name} must be a number`);
  const { body, parts } = await vehicle(request);
  if (parts.length === 0) throw new Error('The vehicle uses a model of the game and has no parts of its own.');
  return request.bodyEndsAt === undefined ? body : bodyWithin(body, side, request.bodyEndsAt);
}

const COMMANDS = {
  /** Vehicles of one mod. */
  list: ({ mod }) => listMod(mod),

  /** Plates found on the mesh. A vehicle without parts of its own names the models of the game it uses. */
  async find(request) {
    const { parts, gameModels } = await vehicle(request);
    if (parts.length > 0) return { usesModelOfGame: false, plates: findPlates(parts) };
    const { models } = readJson(ROOT + 'vehicle-plate-positions/vanilla-vehicle-model-ids.json');
    return { usesModelOfGame: true, plates: {}, vehicleOfGame: vehicleOfGame(gameModels, models) ?? null, gameModels: await Promise.all(gameModels.map(async ids => await nameOfGameModel(ids) ?? ids.join(' '))) };
  },

  /** Depth and tilt at a spot, and what is wrong there. */
  async measure({ side, kind, x, y, tilt, turn = 0, ...request }) {
    const body = await bodyFor({ side, kind, x, y, tilt, turn, ...request }, ['x', 'y']);
    const place = measurePlace(body, { side, kind, x, y, tilt, turn });
    if (!place) throw new Error(`There is no body at x=${x}, y=${y}.`);
    return { place, warnings: checkPlace(body, { side, kind, ...place }) };
  },

  /** What is wrong with a place that is given whole. */
  async check(request) {
    const body = await bodyFor(request, ['x', 'y', 'z']);
    return { warnings: checkPlace(body, { tilt: 0, turn: 0, ...request }) };
  },

  /** Files for the drawing scripts. They are parts of mods: never into git. */
  async export({ folder, ...request }) {
    if (!folder) throw new WrongUse('the folder is missing');
    const { parts, source } = await vehicle(request);
    mkdirSync(folder, { recursive: true });
    const write = (name, array) => writeFileSync(path.join(folder, name), new Uint8Array(array.buffer, array.byteOffset, array.byteLength));
    const textures = new Map(), notes = [];
    for (const surface of new Set(parts.filter(({ uv, surface }) => uv && surface).map(({ surface }) => surface))) {
      const { texture, note } = await readBaseColour(source, surface);
      if (note) notes.push(note);
      if (!texture) continue;
      const { blocks, ...sizes } = texture;
      const file = `texture-${textures.size}.bc7`;
      writeFileSync(path.join(folder, file), Buffer.concat(blocks));
      textures.set(surface, { file, ...sizes });
    }
    const model = { parts: parts.map(({ points, triangles, uv, surface }, i) => {
      write(`part-${i}.points`, points);
      write(`part-${i}.triangles`, triangles);
      const texture = textures.get(surface) ?? null;
      if (texture) write(`part-${i}.uv`, uv);
      return { points: points.length / 3, triangles: triangles.length / 3, texture };
    }), notes };
    writeFileSync(path.join(folder, 'model.json'), JSON.stringify(model));
    return { parts: parts.length, textures: textures.size, notes };
  },
};

/** One answer for each request, in their order; a failed one has "error" instead of its results. */
async function answer(requests) {
  const answers = [];
  for (const { command, ...request } of requests) {
    if (!Object.hasOwn(COMMANDS, command)) throw new WrongUse(`unknown command ${command}`);
    try {
      answers.push(await COMMANDS[command](request));
    } catch (e) {
      if (e instanceof WrongUse) throw e;
      answers.push({ error: e.message });
    }
  }
  return answers;
}

async function requestsFrom(args) {
  const { positionals: [command, ...rest], values } = parseArgs({ args, allowPositionals: true, allowNegative: false,
    options: Object.fromEntries(['mod', 'kind', 'x', 'y', 'z', 'tilt', 'turn', 'body-ends-at'].map(name => [name, { type: 'string' }])) });
  const { 'body-ends-at': bodyEndsAt, mod, kind, ...numbers } = values;
  if (bodyEndsAt !== undefined) numbers.bodyEndsAt = bodyEndsAt;
  const given = { ...Object.fromEntries(Object.entries(numbers).map(([name, value]) => [name, Number(value)])), ...mod && { mod }, ...kind && { kind } };
  if (command === 'batch') {
    let input = '';
    for await (const chunk of process.stdin.setEncoding('utf8')) input += chunk;
    return JSON.parse(input);
  }
  if (rest.length === 0) throw new WrongUse('see the first lines of this file');
  if (command === 'list') return rest.map(id => ({ command, mod: id }));
  const [prefab, second] = rest;
  return [{ command, prefab, ...command === 'export' ? { folder: second } : command === 'find' ? {} : { side: second }, ...given }];
}

try {
  const args = process.argv.slice(2);
  const answers = await answer(await requestsFrom(args));
  const isSingle = args[0] !== 'batch' && args[0] !== 'list';
  process.stdout.write(JSON.stringify(isSingle ? answers[0] : args[0] === 'list' ? answers.map((one, i) => ({ mod: args[i + 1], ...one })) : answers) + '\n');
  process.exitCode = answers.some(({ error }) => error) ? 1 : 0;
} catch (e) {
  if (!(e instanceof WrongUse) && !e.code?.startsWith('ERR_PARSE_ARGS') && !(e instanceof SyntaxError)) throw e;
  console.error(e.message);
  process.exitCode = 2;
}
