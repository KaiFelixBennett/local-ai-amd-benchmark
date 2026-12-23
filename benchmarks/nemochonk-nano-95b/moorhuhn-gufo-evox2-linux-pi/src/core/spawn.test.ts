import { describe, expect, it } from 'vitest';
import { SpawnDirector } from './spawn';
import type { SpawnContext } from './spawn';

const context: SpawnContext = {
  elapsed: 5000,
  delta: 1000 / 60,
  activeCount: 0,
  difficulty: 1,
  event: null,
  phase: 0.2,
};

describe('Spawnregeln', () => {
  it('ist mit Daily-Seed deterministisch', () => {
    const a = new SpawnDirector(99, 'daily', 'fen');
    const b = new SpawnDirector(99, 'daily', 'fen');
    const firstA = a.update(context);
    const firstB = b.update(context);
    expect(firstA).toEqual(firstB);
  });

  it('spawnt Sturmvögel nur bei Sturm', () => {
    const director = new SpawnDirector(4, 'classic', 'cliffs');
    const specs = director.spawnNow('storm', { ...context, event: 'storm' }, 2);
    expect(specs).toHaveLength(2);
    expect(specs.every((spec) => spec.kind === 'storm')).toBe(true);
  });

  it('respektiert die aktive Ziel-Obergrenze', () => {
    const director = new SpawnDirector(4, 'classic', 'fen');
    expect(director.update({ ...context, activeCount: 14, delta: 5000 })).toEqual([]);
  });

  it('erzeugt Formationen mit gemeinsamer Gruppe', () => {
    const director = new SpawnDirector(4, 'classic', 'fen');
    const specs = director.spawnNow('flock', context, 4);
    expect(specs).toHaveLength(4);
    expect(new Set(specs.map((spec) => spec.groupId)).size).toBe(1);
  });
});
