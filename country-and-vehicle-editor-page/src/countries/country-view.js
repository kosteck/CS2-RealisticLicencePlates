// Everything the page shows of a country, as plain data. Runs in the background and in tests, without a browser.

import { charactersOfNumbers, checkCountry } from './country-checks.js';
import { KIND_OF_SLOT, KINDS, NumberMaker } from './number-maker.js';
import { placeText } from '../text-places.js';

export const SLOTS = Object.keys(KIND_OF_SLOT);
const SAMPLES = 8;
const SEEDS = 65536;
const SEED_STEP = 7919;   // any number that has no factor in common with 65536

/** A pattern in one line, also one in the long form. */
export function describePattern(pattern) {
  if (pattern.pattern !== undefined) return pattern.pattern;
  return pattern.parts.map(part => {
    if (part.text !== undefined) return `"${part.text}"`;
    if (part.code !== undefined) return part.value === undefined ? `{${part.code}}` : `{${part.code}.${part.value}}`;
    if (part.digits !== undefined) return '9'.repeat(part.digits);
    if (part.from !== undefined) return `${part.from}–${part.to}`;
    if (part.letters !== undefined) return part.set === undefined ? 'L'.repeat(part.letters) : `${part.letters} of ${part.set}`;
    return part.rowBreak ? '↵' : '␣';
  }).join(' ');
}

/**
 * @param {object} input  that of checkCountry, and:
 * @param {Record<string, string[]>} input.vehicles  names of vehicles by kind of plate
 * @param {string} [input.homeRegion]
 * @param {number} [input.seed]  random number of the first sample
 * @param {Record<string, number>} [input.chosen]  number of the sample on the plates, by kind of plate
 */
export function buildView(input) {
  const { verdict, findings, country, lists, fonts, images, forbidden, canMakeNumbers } = checkCountry(input);
  const view = { verdict, findings, code: country?.code ?? null, name: country?.name ?? null, homeRegion: null, samples: {}, plates: [], fontFiles: {} };
  if (!country) return view;

  const home = country.homeRegion;
  if (canMakeNumbers) {
    if (home) {
      const names = lists.get(home.list).entries.map(entry => entry.name);
      view.homeRegion = { label: home.label, names, selected: names.includes(input.homeRegion) ? input.homeRegion : home.default };
    }
    const maker = new NumberMaker(country, lists, forbidden, input.homeRegion);
    for (const kind of KINDS) {
      const names = input.vehicles[kind];
      if (!country.numbers[kind]?.length) continue;
      view.samples[kind] = Array.from({ length: SAMPLES }, (_, i) => {
        const [seed, vehicle] = [((input.seed ?? 0) + i * SEED_STEP) % SEEDS, names[i % names.length]];
        const { whole, row1, row2, pattern } = maker.make(seed, vehicle, kind);
        return { whole, row1, row2, pattern: describePattern(pattern), seed, vehicle };
      });
    }
  }
  const needed = canMakeNumbers ? [...charactersOfNumbers(country, lists)].sort() : null;
  for (const [id, font] of fonts) {
    const lacks = needed?.filter(c => !font.has(c.charCodeAt(0))) ?? null;     // null: not known
    view.fontFiles[id] = { file: country.fonts[id].file, unitsPerEm: font.unitsPerEm, lacks };
  }
  view.plates = SLOTS.map(slot => {
    const design = country.designs?.[country.slots?.[slot]];
    if (!design || !(design.width > 0 && design.height > 0)) return { slot, design: null };
    const kind = KIND_OF_SLOT[slot];
    const number = view.samples[kind]?.[input.chosen?.[kind] ?? 0];
    const image = images.get(design.background);
    return {
      slot, design: country.slots[slot], width: design.width, height: design.height,
      // The game keeps the height and takes the width from the picture's proportions.
      picture: image ? { path: image.path, width: design.height * image.width / image.height } : null,
      texts: number ? (design.texts ?? []).flatMap(text => drawText(text, number)) : [],
    };
  });
  return view;

  function drawText(text, number) {
    const font = fonts.get(text?.font);
    const capitalToJ = country.fonts[text?.font]?.capitalToJ;
    if (!font || !(capitalToJ > 0)) return [];
    try {
      const place = placeText(font, number[{ number: 'whole', row1: 'row1', row2: 'row2' }[text.show]], text, capitalToJ);
      return place.characters.every(c => Number.isFinite(c.x)) ? [{ ...place, font: text.font, colour: text.colour }] : [];
    } catch {
      return [];   // a font that lacks the measures; the checks name it if the mod minds
    }
  }
}
