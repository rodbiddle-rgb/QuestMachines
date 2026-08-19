/**
 * RNG sits behind this interface so game logic never calls Math.random or crypto
 * directly. Production prototype randomness is not a certified gambling RNG.
 */
export interface Rng {
  readonly implementationId: string;
  /** Unbiased integer in [0, maxExclusive). */
  nextInt(maxExclusive: number): number;
}

function unbiasedInt(maxExclusive: number, nextUint32: () => number): number {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
    throw new Error(`nextInt maxExclusive must be a positive integer, received ${String(maxExclusive)}`);
  }
  const limit = 0x100000000 - (0x100000000 % maxExclusive);
  let x = nextUint32();
  while (x >= limit) {
    x = nextUint32();
  }
  return x % maxExclusive;
}

/** Deterministic generator for tests, Developer Mode, and simulation. */
export class SeededRng implements Rng {
  readonly implementationId = 'seeded-mulberry32';
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  private nextUint32(): number {
    // Mulberry32 — adequate for tests, not cryptographic.
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  nextInt(maxExclusive: number): number {
    return unbiasedInt(maxExclusive, () => this.nextUint32());
  }
}

export class WebCryptoRng implements Rng {
  readonly implementationId = 'webcrypto-uint32';

  private nextUint32(): number {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const value = buf[0];
    if (value === undefined) {
      throw new Error('crypto.getRandomValues returned no value');
    }
    return value;
  }

  nextInt(maxExclusive: number): number {
    return unbiasedInt(maxExclusive, () => this.nextUint32());
  }
}
