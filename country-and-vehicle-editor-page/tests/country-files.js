// Reads country folders of the repository and changes them as the shared examples say
// (specs/003-country-editor-page/contracts/shared-country-examples-v1.md).

import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const SHARED = ROOT + 'tests/shared-country-examples/';
export const SCHEMA = JSON.parse(readFileSync(ROOT + 'countries/country-format-v1.schema.json', 'utf8'));
export const BUILT_IN = readdirSync(ROOT + 'countries', { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name);

/** @returns {Map<string, Uint8Array>} */
export function readFolder(folder) {
  return new Map(readdirSync(ROOT + folder, { recursive: true, withFileTypes: true }).filter(e => e.isFile()).map(e => {
    const path = `${e.parentPath}/${e.name}`.replaceAll('\\', '/');
    return [path.slice((ROOT + folder).replaceAll('\\', '/').length + 1), new Uint8Array(readFileSync(path))];
  }));
}

export function readExamples(file) {
  const content = JSON.parse(readFileSync(SHARED + file, 'utf8'));
  assert.equal(content.formatVersion, 1);
  return content.examples;
}

const encode = text => new TextEncoder().encode(text);

export function applyChanges(files, changes) {
  for (const change of changes) {
    if (change.replace !== undefined) {
      const text = new TextDecoder().decode(files.get(change.in));
      assert.ok(text.includes(change.replace), 'nothing to replace: ' + change.replace);
      files.set(change.in, encode(text.replaceAll(change.replace, () => change.with)));
    } else if (change.delete !== undefined) assert.ok(files.delete(change.delete));
    else if (change.write !== undefined) files.set(change.write, encode(change.text));
    else if (change.cut !== undefined) files.set(change.cut, files.get(change.cut).slice(0, change.bytes));
    else if (change.copy !== undefined) files.set(change.to, new Uint8Array(readFileSync(SHARED + 'files/' + change.copy)));
    else assert.fail('unknown change: ' + JSON.stringify(change));
  }
  return files;
}
