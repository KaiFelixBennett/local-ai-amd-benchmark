/**
 * Deterministic seeded RNG (mulberry32) plus string hashing.
 * The same seed always produces the same sequence — foundation of the
 * Daily Challenge. Pure module, no dependencies.
 */

export function hashStringToSeed(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export class Rng {
  private state: number;

  constructor(seed: number | string) {
    this.state =
      typeof seed === "string" ? hashStringToSeed(seed) : seed >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  /** Uniform float in [0, 1). */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Uniform float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Uniform integer in [min, max] (inclusive). */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  /** True with probability p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Pick one element; empty arrays yield undefined. */
  pick<T>(items: readonly T[]): T | undefined {
    if (items.length === 0) return undefined;
    return items[Math.floor(this.next() * items.length)];
  }

  /** Weighted pick. Weights must be >= 0 and sum > 0. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T | undefined {
    if (items.length === 0) return undefined;
    let total = 0;
    for (const w of weights) total += Math.max(0, w);
    if (total <= 0) return this.pick(items);
    let roll = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      roll -= Math.max(0, weights[i] ?? 0);
      if (roll <= 0) return items[i];
    }
    return items[items.length - 1];
  }

  /** Fork a child rng with a derived but deterministic seed. */
  fork(label = ""): Rng {
    return new Rng((this.state ^ hashStringToSeed(label)) >>> 0);
  }

  /** Current raw state (for debugging / reproducibility display). */
  getState(): number {
    return this.state;
  }
}

/** Stable local date key, e.g. "2026-12-17" (used by the Daily Challenge). */
export function localDateKey(d: Date = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Deterministic seed for a given day's challenge. */
export function dailySeed(dateKey: string, salt = "featherstorm"): number {
  return hashStringToSeed(`${salt}:${dateKey}`);
}