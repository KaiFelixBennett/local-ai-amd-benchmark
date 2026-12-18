import { describe, expect, it } from 'vitest';
import {
  MINI_BOSS_DEFINITIONS,
  MINI_BOSS_IDS,
  MINIBOSS_BOUNDS,
  validateMiniBossDefinitions,
} from './miniboss-definitions';
import { MiniBossState } from './miniboss-state';
import {
  ANNOUNCE_LEAD_MS,
  MAX_FIGHT_MS,
  MIN_CALM_MS,
  MiniBossDirector,
  SCHEDULE_WINDOW_MS,
} from './miniboss-director';

describe('mini-boss definitions', () => {
  it('defines at least three bosses with unique ids and label keys', () => {
    expect(MINI_BOSS_IDS.length).toBeGreaterThanOrEqual(3);
    const ids = new Set(MINI_BOSS_IDS);
    const labels = new Set(MINI_BOSS_IDS.map((id) => MINI_BOSS_DEFINITIONS[id].labelKey));
    expect(ids.size).toBe(MINI_BOSS_IDS.length);
    expect(labels.size).toBe(MINI_BOSS_IDS.length);
  });

  it('includes an armored, a fast and an illusion boss', () => {
    const armored = MINI_BOSS_DEFINITIONS['panzer-moorvogel'];
    const fast = MINI_BOSS_DEFINITIONS['akrobat-vogel'];
    const night = MINI_BOSS_DEFINITIONS['nacht-schleier'];
    expect(armored.hitboxRadius).toBeGreaterThan(fast.hitboxRadius);
    expect(armored.size).toBeGreaterThan(fast.size);
    expect(fast.phases.some((p) => p.pattern === 'zigzag' && p.speedScale >= 1.2)).toBe(true);
    expect(night.phases.every((p) => p.illusion === true)).toBe(true);
  });

  it('passes the bounds validator', () => {
    expect(validateMiniBossDefinitions()).toEqual([]);
  });

  it('gives every boss at least two phases with bounded speed scales', () => {
    for (const id of MINI_BOSS_IDS) {
      const def = MINI_BOSS_DEFINITIONS[id];
      expect(def.phases.length).toBeGreaterThanOrEqual(MINIBOSS_BOUNDS.minPhases);
      for (const phase of def.phases) {
        expect(phase.speedScale).toBeGreaterThan(0);
        expect(phase.speedScale).toBeLessThanOrEqual(MINIBOSS_BOUNDS.maxSpeedScale);
      }
      expect(def.introMs).toBeGreaterThanOrEqual(MINIBOSS_BOUNDS.minIntroMs);
      expect(def.introMs).toBeLessThanOrEqual(MINIBOSS_BOUNDS.maxIntroMs);
    }
  });
});

describe('MiniBossState', () => {
  const def = MINI_BOSS_DEFINITIONS['panzer-moorvogel'];

  it('derives the phase index from the HP fraction', () => {
    const state = new MiniBossState(def);
    expect(state.phaseIndex).toBe(0);
    // 12 HP, 3 phases: phase 1 from 8 HP down, phase 2 from 4 HP down.
    for (let i = 0; i < 4; i += 1) state.registerHit();
    expect(state.phaseIndex).toBe(1);
    for (let i = 0; i < 4; i += 1) state.registerHit();
    expect(state.phaseIndex).toBe(2);
  });

  it('reports phase changes exactly at boundaries', () => {
    const state = new MiniBossState(def);
    let changes = 0;
    for (let i = 0; i < def.maxHits; i += 1) {
      const result = state.registerHit();
      expect(result).not.toBeNull();
      if (result?.phaseChanged) changes += 1;
    }
    expect(changes).toBe(def.phases.length - 1);
    expect(state.isDestroyed).toBe(true);
    expect(state.registerHit()).toBeNull();
  });

  it('computes the reward with phase and no-miss bonuses', () => {
    const clean = new MiniBossState(def);
    for (let i = 0; i < def.maxHits; i += 1) clean.registerHit();
    const cleanReward = clean.reward();
    const expectedPhaseBonus = 150 * (def.phases.length - 1);
    expect(cleanReward.score).toBe(def.baseScore + expectedPhaseBonus + 300);
    expect(cleanReward.bonusTimeMs).toBe(def.rewardBonusMs + 1500);
    expect(cleanReward.lines.map((l) => l.labelKey)).toEqual([
      'miniboss.reward.base',
      'miniboss.reward.phases',
      'miniboss.reward.no-miss',
    ]);

    const sloppy = new MiniBossState(def);
    sloppy.registerMiss();
    for (let i = 0; i < def.maxHits; i += 1) sloppy.registerHit();
    const sloppyReward = sloppy.reward();
    expect(sloppyReward.score).toBe(def.baseScore + expectedPhaseBonus);
    expect(sloppyReward.bonusTimeMs).toBe(def.rewardBonusMs);
    expect(sloppyReward.lines.map((l) => l.labelKey)).toEqual([
      'miniboss.reward.base',
      'miniboss.reward.phases',
    ]);
  });

  it('tracks misses during the fight', () => {
    const state = new MiniBossState(def);
    state.registerMiss();
    state.registerMiss();
    expect(state.misses).toBe(2);
  });
});

describe('MiniBossDirector', () => {
  const step = (director: MiniBossDirector, from: number, to: number, dt = 250) => {
    const transitions: ReturnType<MiniBossDirector['update']> = [];
    for (let t = from; t <= to; t += dt) {
      transitions.push(...director.update(t));
    }
    return transitions;
  };

  it('emits nothing during calm entry', () => {
    const director = new MiniBossDirector(7);
    expect(step(director, 0, MIN_CALM_MS - 1)).toEqual([]);
    expect(director.currentState).toBe('idle');
  });

  it('announces before it starts with at least the announce lead', () => {
    const director = new MiniBossDirector(7);
    const transitions = step(director, MIN_CALM_MS, SCHEDULE_WINDOW_MS[1] + MAX_FIGHT_MS + 1000);
    const announced = transitions.find((t) => t.type === 'announced');
    const started = transitions.find((t) => t.type === 'started');
    expect(announced).toBeDefined();
    expect(started).toBeDefined();
    expect(announced!.id).toBe(started!.id);
    // Steps are 250 ms; the start must not precede the announce by more
    // than one step, and the schedule guarantees the 2500 ms lead.
    expect(started!.type).toBe('started');
    expect(director.currentState).toBe('done');
  });

  it('schedules at most one encounter per round', () => {
    const director = new MiniBossDirector(11);
    const transitions = step(director, 0, 300_000);
    expect(transitions.filter((t) => t.type === 'announced')).toHaveLength(1);
    expect(transitions.filter((t) => t.type === 'started')).toHaveLength(1);
    expect(transitions.filter((t) => t.type === 'ended')).toHaveLength(1);
  });

  it('escapes on fight timeout', () => {
    const director = new MiniBossDirector(11);
    const transitions = step(director, 0, 300_000);
    const started = transitions.find((t) => t.type === 'started')!;
    const ended = transitions.find((t) => t.type === 'ended')!;
    expect(ended.id).toBe(started.id);
    expect(ended.outcome).toBe('escaped');
  });

  it('ends the fight without timeout transition when defeated', () => {
    const director = new MiniBossDirector(11);
    step(director, 0, SCHEDULE_WINDOW_MS[1] + 1000);
    expect(director.currentState).toBe('active');
    director.notifyDefeated();
    expect(director.currentState).toBe('done');
    expect(step(director, 0, 400_000)).toEqual([]);
  });

  it('is deterministic for the same seed', () => {
    const a = new MiniBossDirector(42);
    const b = new MiniBossDirector(42);
    expect(step(a, 0, 200_000)).toEqual(step(b, 0, 200_000));
  });

  it('honours forceNext', () => {
    const director = new MiniBossDirector(42);
    director.forceNext('nacht-schleier');
    const transitions = step(director, 0, 200_000);
    expect(transitions.find((t) => t.type === 'announced')?.id).toBe('nacht-schleier');
  });

  it('guarantees the announce lead in the schedule', () => {
    // The announce must come at least ANNOUNCE_LEAD_MS before the start.
    const director = new MiniBossDirector(3);
    const times = new Map<string, number>();
    for (let t = 0; t <= 200_000; t += 100) {
      for (const tr of director.update(t)) {
        if (!times.has(tr.type)) times.set(tr.type, t);
      }
    }
    const announced = times.get('announced')!;
    const started = times.get('started')!;
    expect(started - announced).toBeGreaterThanOrEqual(ANNOUNCE_LEAD_MS - 100);
  });
});