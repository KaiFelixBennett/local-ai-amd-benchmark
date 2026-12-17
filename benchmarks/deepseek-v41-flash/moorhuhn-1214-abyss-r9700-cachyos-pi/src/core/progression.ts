import type { ChallengeState, RoundSummary } from '../config/types';
import { CURRENCY, XP } from '../config/balance';
import { CHALLENGES } from '../config/progression';

/** Level n requires 100 * (n-1)^1.5 XP. */
export function xpForLevel(level: number): number {
  if (level <= 1) return 0;
  return Math.round(XP.levelBase * Math.pow(level - 1, XP.levelExponent));
}

export function levelFromXp(xp: number): number {
  const safe = Math.max(0, xp);
  let level = 1;
  while (xpForLevel(level + 1) <= safe && level < 99) level += 1;
  return level;
}

export function xpProgress(xp: number): {
  level: number;
  current: number;
  needed: number;
  frac: number;
} {
  const level = levelFromXp(xp);
  const currentFloor = xpForLevel(level);
  const nextFloor = xpForLevel(level + 1);
  const needed = Math.max(1, nextFloor - currentFloor);
  return {
    level,
    current: Math.max(0, xp - currentFloor),
    needed,
    frac: Math.max(0, Math.min(1, (xp - currentFloor) / needed)),
  };
}

export function calculateXpGain(
  score: number,
  perfectHits: number,
  maxCombo: number,
  bossesKilled: number
): number {
  return Math.round(
    Math.max(0, score) * XP.perScore +
      XP.roundBonus +
      bossesKilled * XP.bossBonus +
      perfectHits * XP.perfectBonus +
      maxCombo * XP.comboBonus
  );
}

export function calculateFeatherGain(score: number, bossesKilled: number): number {
  return Math.round(
    Math.max(0, score) * CURRENCY.perScore + CURRENCY.roundBonus + bossesKilled * CURRENCY.bossBonus
  );
}

export interface ChallengeUpdateResult {
  updated: Record<string, ChallengeState>;
  changed: Array<{ id: string; progress: number; target: number; completed: boolean }>;
  newlyCompleted: string[];
  rewardFeathers: number;
  rewardXp: number;
}

/**
 * Apply a round summary to career challenge progress. 'max' challenges track best single-round
 * results, 'add' challenges accumulate counters. Completed challenges never regress.
 */
export function applyChallenges(
  existing: Record<string, ChallengeState>,
  round: RoundSummary
): ChallengeUpdateResult {
  const updated: Record<string, ChallengeState> = {};
  const changed: ChallengeUpdateResult['changed'] = [];
  const newlyCompleted: string[] = [];
  let rewardFeathers = 0;
  let rewardXp = 0;

  for (const def of CHALLENGES) {
    const prev = existing[def.id] ?? { progress: 0, completed: false };
    const nextState: ChallengeState = { ...prev };
    if (!prev.completed) {
      const value = Math.max(0, def.progress(round));
      const candidate =
        def.metric === 'max' ? Math.max(prev.progress, value) : prev.progress + value;
      nextState.progress = Math.min(def.target, candidate);
      if (nextState.progress >= def.target) {
        nextState.completed = true;
        newlyCompleted.push(def.id);
        rewardFeathers += def.rewardFeathers;
        rewardXp += def.rewardXp;
      }
      changed.push({
        id: def.id,
        progress: nextState.progress,
        target: def.target,
        completed: nextState.completed,
      });
    }
    updated[def.id] = nextState;
  }
  return { updated, changed, newlyCompleted, rewardFeathers, rewardXp };
}

/** Generic purchase helper for cosmetics and unlockables. */
export function canAfford(feathers: number, cost: number): boolean {
  return feathers >= Math.max(0, cost);
}
