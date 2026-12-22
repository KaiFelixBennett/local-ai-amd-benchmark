import { SeededRng, hashString } from './rng';

/** UTC-Datum als YYYY-MM-DD. */
export function utcDateKey(date: Date = new Date()): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Der Daily-Challenge-Seed hängt ausschließlich von UTC-Datum, Karte und Modus ab.
 * Dadurch entstehen weltweit und auf allen Geräten identische Spawns.
 */
export function dailyChallengeSeed(dateKey: string, mapId: string): number {
  return hashString(`moorland-daily|${dateKey}|${mapId}`) || 1;
}

export function createDailyRng(dateKey: string, mapId: string): SeededRng {
  return new SeededRng(dailyChallengeSeed(dateKey, mapId));
}

export function dailyDateLabelKey(dateKey: string): string {
  return `daily.date.${dateKey}`;
}

export function isValidDateKey(dateKey: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(dateKey);
}
