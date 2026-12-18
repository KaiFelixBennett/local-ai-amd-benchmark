/** Multi-factor shot score. Pure and deterministic. */

export interface ScoreBonuses {
  /** Consecutive perfect hits including this one. */
  perfectStreak: number;
  multiKill: boolean;
  /** Same-type kills inside the swarm window (incl. this one). */
  swarmCount: number;
  /** Consecutive hits without a miss. */
  noMissStreak: number;
  longshot: boolean;
  /** Reserved for environment chain combos (slice 9). */
  trickshot: boolean;
}

export interface ScoreInput {
  baseScore: number;
  /** Target speed in px/s. */
  speed: number;
  /** Apparent depth scale (smaller = farther). */
  depth: number;
  /** Target size factor. */
  size: number;
  /** distance / hitbox radius; 0 = dead center. */
  precision: number;
  comboMultiplier: number;
  /** Remaining-time factor; 1 until a round timer exists (slice 7). */
  timeFactor: number;
  /** Active event multiplier; 1 until dynamic events exist (slice 10). */
  eventMultiplier: number;
  /** Multiplier on the perfect-streak bonus (Precision mode); default 1. */
  perfectStreakScale?: number;
  bonuses: ScoreBonuses;
}

export interface ScorePart {
  /** Stable i18n key suffix, e.g. `score.part.speed`. */
  label: string;
  value: number;
}

export interface ScoreBreakdown {
  total: number;
  parts: ScorePart[];
}

const clamp = (v: number, min: number, max: number): number =>
  Math.max(min, Math.min(max, v));

export function computeShotScore(input: ScoreInput): ScoreBreakdown {
  const speedFactor = 1 + clamp(input.speed / 400, 0, 1) * 0.5;
  const depthFactor = 1 + clamp(1.6 - input.depth, 0, 1.1) * 0.3;
  const sizeFactor = 1 + clamp(1.3 - input.size, 0, 0.6) * 0.8;
  const precisionFactor = 1 + (1 - clamp(input.precision, 0, 1)) * 0.5;

  const subtotal =
    input.baseScore *
    speedFactor *
    depthFactor *
    sizeFactor *
    precisionFactor *
    input.comboMultiplier;

  const parts: ScorePart[] = [];
  const b = input.bonuses;
  if (b.perfectStreak >= 2) {
    parts.push({
      label: 'perfectStreak',
      value: 25 * (b.perfectStreak - 1) * (input.perfectStreakScale ?? 1),
    });
  }
  if (b.multiKill) parts.push({ label: 'multiKill', value: 50 });
  if (b.swarmCount >= 2) parts.push({ label: 'swarm', value: 40 * (b.swarmCount - 1) });
  if (b.noMissStreak >= 5) parts.push({ label: 'noMiss', value: 25 * Math.floor(b.noMissStreak / 5) });
  if (b.longshot) parts.push({ label: 'longshot', value: 60 });
  if (b.trickshot) parts.push({ label: 'trickshot', value: 100 });

  const bonusSum = parts.reduce((sum, p) => sum + p.value, 0);
  const total = Math.round((subtotal + bonusSum) * input.timeFactor * input.eventMultiplier);
  return { total, parts };
}

/** Score input with neutral factors; tests and the scene override what they need. */
export function neutralScoreInput(overrides: Partial<ScoreInput> = {}): ScoreInput {
  return {
    baseScore: 100,
    speed: 0,
    depth: 1,
    size: 1,
    precision: 0.5,
    comboMultiplier: 1,
    timeFactor: 1,
    eventMultiplier: 1,
    bonuses: {
      perfectStreak: 0,
      multiKill: false,
      swarmCount: 0,
      noMissStreak: 0,
      longshot: false,
      trickshot: false,
    },
    ...overrides,
  };
}