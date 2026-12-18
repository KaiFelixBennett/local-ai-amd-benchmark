/** Deterministic daily seed derivation for the Daily Challenge. */

/** Local calendar date key, e.g. `2026-12-17`. */
export function todayKey(date: Date): string {
  const y = date.getFullYear();
  const m = `${date.getMonth() + 1}`.padStart(2, '0');
  const d = `${date.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * FNV-1a (32-bit) hash of the date key, mapped to a uint32 seed. Same key
 * always yields the same seed; different keys yield different seeds with
 * overwhelming probability.
 */
export function dailySeedFor(dateKey: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash >>> 0;
}