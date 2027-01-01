// The page around its parts: texts, header, and which part is shown. A hidden part stays as it is (FR-006).

import { texts } from './texts-en.js';
import { startColourMode } from './colour-mode.js';
import { icon } from './icons.js';
import { startTips } from './tips.js';
import './countries/country-screen.js';
import './vehicles/vehicle-screen.js';

const parts = document.getElementById('parts');

function showPart(name) {
  for (const button of parts.children) {
    if (button.dataset.part === name) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
    document.getElementById(`part-${button.dataset.part}`).hidden = button.dataset.part !== name;
  }
}

document.title = texts.title;
for (const node of document.querySelectorAll('[data-text]')) node.textContent = texts[node.dataset.text];
for (const node of document.querySelectorAll('[data-label]')) node.setAttribute('aria-label', texts[node.dataset.label]);
for (const node of document.querySelectorAll('[data-icon]')) { node.querySelector('.sign')?.remove(); node.prepend(icon(node.dataset.icon)); }
parts.setAttribute('aria-label', texts.partsOfPage);
for (const button of parts.children) button.onclick = () => showPart(button.dataset.part);
startColourMode(document.getElementById('colour-mode'));
startTips(document.getElementById('tip'));
showPart('countries');
