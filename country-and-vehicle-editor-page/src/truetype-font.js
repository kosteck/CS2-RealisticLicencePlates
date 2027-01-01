// Reads a TrueType font: which characters it has (same rules as TrueTypeCharacterReader.cs, because the verdict depends on it)
// and the measures that Write Everywhere places text with (research R3 and R4 of specification 003).

import { texts } from './texts-en.js';

export class DamagedFont extends Error {}

const MAX_OFFSET = Math.floor(0x7FFFFFFF / 4);

export class TrueTypeFont {
  /** @param {Uint8Array} data */
  constructor(data) {
    this.data = data;
    this.tables = new Map();
    for (let i = 0, count = this.u16(4); i < count; i++) {
      const at = 12 + 16 * i;
      const name = String.fromCharCode(this.u8(at), this.u8(at + 1), this.u8(at + 2), this.u8(at + 3));
      this.tables.set(name, this.offset(at + 8));
    }
    const cmap = this.table('cmap');
    this.map = 0;
    for (let i = 0, count = this.u16(cmap + 2); i < count; i++) {
      const platform = this.u16(cmap + 4 + 8 * i);
      const encoding = this.u16(cmap + 6 + 8 * i);
      if (platform === 0 || platform === 3 && (encoding === 1 || encoding === 10)) this.map = cmap + this.offset(cmap + 8 + 8 * i);
    }
    if (this.map === 0) throw new DamagedFont(texts.fontNoCharacterTable);
    this.format = this.u16(this.map);
    if (![0, 4, 6, 12].includes(this.format)) throw new DamagedFont(texts.fontCharacterTableUnknown(this.format));
  }

  has(character) { return this.glyph(character) !== 0; }

  /** Is there a shape, not only an empty place as for a space? */
  hasShape(character) {
    const glyph = this.glyph(character);
    return glyph !== 0 && this.placeOf(glyph).length !== 0;
  }

  glyph(character) {
    const map = this.map;
    if (this.format === 0) return character < 256 ? this.u8(map + 6 + character) : 0;
    if (this.format === 4) return this.glyphOfFormat4(character);
    if (this.format === 6) {
      const index = character - this.u16(map + 6);
      return index >= 0 && index < this.u16(map + 8) ? this.u16(map + 10 + 2 * index) : 0;
    }
    for (let i = 0, count = this.offset(map + 12); i < count; i++) {
      const group = map + 16 + 12 * i;
      if (character >= this.offset(group) && character <= this.offset(group + 4)) return this.offset(group + 8) + character - this.offset(group);
    }
    return 0;
  }

  glyphOfFormat4(character) {
    if (character > 0xFFFF) return 0;
    const map = this.map;
    const size = this.u16(map + 6);   // two bytes per segment
    for (let i = 0; i < size; i += 2) {
      if (character > this.u16(map + 14 + i)) continue;
      const start = this.u16(map + 16 + size + i);
      if (character < start) return 0;
      const delta = this.u16(map + 16 + 2 * size + i);
      const rangeAt = map + 16 + 3 * size + i;
      const range = this.u16(rangeAt);
      if (range === 0) return (character + delta) & 0xFFFF;
      const glyph = this.u16(rangeAt + range + 2 * (character - start));
      return glyph === 0 ? 0 : (glyph + delta) & 0xFFFF;
    }
    return 0;
  }

  /** Place of the shape in the table "glyf". */
  placeOf(glyph) {
    const loca = this.table('loca');
    const isLong = this.u16(this.table('head') + 50) !== 0;
    const at = isLong ? this.offset(loca + 4 * glyph) : 2 * this.u16(loca + 2 * glyph);
    const end = isLong ? this.offset(loca + 4 * glyph + 4) : 2 * this.u16(loca + 2 * glyph + 2);
    return { at, length: end - at };
  }

  // Measures, in units of the font

  get unitsPerEm() { return this.u16(this.table('head') + 18); }

  get ascent() { return this.s16(this.table('hhea') + 4); }

  get descent() { return this.s16(this.table('hhea') + 6); }

  /** Box of the shape, or null for a glyph without one. */
  box(glyph) {
    const place = this.placeOf(glyph);
    if (place.length === 0) return null;
    const at = this.table('glyf') + place.at;
    return { left: this.s16(at + 2), bottom: this.s16(at + 4), right: this.s16(at + 6), top: this.s16(at + 8) };
  }

  /** Width the glyph takes in a line. */
  advance(glyph) {
    const count = this.u16(this.table('hhea') + 34);
    return this.u16(this.table('hmtx') + 4 * Math.min(glyph, count - 1));
  }

  /** Kerning between two glyphs as Write Everywhere reads it: only from GPOS if there is one, otherwise from kern. */
  kerning(first, second) {
    if (this.tables.has('GPOS')) return this.kerningFromGpos(first, second);
    return this.tables.has('kern') ? this.kerningFromKern(first, second) : 0;
  }

  kerningFromKern(first, second) {
    const kern = this.table('kern');
    if (this.u16(kern + 2) < 1 || this.u16(kern + 8) !== 1) return 0;
    for (let i = 0, count = this.u16(kern + 10); i < count; i++) {
      const pair = kern + 18 + 6 * i;
      if (this.u16(pair) === first && this.u16(pair + 2) === second) return this.s16(pair + 4);
    }
    return 0;
  }

  /** The first pair table that covers the first glyph and knows the pair; only plain horizontal values (as in stb_truetype). */
  kerningFromGpos(first, second) {
    const gpos = this.table('GPOS');
    if (this.u16(gpos) !== 1 || this.u16(gpos + 2) !== 0) return 0;
    const lookups = gpos + this.u16(gpos + 8);
    for (let i = 0, count = this.u16(lookups); i < count; i++) {
      const lookup = lookups + this.u16(lookups + 2 + 2 * i);
      if (this.u16(lookup) !== 2) continue;
      for (let k = 0, tables = this.u16(lookup + 4); k < tables; k++) {
        const at = lookup + this.u16(lookup + 6 + 2 * k);
        const format = this.u16(at);
        const covered = this.coverageIndex(at + this.u16(at + 2), first);
        if (covered < 0 || format !== 1 && format !== 2) continue;
        if (this.u16(at + 4) !== 4 || this.u16(at + 6) !== 0) return 0;
        if (format === 1) {
          const pairs = at + this.u16(at + 10 + 2 * covered);
          for (let p = 0, all = this.u16(pairs); p < all; p++) if (this.u16(pairs + 2 + 4 * p) === second) return this.s16(pairs + 4 + 4 * p);
        } else {
          const class1 = this.glyphClass(at + this.u16(at + 8), first);
          const class2 = this.glyphClass(at + this.u16(at + 10), second);
          const count2 = this.u16(at + 14);
          if (class1 < this.u16(at + 12) && class2 < count2) return this.s16(at + 16 + 2 * (class1 * count2 + class2));
        }
      }
    }
    return 0;
  }

  coverageIndex(at, glyph) {
    const count = this.u16(at + 2);
    if (this.u16(at) === 1) {
      for (let i = 0; i < count; i++) if (this.u16(at + 4 + 2 * i) === glyph) return i;
    } else {
      for (let i = 0; i < count; i++) {
        const range = at + 4 + 6 * i;
        if (glyph >= this.u16(range) && glyph <= this.u16(range + 2)) return this.u16(range + 4) + glyph - this.u16(range);
      }
    }
    return -1;
  }

  glyphClass(at, glyph) {
    if (this.u16(at) === 1) {
      const index = glyph - this.u16(at + 2);
      return index >= 0 && index < this.u16(at + 4) ? this.u16(at + 6 + 2 * index) : 0;
    }
    for (let i = 0, count = this.u16(at + 2); i < count; i++) {
      const range = at + 4 + 6 * i;
      if (glyph >= this.u16(range) && glyph <= this.u16(range + 2)) return this.u16(range + 4);
    }
    return 0;
  }

  /** Height of the capitals divided by the height of the small "j", or null if one of them is missing. */
  proposeCapitalToJ() {
    const [capital, j] = ['H', 'j'].map(c => this.has(c.charCodeAt(0)) ? this.box(this.glyph(c.charCodeAt(0))) : null);
    return capital && j ? Math.round(capital.top / j.top * 10000) / 10000 : null;
  }

  table(name) {
    const at = this.tables.get(name);
    if (at === undefined) throw new DamagedFont(texts.fontTableMissing(name));
    return at;
  }

  u8(at) {
    if (!(at >= 0 && at < this.data.length)) throw new DamagedFont(texts.fontTooShort);
    return this.data[at];
  }

  u16(at) { return (this.u8(at) << 8) | this.u8(at + 1); }

  s16(at) { return this.u16(at) << 16 >> 16; }

  offset(at) {
    const value = this.u16(at) * 0x10000 + this.u16(at + 2);
    if (value > MAX_OFFSET) throw new DamagedFont(texts.fontTableDamaged);
    return value;
  }
}
