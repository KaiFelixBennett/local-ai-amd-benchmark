/** Circular hitbox pick for fired shots. Pure, engine-agnostic. */

export interface HitCandidate {
  x: number;
  y: number;
  radius: number;
}

export interface HitPick {
  index: number;
  distance: number;
  /** distance / radius; 0 = dead center. */
  precision: number;
  perfect: boolean;
}

const DEFAULT_PERFECT_RATIO = 0.4;

/**
 * Nearest candidate whose hitbox contains the aim point, or null on a miss.
 */
export function pickHitTarget(
  aim: { x: number; y: number },
  candidates: readonly HitCandidate[],
  perfectRatio: number = DEFAULT_PERFECT_RATIO,
): HitPick | null {
  let best: HitPick | null = null;
  for (let i = 0; i < candidates.length; i += 1) {
    const c = candidates[i];
    if (!c) continue;
    const distance = Math.hypot(aim.x - c.x, aim.y - c.y);
    if (distance > c.radius) continue;
    if (best && distance >= best.distance) continue;
    const precision = distance / c.radius;
    best = { index: i, distance, precision, perfect: precision <= perfectRatio };
  }
  return best;
}