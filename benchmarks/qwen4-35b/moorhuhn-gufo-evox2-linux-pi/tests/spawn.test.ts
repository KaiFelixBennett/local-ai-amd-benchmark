import { describe, expect, it } from 'vitest';
import { SpawnDirector, phaseForTime, type SpawnContext } from '../src/systems/spawner';
import { DifficultyDirector } from '../src/systems/director';
import { SPECIES } from '../src/config/species';
import { MODES } from '../src/config/modes';
import { EVENTS } from '../src/config/events';
import type { MapId } from '../src/core/types';

function ctx(over: Partial<SpawnContext> = {}): SpawnContext {
  return {
    now: 0,
    phase: 0,
    timeFrac: 0,
    mapId: 'moor',
    mode: 'classic',
    activeEvent: null,
    director: new DifficultyDirector(false).fixed(0.5),
    activeCount: 0,
    ...over,
  };
}

function collect(
  director: SpawnDirector,
  mapId: MapId,
  mode: 'classic' | 'endless',
  seconds: number,
) {
  const requests: Array<{ species: string; t: number }> = [];
  const d = new DifficultyDirector(false);
  for (let t = 0; t < seconds * 1000; t += 250) {
    const phase = phaseForTime(mode, t);
    const event = director.activeEventAt(t);
    const reqs = director.update(
      ctx({
        now: t,
        phase,
        mapId,
        mode,
        activeEvent: event,
        director: d.fixed(t / (seconds * 1000)),
      }),
    );
    for (const r of reqs) requests.push({ species: r.species, t });
  }
  return requests;
}

describe('SpawnDirector', () => {
  it('is fully deterministic for the same seed', () => {
    const a = new SpawnDirector(777, 'classic', 'moor', 1);
    const b = new SpawnDirector(777, 'classic', 'moor', 1);
    const ra = collect(a, 'moor', 'classic', 120);
    const rb = collect(b, 'moor', 'classic', 120);
    expect(ra.length).toBe(rb.length);
    expect(ra.length).toBeGreaterThan(20);
    for (let i = 0; i < ra.length; i++) {
      expect(ra[i].species).toBe(rb[i].species);
      expect(ra[i].t).toBe(rb[i].t);
    }
  });

  it('different seeds produce different sequences', () => {
    const a = collect(new SpawnDirector(1, 'classic', 'moor', 1), 'moor', 'classic', 60);
    const b = collect(new SpawnDirector(2, 'classic', 'moor', 1), 'moor', 'classic', 60);
    const same = a.filter((x, i) => b[i] && x.species === b[i].species).length;
    expect(same).toBeLessThan(a.length);
  });

  it('never spawns bosses through the normal pick', () => {
    const d = new SpawnDirector(5, 'classic', 'moor', 1);
    for (let i = 0; i < 300; i++) {
      const s = d.pickSpecies(ctx({ phase: 3, now: i * 1000 }));
      expect(Boolean(SPECIES[s].boss)).toBe(false);
    }
  });

  it('respects map exclusivity (stormwing only with events)', () => {
    const d = new SpawnDirector(9, 'classic', 'moor', 1);
    for (let i = 0; i < 200; i++) {
      const s = d.pickSpecies(ctx({ phase: 3, activeEvent: null }));
      if (s === 'stormwing') {
        throw new Error('stormwing spawned without an event');
      }
    }
  });

  it('phase gating: early rounds avoid late species', () => {
    const d = new SpawnDirector(11, 'classic', 'moor', 1);
    let lateEarly = 0;
    for (let i = 0; i < 200; i++) {
      const s = d.pickSpecies(ctx({ phase: 0 }));
      if (!SPECIES[s].phases.includes(0)) lateEarly++;
    }
    expect(lateEarly).toBe(0);
  });

  it('schedules a finale event and a boss for classic', () => {
    const d = new SpawnDirector(3, 'classic', 'moor', 1);
    const ids = d.events.map((e) => e.event.id);
    expect(ids).toContain('featherstorm');
    // boss due somewhere mid/late round
    const due = d.dueBosses(60_000);
    expect(due.length).toBeGreaterThanOrEqual(1);
    expect(SPECIES[due[0].species].boss).toBe(true);
  });

  it('bosses are only due once', () => {
    const d = new SpawnDirector(3, 'classic', 'moor', 1);
    const first = d.dueBosses(60_000);
    const second = d.dueBosses(60_000);
    expect(second.length).toBe(0);
    expect(first.length).toBeGreaterThan(0);
  });

  it('endless schedules recurring events', () => {
    const d = new SpawnDirector(4, 'endless', 'cliffs', 5);
    expect(d.events.length).toBeGreaterThan(3);
  });

  it('mode phase plans map to 6 phases', () => {
    for (const mode of Object.keys(MODES) as Array<keyof typeof MODES>) {
      expect(phaseForTime(mode, 0)).toBe(0);
      expect(phaseForTime(mode, MODES[mode].phasePlan[5] + 1000)).toBe(5);
    }
  });

  it('golden swarm event boosts goldbeak picks', () => {
    const d = new SpawnDirector(21, 'classic', 'moor', 1);
    const ev = { ...EVENTS.goldenSwarm };
    let gold = 0;
    for (let i = 0; i < 400; i++) {
      if (d.pickSpecies(ctx({ phase: 2, activeEvent: ev })) === 'goldbeak') gold++;
    }
    expect(gold).toBeGreaterThan(2);
  });
});
