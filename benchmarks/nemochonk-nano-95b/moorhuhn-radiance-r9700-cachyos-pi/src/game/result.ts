import { CHALLENGES, MODES } from '../config';
import { rankForScore } from '../logic/scoring';
import { translate } from '../i18n';
import type { Language } from '../types';
import type { MapId, ModeId, RoundConfig, RoundResult, RoundStats } from '../types';

export function freshStats(): RoundStats {
  return { shots: 0, hits: 0, misses: 0, perfectHits: 0, maxCombo: 0, bestHit: 0, reactionTotal: 0, reactionCount: 0, targetKinds: [], eventBonuses: 0, chainReactions: 0, maxChain: 0, bossesDefeated: 0, goldHits: 0, hiddenObjects: 0, score: 0 };
}

export function makeResult(config: RoundConfig, stats: RoundStats, previousBest: number): RoundResult {
  const accuracy = stats.shots > 0 ? (stats.hits / stats.shots) * 100 : 0;
  const averageReaction = stats.reactionCount > 0 ? stats.reactionTotal / stats.reactionCount : 0;
  const score = Math.max(0, Math.round(stats.score));
  return {
    mode: config.mode,
    map: config.map,
    score,
    hits: stats.hits,
    misses: stats.misses,
    shots: stats.shots,
    accuracy,
    perfectHits: stats.perfectHits,
    maxCombo: stats.maxCombo,
    bestHit: stats.bestHit,
    averageReaction,
    targetKinds: [...stats.targetKinds],
    eventBonuses: stats.eventBonuses,
    chainReactions: stats.chainReactions,
    maxChain: stats.maxChain,
    bossesDefeated: stats.bossesDefeated,
    goldHits: stats.goldHits,
    hiddenObjects: stats.hiddenObjects,
    rank: rankForScore(score),
    personalBest: score > previousBest,
    previousBest,
    seed: config.seed,
    date: new Date().toISOString(),
    xp: Math.floor(score / 100) + stats.hits * 2 + stats.perfectHits * 5 + stats.bossesDefeated * 50,
    feathers: Math.floor(score / 500) + stats.bossesDefeated * 3 + stats.goldHits,
  };
}

export function currentChallenge(mode: ModeId, map: MapId, stats: RoundStats): { id: string; label: string; progress: number } {
  const id = mode === 'precision' ? 'accuracy-eighty' : map === 'bog' ? 'hidden-bog' : mode === 'blitz' ? 'flock-three' : 'perfect-five';
  const challenge = CHALLENGES.find((item) => item.id === id) ?? CHALLENGES[0];
  let value = 0;
  if (id === 'hidden-bog') value = stats.hiddenObjects;
  else if (id === 'flock-three') value = Math.min(3, Math.floor(stats.maxCombo / 5));
  else if (id === 'accuracy-eighty') value = stats.shots > 0 ? (stats.hits / stats.shots) * 100 : 0;
  else value = stats.perfectHits;
  return { id, label: challenge.nameKey, progress: Math.max(0, Math.min(1, value / challenge.target)) };
}

export function phaseLabel(phase: string, language: Language = 'de'): string {
  const known = ['intro', 'warmup', 'middle', 'recovery', 'finale', 'featherstorm', 'tutorial'];
  return known.includes(phase) ? translate(`phase.${phase}`, language) : phase;
}

export function modeDuration(mode: ModeId): number { return MODES[mode].duration; }
