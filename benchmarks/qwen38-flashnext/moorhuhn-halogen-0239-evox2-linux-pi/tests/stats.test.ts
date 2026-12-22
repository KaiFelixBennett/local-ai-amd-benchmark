import { describe, it, expect } from 'vitest';
import { StatsTracker } from '../src/logic/stats';

describe('stats tracker', () => {
  it('computes accuracy over all shots', () => {
    const s = new StatsTracker();
    for (let i = 0; i < 10; i++) s.shotFired();
    for (let i = 0; i < 7; i++) {
      s.shotHit('moorflatterer', 100, i < 2, 1000);
    }
    for (let i = 0; i < 3; i++) s.shotMiss();
    const snap = s.snapshot();
    expect(snap.hits).toBe(7);
    expect(snap.misses).toBe(3);
    expect(snap.shots).toBe(10);
    expect(snap.accuracy).toBeCloseTo(0.7);
    expect(snap.perfectHits).toBe(2);
    expect(snap.avgReactionMs).toBeCloseTo(1000);
  });

  it('tracks best shot and hits per type', () => {
    const s = new StatsTracker();
    s.shotFired();
    s.shotHit('goldschnabel', 900, true, 500);
    s.shotFired();
    s.shotHit('moorflatterer', 120, false, 800);
    const snap = s.snapshot();
    expect(snap.bestShot.typeId).toBe('goldschnabel');
    expect(snap.bestShot.score).toBe(900);
    expect(snap.hitsPerType['goldschnabel']).toBe(1);
    expect(snap.hitsPerType['moorflatterer']).toBe(1);
  });

  it('records chains, bosses and trickshots', () => {
    const s = new StatsTracker();
    s.chainCompleted();
    s.chainCompleted();
    s.bossDefeated();
    s.trickshot();
    s.eventBonus(250);
    const snap = s.snapshot();
    expect(snap.chainsCompleted).toBe(2);
    expect(snap.bossesDefeated).toBe(1);
    expect(snap.trickshots).toBe(1);
    expect(snap.eventBonuses).toBe(250);
  });
});
