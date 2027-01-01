// Runs in the background, so that a slow rule cannot block the page.

import { buildView } from './country-view.js';

const ANNOUNCED_USES = 300;

self.onmessage = ({ data: { id, input } }) => {
  const uses = new Map();
  let last = null;
  const onRule = rule => {
    const count = (uses.get(rule) ?? 0) + 1;
    uses.set(rule, count);
    if (rule !== last && count <= ANNOUNCED_USES) self.postMessage({ id, rule: last = rule });
  };
  self.postMessage({ id, view: buildView({ ...input, onRule }) });
};
