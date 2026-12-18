import { describe, expect, it } from 'vitest';
import type { MapId } from '../maps/map-definitions';
import type { SpawnPhase } from './definitions';
import { SpawnDirector, type SpawnDecision } from './spawn-director';

interface TimelineStep {
  phase: SpawnPhase;
  seconds: number;
}

const DT_MS = 16.7;

function run(
  seed: number,
  timeline: readonly TimelineStep[],
  weather = false,
  mapId?: MapId,
): SpawnDecision[] {
  const director = new SpawnDirector(seed, mapId);
  director.setWeatherActive(weather);
  const out: SpawnDecision[] = [];
  for (const step of timeline) {
    director.setPhase(step.phase);
    let elapsed = 0;
    while (elapsed < step.seconds * 1000) {
      director.update(DT_MS, (decision) => out.push(decision));
      elapsed += DT_MS;
    }
  }
  return out;
}

const TIMELINE: readonly TimelineStep[] = [
  { phase: 'intro', seconds: 20 },
  { phase: 'buildup', seconds: 20 },
  { phase: 'finale', seconds: 20 },
];

describe('spawn director', () => {
  it('is deterministic for identical seed and timeline', () => {
    expect(run(123, TIMELINE)).toEqual(run(123, TIMELINE));
  });

  it('different seeds diverge', () => {
    expect(run(1, TIMELINE)).not.toEqual(run(2, TIMELINE));
  });

  it('finale spawns denser than intro', () => {
    const finale = run(7, [{ phase: 'finale', seconds: 20 }]);
    const intro = run(7, [{ phase: 'intro', seconds: 20 }]);
    expect(finale.length).toBeGreaterThan(intro.length);
  });

  it('never spawns the storm bird without weather, spawns it with weather', () => {
    expect(run(9, TIMELINE, false).some((d) => d.definitionId === 'sturmvogel')).toBe(false);
    expect(run(9, TIMELINE, true).some((d) => d.definitionId === 'sturmvogel')).toBe(true);
  });

  it('keeps the gold beak rare', () => {
    const decisions = run(31, [{ phase: 'buildup', seconds: 120 }]);
    const gold = decisions.filter((d) => d.definitionId === 'goldschnabel').length;
    const moor = decisions.filter((d) => d.definitionId === 'moorflatterer').length;
    // The common moor bird must outweigh the rare gold beak at least 3:1.
    expect(moor).toBeGreaterThanOrEqual(gold * 3);
  });

  it('restricts the spawn pool to the active map', () => {
    const timeline: readonly TimelineStep[] = [{ phase: 'buildup', seconds: 120 }];
    const nebelmoor = run(31, timeline, false, 'nebelmoor');
    expect(nebelmoor.some((d) => d.definitionId === 'schilfschleicher')).toBe(true);
    expect(nebelmoor.some((d) => d.definitionId === 'klippentaucher')).toBe(false);
    expect(nebelmoor.some((d) => d.definitionId === 'irlewicht')).toBe(false);

    const sturmklippen = run(31, timeline, false, 'sturmklippen');
    expect(sturmklippen.some((d) => d.definitionId === 'klippentaucher')).toBe(true);
    expect(sturmklippen.some((d) => d.definitionId === 'schilfschleicher')).toBe(false);
    expect(sturmklippen.some((d) => d.definitionId === 'irlewicht')).toBe(false);

    const mondbruch = run(31, timeline, false, 'mondbruch');
    expect(mondbruch.some((d) => d.definitionId === 'irlewicht')).toBe(true);
    expect(mondbruch.some((d) => d.definitionId === 'schilfschleicher')).toBe(false);
    expect(mondbruch.some((d) => d.definitionId === 'klippentaucher')).toBe(false);
  });

  it('spawns swarm birds in formations with matching offsets', () => {
    const decisions = run(41, [{ phase: 'event', seconds: 120 }], true);
    const swarm = decisions.filter((d) => d.definitionId === 'schwarmvoegel');
    expect(swarm.length).toBeGreaterThan(0);
    for (const d of swarm) {
      expect(d.formationSize).toBeGreaterThanOrEqual(4);
      expect(d.offsets).toHaveLength(d.formationSize);
    }
    for (const d of decisions) {
      if (d.definitionId !== 'schwarmvoegel') expect(d.formationSize).toBe(1);
    }
  });

  it('respects phase gating for armored targets', () => {
    expect(run(51, [{ phase: 'intro', seconds: 120 }]).some((d) => d.definitionId === 'panzerpelz')).toBe(
      false,
    );
    expect(run(51, [{ phase: 'finale', seconds: 120 }]).some((d) => d.definitionId === 'panzerpelz')).toBe(
      true,
    );
  });

  it('emits usable path seeds and edges', () => {
    for (const d of run(61, TIMELINE, true)) {
      expect(d.pathSeed).toBeGreaterThan(0);
      expect(['left', 'right', 'top', 'bottom']).toContain(d.entryEdge);
      expect(d.depth).toBeGreaterThan(0);
    }
  });
});