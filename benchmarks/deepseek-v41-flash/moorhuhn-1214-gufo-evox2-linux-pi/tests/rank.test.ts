import { describe, expect, it } from 'vitest';
import { BASE_RANK_THRESHOLDS, RANK_ORDER, calculateRank, rankProgress, rankThresholds } from '../src/game/logic/rank';

describe('Rangberechnung', () => {
  it('vergibt D bis SSS anhand der Classic-Schwellen', () => {
    expect(calculateRank(0, 'classic')).toBe('D');
    expect(calculateRank(2999, 'classic')).toBe('D');
    expect(calculateRank(3000, 'classic')).toBe('C');
    expect(calculateRank(7000, 'classic')).toBe('B');
    expect(calculateRank(13000, 'classic')).toBe('A');
    expect(calculateRank(22000, 'classic')).toBe('S');
    expect(calculateRank(34000, 'classic')).toBe('SS');
    expect(calculateRank(999999, 'classic')).toBe('SSS');
    expect(BASE_RANK_THRESHOLDS).toHaveLength(RANK_ORDER.length);
  });

  it('skaliert Schwellen für kurze und lange Modi', () => {
    const blitz = rankThresholds('blitz');
    expect(blitz[1]).toBe(Math.round(3000 * 0.82));
    expect(calculateRank(2500, 'blitz')).toBe('C');
    expect(calculateRank(2400, 'blitz')).toBe('D');
    expect(rankThresholds('zen')[1]).toBeGreaterThan(rankThresholds('classic')[1]);
  });

  it('lässt Endless-Schwellen mit der Zeit wachsen', () => {
    const early = calculateRank(5000, 'endless', 60_000);
    const later = calculateRank(5000, 'endless', 240_000);
    expect(early).toBe('B');
    expect(later).toBe('D');
    expect(calculateRank(8500, 'endless', 240_000)).toBe('C');
    expect(rankThresholds('endless', 240_000)[1]).toBeGreaterThan(rankThresholds('endless', 60_000)[1]);
  });

  it('liefert Fortschritt und nächsten Rang', () => {
    const progress = rankProgress(16_000, 'classic');
    expect(progress.rank).toBe('A');
    expect(progress.nextRank).toBe('S');
    expect(progress.currentThreshold).toBe(13000);
    expect(progress.nextThreshold).toBe(22000);
    expect(progress.fraction).toBeCloseTo(3000 / 9000, 3);
    const top = rankProgress(60000, 'classic');
    expect(top.rank).toBe('SSS');
    expect(top.nextRank).toBeNull();
    expect(top.fraction).toBe(1);
  });

  it('vergibt im Tutorial immer D', () => {
    expect(calculateRank(999999, 'tutorial')).toBe('D');
  });
});
