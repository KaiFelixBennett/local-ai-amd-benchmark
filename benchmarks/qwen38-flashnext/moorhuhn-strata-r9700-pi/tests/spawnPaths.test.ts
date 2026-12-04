import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { SpawnDirector, phaseForProgress, type DirectorContext } from '../src/systems/spawnDirector';
import { TARGETS } from '../src/config/targets';
import { samplePath, specAverageSpeed } from '../src/paths/flightPaths';
import { formationOffsets, generatePath, makeFleePath } from '../src/paths/pathGenerator';

function ctx(overrides: Partial<DirectorContext> = {}): DirectorContext {
  return {
    progress: 0.5,
    difficulty: 1,
    activeCounts: {},
    activeTotal: 0,
    eventKinds: [],
    eventSpawnIntervalScale: 1,
    combo: 0,
    ...overrides,
  };
}

describe('round phases', () => {
  it('walks through the dramaturgy in order', () => {
    expect(phaseForProgress(0).id).toBe('calm');
    expect(phaseForProgress(0.2).id).toBe('ramp');
    expect(phaseForProgress(0.45).id).toBe('midEvent');
    expect(phaseForProgress(0.6).id).toBe('recover');
    expect(phaseForProgress(0.75).id).toBe('intense');
    expect(phaseForProgress(0.95).id).toBe('finale');
  });

  it('clamps out-of-range progress', () => {
    expect(phaseForProgress(-1).id).toBe('calm');
    expect(phaseForProgress(5).id).toBe('finale');
  });
});

describe('spawn director', () => {
  it('produces the identical sequence for the same seed', () => {
    const runA: string[] = [];
    const runB: string[] = [];
    const dirA = new SpawnDirector(new Rng(2025), 'classic', 'nebelmoor');
    const dirB = new SpawnDirector(new Rng(2025), 'classic', 'nebelmoor');
    for (let i = 0; i < 300; i++) {
      const a = dirA.update(0.5, ctx(), 1.1, 400);
      const b = dirB.update(0.5, ctx(), 1.1, 400);
      runA.push(...a.map((o) => `${o.targetId}:${Math.round(o.path.duration * 100)}`));
      runB.push(...b.map((o) => `${o.targetId}:${Math.round(o.path.duration * 100)}`));
    }
    expect(runA.length).toBeGreaterThan(20);
    expect(runA).toEqual(runB);
  });

  it('does not spawn during the opening grace period', () => {
    const dir = new SpawnDirector(new Rng(3), 'classic', 'nebelmoor');
    const orders = dir.update(0.5, ctx(), 1, 200);
    expect(orders).toHaveLength(0);
  });

  it('respects the active target cap', () => {
    const dir = new SpawnDirector(new Rng(9), 'classic', 'nebelmoor');
    const orders = dir.update(10, ctx({ activeTotal: 14 }), 1.4, 100);
    expect(orders).toHaveLength(0);
  });

  it('excludes event-only and foreign-map species from the normal pool', () => {
    const dir = new SpawnDirector(new Rng(11), 'classic', 'nebelmoor');
    const kinds = dir.availableKinds(ctx());
    expect(kinds).not.toContain('sturmvogel');
    expect(kinds).not.toContain('goldschwarm');
    expect(kinds).toContain('nebelfluesterer');

    const coast = new SpawnDirector(new Rng(11), 'classic', 'sturmklippen');
    const coastKinds = coast.availableKinds(ctx({ difficulty: 1.5 }));
    expect(coastKinds).not.toContain('nebelfluesterer');
    expect(coastKinds).not.toContain('sturmvogel'); // event-only: never in the normal pool
    const withEvent = coast.availableKinds(
      ctx({ difficulty: 1.5, eventKinds: ['sturmvogel', 'goldschwarm'] }),
    );
    expect(withEvent).toContain('sturmvogel');
    expect(withEvent).toContain('goldschwarm');
    for (const kind of coastKinds) {
      const def = TARGETS[kind];
      if (def.eventOnly) throw new Error('event only species in normal pool');
    }
  });

  it('gates demanding species behind the difficulty factor', () => {
    const dir = new SpawnDirector(new Rng(4), 'classic', 'nebelmoor');
    const calm = dir.availableKinds(ctx({ difficulty: 0.65 }));
    expect(calm).not.toContain('schnellfeder');
    const hot = dir.availableKinds(ctx({ difficulty: 1.3 }));
    expect(hot).toContain('schnellfeder');
  });

  it('stops spawning a species that is already at its cap', () => {
    const dir = new SpawnDirector(new Rng(6), 'classic', 'nebelmoor');
    const weight = dir.weightFor('moorflatterer', ctx({ activeCounts: { moorflatterer: 5 } }), phaseForProgress(0.3));
    expect(weight).toBe(0);
  });

  it('emits formations for swarm species', () => {
    const dir = new SpawnDirector(new Rng(17), 'classic', 'nebelmoor');
    const orders = dir.queueBurst('schwarm', 6, 1.2, true);
    expect(orders[0]?.formationSize).toBeGreaterThanOrEqual(3);
    expect(orders[0]?.reason).toBe('event');
  });

  it('zen mode softens the harshest species', () => {
    const zen = new SpawnDirector(new Rng(21), 'zen', 'nebelmoor');
    const classic = new SpawnDirector(new Rng(21), 'classic', 'nebelmoor');
    const phase = phaseForProgress(0.5);
    const c = ctx({ difficulty: 1.2 });
    expect(zen.weightFor('panzerpelz', c, phase)).toBeLessThan(classic.weightFor('panzerpelz', c, phase));
  });
});

describe('flight paths', () => {
  it('starts and ends at the requested path endpoints for a line', () => {
    const rng = new Rng(77);
    const spec = generatePath({ kind: 'line', targetId: 'moorflatterer', rng, speed: 300 });
    const start = samplePath(spec, 0, { time: 0, windX: 0 });
    const end = samplePath(spec, 1, { time: 0, windX: 0 });
    expect(Math.hypot(start.x - spec.x0, start.y - spec.y0)).toBeLessThan(20);
    expect(Math.hypot(end.x - spec.x1, end.y - spec.y1)).toBeLessThan(25);
  });

  it('is deterministic for a fixed seed', () => {
    const a = generatePath({ kind: 'bezier', targetId: 'moorflatterer', rng: new Rng(5), speed: 300 });
    const b = generatePath({ kind: 'bezier', targetId: 'moorflatterer', rng: new Rng(5), speed: 300 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('samples every supported path kind without NaN', () => {
    const kinds = ['line', 'bezier', 'sine', 'spiral', 'dive', 'zigzag', 'hover', 'flee', 'formation', 'depthSwell'] as const;
    for (const kind of kinds) {
      const spec = generatePath({ kind, targetId: 'moorflatterer', rng: new Rng(kind.length * 13), speed: 280 });
      for (let t = 0; t <= 1; t += 0.05) {
        const s = samplePath(spec, t, { time: t * 3, windX: 90 });
        expect(Number.isFinite(s.x)).toBe(true);
        expect(Number.isFinite(s.y)).toBe(true);
        expect(Number.isFinite(s.angle)).toBe(true);
        expect(s.depth).toBeGreaterThanOrEqual(0);
        expect(s.depth).toBeLessThanOrEqual(1);
      }
    }
  });

  it('hover paths pause in the middle', () => {
    const spec = generatePath({ kind: 'hover', targetId: 'panzerpelz', rng: new Rng(31), speed: 200, allowHover: true });
    spec.hoverFraction = 0.4;
    const early = samplePath(spec, 0.4, { time: 1, windX: 0 });
    const late = samplePath(spec, 0.6, { time: 1, windX: 0 });
    expect(Math.hypot(late.x - early.x, late.y - early.y)).toBeLessThan(12);
    expect(late.hovering).toBe(true);
  });

  it('wind displaces wind-sensitive paths', () => {
    const spec = generatePath({ kind: 'line', targetId: 'moorflatterer', rng: new Rng(12), speed: 300 });
    spec.windFactor = 1;
    const calm = samplePath(spec, 1, { time: 0, windX: 0 });
    const windy = samplePath(spec, 1, { time: 0, windX: 200 });
    expect(Math.abs(windy.x - calm.x)).toBeGreaterThan(100);
  });

  it('flee paths shoot away from the current heading', () => {
    const flee = makeFleePath(800, 400, 0, new Rng(2), 600);
    const end = samplePath(flee, 1, { time: 0, windX: 0 });
    expect(end.x).toBeGreaterThan(800);
    expect(specAverageSpeed(flee)).toBeGreaterThan(300);
  });

  it('formation offsets keep the leader in front', () => {
    const offsets = formationOffsets(5, new Rng(8));
    expect(offsets).toHaveLength(5);
    expect(offsets[0]).toEqual({ dx: 0, dy: 0, delay: 0 });
    for (const entry of offsets.slice(1)) expect(entry.dx).toBeLessThanOrEqual(0);
  });

  it('average speed matches the requested travel speed closely enough', () => {
    const spec = generatePath({ kind: 'line', targetId: 'schnellfeder', rng: new Rng(64), speed: 500 });
    const avg = specAverageSpeed(spec);
    expect(avg).toBeGreaterThan(380);
    expect(avg).toBeLessThan(720);
  });
});
