import { describe, expect, it } from 'vitest';
import { SCORING, type ScoringConfig } from '../src/game/config/balance';
import {
  computeHitScore,
  computeSwarmBonus,
  perfectStreakMilestoneBonus,
  streakMilestoneBonus,
  type HitScoreInput,
  type ScoreLineKey,
} from '../src/game/systems/scoring';

/** Input that yields exactly the base score with the default config. */
function input(overrides: Partial<HitScoreInput> = {}): HitScoreInput {
  return {
    baseScore: 100,
    speed: SCORING.speedRef,
    depth: 0,
    size: SCORING.sizeRef,
    precision: 1,
    perfect: false,
    comboMultiplier: 1,
    timeRemainingFraction: null,
    eventMultiplier: 1,
    spotlight: false,
    trickshot: false,
    multikill: 1,
    flawless: false,
    ...overrides,
  };
}

/** Config with every proportional bonus disabled and no rounding. */
const FLAT: ScoringConfig = {
  ...SCORING,
  speedWeight: 0,
  depthWeight: 0,
  sizeWeight: 0,
  precisionWeight: 0,
  perfectBonus: 0,
  roundStep: 1,
};

const keys = (lines: readonly { key: ScoreLineKey }[]): ScoreLineKey[] => lines.map((l) => l.key);

describe('computeHitScore – base and additive bonuses', () => {
  it('returns only the base score for a neutral hit', () => {
    const r = computeHitScore(input(), SCORING);
    expect(r.total).toBe(100);
    expect(r.lines).toEqual([{ key: 'base', value: 100, multiplicative: false }]);
    expect(r.longshot).toBe(false);
    expect(r.significant).toBe(false);
  });

  it('clamps a negative base score to zero', () => {
    const r = computeHitScore(input({ baseScore: -50 }), SCORING);
    expect(r.total).toBe(0);
    expect(r.lines[0]).toEqual({ key: 'base', value: 0, multiplicative: false });
  });

  it('adds a speed bonus proportional to speed above the reference, clamped at speedSpan', () => {
    // factor 0.5 -> 100 * 0.5 * 0.5 = 25
    const half = computeHitScore(input({ speed: SCORING.speedRef + SCORING.speedSpan / 2 }), SCORING);
    expect(half.total).toBe(125);
    expect(half.lines).toContainEqual({ key: 'speed', value: 25, multiplicative: false });

    const huge = computeHitScore(input({ speed: 100000 }), SCORING);
    expect(huge.total).toBe(150);

    const slow = computeHitScore(input({ speed: 10 }), SCORING);
    expect(slow.total).toBe(100);
    expect(keys(slow.lines)).not.toContain('speed');
  });

  it('adds a depth bonus, clamped to depth 1', () => {
    const r = computeHitScore(input({ depth: 0.5 }), SCORING);
    expect(r.lines).toContainEqual({ key: 'depth', value: 30, multiplicative: false });
    expect(r.total).toBe(130);
    const far = computeHitScore(input({ depth: 5 }), { ...SCORING, longshotBonus: 0 });
    expect(far.lines).toContainEqual({ key: 'depth', value: 60, multiplicative: false });
  });

  it('adds a size bonus for small targets only', () => {
    const small = computeHitScore(input({ size: SCORING.sizeRef / 2 }), SCORING);
    expect(small.lines).toContainEqual({ key: 'size', value: 20, multiplicative: false });
    expect(small.total).toBe(120);

    const tiny = computeHitScore(input({ size: 0 }), SCORING);
    expect(tiny.total).toBe(140);

    const big = computeHitScore(input({ size: SCORING.sizeRef * 3 }), SCORING);
    expect(keys(big.lines)).not.toContain('size');
    expect(big.total).toBe(100);
  });

  it('gives a precision bonus for central non-perfect hits', () => {
    const centre = computeHitScore(input({ precision: 0 }), SCORING);
    expect(centre.lines).toContainEqual({ key: 'precision', value: 25, multiplicative: false });
    expect(centre.total).toBe(125);

    const edge = computeHitScore(input({ precision: 1 }), SCORING);
    expect(keys(edge.lines)).not.toContain('precision');
  });

  it('a perfect hit uses the perfect bonus instead of the precision bonus', () => {
    const r = computeHitScore(input({ perfect: true, precision: 0 }), SCORING);
    expect(r.lines).toContainEqual({ key: 'perfect', value: 50, multiplicative: false });
    expect(keys(r.lines)).not.toContain('precision');
    expect(r.total).toBe(150);
  });
});

describe('computeHitScore – multipliers', () => {
  it('applies the combo multiplier only above 1', () => {
    const r = computeHitScore(input({ comboMultiplier: 2 }), SCORING);
    expect(r.total).toBe(200);
    expect(r.lines).toContainEqual({ key: 'combo', value: 2, multiplicative: true });
    expect(keys(computeHitScore(input({ comboMultiplier: 1 }), SCORING).lines)).not.toContain('combo');
  });

  it('applies any event multiplier different from 1 (also below 1)', () => {
    expect(computeHitScore(input({ eventMultiplier: 1.5 }), SCORING).total).toBe(150);
    const low = computeHitScore(input({ eventMultiplier: 0.5 }), SCORING);
    expect(low.total).toBe(50);
    expect(low.lines).toContainEqual({ key: 'event', value: 0.5, multiplicative: true });
  });

  it('applies the finale multiplier at or below the finale fraction only for timed rounds', () => {
    const at = computeHitScore(input({ timeRemainingFraction: SCORING.finaleFraction }), SCORING);
    expect(at.total).toBe(125);
    expect(at.lines).toContainEqual({ key: 'finale', value: SCORING.finaleMultiplier, multiplicative: true });

    expect(computeHitScore(input({ timeRemainingFraction: 0 }), SCORING).total).toBe(125);
    expect(
      computeHitScore(input({ timeRemainingFraction: SCORING.finaleFraction + 0.01 }), SCORING).total,
    ).toBe(100);
    expect(computeHitScore(input({ timeRemainingFraction: null }), SCORING).total).toBe(100);
  });

  it('doubles for spotlight hits', () => {
    const r = computeHitScore(input({ spotlight: true }), SCORING);
    expect(r.total).toBe(200);
    expect(r.lines).toContainEqual({ key: 'spotlight', value: 2, multiplicative: true });
  });

  it('stacks all multipliers multiplicatively', () => {
    const r = computeHitScore(
      input({ comboMultiplier: 2, eventMultiplier: 1.5, timeRemainingFraction: 0.05, spotlight: true }),
      SCORING,
    );
    expect(r.total).toBe(100 * 2 * 1.5 * 1.25 * 2);
    expect(keys(r.lines)).toEqual(['base', 'combo', 'event', 'finale', 'spotlight']);
  });

  it('multiplies the full subtotal including additive bonuses', () => {
    // subtotal 100 + 25 (precision) = 125, x2 = 250
    expect(computeHitScore(input({ precision: 0, comboMultiplier: 2 }), SCORING).total).toBe(250);
  });
});

describe('computeHitScore – rounding and flat bonuses', () => {
  it('rounds the multiplied subtotal to roundStep', () => {
    expect(computeHitScore(input({ baseScore: 33 }), SCORING).total).toBe(35);
    expect(computeHitScore(input({ baseScore: 32 }), SCORING).total).toBe(30);
    // 101 * 1.5 = 151.5 -> 150
    expect(computeHitScore(input({ baseScore: 101, comboMultiplier: 1.5 }), SCORING).total).toBe(150);
    // custom step
    expect(computeHitScore(input({ baseScore: 44 }), { ...SCORING, roundStep: 25 }).total).toBe(50);
    expect(computeHitScore(input({ baseScore: 37 }), { ...SCORING, roundStep: 1 }).total).toBe(37);
  });

  it('adds longshot from longshotDepth on, after rounding and unmultiplied', () => {
    const cfg: ScoringConfig = { ...FLAT, roundStep: 10, longshotBonus: 7 };
    const r = computeHitScore(input({ baseScore: 33, depth: cfg.longshotDepth, comboMultiplier: 2 }), cfg);
    // 33 * 2 = 66 -> 70, + 7
    expect(r.total).toBe(77);
    expect(r.longshot).toBe(true);
    expect(r.lines).toContainEqual({ key: 'longshot', value: 7, multiplicative: false });

    const near = computeHitScore(input({ baseScore: 33, depth: cfg.longshotDepth - 0.001 }), cfg);
    expect(near.longshot).toBe(false);
    expect(keys(near.lines)).not.toContain('longshot');
  });

  it('adds the trickshot bonus', () => {
    const r = computeHitScore(input({ baseScore: 37, trickshot: true }), FLAT);
    expect(r.total).toBe(37 + SCORING.trickshotBonus);
    expect(r.lines).toContainEqual({
      key: 'trickshot',
      value: SCORING.trickshotBonus,
      multiplicative: false,
    });
  });

  it('adds a multikill bonus per extra target', () => {
    expect(computeHitScore(input({ baseScore: 10, multikill: 1 }), FLAT).total).toBe(10);
    const r = computeHitScore(input({ baseScore: 10, multikill: 3 }), FLAT);
    expect(r.total).toBe(10 + 2 * SCORING.multikillBonusPerExtra);
    expect(r.lines).toContainEqual({ key: 'multikill', value: 240, multiplicative: false });
  });

  it('adds the flawless bonus only when configured > 0', () => {
    expect(computeHitScore(input({ baseScore: 10, flawless: true }), FLAT).total).toBe(
      10 + SCORING.flawlessBonusPerHit,
    );
    const off = computeHitScore(input({ baseScore: 10, flawless: true }), {
      ...FLAT,
      flawlessBonusPerHit: 0,
    });
    expect(off.total).toBe(10);
    expect(keys(off.lines)).not.toContain('flawless');
  });

  it('marks hits reaching the breakdown threshold as significant', () => {
    expect(computeHitScore(input({ baseScore: 250 }), SCORING).significant).toBe(true);
    expect(computeHitScore(input({ baseScore: 245 }), SCORING).significant).toBe(false);
    // flat bonuses count toward significance
    expect(computeHitScore(input({ baseScore: 100, trickshot: true }), SCORING).significant).toBe(true);
    expect(
      computeHitScore(input({ baseScore: 10 }), { ...SCORING, breakdownThreshold: 10 }).significant,
    ).toBe(true);
  });

  it('is deterministic and total equals rounded products plus flat lines', () => {
    const inp = input({
      baseScore: 90,
      speed: 480,
      depth: 0.8,
      size: 20,
      precision: 0.2,
      comboMultiplier: 2.5,
      trickshot: true,
      multikill: 2,
      flawless: true,
    });
    const a = computeHitScore(inp, SCORING);
    const b = computeHitScore(inp, SCORING);
    expect(a).toEqual(b);
    const additive = a.lines.filter(
      (l) => !l.multiplicative && ['base', 'speed', 'depth', 'size', 'precision', 'perfect'].includes(l.key),
    );
    const mult = a.lines.filter((l) => l.multiplicative).reduce((m, l) => m * l.value, 1);
    const flat = a.lines
      .filter((l) => ['longshot', 'trickshot', 'multikill', 'flawless'].includes(l.key))
      .reduce((s, l) => s + l.value, 0);
    const sub = additive.reduce((s, l) => s + l.value, 0);
    expect(a.total).toBe(Math.round((sub * mult) / 5) * 5 + flat);
  });
});

describe('computeSwarmBonus', () => {
  it('pays per member when the whole formation falls within the window', () => {
    expect(computeSwarmBonus(5, [0, 1, 2, 2.5, 3], SCORING)).toBe(5 * SCORING.swarmBonusPerMember);
  });

  it('is order independent', () => {
    expect(computeSwarmBonus(5, [3, 0, 2.5, 1, 2], SCORING)).toBe(400);
  });

  it('pays nothing when the span exceeds the window', () => {
    expect(computeSwarmBonus(5, [0, 1, 2, 2.5, 3.01], SCORING)).toBe(0);
  });

  it('pays nothing for an incomplete swarm or a single target', () => {
    expect(computeSwarmBonus(5, [0, 0.1, 0.2, 0.3], SCORING)).toBe(0);
    expect(computeSwarmBonus(1, [0], SCORING)).toBe(0);
    expect(computeSwarmBonus(3, [], SCORING)).toBe(0);
  });

  it('respects a custom window and bonus', () => {
    const cfg: ScoringConfig = { ...SCORING, swarmWindowSec: 1, swarmBonusPerMember: 10 };
    expect(computeSwarmBonus(3, [5, 5.5, 6], cfg)).toBe(30);
    expect(computeSwarmBonus(3, [5, 5.5, 6.2], cfg)).toBe(0);
  });
});

describe('streak milestone bonuses', () => {
  it('pays increasing bonuses exactly at streak milestones', () => {
    expect(streakMilestoneBonus(10, SCORING)).toBe(150);
    expect(streakMilestoneBonus(20, SCORING)).toBe(300);
    expect(streakMilestoneBonus(100, SCORING)).toBe(900);
    expect(streakMilestoneBonus(0, SCORING)).toBe(0);
    expect(streakMilestoneBonus(11, SCORING)).toBe(0);
    expect(streakMilestoneBonus(101, SCORING)).toBe(0);
  });

  it('pays increasing bonuses at perfect streak milestones', () => {
    expect(perfectStreakMilestoneBonus(3, SCORING)).toBe(120);
    expect(perfectStreakMilestoneBonus(5, SCORING)).toBe(240);
    expect(perfectStreakMilestoneBonus(12, SCORING)).toBe(480);
    expect(perfectStreakMilestoneBonus(4, SCORING)).toBe(0);
  });

  it('uses custom milestone lists', () => {
    const cfg: ScoringConfig = {
      ...SCORING,
      streakMilestones: [2, 4],
      streakBonus: 10,
      perfectStreakMilestones: [1],
      perfectStreakBonus: 7,
    };
    expect(streakMilestoneBonus(2, cfg)).toBe(10);
    expect(streakMilestoneBonus(4, cfg)).toBe(20);
    expect(streakMilestoneBonus(10, cfg)).toBe(0);
    expect(perfectStreakMilestoneBonus(1, cfg)).toBe(7);
  });
});
