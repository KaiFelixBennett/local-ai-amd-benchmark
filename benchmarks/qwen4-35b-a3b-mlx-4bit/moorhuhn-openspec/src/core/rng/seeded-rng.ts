/**
 * Deterministic seeded RNG (mulberry32). All gameplay randomness must flow
 * through this so daily challenges and replays stay reproducible.
 */
export interface Rng {
  /** Float in [0, 1). */
  next(): number;
  /** Float in [min, max). */
  range(min: number, max: number): number;
  /** Integer in [min, max] (inclusive). */
  int(min: number, max: number): number;
  pick<T>(list: readonly T[]): T;
  chance(probability: number): boolean;
  /** Independent child stream, deterministic for the parent state. */
  fork(): Rng;
}

export function createRng(seed: number): Rng {
  let state = seed >>> 0;
  const next = (): number => {
    state = (state + 0x6d2b79f5) | 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    range: (min, max) => min + (max - min) * next(),
    int: (min, max) => min + Math.floor(next() * (max - min + 1)),
    pick: <T,>(list: readonly T[]): T => {
      const index = Math.min(Math.floor(next() * list.length), list.length - 1);
      return list[index] as T;
    },
    chance: (probability) => next() < probability,
    fork: () => createRng(Math.floor(next() * 0xffffffff)),
  };
}