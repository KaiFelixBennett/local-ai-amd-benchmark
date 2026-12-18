/** Pure view-model rows for the lifetime statistics view. */
import type { Stats } from '../save/schema';

export interface StatRow {
  labelKey: string;
  /** Pre-formatted display value; the scene only localizes the label. */
  value: string;
}

function accuracy(stats: Stats): number {
  if (stats.shotsFired === 0) return 0;
  return Math.round((stats.hits / stats.shotsFired) * 100);
}

export function statsRows(stats: Stats): StatRow[] {
  return [
    { labelKey: 'stats.rounds', value: String(stats.roundsPlayed) },
    { labelKey: 'stats.shots', value: String(stats.shotsFired) },
    { labelKey: 'stats.hits', value: String(stats.hits) },
    { labelKey: 'stats.perfectHits', value: String(stats.perfectHits) },
    { labelKey: 'stats.misses', value: String(stats.misses) },
    { labelKey: 'stats.accuracy', value: `${accuracy(stats)}%` },
    { labelKey: 'stats.bestScore', value: String(stats.bestScore) },
    { labelKey: 'stats.totalScore', value: String(stats.totalScore) },
    { labelKey: 'stats.playtime', value: String(stats.playtimeSeconds) },
    { labelKey: 'stats.mapsPlayed', value: String(stats.mapsPlayed.length) },
  ];
}