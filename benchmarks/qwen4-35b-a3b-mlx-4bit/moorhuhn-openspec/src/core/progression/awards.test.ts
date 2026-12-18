import { describe, expect, it } from 'vitest';
import { defaultSave } from '../save/schema';
import type { AwardContext, AwardDefinition } from './awards';
import { ACHIEVEMENTS, BADGES, CHALLENGES } from './awards';
import { emptyOutcome, type RoundOutcome } from './outcome';

function ctxFor(outcome: RoundOutcome): AwardContext {
  const save = defaultSave();
  return { outcome, stats: save.stats, progress: save.progress };
}

function check(definition: AwardDefinition, outcome: RoundOutcome): boolean {
  return definition.check(ctxFor(outcome));
}

describe('challenges', () => {
  it('completes the no-miss challenge at a streak of 20', () => {
    const challenge = CHALLENGES.find((c) => c.id === 'c-no-miss-20');
    expect(challenge).toBeDefined();
    expect(check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), bestNoMissStreak: 19 })).toBe(false);
    expect(check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), bestNoMissStreak: 20 })).toBe(true);
  });

  it('completes the perfect-streak challenge at 5', () => {
    const challenge = CHALLENGES.find((c) => c.id === 'c-perfect-5');
    expect(challenge).toBeDefined();
    expect(check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), bestPerfectStreak: 4 })).toBe(false);
    expect(check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), bestPerfectStreak: 5 })).toBe(true);
  });

  it('completes the swarm, boss-clean and gold-storm challenges', () => {
    const swarm = CHALLENGES.find((c) => c.id === 'c-swarm-3s');
    expect(swarm).toBeDefined();
    expect(check(swarm!, { ...emptyOutcome('classic', 'nebelmoor'), swarmFastKills: 1 })).toBe(true);

    const boss = CHALLENGES.find((c) => c.id === 'c-boss-clean');
    expect(boss).toBeDefined();
    expect(check(boss!, { ...emptyOutcome('classic', 'nebelmoor'), bossDefeated: true })).toBe(false);
    expect(
      check(boss!, { ...emptyOutcome('classic', 'nebelmoor'), bossDefeated: true, bossDefeatedNoMiss: true }),
    ).toBe(true);

    const storm = CHALLENGES.find((c) => c.id === 'c-gold-storm');
    expect(storm).toBeDefined();
    expect(check(storm!, { ...emptyOutcome('classic', 'nebelmoor'), goldStormHits: 1 })).toBe(true);
  });

  it('requires every exclusive hidden object of the played map', () => {
    const challenge = CHALLENGES.find((c) => c.id === 'c-hidden-all');
    expect(challenge).toBeDefined();
    // Mondbruch's exclusive hidden object is the lichtpflanze.
    expect(
      check(challenge!, { ...emptyOutcome('classic', 'mondbruch'), hiddenTriggered: ['lichtpflanze'] }),
    ).toBe(true);
    // Triggering an object of another map does not count.
    expect(
      check(challenge!, { ...emptyOutcome('classic', 'mondbruch'), hiddenTriggered: ['leuchtturm'] }),
    ).toBe(false);
    expect(check(challenge!, emptyOutcome('classic', 'mondbruch'))).toBe(false);
  });

  it('requires at least ten shots for the accuracy challenge', () => {
    const challenge = CHALLENGES.find((c) => c.id === 'c-accuracy-80');
    expect(challenge).toBeDefined();
    expect(
      check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), shots: 5, hits: 5, accuracy: 1 }),
    ).toBe(false);
    expect(
      check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), shots: 10, hits: 8, accuracy: 0.8 }),
    ).toBe(true);
    expect(
      check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), shots: 10, hits: 7, accuracy: 0.7 }),
    ).toBe(false);
  });

  it('completes the five-station chain challenge', () => {
    const challenge = CHALLENGES.find((c) => c.id === 'c-chain-5');
    expect(challenge).toBeDefined();
    expect(check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), chainStationsMax: 4 })).toBe(false);
    expect(check(challenge!, { ...emptyOutcome('classic', 'nebelmoor'), chainStationsMax: 5 })).toBe(true);
  });

  it('has exactly the eight prompt challenges', () => {
    expect(CHALLENGES.map((c) => c.id).sort()).toEqual([
      'c-accuracy-80',
      'c-boss-clean',
      'c-chain-5',
      'c-gold-storm',
      'c-hidden-all',
      'c-no-miss-20',
      'c-perfect-5',
      'c-swarm-3s',
    ]);
  });
});

describe('badges and achievements', () => {
  it('awards milestone badges from outcome and stats', () => {
    const firstRound = BADGES.find((b) => b.id === 'first-round');
    expect(firstRound).toBeDefined();
    const ctx = ctxFor(emptyOutcome('classic', 'nebelmoor'));
    expect(firstRound!.check(ctx)).toBe(false);
    ctx.stats.roundsPlayed = 1;
    expect(firstRound!.check(ctx)).toBe(true);

    const combo = BADGES.find((b) => b.id === 'combo-20');
    expect(combo).toBeDefined();
    expect(check(combo!, { ...emptyOutcome('classic', 'nebelmoor'), maxCombo: 20 })).toBe(true);

    const tour = BADGES.find((b) => b.id === 'map-tour');
    expect(tour).toBeDefined();
    const tourCtx = ctxFor(emptyOutcome('classic', 'nebelmoor'));
    tourCtx.stats.mapsPlayed = ['nebelmoor', 'sturmklippen'];
    expect(tour!.check(tourCtx)).toBe(false);
    tourCtx.stats.mapsPlayed.push('mondbruch');
    expect(tour!.check(tourCtx)).toBe(true);
  });

  it('awards long-term achievements from cumulative stats', () => {
    const rounds10 = ACHIEVEMENTS.find((a) => a.id === 'rounds-10');
    expect(rounds10).toBeDefined();
    const ctx = ctxFor(emptyOutcome('classic', 'nebelmoor'));
    ctx.stats.roundsPlayed = 9;
    expect(rounds10!.check(ctx)).toBe(false);
    ctx.stats.roundsPlayed = 10;
    expect(rounds10!.check(ctx)).toBe(true);

    const challenges4 = ACHIEVEMENTS.find((a) => a.id === 'challenges-4');
    expect(challenges4).toBeDefined();
    const cCtx = ctxFor(emptyOutcome('classic', 'nebelmoor'));
    cCtx.progress.challengesCompleted = ['a', 'b', 'c', 'd'];
    expect(challenges4!.check(cCtx)).toBe(true);
  });

  it('has unique ids across badges and achievements', () => {
    const ids = [...BADGES, ...ACHIEVEMENTS].map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});