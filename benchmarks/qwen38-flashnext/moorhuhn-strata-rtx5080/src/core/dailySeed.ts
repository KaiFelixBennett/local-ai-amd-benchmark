import { hashSeed } from './rng';

/** Tages-Key im Format YYYY-MM-DD (lokale Zeitzone). */
export function dailyKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Reproduzierbarer Seed für die Daily Challenge eines Tages. */
export function dailySeedForKey(key: string): number {
  return hashSeed(`featherstorm-daily:${key}`);
}

export function dailySeed(date: Date = new Date()): number {
  return dailySeedForKey(dailyKey(date));
}
