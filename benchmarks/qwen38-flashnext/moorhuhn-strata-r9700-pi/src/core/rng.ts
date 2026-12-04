/**
 * Deterministic, seedable pseudo random numbers.
 * Pure module (no Phaser) so it can be unit tested and reused by the daily challenge.
 */

export type SeedValue = number;

/** cyrb53-style string hash compressed to an unsigned 32 bit seed. */
export function hashSeed(input: string | number): number {
  const str = typeof input === 'number' ? String(input >>> 0) : input;
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const out = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return out >>> 0;
}

/** mulberry32 — tiny, fast, good enough for gameplay and reproducible across runs. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  private readonly next01: () => number;
  public readonly seed: number;

  constructor(seed: number) {
    this.seed = seed >>> 0;
    this.next01 = mulberry32(this.seed);
  }

  /** float in [0,1) */
  next(): number {
    return this.next01();
  }

  /** float in [min,max) */
  float(min: number, max: number): number {
    return min + (max - min) * this.next01();
  }

  /** integer in [min,max] inclusive */
  int(min: number, max: number): number {
    if (max < min) return min;
    return min + Math.floor(this.next01() * (max - min + 1));
  }

  chance(probability: number): boolean {
    return this.next01() < probability;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick called with empty list');
    return items[Math.floor(this.next01() * items.length)];
  }

  /** weighted pick; weights need not be normalized */
  weighted<T>(entries: readonly { item: T; weight: number }[]): T {
    let total = 0;
    for (const e of entries) total += Math.max(0, e.weight);
    if (total <= 0) return this.pick(entries).item;
    let roll = this.next01() * total;
    for (const e of entries) {
      roll -= Math.max(0, e.weight);
      if (roll <= 0) return e.item;
    }
    return entries[entries.length - 1].item;
  }

  sign(): number {
    return this.next01() < 0.5 ? -1 : 1;
  }

  shuffle<T>(items: T[]): T[] {
    const out = items.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next01() * (i + 1));
      const tmp = out[i] as T;
      out[i] = out[j] as T;
      out[j] = tmp;
    }
    return out;
  }

  /** independent sub-stream, e.g. per target wobble so spawning does not desync the director */
  fork(salt: string | number): Rng {
    return new Rng(hashSeed(`${this.seed}:${typeof salt === 'number' ? salt >>> 0 : salt}`));
  }
}

/** Stable seed for the daily challenge, derived from the local calendar date. */
export function dailySeedFromDate(date: Date): number {
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  return hashSeed(`MMF-DAILY-${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
}

export function dailyKeyFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function shortSeedLabel(seed: number): string {
  return (seed >>> 0).toString(36).toUpperCase().padStart(7, '0');
}
