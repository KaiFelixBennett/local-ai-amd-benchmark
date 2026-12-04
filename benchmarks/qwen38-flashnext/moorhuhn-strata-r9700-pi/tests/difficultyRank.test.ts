import { describe, expect, it } from 'vitest';
import { DIFFICULTY } from '../src/config/balance';
import { DifficultyDirector } from '../src/systems/difficultyDirector';
import { rankColor, rankForScore, rankIndex } from '../src/systems/rank';
import { RANK_THRESHOLDS } from '../src/config/balance';

describe('difficulty director', () => {
  it('starts at the configured start value', () => {
    const d = new DifficultyDirector('classic');
    expect(d.factor).toBeCloseTo(DIFFICULTY.start, 5);
  });

  it('never leaves the configured bounds', () => {
    const d = new DifficultyDirector('blitz');
    for (let i = 0; i < 400; i++) {
      d.pushShot(true, 120);
      d.update(1, 1, 1, 40);
      expect(d.factor).toBeGreaterThanOrEqual(DIFFICULTY.min);
      expect(d.factor).toBeLessThanOrEqual(DIFFICULTY.max);
    }
  });

  it('honours the per-mode ceiling', () => {
    const zen = new DifficultyDirector('zen');
    for (let i = 0; i < 600; i++) {
      zen.pushShot(true, 100);
      zen.update(1, 1, 1, 40);
    }
    expect(zen.factor).toBeLessThanOrEqual(DIFFICULTY.modeMax.zen);
  });

  it('rises over time', () => {
    const d = new DifficultyDirector('classic');
    const early = d.factor;
    for (let i = 0; i < 40; i++) {
      d.pushShot(true, 700);
      d.update(1, 0.5, 0.2, 5);
    }
    expect(d.factor).toBeGreaterThan(early);
  });

  it('good accuracy pushes difficulty up, poor accuracy relieves it', () => {
    const good = new DifficultyDirector('classic');
    const poor = new DifficultyDirector('classic');
    for (let i = 0; i < 20; i++) {
      good.pushShot(true, 400);
      poor.pushShot(false, 2000);
      good.update(1, 0.5, 0.5, 10);
      poor.update(1, 0.5, 0, 0);
    }
    expect(good.factor).toBeGreaterThan(poor.factor);
    expect(poor.contributions.relief).toBeLessThanOrEqual(0);
  });

  it('keeps the relief contribution bounded', () => {
    const d = new DifficultyDirector('classic');
    for (let i = 0; i < 500; i++) {
      d.pushShot(false, 3000);
      d.update(1, 0.9, 0, 0);
    }
    expect(d.contributions.relief).toBeGreaterThanOrEqual(-DIFFICULTY.missReliefMax);
    expect(d.contributions.perfect).toBeLessThanOrEqual(DIFFICULTY.perfectBonusMax);
  });

  it('smooths changes instead of jumping straight to the target', () => {
    const d = new DifficultyDirector('classic');
    for (let i = 0; i < 16; i++) d.pushShot(true, 100);
    const before = d.factor;
    d.update(0.05, 1, 1, 40);
    const gap = Math.abs(d.snapshotMin.target - before);
    const moved = Math.abs(d.factor - before);
    expect(gap).toBeGreaterThan(0.2);
    expect(moved).toBeLessThan(gap * 0.25);
    // ...but it does converge when time passes
    for (let i = 0; i < 40; i++) d.update(0.5, 1, 1, 40);
    expect(Math.abs(d.factor - d.snapshotMin.target)).toBeLessThan(0.05);
  });

  it('shortens the spawn interval as difficulty grows', () => {
    const d = new DifficultyDirector('blitz');
    const calm = d.spawnInterval(900, 260);
    for (let i = 0; i < 200; i++) {
      d.pushShot(true, 200);
      d.update(1, 1, 1, 30);
    }
    const hot = d.spawnInterval(900, 260);
    expect(hot).toBeLessThan(calm);
    expect(hot).toBeGreaterThanOrEqual(260);
  });

  it('reset rewinds the round', () => {
    const d = new DifficultyDirector('classic');
    for (let i = 0; i < 60; i++) {
      d.pushShot(true, 100);
      d.update(1, 1, 1, 30);
    }
    d.reset();
    expect(d.factor).toBeCloseTo(DIFFICULTY.start, 5);
    expect(d.snapshotMin.sampleShots).toBe(0);
  });
});

describe('rank calculation', () => {
  it('maps scores onto the D…SSS ladder', () => {
    expect(rankForScore(0).rank).toBe('D');
    for (const entry of RANK_THRESHOLDS) {
      expect(rankForScore(entry.min).rank).toBe(entry.rank);
    }
    expect(rankForScore(999999).rank).toBe('SSS');
  });

  it('reports the next rank and its threshold', () => {
    const r = rankForScore(12000);
    expect(r.rank).toBe('B');
    expect(r.nextRank).toBe('A');
    expect(r.nextAt).toBe(17000);
  });

  it('SSS has no next rank and full progress', () => {
    const r = rankForScore(100000);
    expect(r.nextRank).toBeNull();
    expect(r.progress).toBe(1);
  });

  it('progress is monotonic inside a band', () => {
    const low = rankForScore(11000);
    const mid = rankForScore(14000);
    const high = rankForScore(16999);
    expect(mid.progress).toBeGreaterThan(low.progress);
    expect(high.progress).toBeGreaterThan(mid.progress);
  });

  it('negative scores fall back to D', () => {
    expect(rankForScore(-500).rank).toBe('D');
  });

  it('rank ordering and colours are defined for every rank', () => {
    expect(rankIndex('SSS')).toBeGreaterThan(rankIndex('S'));
    expect(rankColor('A')).toMatch(/^#/);
  });
});
