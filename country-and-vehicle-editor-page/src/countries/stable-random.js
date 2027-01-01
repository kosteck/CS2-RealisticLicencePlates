// The random series of the numbering contract, version 1
// (specs/001-plate-slots-country-format-numbering/contracts/numbering-algorithm-v1.md). Same as StableRandom.cs.

const MASK = 0xFFFFFFFFFFFFFFFFn;
const GOLDEN = 0x9E3779B97F4A7C15n;
const TWO_32 = 4294967296;

/** FNV-1a, 64 bit, of the UTF-8 text. */
export function hashOf(text) {
  let hash = 0xCBF29CE484222325n;
  for (const byte of new TextEncoder().encode(text)) hash = ((hash ^ BigInt(byte)) * 0x100000001B3n) & MASK;
  return hash;
}

/** SplitMix64; every value is the upper half. */
export class StableRandom {
  constructor(hash, seed) {
    this.state = hash ^ ((BigInt(seed) * GOLDEN) & MASK);
  }

  next() {
    this.state = (this.state + GOLDEN) & MASK;
    let z = this.state;
    z = ((z ^ (z >> 30n)) * 0xBF58476D1CE4E5B9n) & MASK;
    z = ((z ^ (z >> 27n)) * 0x94D049BB133111EBn) & MASK;
    return Number((z ^ (z >> 31n)) >> 32n);
  }

  /** 0 to count - 1. */
  below(count) {
    const next = this.next();
    // Beyond 2^21 the product may not fit into a double any more.
    return count <= 0x200000 ? Math.floor(next * count / TWO_32) : Number((BigInt(next) * BigInt(count)) >> 32n);
  }

  /** Position in a list of weights greater than 0. */
  weighted(weights) {
    let sum = 0;
    for (const weight of weights) sum += weight;
    const point = this.next() / TWO_32 * sum;
    sum = 0;
    for (let i = 0; i < weights.length - 1; i++) {
      sum += weights[i];
      if (point < sum) return i;
    }
    return weights.length - 1;
  }
}

/** Rounds like Math.Round of .NET: a half goes to the even neighbour. */
export function roundHalfToEven(value) {
  const rounded = Math.round(value);
  return Math.abs(value % 1) === 0.5 && rounded % 2 !== 0 ? rounded - 1 : rounded;
}
