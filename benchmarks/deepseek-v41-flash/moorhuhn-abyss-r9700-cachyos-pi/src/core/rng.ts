/**
 * Deterministic, seed-based random number generation.
 * Everything that spawns or wiggles in the game draws from an `Rng` instance so that
 * a Daily Challenge with the same seed replays identically on any machine.
 */

export function hashString(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Local date (not UTC) as YYYY-MM-DD so the daily seed rolls over at local midnight. */
export function dateStamp(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Reproducible seed for a daily challenge. Salted per mode so every mode gets its own
 * layout on the same day, and stable for all players.
 */
export function dailySeed(date: string, modeId: string, salt = 'featherstorm-v1'): number {
  return hashString(`${salt}:${date}:${modeId}`);
}

export class Rng {
  private state: number;
  private readonly seed: number;

  constructor(seed: number | string) {
    this.seed = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
    this.state = this.seed;
  }

  get seedValue(): number {
    return this.seed;
  }

  /** mulberry32 step */
  next(): number {
    this.state = (this.state + 0x6d2b79f5) | 0;
    let t = this.state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  float(min = 0, max = 1): number {
    return min + this.next() * (max - min);
  }

  /** inclusive integer range */
  int(min: number, max: number): number {
    if (max <= min) return min;
    return Math.floor(this.float(min, max + 1));
  }

  chance(probability: number): boolean {
    return this.next() < probability;
  }

  pick<T>(items: readonly T[]): T {
    if (items.length === 0) throw new Error('Rng.pick called with empty array');
    return items[Math.floor(this.next() * items.length)] as T;
  }

  pickWeighted<T>(items: readonly { value: T; weight: number }[]): T {
    const total = items.reduce((sum, item) => sum + Math.max(0, item.weight), 0);
    if (total <= 0) return items[0]!.value;
    let roll = this.next() * total;
    for (const item of items) {
      roll -= Math.max(0, item.weight);
      if (roll <= 0) return item.value;
    }
    return items[items.length - 1]!.value;
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = this.int(0, i);
      const tmp = items[i]!;
      items[i] = items[j]!;
      items[j] = tmp;
    }
    return items;
  }

  /** Snapshot for debug output / savefiles without consuming randomness. */
  snapshot(): { seed: number; state: number } {
    return { seed: this.seed, state: this.state };
  }
}
