/**
 * Daily-Challenge-Seed: reproducible per calendar day (local time).
 */
import { hashString } from './rng';

const DAILY_SALT = 'moorland-mayhem-featherstorm-v1';

/** Liefert das lokale Datum im Format YYYY-MM-DD. */
export function todayKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dailySeed(date: Date = new Date()): number {
  return hashString(`${DAILY_SALT}:${todayKey(date)}`);
}

/** Liefert deterministisch drei Tages-Herausforderungen. */
export function dailyChallengeIndices(date: Date = new Date(), poolSize: number): number[] {
  if (poolSize <= 0) return [];
  const count = Math.min(3, poolSize);
  const seed = hashString(`${DAILY_SALT}:challenges:${todayKey(date)}`);
  const out: number[] = [];
  let s = seed || 1;
  while (out.length < count) {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    const idx = s % poolSize;
    if (!out.includes(idx)) out.push(idx);
  }
  return out;
}
