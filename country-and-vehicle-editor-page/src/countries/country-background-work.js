// Asks the background worker for the view of a country. A rule that takes too long is stopped, named and left out (research R6).

import { texts } from '../texts-en.js';

const MAX_MILLISECONDS = 2000;

export class BackgroundWork {
  /** @param {() => Worker} makeWorker */
  constructor(makeWorker) {
    this.makeWorker = makeWorker;
    this.slowRules = new Set();
    this.id = 0;
    this.running = null;
    this.waiting = null;
  }

  /** The newest request wins; one that is overtaken before it starts gives null. */
  run(input) {
    this.waiting?.resolve(null);
    return new Promise((resolve, reject) => {
      this.waiting = { input, resolve, reject };
      if (!this.running) this.startNext();
    });
  }

  startNext() {
    this.running = this.waiting;
    this.waiting = null;
    if (this.running) this.start();
  }

  start() {
    const { input, resolve, reject } = this.running;
    const id = ++this.id;
    let rule = null;
    let timer;
    const finish = action => { clearTimeout(timer); action(); this.startNext(); };
    if (!this.worker) this.worker = this.makeWorker();
    this.worker.onmessage = ({ data }) => {
      if (data.id !== id) return;
      if (data.view) finish(() => resolve(data.view));
      else rule = data.rule;
    };
    this.worker.onerror = event => { this.stopWorker(); finish(() => reject(new Error(event.message))); };
    timer = setTimeout(() => {
      this.stopWorker();
      if (rule === null || this.slowRules.has(rule)) finish(() => reject(new Error(texts.tooSlow)));
      else {
        this.slowRules.add(rule);
        this.start();
      }
    }, MAX_MILLISECONDS);
    this.worker.postMessage({ id, input: { ...input, slowRules: this.slowRules } });
  }

  stopWorker() {
    this.worker?.terminate();
    this.worker = null;
  }
}
