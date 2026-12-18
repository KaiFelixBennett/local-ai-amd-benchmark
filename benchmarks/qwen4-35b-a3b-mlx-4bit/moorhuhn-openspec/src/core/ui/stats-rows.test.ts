import { describe, expect, it } from 'vitest';
import { defaultSave } from '../save/schema';
import { statsRows } from './stats-rows';

describe('statsRows', () => {
  it('renders zeroed rows for a fresh save', () => {
    const rows = statsRows(defaultSave().stats);
    const byLabel = new Map(rows.map((r) => [r.labelKey, r.value]));
    expect(byLabel.get('stats.rounds')).toBe('0');
    expect(byLabel.get('stats.shots')).toBe('0');
    expect(byLabel.get('stats.accuracy')).toBe('0%');
  });

  it('computes accuracy from hits and shots', () => {
    const save = defaultSave();
    save.stats.shotsFired = 200;
    save.stats.hits = 150;
    const rows = statsRows(save.stats);
    expect(rows.find((r) => r.labelKey === 'stats.accuracy')?.value).toBe('75%');
  });

  it('surfaces lifetime totals', () => {
    const save = defaultSave();
    save.stats.roundsPlayed = 7;
    save.stats.bestScore = 12_345;
    save.stats.totalScore = 54_321;
    save.stats.playtimeSeconds = 900;
    save.stats.mapsPlayed = ['nebelmoor', 'sturmklippen'];
    const rows = statsRows(save.stats);
    const byLabel = new Map(rows.map((r) => [r.labelKey, r.value]));
    expect(byLabel.get('stats.rounds')).toBe('7');
    expect(byLabel.get('stats.bestScore')).toBe('12345');
    expect(byLabel.get('stats.totalScore')).toBe('54321');
    expect(byLabel.get('stats.playtime')).toBe('900');
    expect(byLabel.get('stats.mapsPlayed')).toBe('2');
  });
});