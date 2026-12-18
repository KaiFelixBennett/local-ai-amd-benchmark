import { describe, expect, it } from 'vitest';
import { RoundStats } from './round-stats';

describe('RoundStats', () => {
  it('starts empty', () => {
    const snap = new RoundStats().snapshot();
    expect(snap).toMatchObject({ shots: 0, hits: 0, misses: 0, perfects: 0, maxCombo: 0, accuracy: 0 });
    expect(snap.bestHit).toBeNull();
  });

  it('aggregates shots, hits, misses and perfects', () => {
    const stats = new RoundStats();
    stats.registerShot();
    stats.registerHit({ perfect: true, points: 100, definitionId: 'moorflatterer', reactionMs: 800 });
    stats.registerShot();
    stats.registerMiss();
    const snap = stats.snapshot();
    expect(snap).toMatchObject({ shots: 2, hits: 1, misses: 1, perfects: 1 });
    expect(snap.accuracy).toBeCloseTo(0.5);
  });

  it('tracks the max combo', () => {
    const stats = new RoundStats();
    stats.setCombo(3);
    stats.setCombo(7);
    stats.setCombo(2);
    expect(stats.snapshot().maxCombo).toBe(7);
  });

  it('keeps the most valuable hit', () => {
    const stats = new RoundStats();
    stats.registerHit({ perfect: false, points: 120, definitionId: 'moorflatterer', reactionMs: 0 });
    stats.registerHit({ perfect: false, points: 900, definitionId: 'goldschnabel', reactionMs: 0 });
    stats.registerHit({ perfect: false, points: 300, definitionId: 'korkenzieher', reactionMs: 0 });
    expect(stats.snapshot().bestHit).toEqual({ points: 900, definitionId: 'goldschnabel' });
  });

  it('averages reaction times of kills only', () => {
    const stats = new RoundStats();
    stats.registerHit({ perfect: false, points: 10, definitionId: 'moorflatterer', reactionMs: 1000 });
    stats.registerHit({ perfect: false, points: 10, definitionId: 'moorflatterer', reactionMs: 3000 });
    expect(stats.snapshot().avgReactionMs).toBe(2000);
  });

  it('counts hits per target type', () => {
    const stats = new RoundStats();
    stats.registerHit({ perfect: false, points: 10, definitionId: 'moorflatterer', reactionMs: 0 });
    stats.registerHit({ perfect: false, points: 10, definitionId: 'moorflatterer', reactionMs: 0 });
    stats.registerHit({ perfect: false, points: 10, definitionId: 'schnellfeder', reactionMs: 0 });
    expect(stats.snapshot().typeCounts).toEqual({ moorflatterer: 2, schnellfeder: 1 });
  });

  it('tracks the best no-miss streak and resets it on a miss', () => {
    const stats = new RoundStats();
    const hit = { perfect: false, points: 10, definitionId: 'moorflatterer' as const, reactionMs: 0 };
    stats.registerHit(hit);
    stats.registerHit(hit);
    stats.registerHit(hit);
    expect(stats.snapshot().bestNoMissStreak).toBe(3);
    stats.registerMiss();
    stats.registerHit(hit);
    expect(stats.snapshot().bestNoMissStreak).toBe(3);
    stats.registerHit(hit);
    stats.registerHit(hit);
    expect(stats.snapshot().bestNoMissStreak).toBe(3);
  });

  it('tracks the best perfect streak and breaks it on non-perfect hits and misses', () => {
    const stats = new RoundStats();
    const perfect = { perfect: true, points: 10, definitionId: 'moorflatterer' as const, reactionMs: 0 };
    const plain = { perfect: false, points: 10, definitionId: 'moorflatterer' as const, reactionMs: 0 };
    stats.registerHit(perfect);
    stats.registerHit(perfect);
    stats.registerHit(perfect);
    expect(stats.snapshot().bestPerfectStreak).toBe(3);
    stats.registerHit(plain);
    stats.registerHit(perfect);
    expect(stats.snapshot().bestPerfectStreak).toBe(3);
    stats.registerHit(perfect);
    stats.registerHit(perfect);
    stats.registerHit(perfect);
    stats.registerHit(perfect);
    // 1 perfect after the plain hit + 4 more = streak of 5.
    expect(stats.snapshot().bestPerfectStreak).toBe(5);
    stats.registerMiss();
    expect(stats.snapshot().bestPerfectStreak).toBe(5);
  });
});
describe('RoundStats current streaks', () => {
  it('exposes the live no-miss streak and resets it on a miss', () => {
    const stats = new RoundStats();
    const hit = { perfect: false, points: 10, definitionId: 'moorflatterer' as const, reactionMs: 0 };
    expect(stats.currentNoMissStreak).toBe(0);
    stats.registerHit(hit);
    stats.registerHit(hit);
    expect(stats.currentNoMissStreak).toBe(2);
    stats.registerMiss();
    expect(stats.currentNoMissStreak).toBe(0);
    // Best streak is untouched by the reset.
    expect(stats.snapshot().bestNoMissStreak).toBe(2);
  });

  it('exposes the live perfect streak and breaks it on plain hits', () => {
    const stats = new RoundStats();
    const perfect = { perfect: true, points: 10, definitionId: 'moorflatterer' as const, reactionMs: 0 };
    const plain = { perfect: false, points: 10, definitionId: 'moorflatterer' as const, reactionMs: 0 };
    expect(stats.currentPerfectStreak).toBe(0);
    stats.registerHit(perfect);
    stats.registerHit(perfect);
    expect(stats.currentPerfectStreak).toBe(2);
    stats.registerHit(plain);
    expect(stats.currentPerfectStreak).toBe(0);
    stats.registerHit(perfect);
    expect(stats.currentPerfectStreak).toBe(1);
    expect(stats.snapshot().bestPerfectStreak).toBe(2);
  });
});
