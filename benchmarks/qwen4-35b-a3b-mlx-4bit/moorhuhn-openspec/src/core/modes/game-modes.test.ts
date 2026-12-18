import { describe, expect, it } from 'vitest';
import {
  GAME_MODE_IDS,
  GAME_MODES,
  getGameMode,
  validateGameModes,
} from './game-modes';

describe('game modes registry', () => {
  it('contains exactly the six required modes', () => {
    expect(GAME_MODE_IDS).toEqual([
      'classic',
      'blitz',
      'precision',
      'endless',
      'daily',
      'zen',
    ]);
    expect(Object.keys(GAME_MODES)).toHaveLength(6);
    for (const id of GAME_MODE_IDS) {
      expect(getGameMode(id).id).toBe(id);
    }
  });

  it('passes bounds validation', () => {
    expect(validateGameModes()).toEqual([]);
  });

  it('keeps classic as the balanced 120 s default', () => {
    const classic = getGameMode('classic');
    expect(classic.durationMs).toBe(120_000);
    expect(classic.spawnIntervalScale).toBe(1);
    expect(classic.comboWindowMs).toBe(4000);
    expect(classic.comboStep).toBe(4);
    expect(classic.autoReload).toBe(true);
    expect(classic.missResetsCombo).toBe(true);
    expect(classic.endless).toBe(false);
    expect(classic.daily).toBe(false);
  });

  it('blitz runs short with a fast rate and quick multiplier', () => {
    const blitz = getGameMode('blitz');
    expect(blitz.durationMs).toBe(60_000);
    expect(blitz.spawnIntervalScale).toBeLessThan(1);
    expect(blitz.comboWindowMs).toBeLessThanOrEqual(2000);
    expect(blitz.comboStep).toBeLessThan(getGameMode('classic').comboStep);
  });

  it('precision forbids auto-reload and emphasizes perfect hits', () => {
    const precision = getGameMode('precision');
    expect(precision.autoReload).toBe(false);
    expect(precision.perfectScoreScale).toBeGreaterThan(1);
  });

  it('endless has no duration and ramps', () => {
    const endless = getGameMode('endless');
    expect(endless.durationMs).toBeNull();
    expect(endless.endless).toBe(true);
  });

  it('daily derives from the date and stores records', () => {
    const daily = getGameMode('daily');
    expect(daily.daily).toBe(true);
    expect(daily.durationMs).toBe(120_000);
  });

  it('zen removes hard pressure and miss penalties', () => {
    const zen = getGameMode('zen');
    expect(zen.durationMs).toBeGreaterThan(getGameMode('classic').durationMs ?? 0);
    expect(zen.missResetsCombo).toBe(false);
    expect(zen.comboWindowMs).toBeGreaterThan(getGameMode('classic').comboWindowMs);
  });
});