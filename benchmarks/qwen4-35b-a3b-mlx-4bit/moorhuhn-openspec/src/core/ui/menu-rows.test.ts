import { describe, expect, it } from 'vitest';
import { defaultSave } from '../save/schema';
import type { SaveGame } from '../save/schema';
import { mapRows, modeRows } from './menu-rows';

function saveAtLevel(level: number): SaveGame {
  const save = defaultSave();
  save.progress.level = level;
  return save;
}

describe('modeRows', () => {
  it('locks every mode above level 1 on a fresh save except classic', () => {
    const rows = modeRows(defaultSave());
    expect(rows.map((r) => r.id)).toEqual([
      'classic',
      'blitz',
      'precision',
      'endless',
      'daily',
      'zen',
    ]);
    const classic = rows.find((r) => r.id === 'classic');
    expect(classic?.locked).toBe(false);
    for (const row of rows) {
      if (row.id === 'classic') continue;
      expect(row.locked).toBe(true);
      expect(row.unlockLevel).toBeGreaterThan(1);
    }
  });

  it('unlocks level-gated modes exactly at their unlock level', () => {
    const rows = modeRows(saveAtLevel(2));
    expect(rows.find((r) => r.id === 'blitz')?.locked).toBe(false);
    expect(rows.find((r) => r.id === 'daily')?.locked).toBe(false);
    expect(rows.find((r) => r.id === 'precision')?.locked).toBe(true);
    expect(rows.find((r) => r.id === 'zen')?.locked).toBe(true);
  });

  it('unlocks everything at level 4', () => {
    const rows = modeRows(saveAtLevel(4));
    expect(rows.every((r) => !r.locked)).toBe(true);
  });

  it('surfaces today daily record only for the daily mode', () => {
    const save = defaultSave();
    save.daily['2026-12-17'] = 4200;
    const rows = modeRows(save, new Date(2026, 11, 17));
    expect(rows.find((r) => r.id === 'daily')?.dailyRecord).toBe(4200);
    expect(rows.find((r) => r.id === 'classic')?.dailyRecord).toBeUndefined();
  });

  it('omits the daily record when none exists for today', () => {
    const rows = modeRows(defaultSave(), new Date(2026, 11, 17));
    expect(rows.find((r) => r.id === 'daily')?.dailyRecord).toBeUndefined();
  });
});

describe('mapRows', () => {
  it('locks sturmklippen and mondbruch on a fresh save', () => {
    const rows = mapRows(defaultSave());
    expect(rows.map((r) => r.id)).toEqual(['nebelmoor', 'sturmklippen', 'mondbruch']);
    expect(rows.find((r) => r.id === 'nebelmoor')?.locked).toBe(false);
    expect(rows.find((r) => r.id === 'sturmklippen')?.locked).toBe(true);
    expect(rows.find((r) => r.id === 'mondbruch')?.locked).toBe(true);
  });

  it('unlocks all maps at level 4', () => {
    const rows = mapRows(saveAtLevel(4));
    expect(rows.every((r) => !r.locked)).toBe(true);
  });

  it('carries localized label keys', () => {
    const rows = mapRows(defaultSave());
    expect(rows.every((r) => r.labelKey.startsWith('map.'))).toBe(true);
  });
});