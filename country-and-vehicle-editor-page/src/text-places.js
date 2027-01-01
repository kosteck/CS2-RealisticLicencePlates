// Places the characters of a plate like Write Everywhere (WE) 2.2.1227.0, code read 2026-12-28 (research R3 of specification 003):
// Font.RecalculateBasedOnHeight, FontSystem.GetQuad and AlignVertices, WEPreCullingSystem, and PlateTemplateWriter.cs of the mod.
// Math.fround imitates its 32-bit numbers, which decide about whole pixels.

/** WE's default for "Font quality", in pixels. */
const QUALITY = 100;
const TEXT_HEIGHT_METERS = 2.25;
const PADDING = 2;                     // empty pixels on each side of a character
const CAPITAL_HEIGHT_AT_SCALE_1 = 1.0125;
const WIDTH_RESERVE = 4;               // mm, from the mod
const f = Math.fround;

/** Box in whole pixels, y downwards as in WE. */
function pixelBox(font, glyph, scale) {
  const box = font.box(glyph);
  if (!box) return { left: 0, top: 0, right: 0, bottom: 0 };
  return {
    left: Math.floor(f(box.left * scale)), top: Math.floor(f(-box.top * scale)),
    right: Math.ceil(f(box.right * scale)), bottom: Math.ceil(f(-box.bottom * scale)),
  };
}

/** WE takes the text size from "j", measured in whole pixels at a line height of 100. */
function measureFont(font) {
  const lineHeight = font.ascent - font.descent;
  const scale = f(100 / lineHeight);
  const glyph = c => font.glyph(c.charCodeAt(0));
  const heightOfJ = pixelBox(font, glyph('Á') || glyph('A'), scale).bottom - pixelBox(font, glyph('j'), scale).top;
  const height = f(f(QUALITY / heightOfJ) * 45);
  const capital = font.box(glyph('H'))?.top || font.ascent;
  return { scale: f(height / lineHeight), capital: f(f(capital / lineHeight) * height) };
}

/**
 * @param {import('./truetype-font.js').TrueTypeFont} font
 * @param {{left: number, right: number, middle: number, capitalHeight: number}} field  text field of a design, in mm
 * @param {number} capitalToJ
 * @returns {{characters: {character: string, x: number}[], baseline: number, unit: number, squeeze: number, left: number, right: number}}
 *   x: origin of the character in mm from the left edge of the plate; unit: mm per unit of the font; squeeze: factor for the width;
 *   left and right: edges of the box WE centres, empty pixels included
 */
export function placeText(font, text, field, capitalToJ) {
  const { scale, capital } = measureFont(font);
  let pen = 0;
  let previous = 0;
  let [boxLeft, boxRight] = [Infinity, -Infinity];
  const placed = [];
  for (const character of text) {
    const glyph = font.glyph(character.codePointAt(0));
    if (glyph === 0) continue;         // WE leaves it out
    if (previous !== 0) pen += Math.trunc(font.kerning(previous, glyph) * scale + 0.5);
    const box = pixelBox(font, glyph, scale);
    boxLeft = Math.min(boxLeft, pen + box.left - PADDING);
    boxRight = Math.max(boxRight, pen + box.right + PADDING);
    placed.push({ character, pen });
    pen = f(pen + Math.trunc(f(scale * font.advance(glyph)) * 10) * 0.1);
    previous = glyph;
  }
  const pixel = TEXT_HEIGHT_METERS / QUALITY * field.capitalHeight / (CAPITAL_HEIGHT_AT_SCALE_1 * capitalToJ);   // mm
  const width = placed.length === 0 ? 0 : (boxRight - boxLeft) * pixel;
  const room = field.right - field.left + WIDTH_RESERVE;
  const squeeze = width > room ? room / width : 1;
  const centre = (field.left + field.right) / 2;
  const middle = (boxLeft + boxRight) / 2;
  return {
    characters: placed.map(({ character, pen: at }) => ({ character, x: centre + (at - middle) * pixel * squeeze })),
    baseline: field.middle + capital * 0.5 * pixel,
    unit: scale * pixel,
    squeeze,
    left: centre - width * squeeze / 2,
    right: centre + width * squeeze / 2,
  };
}
