/*
 * File: src/engine/prng.ts
 * Author: Nipuna Lakruwan
 * Date: 2026-11-28
 * Action: Added (new file; previously none)
 * Description: Deterministic Mulberry32 PRNG and strictly periodic 2D gradient noise
 *              generators so toroidal flow fields and stochastic patterns repeat across
 *              tile boundaries with zero discontinuity.
 */

export interface SeededRng {
  /** Uniform float in [0, 1). */
  next: () => number;
  /** Uniform float in [min, max). */
  range: (min: number, max: number) => number;
  /** Uniform integer in [min, max] inclusive. */
  int: (min: number, max: number) => number;
  /** Picks one item deterministically from a non-empty array. */
  pick: <T>(items: readonly T[]) => T;
}

/**
 * Creates a fast deterministic Mulberry32 pseudo-random number generator.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function createPrng(seed: number): SeededRng {
  let state = (Math.floor(seed) >>> 0) || 1;

  const next = (): number => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  return {
    next,
    range: (min: number, max: number) => min + next() * (max - min),
    int: (min: number, max: number) => {
      const lo = Math.ceil(min);
      const hi = Math.floor(max);
      return lo + Math.floor(next() * (hi - lo + 1));
    },
    pick: <T>(items: readonly T[]): T => items[Math.floor(next() * items.length)],
  };
}

/**
 * Quintic Perlin smoothing curve 6t^5 - 15t^4 + 10t^3 for C2-continuous interpolation.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function positiveMod(n: number, m: number): number {
  return ((n % m) + m) % m;
}

/**
 * Creates a strictly periodic 2D gradient noise function with integer period P.
 * Evaluating noise(x, y) guarantees noise(x + P, y) === noise(x, y) and
 * noise(x, y + P) === noise(x, y) across all tile boundaries.
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function createPeriodicNoise(
  seed: number,
  period: number
): (x: number, y: number) => number {
  const p = Math.max(2, Math.round(period));
  const rng = createPrng(seed ^ (p * 2654435761));
  const gx = new Float64Array(p * p);
  const gy = new Float64Array(p * p);

  for (let i = 0; i < p * p; i++) {
    const angle = rng.next() * Math.PI * 2;
    gx[i] = Math.cos(angle);
    gy[i] = Math.sin(angle);
  }

  return (x: number, y: number): number => {
    const x0 = Math.floor(x);
    const y0 = Math.floor(y);
    const fx = x - x0;
    const fy = y - y0;

    const ix0 = positiveMod(x0, p);
    const iy0 = positiveMod(y0, p);
    const ix1 = (ix0 + 1) % p;
    const iy1 = (iy0 + 1) % p;

    const i00 = iy0 * p + ix0;
    const i10 = iy0 * p + ix1;
    const i01 = iy1 * p + ix0;
    const i11 = iy1 * p + ix1;

    const n00 = gx[i00] * fx + gy[i00] * fy;
    const n10 = gx[i10] * (fx - 1) + gy[i10] * fy;
    const n01 = gx[i01] * fx + gy[i01] * (fy - 1);
    const n11 = gx[i11] * (fx - 1) + gy[i11] * (fy - 1);

    const u = fade(fx);
    const v = fade(fy);
    return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
  };
}

/**
 * Multi-octave strictly periodic fractal noise defined on normalized [0, 1) x [0, 1) torus.
 * Every octave scales by a power of 2, keeping the sum strictly periodic on [0, 1).
 * Author: Nipuna Lakruwan | Date: 2026-11-28
 */
export function createPeriodicFbm(
  seed: number,
  baseFrequency: number,
  octaves: number
): (u: number, v: number) => number {
  const count = Math.max(1, Math.min(4, Math.round(octaves)));
  const freq0 = Math.max(2, Math.round(baseFrequency));
  const layers = Array.from({ length: count }, (_, idx) => {
    const freq = freq0 * Math.pow(2, idx);
    return {
      freq,
      amp: Math.pow(0.5, idx),
      sample: createPeriodicNoise(seed + idx * 7919, freq),
    };
  });
  const totalAmp = layers.reduce((acc, layer) => acc + layer.amp, 0);

  return (u: number, v: number): number => {
    let sum = 0;
    for (const layer of layers) {
      sum += layer.sample(u * layer.freq, v * layer.freq) * layer.amp;
    }
    return sum / totalAmp;
  };
}
