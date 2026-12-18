import type { Rng } from '../rng/seeded-rng';

/**
 * Pitch multiplier within ±spread of 1, drawn from the seeded stream so the
 * same event sequence always sounds the same (daily-challenge friendly).
 */
export function pitchMultiplier(rng: Rng, spread: number): number {
  const bounded = Math.min(Math.max(spread, 0), 1);
  return 1 + rng.range(-bounded, bounded);
}