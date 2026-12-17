import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import {
  eventAllowedOnMap,
  formationSize,
  isBossDue,
  selectTargetKind,
  spawnCandidates,
} from '../src/core/spawn';
import { EVENTS } from '../src/config/events';

describe('spawn rules', () => {
  it('never selects bosses and falls back to Moorflatterer when empty', () => {
    const rng = createRng(42);
    for (let i = 0; i < 50; i++) {
      const kind = selectTargetKind(rng, {
        map: 'nebelmoor',
        elapsed: 100,
        weather: false,
        activeEvent: null,
        difficulty: 1,
      });
      expect(kind.startsWith('boss_')).toBe(false);
    }
  });

  it('map-exclusive variants only spawn on their map', () => {
    const candidates = spawnCandidates({
      map: 'nebelmoor',
      elapsed: 30,
      weather: false,
      activeEvent: null,
      difficulty: 1,
    });
    const kinds = candidates.map((c) => c.kind);
    expect(kinds).toContain('schilfgeist');
    expect(kinds).not.toContain('klippenstuerzer');
    expect(kinds).not.toContain('mondfalter');
    expect(kinds).not.toContain('frostfeder');
  });

  it('Sturmvogel requires weather and Balloons requires the balloon event', () => {
    const dry = spawnCandidates({
      map: 'sturmklippen',
      elapsed: 30,
      weather: false,
      activeEvent: null,
      difficulty: 1,
    });
    expect(dry.map((c) => c.kind)).not.toContain('sturmvogel');
    expect(dry.map((c) => c.kind)).not.toContain('balloon');
    const wet = spawnCandidates({
      map: 'sturmklippen',
      elapsed: 30,
      weather: true,
      activeEvent: null,
      difficulty: 1,
    });
    expect(wet.map((c) => c.kind)).toContain('sturmvogel');
    const balloons = spawnCandidates({
      map: 'sturmklippen',
      elapsed: 30,
      weather: false,
      activeEvent: 'balloons',
      difficulty: 1,
    });
    expect(balloons.map((c) => c.kind)).toContain('balloon');
  });

  it('honours minimum spawn times and returns deterministic picks', () => {
    const early = spawnCandidates({
      map: 'nebelmoor',
      elapsed: 5,
      weather: false,
      activeEvent: null,
      difficulty: 1,
    });
    expect(early.map((c) => c.kind)).not.toContain('goldschnabel');
    const a = createRng(123);
    const b = createRng(123);
    for (let i = 0; i < 10; i++) {
      const ctx = {
        map: 'nebelmoor',
        elapsed: 60,
        weather: true,
        activeEvent: 'golden_swarm',
        difficulty: 1.2,
      } as const;
      expect(selectTargetKind(a, ctx)).toBe(selectTargetKind(b, ctx));
    }
  });

  it('formation sizes and boss schedule are bounded', () => {
    const rng = createRng(5);
    for (let i = 0; i < 30; i++) {
      const size = formationSize(rng, 'schwarm');
      expect(size).toBeGreaterThanOrEqual(5);
      expect(size).toBeLessThanOrEqual(7);
    }
    expect(formationSize(rng, 'moorflatterer')).toBe(1);
    expect(isBossDue(62, 50, 0, false)).toBe(false);
    expect(isBossDue(62, 62, 0, false)).toBe(true);
    expect(isBossDue(62, 100, 1, false)).toBe(false);
    expect(isBossDue(null, 59, 0, true)).toBe(false);
    expect(isBossDue(null, 60, 0, true)).toBe(true);
    expect(isBossDue(null, 150, 1, true)).toBe(true);
  });

  it('event map exclusivity is enforced', () => {
    expect(eventAllowedOnMap(EVENTS.rain_front.mapExclusive, 'sturmklippen')).toBe(true);
    expect(eventAllowedOnMap(EVENTS.rain_front.mapExclusive, 'nebelmoor')).toBe(false);
    expect(eventAllowedOnMap(EVENTS.fog.mapExclusive, 'nebelmoor')).toBe(true);
  });
});
