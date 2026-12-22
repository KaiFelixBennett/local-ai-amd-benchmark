export interface ComboRules {
  windowMs: number;
  missPenalty: number;
  step: number;
  maxMultiplier: number;
}

export interface ComboState {
  count: number;
  remainingMs: number;
  windowMs: number;
  peak: number;
  perfectStreak: number;
  bestPerfectStreak: number;
  hitsSinceMiss: number;
  bestHitsSinceMiss: number;
}

export interface ComboHitOutcome {
  state: ComboState;
  streakMilestone: number;
  multiplier: number;
}

export function createComboState(windowMs: number): ComboState {
  return {
    count: 0,
    remainingMs: 0,
    windowMs: Math.max(100, windowMs),
    peak: 0,
    perfectStreak: 0,
    bestPerfectStreak: 0,
    hitsSinceMiss: 0,
    bestHitsSinceMiss: 0,
  };
}

export function comboMultiplier(count: number, rules: Pick<ComboRules, 'step' | 'maxMultiplier'>): number {
  return Number(Math.min(rules.maxMultiplier, 1 + Math.max(0, count) * rules.step).toFixed(2));
}

export function registerComboHit(state: ComboState, rules: ComboRules, perfect: boolean): ComboHitOutcome {
  const count = state.count + 1;
  const perfectStreak = perfect ? state.perfectStreak + 1 : 0;
  const hitsSinceMiss = state.hitsSinceMiss + 1;
  const next: ComboState = {
    ...state,
    windowMs: rules.windowMs,
    count,
    remainingMs: rules.windowMs,
    peak: Math.max(state.peak, count),
    perfectStreak,
    bestPerfectStreak: Math.max(state.bestPerfectStreak, perfectStreak),
    hitsSinceMiss,
    bestHitsSinceMiss: Math.max(state.bestHitsSinceMiss, hitsSinceMiss),
  };
  const streakMilestone = count >= 5 && count % 5 === 0 ? count : 0;
  return { state: next, streakMilestone, multiplier: comboMultiplier(count, rules) };
}

export function registerComboMiss(state: ComboState, rules: ComboRules): ComboState {
  const penalty = Math.max(0, rules.missPenalty);
  const count = Math.max(0, state.count - penalty);
  const remainingMs = count > 0 ? Math.max(0, state.remainingMs - rules.windowMs * 0.16) : 0;
  return {
    ...state,
    count,
    remainingMs,
    perfectStreak: 0,
    hitsSinceMiss: 0,
  };
}

export function tickCombo(state: ComboState, deltaMs: number, windowMs?: number): ComboState {
  if (state.count <= 0) return state;
  const remaining = Math.max(0, state.remainingMs - Math.max(0, deltaMs));
  if (remaining <= 0) {
    return {
      ...state,
      windowMs: windowMs ?? state.windowMs,
      count: 0,
      remainingMs: 0,
      perfectStreak: 0,
    };
  }
  return { ...state, remainingMs: remaining, windowMs: windowMs ?? state.windowMs };
}

/** Streak-Bonus bei jedem 5er-Meilenstein: 5→500, 10→1000, 20→2000 usw. */
export function streakBonusForMilestone(milestone: number): number {
  return milestone > 0 && milestone % 5 === 0 ? milestone * 100 : 0;
}

export function comboTimeFraction(state: ComboState): number {
  if (state.count <= 0 || state.windowMs <= 0) return 0;
  return Math.max(0, Math.min(1, state.remainingMs / state.windowMs));
}
