import { describe, expect, it } from 'vitest';
import { emptyStats } from './scoring';
import { createRoundResult } from './roundResult';

describe('createRoundResult', () => {
  it('derives accuracy, rank, record and metadata without mutating stats', () => {
    const stats = {
      ...emptyStats(),
      score: 12000,
      hits: 20,
      shots: 25,
      hitTypes: ['moor' as const],
    };
    const result = createRoundResult({
      stats,
      mode: 'classic',
      location: 'fen',
      seed: 42,
      elapsed: 120000,
      previousBest: 10000,
      level: 4,
      bestHitBreakdown: null,
    });

    expect(result.accuracy).toBe(80);
    expect(result.rank).not.toBe('D');
    expect(result.newRecord).toBe(true);
    expect(result.previousBest).toBe(10000);
    expect(result.levelBefore).toBe(4);
    expect(result.levelAfter).toBe(4);
    expect(result.duration).toBe(120);
    expect(result.hitTypes).not.toBe(stats.hitTypes);
    expect(stats.hitTypes).toEqual(['moor']);
  });

  it('does not call a score a record when it only ties the previous best', () => {
    const result = createRoundResult({
      stats: { ...emptyStats(), score: 500 },
      mode: 'zen',
      location: 'moon',
      seed: 7,
      elapsed: 1000,
      previousBest: 500,
      level: 1,
      bestHitBreakdown: null,
    });
    expect(result.newRecord).toBe(false);
  });
});
