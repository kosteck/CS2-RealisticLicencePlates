// Steps back (FR-021). Many changes of one field in a row, such as a drag of a slider, are one step.

const MOST = 200;

export class PositionHistory {
  #steps = [];
  #running = null;

  get isEmpty() { return this.#steps.length === 0; }

  /**
   * Before a change.
   * @param {() => object} state  what to come back to
   * @param {string|null} [field]  changes of the same field belong together until end()
   */
  add(state, field = null) {
    if (field !== null && field === this.#running) return;
    this.#running = field;
    this.#steps.push(state());
    if (this.#steps.length > MOST) this.#steps.shift();
  }

  end() { this.#running = null; }

  /** @returns {object|undefined} */
  back() {
    this.end();
    return this.#steps.pop();
  }
}
