// Tips: what a button does, shown at the mouse and for the keyboard. data-tip names the text in texts.tips.

import { texts } from './texts-en.js';

const PAUSE = 350;                   // ms the mouse has to rest on a button
const GAP = 8;                       // px

/** @param {HTMLElement} tip  a popover, so it lies above open dialogs too */
export function startTips(tip) {
  let timer;
  let owner = null;

  const hide = () => {
    clearTimeout(timer);
    owner?.removeAttribute('aria-describedby');
    owner = null;
    if (tip.matches(':popover-open')) tip.hidePopover();
  };
  const show = node => {
    hide();
    if (!node.isConnected) return;
    owner = node;
    tip.textContent = texts.tips[node.dataset.tip];
    tip.showPopover();
    node.setAttribute('aria-describedby', tip.id);
    const at = node.getBoundingClientRect();
    const { width, height } = tip.getBoundingClientRect();
    const isBelow = at.bottom + GAP + height <= innerHeight;
    tip.style.left = `${Math.max(GAP, Math.min(document.documentElement.clientWidth - width - GAP, at.left + at.width / 2 - width / 2))}px`;
    tip.style.top = `${isBelow ? at.bottom + GAP : at.top - GAP - height}px`;
  };
  const ownerOf = event => event.target.closest?.('[data-tip]') ?? null;

  document.addEventListener('pointerover', event => {
    if (event.pointerType === 'touch') return;
    const node = ownerOf(event);
    if (node === owner) return;
    hide();
    if (node) timer = setTimeout(show, PAUSE, node);
  });
  document.addEventListener('focusin', event => { const node = ownerOf(event); if (node && event.target.matches(':focus-visible')) show(node); });
  document.addEventListener('focusout', hide);
  document.addEventListener('pointerdown', hide);
  document.addEventListener('keydown', event => { if (event.key === 'Escape') hide(); });
  document.addEventListener('scroll', hide, { capture: true, passive: true });
}
