/**
 * Rotating challenges ("Herausforderungen"): three are active at a time. Some are
 * single-round feats, others accumulate over several rounds. Live progress of the
 * round-based ones is shown in the HUD.
 */
import type { RoundSummary } from '../game/systems/summary';
import type { ChallengeProgress } from '../save/schema';
import type { TargetTypeId } from '../game/types';

export type ChallengeGoal =
  | { kind: 'streak'; target: number }
  | { kind: 'perfectStreak'; target: number }
  | { kind: 'swarmCleared' }
  | { kind: 'bossNoMiss' }
  | { kind: 'allHidden' }
  | { kind: 'accuracyRound'; target: number; minShots: number }
  | { kind: 'chainStations'; target: number }
  | { kind: 'goldInStorm' }
  | { kind: 'hitType'; type: TargetTypeId; target: number }
  | { kind: 'scoreRound'; target: number }
  | { kind: 'comboRound'; target: number }
  | { kind: 'envHits'; target: number };

export interface ChallengeDef {
  id: string;
  goal: ChallengeGoal;
  reward: { quills: number; xp: number };
}

export const CHALLENGES: readonly ChallengeDef[] = [
  { id: 'streak20', goal: { kind: 'streak', target: 20 }, reward: { quills: 40, xp: 120 } },
  { id: 'perfect5', goal: { kind: 'perfectStreak', target: 5 }, reward: { quills: 40, xp: 120 } },
  { id: 'swarm3s', goal: { kind: 'swarmCleared' }, reward: { quills: 35, xp: 100 } },
  { id: 'bossClean', goal: { kind: 'bossNoMiss' }, reward: { quills: 60, xp: 180 } },
  { id: 'allHidden', goal: { kind: 'allHidden' }, reward: { quills: 50, xp: 150 } },
  {
    id: 'accuracy80',
    goal: { kind: 'accuracyRound', target: 0.8, minShots: 30 },
    reward: { quills: 45, xp: 140 },
  },
  { id: 'chain5', goal: { kind: 'chainStations', target: 5 }, reward: { quills: 50, xp: 150 } },
  { id: 'stormGold', goal: { kind: 'goldInStorm' }, reward: { quills: 55, xp: 160 } },
  {
    id: 'swift15',
    goal: { kind: 'hitType', type: 'schnellfeder', target: 15 },
    reward: { quills: 30, xp: 100 },
  },
  {
    id: 'armor10',
    goal: { kind: 'hitType', type: 'panzerpelz', target: 10 },
    reward: { quills: 30, xp: 100 },
  },
  {
    id: 'gliders12',
    goal: { kind: 'hitType', type: 'kurvensegler', target: 12 },
    reward: { quills: 30, xp: 100 },
  },
  { id: 'score12k', goal: { kind: 'scoreRound', target: 12000 }, reward: { quills: 40, xp: 130 } },
  { id: 'combo30', goal: { kind: 'comboRound', target: 30 }, reward: { quills: 35, xp: 110 } },
  { id: 'env25', goal: { kind: 'envHits', target: 25 }, reward: { quills: 30, xp: 90 } },
];

export function challengeById(id: string): ChallengeDef | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

/** Target value used for progress bars. */
export function challengeTarget(goal: ChallengeGoal): number {
  switch (goal.kind) {
    case 'streak':
    case 'perfectStreak':
    case 'chainStations':
    case 'hitType':
    case 'scoreRound':
    case 'comboRound':
    case 'envHits':
      return goal.target;
    case 'accuracyRound':
      return Math.round(goal.target * 100);
    default:
      return 1;
  }
}

/** Whether the goal accumulates across rounds (true) or must be done in one round. */
export function isCumulative(goal: ChallengeGoal): boolean {
  return goal.kind === 'hitType' || goal.kind === 'envHits';
}

/** Progress value achieved by a single round for the goal. */
export function roundProgress(goal: ChallengeGoal, s: RoundSummary): number {
  switch (goal.kind) {
    case 'streak':
      return s.bestStreak;
    case 'perfectStreak':
      return s.bestPerfectStreak;
    case 'swarmCleared':
      return s.flags.swarmCleared ? 1 : 0;
    case 'bossNoMiss':
      return s.flags.bossNoMiss ? 1 : 0;
    case 'allHidden':
      return s.flags.allHiddenFound ? 1 : 0;
    case 'accuracyRound':
      return s.shots >= goal.minShots ? Math.round(s.accuracy * 100) : 0;
    case 'chainStations':
      return s.maxChainStations;
    case 'goldInStorm':
      return s.flags.goldInStorm ? 1 : 0;
    case 'hitType':
      return s.typesHit[goal.type] ?? 0;
    case 'scoreRound':
      return s.score;
    case 'comboRound':
      return s.bestCombo;
    case 'envHits':
      return s.envHits;
  }
}

/** Deterministic rotation: picks `count` challenges not currently active. */
export function rollChallenges(
  rotation: number,
  count = 3,
  exclude: readonly string[] = [],
): ChallengeProgress[] {
  const pool = CHALLENGES.filter((c) => !exclude.includes(c.id));
  const picked: ChallengeProgress[] = [];
  const len = pool.length;
  if (len === 0) return picked;
  // A stride coprime to the pool size visits every entry exactly once per cycle.
  const step = len % 3 === 0 ? 1 : 3;
  let i = (rotation * 5) % len;
  for (let n = 0; n < len && picked.length < count; n++) {
    const c = pool[i]!;
    if (!picked.some((p) => p.id === c.id)) picked.push({ id: c.id, progress: 0, done: false });
    i = (i + step) % len;
  }
  return picked;
}

export interface ChallengeUpdate {
  completed: ChallengeDef[];
  active: ChallengeProgress[];
}

/** Apply a round summary to the active challenges. Pure: returns new progress objects. */
export function applyRoundToChallenges(
  active: readonly ChallengeProgress[],
  summary: RoundSummary,
): ChallengeUpdate {
  const completed: ChallengeDef[] = [];
  const next = active.map((cp) => {
    const def = challengeById(cp.id);
    if (!def || cp.done) return { ...cp };
    const value = roundProgress(def.goal, summary);
    const progress = isCumulative(def.goal) ? cp.progress + value : Math.max(cp.progress, value);
    const done = progress >= challengeTarget(def.goal);
    if (done) completed.push(def);
    return { id: cp.id, progress: Math.min(progress, challengeTarget(def.goal)), done };
  });
  return { completed, active: next };
}
