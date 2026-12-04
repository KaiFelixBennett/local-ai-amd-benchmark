import { CHALLENGE_IDS, type AchievementId, type ChallengeId } from './config';

/** Everything the achievement and challenge evaluators need to know about a finished run. */
export interface RunMetrics {
  modeId: string;
  mapId: string;
  score: number;
  hits: number;
  misses: number;
  shots: number;
  perfects: number;
  bestCombo: number;
  bestHit: number;
  reactionMs: number;
  durationMs: number;
  accuracy: number;
  rank: string;
  date: string;
  weatherEvent: string | null;
  chains: number;
  chainMax: number;
  bosses: number;
  hiddenObjectsFound: number;
  hiddenObjectsTotal: number;
  goldenInThunder: boolean;
  perfectsInMoon: number;
  swarmComplete: boolean;
  bossFlawless: boolean;
  flawless20: boolean;
  perfectStreakMax: number;
  hitsByKind: Record<string, number>;
  eventBonus?: number;
}

export interface ChallengeState {
  progress: number;
  done: boolean;
  best: number;
}

export interface AchievementEvaluationInput {
  metrics: RunMetrics;
  totals: {
    hits: number;
    goldenHits: number;
    feathers: number;
    bosses: number;
    chains: number;
    level: number;
    playedDays: number;
  };
  alreadyUnlocked: readonly string[];
  challengeStates: Readonly<Record<string, ChallengeState>>;
}

export interface AchievementDef {
  id: AchievementId;
  nameKey: string;
  descKey: string;
}

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'firstBlood', nameKey: 'achievements.firstBlood', descKey: 'achievements.firstBlood.desc' },
  {
    id: 'hundredHits',
    nameKey: 'achievements.hundredHits',
    descKey: 'achievements.hundredHits.desc',
  },
  {
    id: 'goldenTouch',
    nameKey: 'achievements.goldenTouch',
    descKey: 'achievements.goldenTouch.desc',
  },
  {
    id: 'bossSlayer',
    nameKey: 'achievements.bossSlayer',
    descKey: 'achievements.bossSlayer.desc',
  },
  {
    id: 'stormRider',
    nameKey: 'achievements.stormRider',
    descKey: 'achievements.stormRider.desc',
  },
  {
    id: 'moonwalker',
    nameKey: 'achievements.moonwalker',
    descKey: 'achievements.moonwalker.desc',
  },
  {
    id: 'featherCollector',
    nameKey: 'achievements.featherCollector',
    descKey: 'achievements.featherCollector.desc',
  },
  {
    id: 'chainMaster',
    nameKey: 'achievements.chainMaster',
    descKey: 'achievements.chainMaster.desc',
  },
  {
    id: 'dailyDevotee',
    nameKey: 'achievements.dailyDevotee',
    descKey: 'achievements.dailyDevotee.desc',
  },
  { id: 'sssRank', nameKey: 'achievements.sssRank', descKey: 'achievements.sssRank.desc' },
  { id: 'level10', nameKey: 'achievements.level10', descKey: 'achievements.level10.desc' },
  { id: 'nightShift', nameKey: 'achievements.nightShift', descKey: 'achievements.nightShift.desc' },
];

export const CHALLENGES: { id: ChallengeId; nameKey: string; target: number }[] = [
  { id: 'flawless20', nameKey: 'challenge.flawless20', target: 1 },
  { id: 'perfect5', nameKey: 'challenge.perfect5', target: 1 },
  { id: 'swarm3s', nameKey: 'challenge.swarm3s', target: 1 },
  { id: 'bossFlawless', nameKey: 'challenge.bossFlawless', target: 1 },
  { id: 'hiddenObjects', nameKey: 'challenge.hiddenObjects', target: 1 },
  { id: 'accuracy80', nameKey: 'challenge.accuracy80', target: 1 },
  { id: 'chain5', nameKey: 'challenge.chain5', target: 1 },
  { id: 'goldenStorm', nameKey: 'challenge.goldenStorm', target: 1 },
  { id: 'nightOwl', nameKey: 'challenge.nightOwl', target: 1 },
  { id: 'combo25', nameKey: 'challenge.combo25', target: 1 },
];

export function emptyChallengeStates(): Record<string, ChallengeState> {
  const out: Record<string, ChallengeState> = {};
  for (const id of CHALLENGE_IDS) out[id] = { progress: 0, done: false, best: 0 };
  return out;
}

/**
 * Pure challenge evaluation. Returns the states after this run plus the ids that were
 * completed for the very first time.
 */
export function evaluateChallenges(
  metrics: RunMetrics,
  current: Readonly<Record<string, ChallengeState>>,
): { states: Record<string, ChallengeState>; newlyDone: ChallengeId[] } {
  const states: Record<string, ChallengeState> = {};
  for (const id of CHALLENGE_IDS) {
    const existing = current[id];
    states[id] = { progress: existing?.progress ?? 0, done: existing?.done ?? false, best: existing?.best ?? 0 };
  }

  const completion: Record<ChallengeId, boolean> = {
    flawless20: metrics.flawless20,
    perfect5: metrics.perfectStreakMax >= 5,
    swarm3s: metrics.swarmComplete,
    bossFlawless: metrics.bossFlawless,
    hiddenObjects: metrics.hiddenObjectsFound >= metrics.hiddenObjectsTotal && metrics.hiddenObjectsTotal > 0,
    accuracy80: metrics.shots >= 20 && metrics.accuracy >= 0.8,
    chain5: metrics.chainMax >= 5,
    goldenStorm: metrics.goldenInThunder,
    nightOwl: metrics.perfectsInMoon >= 5,
    combo25: metrics.bestCombo >= 25,
  };

  const progressValue: Record<ChallengeId, number> = {
    flawless20: metrics.flawless20 ? 1 : 0,
    perfect5: metrics.perfectStreakMax,
    swarm3s: metrics.swarmComplete ? 1 : 0,
    bossFlawless: metrics.bossFlawless ? 1 : 0,
    hiddenObjects: metrics.hiddenObjectsFound,
    accuracy80: Math.round(metrics.accuracy * 100),
    chain5: metrics.chainMax,
    goldenStorm: metrics.goldenInThunder ? 1 : 0,
    nightOwl: metrics.perfectsInMoon,
    combo25: metrics.bestCombo,
  };

  const newlyDone: ChallengeId[] = [];
  for (const id of CHALLENGE_IDS) {
    const state = states[id]!;
    state.best = Math.max(state.best, progressValue[id]);
    state.progress = state.best;
    if (completion[id] && !state.done) {
      state.done = true;
      newlyDone.push(id);
    }
  }
  return { states, newlyDone };
}

/**
 * Pure achievement evaluation over cumulative totals + this run.
 */
export function evaluateAchievements(input: AchievementEvaluationInput): AchievementId[] {
  const unlocked = new Set(input.alreadyUnlocked);
  const m = input.metrics;
  const t = input.totals;
  const conditions: Record<AchievementId, boolean> = {
    firstBlood: t.hits >= 1,
    hundredHits: t.hits >= 100,
    goldenTouch: t.goldenHits >= 1,
    bossSlayer: t.bosses >= 1,
    stormRider: m.weatherEvent === 'thunder' && m.goldenInThunder,
    moonwalker: m.mapId === 'mondbruch',
    featherCollector: t.feathers >= 500,
    chainMaster: t.chains >= 1 && m.chainMax >= 5,
    dailyDevotee: t.playedDays >= 3,
    sssRank: m.rank === 'SSS',
    level10: t.level >= 10,
    nightShift: m.mapId === 'mondbruch' && Object.values(input.challengeStates).some((c) => c.done),
  };

  const out: AchievementId[] = [];
  for (const id of Object.keys(conditions) as AchievementId[]) {
    if (conditions[id] && !unlocked.has(id)) out.push(id);
  }
  return out;
}

export function achievementById(id: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((entry) => entry.id === id);
}

export function challengeById(id: string): { id: ChallengeId; nameKey: string; target: number } | undefined {
  return CHALLENGES.find((entry) => entry.id === id);
}
