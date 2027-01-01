// Asks the background worker for a model. The newest request wins: one that is overtaken gives null.

import { texts } from '../texts-en.js';

const MAX_MILLISECONDS = 30_000;

export class VehicleWork {
  /** @param {() => Worker} makeWorker */
  constructor(makeWorker, maxMilliseconds = MAX_MILLISECONDS) {
    Object.assign(this, { makeWorker, maxMilliseconds, id: 0, running: null, worker: null });
  }

  /** @returns {Promise<object|null>}  a failure names the package and the reason */
  read(input) {
    // A model that is not wanted any more is not read to its end.
    if (this.running) {
      this.#stop();
      this.#finish(({ resolve }) => resolve(null));
    }
    return new Promise((resolve, reject) => {
      const id = ++this.id;
      const fail = reason => reject(new Error(texts.vehicleNotShown(input.file.name, reason)));
      this.worker ??= this.makeWorker();
      this.worker.onmessage = ({ data }) => {
        if (data.id === id) this.#finish(() => data.model ? resolve(data.model) : fail(data.reason));
      };
      this.worker.onerror = event => { this.#stop(); this.#finish(() => fail(event.message)); };
      const timer = setTimeout(() => { this.#stop(); this.#finish(() => fail(texts.vehicleTooSlow)); }, this.maxMilliseconds);
      this.running = { resolve, timer };
      this.worker.postMessage({ id, input });
    });
  }

  #finish(action) {
    const { running } = this;
    clearTimeout(running.timer);
    this.running = null;
    action(running);
  }

  #stop() {
    this.worker?.terminate();
    this.worker = null;
  }
}
