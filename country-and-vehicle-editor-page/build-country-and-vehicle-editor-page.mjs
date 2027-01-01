// Makes the page as one file, artifacts/cs2-realistic-licence-plates-editor.html. Change its sources, never the result.
//
//     npm --prefix country-and-vehicle-editor-page run build

import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const HERE = fileURLToPath(new URL('./', import.meta.url));
const ROOT = fileURLToPath(new URL('../', import.meta.url));
export const RESULT = ROOT + 'artifacts/cs2-realistic-licence-plates-editor.html';

const readJson = path => JSON.parse(readFileSync(ROOT + path, 'utf8').replace(/^\uFEFF/, ''));

async function bundle(entry, plugins = []) {
  const { outputFiles: [file] } = await build({ entryPoints: [HERE + entry], bundle: true, write: false, format: 'iife', target: 'es2023', charset: 'utf8', legalComments: 'none', plugins });
  return file.text;
}

/** Built-in countries are whatever folders there are; no name of a country is in the code (FR-005). Real ones come first. */
function readCountries() {
  const { fictional } = readJson('country-and-vehicle-editor-page/countries-shown-last.json');
  const folders = readdirSync(ROOT + 'countries', { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);
  const nameOf = folder => { const { name } = readJson(`countries/${folder}/country.json`); return name.en ?? name; };
  return folders.map(folder => ({ folder, isFictional: fictional.includes(folder), name: nameOf(folder) }))
    .sort((a, b) => a.isFictional - b.isFictional || a.name.localeCompare(b.name, 'en'))
    .map(({ folder, isFictional }) => ({ folder, isFictional, files: readFiles('countries/' + folder) }));
}

/** Files of a folder by path, in base64. */
function readFiles(folder) {
  const base = `${ROOT}${folder}/`.replaceAll('\\', '/');
  const files = readdirSync(base, { recursive: true, withFileTypes: true }).filter(e => e.isFile())
    .map(e => `${e.parentPath}/${e.name}`.replaceAll('\\', '/').replaceAll('//', '/').slice(base.length));
  return Object.fromEntries(files.sort().map(path => [path, readFileSync(base + path).toString('base64')]));
}

/** Names for the sample numbers, a few of each kind of plate. */
function readVehicles() {
  const names = {};
  for (const { prefab, kind } of readJson('vehicle-plate-positions/vehicle-plate-positions.json').vehicles) if (kind) (names[kind] ??= []).push(prefab);
  return Object.fromEntries(Object.entries(names).map(([kind, all]) => [kind, all.slice(0, 20)]));
}

/** The licences ask for their text in every copy, and the bundler leaves out comments. */
function softwareLicences() {
  const { dependencies } = readJson('country-and-vehicle-editor-page/package.json');
  return Object.entries(dependencies).map(([name, version]) => {
    const folder = `${HERE}node_modules/${name}/`;
    const file = readdirSync(folder).find(f => /^licen[cs]e/i.test(f));
    return `${name} ${version}\n\n${readFileSync(folder + file, 'utf8').trim()}`;
  }).join('\n\n\n').replaceAll('\r', '').replaceAll('&', '&amp;').replaceAll('<', '&lt;');
}

export async function buildPage() {
  const script = '\n' + (await bundle('src/page.js', [{
    name: 'background workers as text',
    setup({ onResolve, onLoad }) {
      onResolve({ filter: /^background-worker-source:/ }, ({ path }) => ({ path: path.slice(path.indexOf(':') + 1), namespace: 'worker' }));
      onLoad({ filter: /.*/, namespace: 'worker' }, async ({ path }) => ({ contents: await bundle('src/' + path), loader: 'text' }));
    },
  }])).replaceAll('</script', '<\\/script').replaceAll('<!--', '<\\!--');
  const style = '\n' + readFileSync(HERE + 'country-and-vehicle-editor-page.css', 'utf8');
  const data = JSON.stringify({ schema: readJson('countries/country-format-v1.schema.json'), vehicles: readVehicles(), positions: readJson('vehicle-plate-positions/vehicle-plate-positions.json').vehicles, modelsOfGame: readJson('vehicle-plate-positions/vanilla-vehicle-model-ids.json').models, countries: readCountries(), template: readFiles('country-and-vehicle-editor-page/neutral-template') }).replaceAll('<', '\\u003c');

  // No connection to anywhere, and no script but this one.
  const hash = text => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
  const policy = `default-src 'none'; script-src ${hash(script)}; worker-src blob:; style-src ${hash(style)}; img-src blob:; font-src blob: data:; base-uri 'none'; form-action 'none'`;
  const parts = { CONTENT_SECURITY_POLICY: policy, STYLE: style, DATA: data, SCRIPT: script, MARK: readFileSync(ROOT + 'docs/cs2-rlp-visual-identity/cs2-rlp-mark.svg', 'utf8').trim(), SOFTWARE_LICENCES: softwareLicences() };
  return readFileSync(HERE + 'country-and-vehicle-editor-page.html', 'utf8').replaceAll('\r', '').replace(/\{\{(\w+)\}\}/g, (_, name) => parts[name]);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const page = await buildPage();
  mkdirSync(ROOT + 'artifacts', { recursive: true });
  writeFileSync(RESULT, page);
  console.log(`${RESULT} (${Math.round(page.length / 1024)} kB)`);
}
