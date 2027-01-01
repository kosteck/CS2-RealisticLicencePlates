// Simple line icons of our own on a grid of 24, in the colour of the text beside them. They never stand for a text alone: a
// button with only an icon has a label and a tip.

const SVG = 'http://www.w3.org/2000/svg';
const SHAPES = {
  flag: 'M5 21V4M5 5h13l-3 4 3 4H5',
  car: 'M3 16v-4l2-1 2-5h9l3 5 2 1v4zM5 11h14M9 16a2 2 0 1 1-4 0M19 16a2 2 0 1 1-4 0',
  system: 'M3 5h18v11H3zM8 20h8M12 16v4',
  light: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2',
  dark: 'M20 14A8.5 8.5 0 0 1 10 4a8.5 8.5 0 1 0 10 10z',
  folder: 'M3 6h6l2 2h10v11H3z',
  archive: 'M4 4h16v5H4zM5 9v11h14V9M10 13h4',
  file: 'M6 3h8l4 4v14H6zM14 3v4h4',
  add: 'M12 5v14M5 12h14',
  undo: 'M8 5L4 9l4 4M4 9h10a5 5 0 0 1 0 10h-3',
  download: 'M12 4v11M7 11l5 5 5-5M4 20h16',
  copy: 'M9 9h11v11H9zM15 9V4H4v11h5',
  help: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.7M12 16.5v.5',
  warning: 'M12 4L2.5 20h19zM12 10v5M12 17v.5',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
};

export function icon(name) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  svg.classList.add('sign');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', SHAPES[name]);
  svg.append(path);
  return svg;
}
