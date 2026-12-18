/**
 * Deterministic, seed-based random number generation.
 *
 * The whole spawn system, the daily challenge and all procedural content rely
 * on this module: same seed → same round, always. No `Math.random()` anywhere
 * in gameplay code.
 */

export interface WeightedEntry<T> {
  item: T;
  weight: number;
}

export interface Rng {
  /** The seed this stream was created from. */
  readonly seed: number;
  /** Float in [0, 1). */
  next(): number;
  /** Float in [min, max). */
  range(min: number, max: number): number;
  /** Integer in [min, max] (inclusive). */
  int(min: number, max: number): number;
  /** True with probability p. */
  chance(p: number): boolean;
  /** Uniformly pick one element. Throws on empty input. */
  pick<T>(items: readonly T[]): T;
  /** Pick an element with probability proportional to its weight. */
  weighted<T>(entries: readonly WeightedEntry<T>[]): T;
  /** Fisher–Yates shuffle (returns a new array). */
  shuffle<T>(items: readonly T[]): T[];
  /** Derive a new, independent but deterministic stream. */
  fork(salt: string): Rng;
}

/**
 * cyrb128-style string hash → 32-bit seed. Fast, stable across runs and
 * platforms (no locale or timezone dependence).
 */
export function hashSeed(input: string): number {
  let h1 = 0xdeadbeef ^ input.length;
  let h2 = 0x41c6ce57 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0) * 4294967296 + (h1 >>> 0);
}

/** mulberry32: small, fast, high-quality-enough 32-bit PRNG. */
function mulberry32(a: number): () => number {
  let state = a | 0;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createRng(seed: number): Rng {
  const base = mulberry32(Math.floor(seed) % 4294967296);

  const rng: Rng = {
    seed: Math.floor(seed),
    next: base,
    range(min, max) {
      return min + base() * (max - min);
    },
    int(min, max) {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return lo + Math.floor(base() * (hi - lo + 1));
    },
    chance(p) {
      return base() < p;
    },
    pick<T>(items: readonly T[]): T {
      if (items.length === 0) throw new Error('rng.pick: empty list');
      const idx = Math.floor(base() * items.length);
      const item = items[idx];
      if (item === undefined) throw new Error('rng.pick: index out of range');
      return item;
    },
    weighted<T>(entries: readonly WeightedEntry<T>[]): T {
      if (entries.length === 0) throw new Error('rng.weighted: empty list');
      let total = 0;
      for (const e of entries) total += Math.max(0, e.weight);
      if (total <= 0) throw new Error('rng.weighted: all weights <= 0');
      let roll = base() * total;
      for (const e of entries) {
        roll -= Math.max(0, e.weight);
        if (roll <= 0) return e.item;
      }
      const last = entries[entries.length - 1]!;
      return last.item;
    },
    shuffle<T>(items: readonly T[]): T[] {
      const copy = items.slice();
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(base() * (i + 1));
        const tmp = copy[i]!;
        copy[i] = copy[j]!;
        copy[j] = tmp;
      }
      return copy;
    },
    fork(salt: string) {
      return createRng(hashSeed(`${rng.seed.toString(36)}:${salt}`));
    },
  };
  return rng;
}

/** Local calendar day key, e.g. "2026-12-18" (not UTC — the daily challenge is per local day). */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export interface DailySeed {
  key: string;
  seed: number;
}

/** Deterministic daily-challenge seed for a given date. */
export function dailySeed(date: Date): DailySeed {
  const key = localDateKey(date);
  return { key, seed: hashSeed(`moorland-daily:${key}`) };
}