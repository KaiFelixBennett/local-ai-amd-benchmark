/**
 * Shared test fixtures (not a test file itself).
 */
import { emptyFlags, type RoundSummary } from '../../src/game/systems/summary';

/** A complete, neutral RoundSummary; override any field. */
export function makeSummary(overrides: Partial<RoundSummary> = {}): RoundSummary {
  const base: RoundSummary = {
    mode: 'classic',
    map: 'nebelmoor',
    seed: 1,
    dailyKey: null,
    dailyModifier: null,
    durationSec: 120,
    score: 0,
    shots: 0,
    hits: 0,
    misses: 0,
    accuracy: 0,
    perfects: 0,
    bestCombo: 0,
    bestStreak: 0,
    bestPerfectStreak: 0,
    mostValuable: null,
    avgReactionMs: null,
    fastestReactionMs: null,
    typesHit: {},
    eventsSeen: [],
    eventBonus: 0,
    bonuses: {
      streak: 0,
      perfectStreak: 0,
      swarm: 0,
      multikill: 0,
      trickshot: 0,
      longshot: 0,
      boss: 0,
      environment: 0,
    },
    bossesDefeated: [],
    chains: [],
    maxChainStations: 0,
    secretsFound: [],
    hiddenFound: [],
    envHits: 0,
    flags: emptyFlags(),
    rank: 'D',
    rating: 0,
    parScore: 9000,
  };
  return { ...base, ...overrides };
}
