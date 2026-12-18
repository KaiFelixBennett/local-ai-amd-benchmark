import { describe, expect, it } from 'vitest';
import { createRng } from '../src/core/rng';
import type { DirectorOutput } from '../src/systems/director';
import { SpawnPlanner } from '../src/systems/spawner';
import { getMap } from '../src/config/maps';
import { getTarget, targetsForMap } from '../src/config/targets';
import { SPAWN } from '../src/config/balance';

const NEUTRAL: DirectorOutput = {
  intensity: 0.5,
  spawnIntervalMs: 1500,
  weightBias: {},
  eventBoost: 0.5,
  reason: 'test',
};

function planner(mapId: Parameters<typeof getMap>[0], seed: number): SpawnPlanner {
  return new SpawnPlanner(mapId, createRng(seed));
}

describe('SpawnPlanner determinism', () => {
  it('same seed + same call sequence → identical decisions', () => {
    const a = planner('nebelmoor', 4242);
    const b = planner('nebelmoor', 4242);
    const seqA: unknown[] = [];
    const seqB: unknown[] = [];
    for (let i = 0; i < 100; i++) {
      seqA.push(a.plan('midevent', NEUTRAL, []));
      seqB.push(b.plan('midevent', NEUTRAL, []));
    }
    expect(JSON.stringify(seqA)).toBe(JSON.stringify(seqB));
  });

  it('different seeds → different sequences', () => {
    const a = planner('nebelmoor', 1);
    const b = planner('nebelmoor', 2);
    let same = 0;
    for (let i = 0; i < 30; i++) {
      const da = a.plan('midevent', NEUTRAL, []);
      const db = b.plan('midevent', NEUTRAL, []);
      if (JSON.stringify(da) === JSON.stringify(db)) same += 1;
    }
    expect(same).toBeLessThan(30);
  });
});

describe('SpawnPlanner rules', () => {
  it('produces valid decisions with fields inside the target ranges', () => {
    const p = planner('sturmklippen', 777);
    let checked = 0;
    for (let i = 0; i < 300; i++) {
      const d = p.plan('intense', NEUTRAL, ['thunderstorm']);
      if (!d) continue;
      const t = getTarget(d.targetId);
      const map = getMap('sturmklippen');
      expect(t.phases).toContain('intense');
      expect(d.speed).toBeGreaterThanOrEqual(t.speedRange[0] * map.speedMul - 1e-9);
      expect(d.speed).toBeLessThanOrEqual(t.speedRange[1] * map.speedMul + 1e-9);
      expect(d.scale).toBeGreaterThanOrEqual(t.scaleRange[0]);
      expect(d.scale).toBeLessThanOrEqual(t.scaleRange[1]);
      expect(d.depth).toBeGreaterThanOrEqual(t.depthRange[0]);
      expect(d.depth).toBeLessThanOrEqual(t.depthRange[1]);
      expect(['left', 'right', 'top', 'bottom']).toContain(d.edgeIn);
      expect(['left', 'right', 'top', 'bottom']).toContain(d.edgeOut);
      expect(Object.keys(t.pathWeights)).toContain(d.pathKind);
      expect(d.count).toBeGreaterThanOrEqual(1);
      checked += 1;
    }
    expect(checked).toBeGreaterThan(250);
  });

  it('respects phase gating (no fast birds during the intro)', () => {
    const p = planner('nebelmoor', 31337);
    for (let i = 0; i < 200; i++) {
      const d = p.plan('intro', NEUTRAL, []);
      if (!d) continue;
      const t = getTarget(d.targetId);
      expect(t.phases).toContain('intro');
      expect(d.targetId).not.toBe('schnellfeder');
      expect(d.targetId).not.toBe('goldschnabel');
    }
  });

  it('event-gated targets only spawn during their events', () => {
    const p = planner('sturmklippen', 9001);
    // Without a storm event: Sturmvogel must never appear.
    for (let i = 0; i < 300; i++) {
      const d = p.plan('intense', NEUTRAL, []);
      expect(d?.targetId).not.toBe('sturmvogel');
    }
    // With a thunderstorm: it must appear at least once.
    let seen = false;
    for (let i = 0; i < 400; i++) {
      const d = p.plan('intense', NEUTRAL, ['thunderstorm']);
      if (d?.targetId === 'sturmvogel') {
        seen = true;
        break;
      }
    }
    expect(seen).toBe(true);
  });

  it('map-exclusive targets stay on their maps', () => {
    const exclusives: Record<string, string[]> = {
      nebelmoor: ['schwarmvoegel', 'kurvensegler', 'sturmvogel'],
      sturmklippen: ['schwarmvoegel', 'nebelfluesterer'],
      mondbruch: ['kurvensegler', 'sturmvogel', 'taeuser'],
    };
    for (const mapId of ['nebelmoor', 'sturmklippen', 'mondbruch'] as const) {
      const allowed = new Set(targetsForMap(mapId).map((t) => t.id));
      const p = planner(mapId, 555);
      for (let i = 0; i < 200; i++) {
        const d = p.plan('midevent', NEUTRAL, ['thunderstorm', 'full_moon']);
        if (!d) continue;
        expect(allowed.has(d.targetId), `${d.targetId} on ${mapId}`).toBe(true);
        for (const banned of exclusives[mapId] ?? []) {
          expect(d.targetId).not.toBe(banned);
        }
      }
    }
  });

  it('swarm targets spawn as formations of 4–7 birds', () => {
    const p = planner('mondbruch', 2026);
    let swarmSeen = 0;
    for (let i = 0; i < 400; i++) {
      const d = p.plan('midevent', NEUTRAL, []);
      if (!d || d.targetId !== 'schwarmvoegel') continue;
      swarmSeen += 1;
      expect(d.count).toBeGreaterThanOrEqual(SPAWN.swarmMin);
      expect(d.count).toBeLessThanOrEqual(SPAWN.swarmMax);
      expect(d.formation).toBe(d.count > 1);
      expect(d.delayMs).toBe(SPAWN.formationDelayMs);
    }
    expect(swarmSeen).toBeGreaterThan(5);
  });

  it('planForced spawns exactly the requested target', () => {
    const p = planner('nebelmoor', 12);
    const d = p.planForced('goldschnabel', 'finale', { count: 3, edgeIn: 'top' });
    expect(d).not.toBeNull();
    expect(d?.targetId).toBe('goldschnabel');
    expect(d?.count).toBe(3);
    expect(d?.formation).toBe(true);
    expect(d?.edgeIn).toBe('top');
  });

  it('director weight bias influences spawn distribution', () => {
    const biased: DirectorOutput = {
      ...NEUTRAL,
      intensity: 1,
      weightBias: { moorflatterer: 0.01 },
    };
    const p = planner('nebelmoor', 88);
    let moorflatterer = 0;
    for (let i = 0; i < 300; i++) {
      const d = p.plan('buildup', biased, []);
      if (d?.targetId === 'moorflatterer') moorflatterer += 1;
    }
    // With weight 0.01 vs. ~100 total, it should almost never be picked.
    expect(moorflatterer).toBeLessThan(10);
  });
});