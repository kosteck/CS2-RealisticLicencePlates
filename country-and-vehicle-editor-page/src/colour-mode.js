// Light or dark: as the system says, unless the reader chooses one.

import { remember, remembered } from './remembered.js';

const KEY = 'cs2-rlp-colour-mode';
export const MODES = ['system', 'light', 'dark'];

/** @param {HTMLElement} group  with one button for each mode, named in data-mode */
export function startColourMode(group) {
  const use = mode => {
    if (mode === 'system') delete document.documentElement.dataset.colours; else document.documentElement.dataset.colours = mode;
    for (const button of group.children) button.setAttribute('aria-pressed', String(button.dataset.mode === mode));
  };
  const kept = remembered(KEY);
  use(MODES.includes(kept) ? kept : 'system');
  for (const button of group.children) button.onclick = () => {
    use(button.dataset.mode);
    remember(KEY, button.dataset.mode);
  };
}
