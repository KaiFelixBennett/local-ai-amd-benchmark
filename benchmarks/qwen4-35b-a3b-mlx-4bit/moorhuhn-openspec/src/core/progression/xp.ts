import type { RoundOutcome } from './outcome';

/**
 * XP granted for one finished round: score contribution, perfect-hit
 * bonus, and a flat bonus for defeating a mini-boss.
 */
export function xpForRound(outcome: RoundOutcome): number {
  return (
    Math.floor(outcome.score / 10) +
    outcome.perfects * 5 +
    (outcome.bossDefeated ? 100 : 0)
  );
}

/** Total XP required to reach `level` (level 1 needs 0 XP). */
export function xpToReachLevel(level: number): number {
  return 50 * (level - 1) * level;
}

/** Highest level whose XP requirement is met by `xp`; minimum 1. */
export function levelForXp(xp: number): number {
  let level = 1;
  while (xpToReachLevel(level + 1) <= xp) {
    level += 1;
  }
  return level;
}