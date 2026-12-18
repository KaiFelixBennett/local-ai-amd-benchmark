/**
 * Challenge definitions (Herausforderungen). Progress is tracked by the pure
 * progression system; each challenge rewards XP and sometimes a cosmetic.
 */

export type ChallengeMetric =
  | 'noMissStreak'
  | 'perfectStreak'
  | 'swarmFast'
  | 'bossNoMiss'
  | 'hiddenMaps'
  | 'accuracyRounds'
  | 'chainStages'
  | 'goldStorm';

export interface ChallengeDef {
  id: string;
  nameKey: string;
  descKey: string;
  iconKey: string;
  metric: ChallengeMetric;
  /** 'best' = highest value ever, 'cumulative' = sum over rounds. */
  track: 'best' | 'cumulative';
  goal: number;
  xp: number;
}

export const CHALLENGES: readonly ChallengeDef[] = [
  {
    id: 'no_miss_20',
    nameKey: 'challenges.no_miss_20.name',
    descKey: 'challenges.no_miss_20.desc',
    iconKey: '🎯',
    metric: 'noMissStreak',
    track: 'best',
    goal: 20,
    xp: 150,
  },
  {
    id: 'perfect_5_streak',
    nameKey: 'challenges.perfect_5_streak.name',
    descKey: 'challenges.perfect_5_streak.desc',
    iconKey: '💫',
    metric: 'perfectStreak',
    track: 'best',
    goal: 5,
    xp: 150,
  },
  {
    id: 'swarm_3s',
    nameKey: 'challenges.swarm_3s.name',
    descKey: 'challenges.swarm_3s.desc',
    iconKey: '🐦',
    metric: 'swarmFast',
    track: 'cumulative',
    goal: 3,
    xp: 200,
  },
  {
    id: 'boss_no_miss',
    nameKey: 'challenges.boss_no_miss.name',
    descKey: 'challenges.boss_no_miss.desc',
    iconKey: '🛡️',
    metric: 'bossNoMiss',
    track: 'cumulative',
    goal: 1,
    xp: 250,
  },
  {
    id: 'hidden_all',
    nameKey: 'challenges.hidden_all.name',
    descKey: 'challenges.hidden_all.desc',
    iconKey: '🔍',
    metric: 'hiddenMaps',
    track: 'best',
    goal: 3,
    xp: 300,
  },
  {
    id: 'accuracy_80',
    nameKey: 'challenges.accuracy_80.name',
    descKey: 'challenges.accuracy_80.desc',
    iconKey: '📈',
    metric: 'accuracyRounds',
    track: 'cumulative',
    goal: 3,
    xp: 200,
  },
  {
    id: 'chain_5',
    nameKey: 'challenges.chain_5.name',
    descKey: 'challenges.chain_5.desc',
    iconKey: '⛓️',
    metric: 'chainStages',
    track: 'best',
    goal: 5,
    xp: 250,
  },
  {
    id: 'gold_storm',
    nameKey: 'challenges.gold_storm.name',
    descKey: 'challenges.gold_storm.desc',
    iconKey: '🌩️',
    metric: 'goldStorm',
    track: 'cumulative',
    goal: 1,
    xp: 250,
  },
];

const challengeMap = new Map<string, ChallengeDef>();
for (const c of CHALLENGES) challengeMap.set(c.id, c);

export function getChallenge(id: string): ChallengeDef | undefined {
  return challengeMap.get(id);
}