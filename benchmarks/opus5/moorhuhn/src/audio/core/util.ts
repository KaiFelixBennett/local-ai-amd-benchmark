/** Small math helpers shared by the procedural audio modules (no DOM, no Web Audio). */

export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** Uniform random number in [lo, hi). */
export const rand = (lo: number, hi: number): number => lo + Math.random() * (hi - lo);

/** 1 ± amount, uniformly distributed. */
export const jitter = (amount: number): number => 1 + (Math.random() * 2 - 1) * amount;

export const pick = <T>(items: readonly T[]): T =>
  items[Math.floor(Math.random() * items.length) % items.length] as T;

export const midiToHz = (midi: number): number => 440 * Math.pow(2, (midi - 69) / 12);

export const semis = (n: number): number => Math.pow(2, n / 12);

export const dbToGain = (db: number): number => Math.pow(10, db / 20);

/** Returns a finite number or the fallback (guards against NaN/Infinity from callers). */
export const finite = (v: number | undefined, fallback: number): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : fallback;

/** Deterministic PRNG (mulberry32) for reproducible buffers. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Smoothstep between edge0 and edge1. */
export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}
