/**
 * Round statistics collected during play and the final summary handed to the
 * results screen, progression and achievements.
 */
import type { DailyModifierId } from './daily';
import type { BossId, EventId, MapId, ModeId, Rank, TargetTypeId } from '../types';

export interface ValuableHit {
  label: TargetTypeId | BossId | 'chain';
  score: number;
}

export interface RoundFlags {
  /** A full swarm formation was cleared within the swarm window. */
  swarmCleared: boolean;
  /** A boss was defeated without a single miss during its fight. */
  bossNoMiss: boolean;
  /** A Goldschnabel was hit during a thunderstorm. */
  goldInStorm: boolean;
  tricksterHit: boolean;
  /** Round completed without any miss (and at least 15 hits). */
  flawless: boolean;
  /** Defeated the secret eclipse boss. */
  eclipseBoss: boolean;
  /** All hidden bottles of the map found within the round. */
  allHiddenFound: boolean;
  /** Hit a target through an environment effect. */
  trickshot: boolean;
  /** A balloon popped by the last shell of a magazine. */
  lastShellBalloon: boolean;
}

export interface RoundSummary {
  mode: ModeId;
  map: MapId;
  seed: number;
  dailyKey: string | null;
  dailyModifier: DailyModifierId | null;
  durationSec: number;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  accuracy: number;
  perfects: number;
  bestCombo: number;
  bestStreak: number;
  bestPerfectStreak: number;
  mostValuable: ValuableHit | null;
  avgReactionMs: number | null;
  fastestReactionMs: number | null;
  typesHit: Partial<Record<TargetTypeId, number>>;
  eventsSeen: EventId[];
  eventBonus: number;
  bonuses: {
    streak: number;
    perfectStreak: number;
    swarm: number;
    multikill: number;
    trickshot: number;
    longshot: number;
    boss: number;
    environment: number;
  };
  bossesDefeated: BossId[];
  chains: { id: string; stations: number; secret: boolean }[];
  maxChainStations: number;
  secretsFound: string[];
  hiddenFound: string[];
  envHits: number;
  flags: RoundFlags;
  rank: Rank;
  rating: number;
  parScore: number;
}

export function emptyFlags(): RoundFlags {
  return {
    swarmCleared: false,
    bossNoMiss: false,
    goldInStorm: false,
    tricksterHit: false,
    flawless: false,
    eclipseBoss: false,
    allHiddenFound: false,
    trickshot: false,
    lastShellBalloon: false,
  };
}
