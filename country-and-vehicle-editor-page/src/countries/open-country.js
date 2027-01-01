// Finds the countries among opened files, wherever they come from.

import { DESCRIPTION } from './country-checks.js';

/** Left by operating systems, not part of a country. */
const IGNORED = /(?:^|\/)(?:__MACOSX\/|\.DS_Store$|Thumbs\.db$|desktop\.ini$)/i;

/**
 * Every folder with a country.json is a country. Without one, all files together count as a country, so that the checks can name
 * the missing file.
 * @param {Map<string, Uint8Array>} files  by path
 * @returns {{folder: string|null, files: Map<string, Uint8Array>}[]}  folder is null if its name is not known
 */
export function findCountries(files) {
  const paths = [...files.keys()].filter(path => !IGNORED.test(path));
  const bases = paths.filter(path => path.toLowerCase().split('/').at(-1) === DESCRIPTION).map(path => path.slice(0, -DESCRIPTION.length));
  const outermost = bases.filter(base => !bases.some(other => other !== base && base.startsWith(other)));
  if (outermost.length === 0) outermost.push(commonFolder(paths));
  return outermost.map(base => ({
    folder: base === '' ? null : base.split('/').at(-2),
    files: new Map(paths.filter(path => path.startsWith(base)).map(path => [path.slice(base.length), files.get(path)])),
  }));
}

function commonFolder(paths) {
  const first = paths[0]?.split('/')[0];
  return paths.length > 0 && paths.every(path => path.startsWith(first + '/')) ? first + '/' : '';
}
