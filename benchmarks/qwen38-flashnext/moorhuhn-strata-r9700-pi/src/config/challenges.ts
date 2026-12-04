/**
 * Challenges (repeatable, per-round goals) and achievements (lifetime unlocks).
 * Both are pure data evaluated by systems/metrics.ts.
 */

export type MetricId =
  | 'score'
  | 'accuracy'
  | 'maxCombo'
  | 'maxMultiplier'
  | 'perfectHits'
  | 'perfectStreak'
  | 'maxHitStreak'
  | 'multikillMax'
  | 'chainStationsMax'
  | 'secretsFound'
  | 'longshots'
  | 'trickshots'
  | 'envHits'
  | 'swarmBonusCount'
  | 'goldDuringStorm'
  | 'bossKills'
  | 'bossKillWithoutMiss'
  | 'roundsPlayed'
  | 'totalHits'
  | 'totalShots'
  | 'totalPerfect'
  | 'totalScore'
  | 'bestScore'
  | 'timePlayedSec'
  | 'eventsSeen'
  | 'chainsCompleted'
  | 'secretChainsFound'
  | 'noMissRounds'
  | 'level'
  | 'coinsEarned';

export interface GoalDef {
  id: string;
  nameKey: string;
  descKey: string;
  metric: MetricId;
  op: '>=' | '<=';
  threshold: number;
  icon: string;
  reward: { xp: number; coins: number };
  /** restrict the goal to a mode / map when relevant */
  mode?: string;
  map?: string;
  /** lifetime goals are checked against aggregated stats */
  lifetime?: boolean;
}

export const CHALLENGES: GoalDef[] = [
  {
    id: 'chal.clean20',
    nameKey: 'chal.clean20',
    descKey: 'chal.clean20.desc',
    metric: 'maxHitStreak',
    op: '>=',
    threshold: 20,
    icon: '🧹',
    reward: { xp: 220, coins: 60 },
  },
  {
    id: 'chal.perfect5',
    nameKey: 'chal.perfect5',
    descKey: 'chal.perfect5.desc',
    metric: 'perfectStreak',
    op: '>=',
    threshold: 5,
    icon: '🎯',
    reward: { xp: 180, coins: 50 },
  },
  {
    id: 'chal.swarm3s',
    nameKey: 'chal.swarm3s',
    descKey: 'chal.swarm3s.desc',
    metric: 'swarmBonusCount',
    op: '>=',
    threshold: 1,
    icon: '🐦',
    reward: { xp: 200, coins: 55 },
  },
  {
    id: 'chal.bossclean',
    nameKey: 'chal.bossclean',
    descKey: 'chal.bossclean.desc',
    metric: 'bossKillWithoutMiss',
    op: '>=',
    threshold: 1,
    icon: '🛡️',
    reward: { xp: 400, coins: 110 },
  },
  {
    id: 'chal.secrets.nebelmoor',
    nameKey: 'chal.secrets.nebelmoor',
    descKey: 'chal.secrets.nebelmoor.desc',
    metric: 'secretsFound',
    op: '>=',
    threshold: 2,
    icon: '🗝️',
    reward: { xp: 260, coins: 70 },
    map: 'nebelmoor',
  },
  {
    id: 'chal.secrets.sturmklippen',
    nameKey: 'chal.secrets.sturmklippen',
    descKey: 'chal.secrets.sturmklippen.desc',
    metric: 'secretsFound',
    op: '>=',
    threshold: 2,
    icon: '🗝️',
    reward: { xp: 280, coins: 75 },
    map: 'sturmklippen',
  },
  {
    id: 'chal.secrets.mondbruch',
    nameKey: 'chal.secrets.mondbruch',
    descKey: 'chal.secrets.mondbruch.desc',
    metric: 'secretsFound',
    op: '>=',
    threshold: 3,
    icon: '🗝️',
    reward: { xp: 320, coins: 90 },
    map: 'mondbruch',
  },
  {
    id: 'chal.acc80',
    nameKey: 'chal.acc80',
    descKey: 'chal.acc80.desc',
    metric: 'accuracy',
    op: '>=',
    threshold: 0.8,
    icon: '✅',
    reward: { xp: 240, coins: 65 },
  },
  {
    id: 'chal.chain5',
    nameKey: 'chal.chain5',
    descKey: 'chal.chain5.desc',
    metric: 'chainStationsMax',
    op: '>=',
    threshold: 5,
    icon: '⛓️',
    reward: { xp: 320, coins: 85 },
  },
  {
    id: 'chal.goldstorm',
    nameKey: 'chal.goldstorm',
    descKey: 'chal.goldstorm.desc',
    metric: 'goldDuringStorm',
    op: '>=',
    threshold: 1,
    icon: '⚡',
    reward: { xp: 380, coins: 100 },
  },
  {
    id: 'chal.score20k',
    nameKey: 'chal.score20k',
    descKey: 'chal.score20k.desc',
    metric: 'score',
    op: '>=',
    threshold: 20000,
    icon: '🏆',
    reward: { xp: 350, coins: 95 },
  },
  {
    id: 'chal.combo30',
    nameKey: 'chal.combo30',
    descKey: 'chal.combo30.desc',
    metric: 'maxCombo',
    op: '>=',
    threshold: 30,
    icon: '🔥',
    reward: { xp: 300, coins: 80 },
  },
  {
    id: 'chal.longshots6',
    nameKey: 'chal.longshots6',
    descKey: 'chal.longshots6.desc',
    metric: 'longshots',
    op: '>=',
    threshold: 6,
    icon: '🔭',
    reward: { xp: 210, coins: 55 },
  },
  {
    id: 'chal.trickshot',
    nameKey: 'chal.trickshot',
    descKey: 'chal.trickshot.desc',
    metric: 'trickshots',
    op: '>=',
    threshold: 1,
    icon: '🤹',
    reward: { xp: 260, coins: 70 },
  },
];

export const ACHIEVEMENTS: GoalDef[] = [
  {
    id: 'ach.first',
    nameKey: 'ach.first',
    descKey: 'ach.first.desc',
    metric: 'roundsPlayed',
    op: '>=',
    threshold: 1,
    icon: '🥾',
    reward: { xp: 0, coins: 30 },
    lifetime: true,
  },
  {
    id: 'ach.hunter10',
    nameKey: 'ach.hunter10',
    descKey: 'ach.hunter10.desc',
    metric: 'roundsPlayed',
    op: '>=',
    threshold: 10,
    icon: '🎪',
    reward: { xp: 300, coins: 120 },
    lifetime: true,
  },
  {
    id: 'ach.shots1000',
    nameKey: 'ach.shots1000',
    descKey: 'ach.shots1000.desc',
    metric: 'totalShots',
    op: '>=',
    threshold: 1000,
    icon: '💥',
    reward: { xp: 400, coins: 150 },
    lifetime: true,
  },
  {
    id: 'ach.perfect1000',
    nameKey: 'ach.perfect1000',
    descKey: 'ach.perfect1000.desc',
    metric: 'totalPerfect',
    op: '>=',
    threshold: 1000,
    icon: '💎',
    reward: { xp: 700, coins: 240 },
    lifetime: true,
  },
  {
    id: 'ach.chains5',
    nameKey: 'ach.chains5',
    descKey: 'ach.chains5.desc',
    metric: 'chainsCompleted',
    op: '>=',
    threshold: 5,
    icon: '⛓️',
    reward: { xp: 500, coins: 180 },
    lifetime: true,
  },
  {
    id: 'ach.secretChains',
    nameKey: 'ach.secretChains',
    descKey: 'ach.secretChains.desc',
    metric: 'secretChainsFound',
    op: '>=',
    threshold: 3,
    icon: '🗝️',
    reward: { xp: 800, coins: 260 },
    lifetime: true,
  },
  {
    id: 'ach.bosses',
    nameKey: 'ach.bosses',
    descKey: 'ach.bosses.desc',
    metric: 'bossKills',
    op: '>=',
    threshold: 3,
    icon: '👑',
    reward: { xp: 900, coins: 300 },
    lifetime: true,
  },
  {
    id: 'ach.srank',
    nameKey: 'ach.srank',
    descKey: 'ach.srank.desc',
    metric: 'bestScore',
    op: '>=',
    threshold: 24000,
    icon: '🌟',
    reward: { xp: 800, coins: 280 },
    lifetime: true,
  },
  {
    id: 'ach.sssrank',
    nameKey: 'ach.sssrank',
    descKey: 'ach.sssrank.desc',
    metric: 'bestScore',
    op: '>=',
    threshold: 42000,
    icon: '🏆',
    reward: { xp: 1400, coins: 450 },
    lifetime: true,
  },
  {
    id: 'ach.level8',
    nameKey: 'ach.level8',
    descKey: 'ach.level8.desc',
    metric: 'level',
    op: '>=',
    threshold: 8,
    icon: '📈',
    reward: { xp: 0, coins: 200 },
    lifetime: true,
  },
  {
    id: 'ach.zen1h',
    nameKey: 'ach.zen1h',
    descKey: 'ach.zen1h.desc',
    metric: 'timePlayedSec',
    op: '>=',
    threshold: 3600,
    icon: '🧘',
    reward: { xp: 600, coins: 200 },
    lifetime: true,
  },
  {
    id: 'ach.events25',
    nameKey: 'ach.events25',
    descKey: 'ach.events25.desc',
    metric: 'eventsSeen',
    op: '>=',
    threshold: 25,
    icon: '🌦️',
    reward: { xp: 450, coins: 160 },
    lifetime: true,
  },
  {
    id: 'ach.namessweep',
    nameKey: 'ach.namessweep',
    descKey: 'ach.namessweep.desc',
    metric: 'noMissRounds',
    op: '>=',
    threshold: 1,
    icon: '🪽',
    reward: { xp: 700, coins: 220 },
  },
  {
    id: 'ach.envlover',
    nameKey: 'ach.envlover',
    descKey: 'ach.envlover.desc',
    metric: 'envHits',
    op: '>=',
    threshold: 60,
    icon: '🪵',
    reward: { xp: 420, coins: 150 },
    lifetime: true,
  },
];

export const CHALLENGE_IDS = CHALLENGES.map((c) => c.id);
export const ACHIEVEMENT_IDS = ACHIEVEMENTS.map((a) => a.id);
