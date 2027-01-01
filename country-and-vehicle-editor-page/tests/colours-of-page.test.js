// Text and focus outline have to be readable in the light and in the dark colours (WCAG 2.2: 4.5 for text, 3 for outlines).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const css = readFileSync(new URL('../country-and-vehicle-editor-page.css', import.meta.url), 'utf8');
const colours = Object.fromEntries([...css.matchAll(/--([\w-]+): (?:light-dark\((#\w{6}), (#\w{6})\)|(#\w{6}));/g)].map(([, name, light, dark, both]) => [name, [light ?? both, dark ?? both]]));

const TEXT = [
  ...['text', 'quiet', 'good', 'bad', 'unsure'].map(name => [name, 'page']),
  ...['text', 'quiet', 'bad', 'good', 'unsure'].map(name => [name, 'raised']),
  ['text', 'selected'], ['quiet', 'selected'], ['page', 'text'], ['on-yellow', 'yellow'], ['on-asphalt', 'asphalt'], ['quiet-on-asphalt', 'asphalt'],
];
const OUTLINES = [['text', 'page'], ['text', 'raised'], ['text', 'selected'], ['on-asphalt', 'asphalt']];

function luminance(colour) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(colour.slice(i, i + 2), 16) / 255).map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a, b) {
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Warnings lie on a little of their own colour, mixed into that of the page. */
test('warnings at the fields: text is readable on their background', () => {
  const [, share] = /\.warnings li \{[^}]*color-mix\(in srgb, var\(--unsure\) (\d+)%, var\(--page\)\)/.exec(css);
  for (const mode of [0, 1]) {
    const channel = (colour, i) => parseInt(colour.slice(i, i + 2), 16);
    const mixed = '#' + [1, 3, 5].map(i => Math.round((channel(colours.unsure[mode], i) * share + channel(colours.page[mode], i) * (100 - share)) / 100).toString(16).padStart(2, '0')).join('');
    assert.ok(contrast(colours.text[mode], mixed) >= 4.5);
    assert.ok(contrast(colours.unsure[mode], mixed) >= 3);
  }
});

for (const [mode, name] of ['light', 'dark'].entries()) test(`${name} colours: text and outlines are readable`, () => {
  for (const [least, pairs] of [[4.5, TEXT], [3, OUTLINES]]) for (const [front, back] of pairs) {
    const found = contrast(colours[front][mode], colours[back][mode]);
    assert.ok(found >= least, `${front} on ${back}: ${found.toFixed(2)}`);
  }
});
