import type { RoundResult, RoundStats, ScoreBreakdown, ScoreInput } from './types';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function calculateScore(input: ScoreInput): ScoreBreakdown {
  const safeSize = Math.max(0.1, input.size);
  const safeReference = Math.max(0.1, input.referenceSize);
  const speed = 1 + clamp(input.speed / 500, 0, 1.5) * 0.28;
  const depth = 1 + clamp(input.depth, 0, 1) * 0.35;
  const size = clamp(1 + (safeReference / safeSize - 1) * 0.12, 0.85, 1.35);
  const precision = input.perfect ? 1.3 : 1 + clamp(input.precision, 0, 1) * 0.12;
  const combo = 1 + Math.min(24, Math.max(0, input.combo)) * 0.035;
  const time = 1 + clamp(input.remainingRatio, 0, 1) * 0.12;
  const event = Math.max(1, input.eventMultiplier);
  // Each row is the actual contribution of one factor. The rows therefore add
  // up to the final score instead of showing unrelated multipliers.
  let value = input.base;
  const speedPart = value * (speed - 1);
  value += speedPart;
  const depthPart = value * (depth - 1);
  value += depthPart;
  const sizePart = value * (size - 1);
  value += sizePart;
  const precisionPart = value * (precision - 1);
  value += precisionPart;
  const comboPart = value * (combo - 1);
  value += comboPart;
  const timePart = value * (time - 1);
  value += timePart;
  const eventPart = value * (event - 1);
  value += eventPart;
  const total = Math.max(0, Math.round(value + input.flatBonus));
  return {
    base: Math.round(input.base),
    speed: Math.round(speedPart),
    depth: Math.round(depthPart),
    size: Math.round(sizePart),
    precision: Math.round(precisionPart),
    combo: Math.round(comboPart),
    time: Math.round(timePart),
    event: Math.round(eventPart),
    bonus: Math.round(input.flatBonus),
    total,
  };
}

export function accuracy(stats: Pick<RoundStats, 'hits' | 'shots'>): number {
  if (stats.shots <= 0) return 0;
  return clamp((stats.hits / stats.shots) * 100, 0, 100);
}

export function calculateRank(score: number, hitRate: number, hits: number): RoundResult['rank'] {
  if (hits < 3 && score < 500) return 'D';
  const normalized = score * (0.82 + clamp(hitRate, 0, 100) / 500);
  if (normalized >= 48000 && hitRate >= 65) return 'SSS';
  if (normalized >= 32000 && hitRate >= 55) return 'SS';
  if (normalized >= 19000 && hitRate >= 45) return 'S';
  if (normalized >= 10500) return 'A';
  if (normalized >= 5000) return 'B';
  return 'C';
}

export function emptyStats(): RoundStats {
  return {
    score: 0,
    hits: 0,
    misses: 0,
    shots: 0,
    perfectHits: 0,
    highestCombo: 0,
    bestHit: 0,
    reactionTime: 0,
    hitTypes: [],
    eventBonuses: 0,
    chainBonus: 0,
    bossesDefeated: 0,
    chainsTriggered: 0,
    longestChain: 0,
    goldInStorm: 0,
  };
}

export function averageReaction(total: number, hits: number): number {
  return hits > 0 ? total / hits : 0;
}
