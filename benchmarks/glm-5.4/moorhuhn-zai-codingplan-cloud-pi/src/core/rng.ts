/**
 * Seed-basierter Zufallsgenerator (mulberry32). Deterministisch und schnell.
 * Alle spielrelevanten Zufallsentscheidungen laufen über diese Klasse,
 * damit Daily-Challenge-Runden reproduzierbar sind.
 */
export class Rng {
  private state: number;

  constructor(seed: number | string) {
    this.state = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
    if (this.state === 0) this.state = 0x9e3779b9;
  }

  /** Gibt den nächsten 32-Bit-Zufallswert zurück. */
  nextInt(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  }

  /** Gleichverteilter Float in [0, 1). */
  next(): number {
    return this.nextInt() / 4294967296;
  }

  /** Float in [min, max). */
  range(min: number, max: number): number {
    return min + (max - min) * this.next();
  }

  /** Ganzzahl in [min, max] (inklusive). */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Wählt ein Element aus einem nicht leeren Array. */
  pick<T>(items: readonly T[]): T {
    const idx = Math.min(items.length - 1, Math.floor(this.next() * items.length));
    return items[idx] as T;
  }

  /** Wählt ein Element anhand von Gewichten. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T {
    let total = 0;
    for (const w of weights) total += Math.max(0, w);
    if (total <= 0) return this.pick(items);
    let r = this.next() * total;
    for (let i = 0; i < items.length; i++) {
      r -= Math.max(0, weights[i] ?? 0);
      if (r <= 0) return items[i] as T;
    }
    return items[items.length - 1] as T;
  }

  /** Boolescher Wert mit Wahrscheinlichkeit p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  shuffle<T>(items: T[]): T[] {
    for (let i = items.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      const tmp = items[i] as T;
      items[i] = items[j] as T;
      items[j] = tmp;
    }
    return items;
  }

  fork(label: string): Rng {
    return new Rng((this.nextInt() ^ hashString(label)) >>> 0);
  }
}

/** FNV-1a-Hash für Strings, als Seed verwendbar. */
export function hashString(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** IEEE-Hash einer Zahl (für kombinierte Seeds). */
export function hashNumber(n: number): number {
  const buf = new Float64Array(1);
  buf[0] = n;
  const view = new Uint8Array(buf.buffer);
  let h = 0x811c9dc5;
  for (let i = 0; i < 8; i++) h = Math.imul(h ^ (view[i] ?? 0), 0x01000193);
  return h >>> 0;
}
