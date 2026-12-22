import { describe, it, expect } from 'vitest';
import { generateSchedule, pathOnScreenFraction, type SpawnPlan } from '../src/logic/spawn';
import { Rng, dailySeed } from '../src/logic/rng';
import { pathPoint } from '../src/logic/paths';

const targets = [
  {
    id: 'moorflatterer' as const,
    weight: 50,
    paths: ['line', 'sine'] as const,
    speedMin: 0.15,
    speedMax: 0.25,
    cooldownSec: 0,
  },
  {
    id: 'fastfeather' as const,
    weight: 20,
    paths: ['zigzag'] as const,
    speedMin: 0.4,
    speedMax: 0.6,
    cooldownSec: 1,
  },
  {
    id: 'swarm' as const,
    weight: 30,
    paths: ['formation'] as const,
    speedMin: 0.2,
    speedMax: 0.3,
    cooldownSec: 4,
    groupSize: [5, 5] as [number, number],
    phases: ['build'],
  },
];

const plan: SpawnPlan = {
  seed: 'test',
  durationSec: 60,
  baseIntervalSec: 2,
  phases: [
    { phase: 'calm', at: 0, intensity: 0.7 },
    { phase: 'build', at: 0.25, intensity: 1.2 },
  ],
  targets: targets.map((t) => ({ ...t, paths: [...t.paths], groupSize: t.groupSize })),
  scripted: [],
};

describe('spawn director', () => {
  it('is deterministic for the same seed (daily requirement)', () => {
    const a = generateSchedule(structuredClone(plan), new Rng('fixed'));
    const b = generateSchedule(structuredClone(plan), new Rng('fixed'));
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('different seeds produce different schedules', () => {
    const a = generateSchedule(plan, new Rng('seed-a'));
    const b = generateSchedule(plan, new Rng('seed-b'));
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('daily challenge seeds reproduce identical rounds', () => {
    const seed = dailySeed(new Date(2025, 4, 17));
    const a = generateSchedule(plan, new Rng(seed));
    const b = generateSchedule(plan, new Rng(seed));
    expect(a.length).toBeGreaterThan(5);
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
  });

  it('phase-gated targets only spawn in their phases', () => {
    const sched = generateSchedule(plan, new Rng('phasecheck'));
    const buildStart = plan.durationSec * 0.25;
    for (const ev of sched) {
      if (ev.typeId === 'swarm') expect(ev.t).toBeGreaterThanOrEqual(buildStart);
    }
  });

  it('swarm spawns form groups', () => {
    const sched = generateSchedule(plan, new Rng('groups'));
    const groups = new Set(sched.filter((s) => s.groupId >= 0).map((s) => s.groupId));
    expect(groups.size).toBeGreaterThan(0);
    const g = [...groups][0]!;
    expect(sched.filter((s) => s.groupId === g).length).toBe(5);
  });

  it('most of a path is on screen', () => {
    for (const kind of [
      'line',
      'bezier',
      'sine',
      'spiral',
      'dive',
      'zigzag',
      'hoverstop',
      'depth',
    ] as const) {
      const spec = {
        kind,
        params:
          kind === 'bezier'
            ? [0.2, 0.3, 0.7, 0.4]
            : kind === 'sine'
              ? [0.08, 2, 0]
              : kind === 'spiral'
                ? [1.5, 0.1]
                : kind === 'dive'
                  ? [0.4, 0.3]
                  : kind === 'zigzag'
                    ? [4, 0.08]
                    : kind === 'hoverstop'
                      ? [0.4, 0.2]
                      : kind === 'depth'
                        ? [1.5]
                        : [0],
        from: { x: -0.05, y: 0.3, z: 0.5 },
        to: { x: 1.05, y: 0.5, z: 0.6 },
        duration: 5,
      };
      expect(pathOnScreenFraction(spec)).toBeGreaterThan(0.8);
    }
  });

  it('path endpoints match anchors at t=0/1', () => {
    const spec = {
      kind: 'line' as const,
      params: [0],
      from: { x: 0.1, y: 0.2, z: 0.3 },
      to: { x: 0.8, y: 0.7, z: 0.9 },
      duration: 5,
    };
    expect(pathPoint(spec, 0)).toEqual({ x: 0.1, y: 0.2, z: 0.3 });
    const end = pathPoint(spec, 1);
    expect(end.x).toBeCloseTo(0.8);
    expect(end.y).toBeCloseTo(0.7);
    expect(end.z).toBeCloseTo(0.9);
  });
});
