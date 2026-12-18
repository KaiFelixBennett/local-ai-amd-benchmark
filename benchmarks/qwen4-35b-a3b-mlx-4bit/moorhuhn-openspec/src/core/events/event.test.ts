import { describe, expect, it } from 'vitest';
import {
  EVENT_DEFINITIONS,
  EVENT_EFFECT_BOUNDS,
  MIN_ANNOUNCE_LEAD_MS,
  MIN_EVENT_COUNT,
  eventEffectError,
  validateEventDefinitions,
  type EventEffect,
} from './event-definitions';
import {
  CALM_ENTRY_MS,
  EventDirector,
  MIN_COOLDOWN_MS,
  type EventTransition,
} from './event-director';

interface Traced extends EventTransition {
  t: number;
}

function simulate(seed: number, stepMs = 100, durationMs = 120_000): Traced[] {
  const director = new EventDirector(seed);
  const transitions: Traced[] = [];
  for (let t = 0; t <= durationMs; t += stepMs) {
    for (const transition of director.update(t)) transitions.push({ t, ...transition });
  }
  return transitions;
}

describe('event definitions', () => {
  it('defines at least six events with unique ids and label keys', () => {
    expect(EVENT_DEFINITIONS.length).toBeGreaterThanOrEqual(MIN_EVENT_COUNT);
    const ids = new Set(EVENT_DEFINITIONS.map((d) => d.id));
    expect(ids.size).toBe(EVENT_DEFINITIONS.length);
    for (const definition of EVENT_DEFINITIONS) {
      expect(definition.labelKey).toMatch(/^event\./);
      expect(definition.announceLeadMs).toBeGreaterThanOrEqual(MIN_ANNOUNCE_LEAD_MS);
      expect(definition.minDurationMs).toBeGreaterThan(0);
      expect(definition.minDurationMs).toBeLessThanOrEqual(definition.maxDurationMs);
      expect(definition.effects.length).toBeGreaterThan(0);
    }
  });

  it('has a clean registry', () => {
    expect(validateEventDefinitions()).toEqual([]);
  });

  it('accepts sane effects and rejects out-of-bounds ones', () => {
    const good: EventEffect[] = [
      { kind: 'fog', maxAlpha: EVENT_EFFECT_BOUNDS.fogMaxAlpha },
      { kind: 'wind', maxSpeed: EVENT_EFFECT_BOUNDS.windMaxSpeed },
      { kind: 'storm', speedScale: EVENT_EFFECT_BOUNDS.stormMaxSpeedScale },
      { kind: 'spawn', targetId: 'goldschnabel', count: EVENT_EFFECT_BOUNDS.spawnMaxCount },
      {
        kind: 'timeSlow',
        factor: EVENT_EFFECT_BOUNDS.timeSlowMinFactor,
        durationMs: EVENT_EFFECT_BOUNDS.timeSlowMaxDurationMs,
      },
    ];
    for (const effect of good) expect(eventEffectError(effect)).toBeNull();

    const bad: EventEffect[] = [
      { kind: 'fog', maxAlpha: 0.9 },
      { kind: 'wind', maxSpeed: EVENT_EFFECT_BOUNDS.windMaxSpeed + 1 },
      { kind: 'storm', speedScale: 1.5 },
      { kind: 'spawn', targetId: 'goldschnabel', count: 0 },
      { kind: 'spawn', targetId: 'goldschnabel', count: EVENT_EFFECT_BOUNDS.spawnMaxCount + 1 },
      { kind: 'timeSlow', factor: 0.2, durationMs: 1000 },
      { kind: 'timeSlow', factor: 0.5, durationMs: EVENT_EFFECT_BOUNDS.timeSlowMaxDurationMs + 1 },
    ];
    for (const effect of bad) expect(eventEffectError(effect)).not.toBeNull();
  });
});

describe('event director', () => {
  it('is deterministic for the same seed and elapsed sequence', () => {
    const a = simulate(424242);
    const b = simulate(424242);
    expect(a).toEqual(b);
    expect(a.length).toBeGreaterThan(0);
  });

  it('keeps the calm entry: no activation before 10 s', () => {
    for (const seed of [1, 7, 99, 424242]) {
      const starts = simulate(seed).filter((t) => t.type === 'started');
      for (const start of starts) expect(start.t).toBeGreaterThanOrEqual(CALM_ENTRY_MS);
    }
  });

  it('spaces activations by at least the cooldown', () => {
    for (const seed of [1, 7, 99, 424242]) {
      const starts = simulate(seed).filter((t) => t.type === 'started').map((t) => t.t);
      for (let i = 1; i < starts.length; i += 1) {
        expect(starts[i]! - starts[i - 1]!).toBeGreaterThanOrEqual(MIN_COOLDOWN_MS);
      }
    }
  });

  it('never has two active events at once', () => {
    for (const seed of [1, 7, 99, 424242]) {
      const transitions = simulate(seed);
      let openId: string | null = null;
      for (const transition of transitions) {
        if (transition.type === 'started') {
          expect(openId).toBeNull();
          openId = transition.id;
        } else if (transition.type === 'ended') {
          expect(openId).toBe(transition.id);
          openId = null;
        }
      }
    }
  });

  it('announces every activation at least 2 s ahead', () => {
    for (const seed of [1, 7, 99, 424242]) {
      const transitions = simulate(seed);
      const announcedAt = new Map<string, number>();
      for (const transition of transitions) {
        if (transition.type === 'announced') {
          announcedAt.set(transition.id, transition.t);
        } else if (transition.type === 'started') {
          const announced = announcedAt.get(transition.id);
          expect(announced).toBeDefined();
          expect(transition.t - (announced as number)).toBeGreaterThanOrEqual(MIN_ANNOUNCE_LEAD_MS);
        }
      }
    }
  });

  it('orders announced → started → ended per event and runs several events per round', () => {
    const transitions = simulate(424242);
    const order = { announced: 0, started: 1, ended: 2 } as const;
    let lastType = -1;
    let lastId: string | null = null;
    let events = 0;
    for (const transition of transitions) {
      const rank = order[transition.type];
      if (transition.type === 'announced') {
        events += 1;
        lastId = transition.id;
        lastType = rank;
        continue;
      }
      expect(transition.id).toBe(lastId);
      expect(rank).toBeGreaterThan(lastType);
      lastType = rank;
      if (transition.type === 'ended') lastId = null;
    }
    expect(events).toBeGreaterThanOrEqual(2);
  });

  it('forceNext schedules the given event next', () => {
    const director = new EventDirector(5);
    director.forceNext('time-rift');
    let announced: Traced | null = null;
    for (let t = 0; t <= 20_000 && !announced; t += 100) {
      for (const transition of director.update(t)) {
        if (transition.type === 'announced') announced = { t, ...transition };
      }
    }
    expect(announced).not.toBeNull();
    expect(announced!.id).toBe('time-rift');
  });

  it('ignores non-advancing elapsed values', () => {
    const director = new EventDirector(5);
    expect(director.update(0)).toEqual([]);
    expect(director.update(0)).toEqual([]);
    expect(director.activeId).toBeNull();
  });
});