/**
 * Deterministischer, Seed-basierter Zufallsgenerator (Mulberry32).
 * Wird für Spawns, Events, Daily Challenges und Partikelvariationen verwendet.
 */
export class SeededRng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0 || 0x9e3779b9;
  }

  get seed(): number {
    return this.state;
  }

  /** Gleichverteilte Zahl in [0, 1). */
  next(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Zahl in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Ganzzahl in [min, max] inklusive. */
  int(min: number, max: number): number {
    return Math.floor(this.range(min, max + 1));
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('SeededRng.pick: leere Liste');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  weightedPick<T>(items: readonly T[], weightOf: (item: T) => number): T {
    const total = items.reduce((sum, item) => sum + Math.max(0, weightOf(item)), 0);
    if (total <= 0) return this.pick(items);
    let roll = this.next() * total;
    for (const item of items) {
      roll -= Math.max(0, weightOf(item));
      if (roll < 0) return item;
    }
    return items[items.length - 1] as T;
  }

  /** Erzeugt einen unabhängigen, aber deterministischen Sub-Generator. */
  fork(salt: string | number): SeededRng {
    const h = hashString(`${this.state}|${salt}`);
    return new SeededRng(h);
  }
}

/** FNV-1a 32-bit Hash. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function randomUint(seed: number): number {
  return new SeededRng(seed).int(1, 0xffffffff);
}

export function shuffle<T>(items: readonly T[], rng: SeededRng): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    [copy[i], copy[j]] = [copy[j] as T, copy[i] as T];
  }
  return copy;
}
