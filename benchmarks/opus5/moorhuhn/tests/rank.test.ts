import { describe, expect, it } from 'vitest';
import { computeRank, computeRating, rankIndex, RANKS, type RankInput } from '../src/game/systems/rank';
import type { Rank } from '../src/game/types';

const input = (o: Partial<RankInput> = {}): RankInput => ({
  score: 0,
  parScore: 10000,
  accuracy: 1,
  shots: 100,
  accuracyWeight: 0,
  ...o,
});

describe('computeRank thresholds (score only)', () => {
  const cases: [number, Rank][] = [
    [0, 'D'],
    [3499, 'D'],
    [3500, 'C'],
    [5999, 'C'],
    [6000, 'B'],
    [8499, 'B'],
    [8500, 'A'],
    [10799, 'A'],
    [10800, 'S'],
    [12999, 'S'],
    [13000, 'SS'],
    [15499, 'SS'],
    [15500, 'SSS'],
    [40000, 'SSS'],
  ];
  for (const [score, rank] of cases) {
    it(`score ${score} of par 10000 -> ${rank}`, () => {
      expect(computeRank(input({ score }))).toBe(rank);
    });
  }
});

describe('computeRank accuracy gate', () => {
  it('demotes SS and SSS to S below 60% accuracy', () => {
    expect(computeRank(input({ score: 20000, accuracy: 0.59 }))).toBe('S');
    expect(computeRank(input({ score: 13000, accuracy: 0.5 }))).toBe('S');
    expect(computeRank(input({ score: 20000, accuracy: 0.6 }))).toBe('SSS');
    expect(computeRank(input({ score: 13000, accuracy: 0.6 }))).toBe('SS');
  });

  it('does not affect ranks up to S', () => {
    expect(computeRank(input({ score: 10800, accuracy: 0.1 }))).toBe('S');
    expect(computeRank(input({ score: 6000, accuracy: 0 }))).toBe('B');
  });
});

describe('computeRating', () => {
  it('ignores accuracy when no shots were fired', () => {
    const a = computeRating(input({ score: 5000, shots: 0, accuracy: 1, accuracyWeight: 0.3 }));
    const b = computeRating(input({ score: 5000, shots: 0, accuracy: 0, accuracyWeight: 0.3 }));
    expect(a).toBe(b);
    expect(a).toBeCloseTo(0.5 * 0.7);
  });

  it('zero shots and zero score -> D', () => {
    expect(computeRank(input({ score: 0, shots: 0, accuracy: 0, accuracyWeight: 0.3 }))).toBe('D');
  });

  it('zero shots with a big score is capped by the accuracy gate', () => {
    expect(computeRank(input({ score: 20000, shots: 0, accuracy: 0, accuracyWeight: 0.3 }))).toBe('S');
  });

  it('par 0 yields a score ratio of 0', () => {
    expect(computeRating(input({ score: 99999, parScore: 0 }))).toBe(0);
  });

  it('scales the accuracy part in over the first 10 shots', () => {
    const r5 = computeRating(input({ score: 0, shots: 5, accuracy: 1, accuracyWeight: 1 }));
    const r10 = computeRating(input({ score: 0, shots: 10, accuracy: 1, accuracyWeight: 1 }));
    expect(r10).toBeCloseTo(1.8);
    expect(r5).toBeCloseTo(0.9);
  });

  it('caps the score ratio at 2', () => {
    expect(computeRating(input({ score: 1e9 }))).toBe(2);
  });
});

describe('computeRank scaling and monotonicity', () => {
  it('only the score/par ratio matters', () => {
    for (let s = 0; s <= 20000; s += 500) {
      const a = computeRank(
        input({ score: s, parScore: 5000, accuracy: 0.7, shots: 40, accuracyWeight: 0.3 }),
      );
      const b = computeRank(
        input({ score: s * 2, parScore: 10000, accuracy: 0.7, shots: 40, accuracyWeight: 0.3 }),
      );
      expect(a).toBe(b);
    }
  });

  it('more score never lowers the rank', () => {
    for (const accuracy of [0, 0.4, 0.6, 0.95]) {
      for (const shots of [0, 5, 50]) {
        let prev = -1;
        for (let score = 0; score <= 30000; score += 250) {
          const idx = rankIndex(computeRank(input({ score, accuracy, shots, accuracyWeight: 0.3 })));
          expect(idx).toBeGreaterThanOrEqual(prev);
          prev = idx;
        }
      }
    }
  });

  it('rankIndex follows RANKS order', () => {
    expect(RANKS.map(rankIndex)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });
});
