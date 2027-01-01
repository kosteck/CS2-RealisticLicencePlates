// Draws a plate of a country on a canvas, to be laid on the model. The places of the characters are those of the countries' part
// (text-places.js); its SVG cannot be used, because a picture made from SVG does not get the page's fonts (research R6).

import { buildView } from '../countries/country-view.js';

const PER_MILLIMETRE = 2;            // px, as in our pictures
export const SLOT = { standard: { front: 'Front', rear: 'Rear' }, narrow: { front: 'NarrowFront', rear: 'NarrowRear' }, motorcycle: { front: 'Motorcycle', rear: 'Motorcycle' } };

/** What to draw where, in millimetres: checked against the preview of the countries' part. */
export function plateOf(country, schema, slot, prefab, seed) {
  const view = buildView({ files: country.files, folder: country.folder, schema, usedCodes: new Map(), vehicles: { standard: [prefab], narrow: [prefab], motorcycle: [prefab] }, seed });
  return { plate: view.plates.find(one => one.slot === slot), fontFiles: view.fontFiles };
}

export class PlatePictures {
  #fonts = new Map();                // by country and font: { family }

  constructor(schema) { this.schema = schema; }

  async #fontOf(country, id, file) {
    const key = `${country.folder}/${id}`;
    if (!this.#fonts.has(key)) {
      const family = `vehicle-plate-font-${this.#fonts.size}`;
      this.#fonts.set(key, new FontFace(family, country.files.get(file)).load().then(face => { document.fonts.add(face); return family; }, () => 'sans-serif'));
    }
    return this.#fonts.get(key);
  }

  /** @returns {Promise<{ picture: HTMLCanvasElement, width: number, height: number } | null>}  metres; null: this country has no such plate */
  async draw(country, side, kind, prefab, seed = 0) {
    const { plate, fontFiles } = plateOf(country, this.schema, SLOT[kind][side], prefab, seed);
    if (!plate?.design) return null;
    const width = plate.picture?.width ?? plate.width;
    const left = (plate.width - width) / 2;
    const picture = document.createElement('canvas');
    picture.width = Math.round(width * PER_MILLIMETRE);
    picture.height = Math.round(plate.height * PER_MILLIMETRE);
    const context = picture.getContext('2d');
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, picture.width, picture.height);
    if (plate.picture) {
      const image = await createImageBitmap(new Blob([country.files.get(plate.picture.path)], { type: 'image/png' }));
      context.clearRect(0, 0, picture.width, picture.height);
      context.drawImage(image, 0, 0, picture.width, picture.height);
      image.close();
    }
    for (const text of plate.texts) {
      const { file, unitsPerEm } = fontFiles[text.font];
      const family = await this.#fontOf(country, text.font, file);
      context.fillStyle = /^#[0-9A-Fa-f]{6}$/.test(text.colour) ? text.colour : '#000000';
      context.font = `${text.unit * unitsPerEm * PER_MILLIMETRE}px ${family}`;
      for (const { character, x } of text.characters) {
        context.setTransform(text.squeeze, 0, 0, 1, (x - left) * PER_MILLIMETRE, text.baseline * PER_MILLIMETRE);
        context.fillText(character, 0, 0);
      }
      context.resetTransform();
    }
    return { picture, width: width / 1000, height: plate.height / 1000 };
  }
}
