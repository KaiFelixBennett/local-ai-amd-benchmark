/**
 * Deterministischer Seed-basierter Zufallsgenerator (mulberry32).
 * Wird für Spawns, Flugbahn-Parameter und die Daily Challenge verwendet.
 * Reine Logik – separat testbar, keine Phaser-Abhängigkeit.
 */

/** String zu 32-bit Seed-Hash (cyrb53-light). */
export function hashSeed(input: string): number {
  let h = 1779033703 ^ input.length;
  for (let i = 0; i < input.length; i++) {
    h = Math.imul(h ^ input.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 2246822507);
  h = Math.imul(h ^ (h >>> 13), 3266489909);
  return (h ^= h >>> 16) >>> 0;
}

export interface RngSnapshot {
  state: number;
}

export class Rng {
  private _state: number;
  public readonly seed: number;

  constructor(seed: number | string) {
    this.seed = typeof seed === 'string' ? hashSeed(seed) : seed >>> 0;
    this._state = this.seed || 0x9e3779b9;
  }

  /** Nächste Zahl in [0, 1). */
  next(): number {
    this._state = (this._state + 0x6d2b79f5) | 0;
    let t = this._state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  /** Ganzzahl in [min, max] (inklusive). */
  int(min: number, max: number): number {
    return min + Math.floor(this.next() * (max - min + 1));
  }

  /** Gleitkommazahl in [min, max). */
  range(min: number, max: number): number {
    return min + this.next() * (max - min);
  }

  /** Wahr mit Wahrscheinlichkeit p. */
  chance(p: number): boolean {
    return this.next() < p;
  }

  /** Zufälliges Element aus einem Array. */
  pick<T>(arr: readonly T[]): T {
    return arr[Math.floor(this.next() * arr.length)];
  }

  /** Gewichtete Auswahl; wirft bei Summe 0. */
  weighted<T>(entries: readonly { item: T; weight: number }[]): T {
    const total = entries.reduce((s, e) => s + Math.max(0, e.weight), 0);
    if (total <= 0) throw new Error('Rng.weighted: total weight must be > 0');
    let roll = this.next() * total;
    for (const e of entries) {
      roll -= Math.max(0, e.weight);
      if (roll <= 0) return e.item;
    }
    return entries[entries.length - 1].item;
  }

  /** Kopie mit vertauschter Reihenfolge (Fisher–Yates). */
  shuffle<T>(arr: readonly T[]): T[] {
    const out = arr.slice();
    for (let i = out.length - 1; i > 0; i--) {
      const j = Math.floor(this.next() * (i + 1));
      [out[i], out[j]] = [out[j], out[i]];
    }
    return out;
  }

  /** Unabhängiger Unter-Zufallsstrom (z.B. pro Ziel). */
  fork(): Rng {
    return new Rng(this.int(0, 0xffffffff));
  }

  snapshot(): RngSnapshot {
    return { state: this._state };
  }

  restore(s: RngSnapshot): void {
    this._state = s.state;
  }
}
