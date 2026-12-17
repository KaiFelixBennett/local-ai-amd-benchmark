/**
 * Combo bookkeeping. Pure and testable: the game scene feeds hits/misses and
 * renders whatever this module reports.
 *
 * Design goals (from the brief):
 *  - Combo window slowly expires (no hard snap-back).
 *  - A miss *damages* the combo instead of instantly deleting it, so one bad
 *    shot never makes a whole round worthless.
 */

export interface ComboConfig {
  /** Seconds the combo survives without a hit. */
  windowSeconds: number;
  /** Hits needed per multiplier step (multiplier = 1 + floor(streak/steps), capped). */
  stepsPerMultiplier: number;
  /** Hard cap for the multiplier. */
  maxMultiplier: number;
  /** Combo lost on a miss (floor 0). */
  missPenalty: number;
  /** Extra combo lost per second of window decay (soft decay). */
  decayPerSecond: number;
  /** Hits without a miss required for a streak bonus. */
  streakLength: number;
}

export const DEFAULT_COMBO: ComboConfig = {
  windowSeconds: 3.2,
  stepsPerMultiplier: 5,
  maxMultiplier: 8,
  missPenalty: 3,
  decayPerSecond: 0.5,
  streakLength: 10,
};

export interface ComboState {
  /** Consecutive hits. */
  streak: number;
  /** Best streak this round. */
  bestStreak: number;
  /** Current multiplier (1..maxMultiplier). */
  multiplier: number;
  /** Remaining seconds before the window fully expires. */
  windowLeft: number;
  /** How many streak bonuses were awarded this round. */
  streakBonuses: number;
  /** Floor(streak) at the last awarded streak bonus (anti double-fire). */
  lastStreakBonusAt: number;
  /** Highest multiplier reached. */
  bestMultiplier: number;
}

export function createComboState(): ComboState {
  return {
    streak: 0,
    bestStreak: 0,
    multiplier: 1,
    windowLeft: 0,
    streakBonuses: 0,
    lastStreakBonusAt: 0,
    bestMultiplier: 1,
  };
}

function multiplierFor(streak: number, cfg: ComboConfig): number {
  const steps = Math.floor(streak / cfg.stepsPerMultiplier);
  return Math.min(cfg.maxMultiplier, 1 + steps);
}

/** Register a successful hit. Returns the new state and a streak-bonus flag. */
export function registerHit(
  state: ComboState,
  cfg: ComboConfig = DEFAULT_COMBO,
): { state: ComboState; streakBonus: boolean } {
  const next: ComboState = {
    ...state,
    streak: state.streak + 1,
    windowLeft: cfg.windowSeconds,
  };
  next.bestStreak = Math.max(next.bestStreak, next.streak);
  next.multiplier = multiplierFor(next.streak, cfg);
  next.bestMultiplier = Math.max(next.bestMultiplier, next.multiplier);
  let streakBonus = false;
  const floored = Math.floor(next.streak);
  if (
    floored > 0 &&
    floored % cfg.streakLength === 0 &&
    floored > state.lastStreakBonusAt
  ) {
    next.streakBonuses += 1;
    next.lastStreakBonusAt = floored;
    streakBonus = true;
  }
  return { state: next, streakBonus };
}

/** Register a miss: damages the combo and shortens the window. */
export function registerMiss(
  state: ComboState,
  cfg: ComboConfig = DEFAULT_COMBO,
): ComboState {
  const next: ComboState = {
    ...state,
    streak: Math.max(0, state.streak - cfg.missPenalty),
    windowLeft: Math.min(state.windowLeft, cfg.windowSeconds * 0.6),
  };
  next.multiplier = multiplierFor(next.streak, cfg);
  return next;
}

/**
 * Advance the combo clock by dt seconds. Expired windows decay the streak
 * softly; the multiplier follows the streak.
 */
export function tickCombo(
  state: ComboState,
  dt: number,
  cfg: ComboConfig = DEFAULT_COMBO,
): ComboState {
  if (state.windowLeft <= 0) return state;
  const windowLeft = state.windowLeft - dt;
  let streak = state.streak;
  if (windowLeft <= 0) {
    return {
      ...state,
      streak: 0,
      multiplier: 1,
      windowLeft: 0,
    };
  }
  // Soft decay: once below 1s of window, streak bleeds away slowly.
  if (windowLeft < 1 && streak > 0) {
    streak = Math.max(0, streak - cfg.decayPerSecond * dt * cfg.stepsPerMultiplier);
  }
  const next: ComboState = { ...state, streak, windowLeft };
  next.multiplier = multiplierFor(streak, cfg);
  return next;
}

/** Flat bonus for a streak milestone (scaled by multiplier for excitement). */
export function streakBonusPoints(state: ComboState): number {
  return 100 * state.multiplier;
}