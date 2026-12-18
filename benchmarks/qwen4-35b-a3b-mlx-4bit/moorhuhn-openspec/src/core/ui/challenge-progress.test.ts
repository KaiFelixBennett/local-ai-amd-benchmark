import { describe, expect, it } from 'vitest';
import type { LiveChallengeState } from './challenge-progress';
import { challengeProgressRows } from './challenge-progress';

function baseState(overrides: Partial<LiveChallengeState> = {}): LiveChallengeState {
  return {
    map: 'nebelmoor',
    bestNoMissStreak: 0,
    bestPerfectStreak: 0,
    swarmFastKills: 0,
    bossDefeatedNoMiss: false,
    hiddenTriggered: [],
    shots: 0,
    hits: 0,
    chainStationsMax: 0,
    goldStormHits: 0,
    ...overrides,
  };
}

describe('challengeProgressRows', () => {
  it('shows live goals in catalog order, capped at the limit', () => {
    const rows = challengeProgressRows(baseState(), []);
    expect(rows).toHaveLength(3);
    expect(rows.map((r) => r.id)).toEqual(['c-no-miss-20', 'c-perfect-5', 'c-swarm-3s']);
    expect(rows[0]).toMatchObject({ current: 0, target: 20, complete: false });
  });

  it('skips completed challenges', () => {
    const rows = challengeProgressRows(baseState(), ['c-no-miss-20', 'c-perfect-5'], 3);
    expect(rows.map((r) => r.id)).toEqual(['c-swarm-3s', 'c-boss-clean', 'c-hidden-all']);
  });

  it('reflects streak progress', () => {
    const rows = challengeProgressRows(
      baseState({ bestNoMissStreak: 12, bestPerfectStreak: 3 }),
      [],
      3,
    );
    expect(rows[0]).toMatchObject({ id: 'c-no-miss-20', current: 12, target: 20 });
    expect(rows[1]).toMatchObject({ id: 'c-perfect-5', current: 3, target: 5 });
  });

  it('drops a challenge from the rows once its goal is reached', () => {
    const rows = challengeProgressRows(baseState({ swarmFastKills: 1 }), [], 3);
    expect(rows.map((r) => r.id)).not.toContain('c-swarm-3s');
  });

  it('computes accuracy progress only after ten shots', () => {
    const early = challengeProgressRows(baseState({ shots: 5, hits: 5 }), [], 8);
    expect(early.find((r) => r.id === 'c-accuracy-80')?.current).toBe(0);
    // 14/20 = 70 %: live but not yet complete, so the row stays visible.
    const live = challengeProgressRows(baseState({ shots: 20, hits: 14 }), [], 8);
    expect(live.find((r) => r.id === 'c-accuracy-80')?.current).toBe(70);
    // 18/20 = 90 % completes the goal, so the row leaves the HUD list.
    const done = challengeProgressRows(baseState({ shots: 20, hits: 18 }), [], 8);
    expect(done.find((r) => r.id === 'c-accuracy-80')).toBeUndefined();
  });

  it('counts exclusive hidden objects per map', () => {
    const rows = challengeProgressRows(baseState({ hiddenTriggered: ['not-on-this-map'] }), [], 8);
    const hidden = rows.find((r) => r.id === 'c-hidden-all');
    expect(hidden).toBeDefined();
    expect(hidden?.current).toBe(0);
    expect(hidden?.target).toBeGreaterThan(0);
  });
});