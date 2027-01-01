// Draws a plate as SVG in millimetres. Where every character goes is calculated in text-places.js; the browser only draws its shape.

const SVG = 'http://www.w3.org/2000/svg';

function element(name, attributes, ...children) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attributes)) node.setAttribute(key, value);
  node.append(...children);
  return node;
}

/**
 * @param {object} plate  from country-view.js
 * @param {(path: string) => string} pictureUrl
 * @param {(id: string) => {family: string, unitsPerEm: number}} fontOf
 * @param {string} label  for screen readers
 */
export function drawPlate(plate, pictureUrl, fontOf, label) {
  const shown = plate.picture?.width ?? plate.width;
  const left = (plate.width - shown) / 2;
  const svg = element('svg', { viewBox: `${left} 0 ${shown} ${plate.height}`, role: 'img', 'aria-label': label });
  svg.style.setProperty('--width', shown);
  svg.append(plate.picture
    ? element('image', { href: pictureUrl(plate.picture.path), x: left, y: 0, width: shown, height: plate.height, preserveAspectRatio: 'none' })
    : element('rect', { x: 0, y: 0, width: plate.width, height: plate.height, class: 'no-picture' }));
  for (const text of plate.texts) {
    const { family, unitsPerEm } = fontOf(text.font);
    const group = element('g', { fill: /^#[0-9A-Fa-f]{6}$/.test(text.colour) ? text.colour : '#000000', 'font-family': family, 'font-size': text.unit * unitsPerEm });
    for (const { character, x } of text.characters)
      group.append(element('text', { transform: `translate(${x} ${text.baseline}) scale(${text.squeeze} 1)` }, character));
    svg.append(group);
  }
  return svg;
}
