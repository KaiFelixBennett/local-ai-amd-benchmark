import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import {
  chooseTargetType,
  formationOffsets,
  nextSpawnDelay,
  type WeightedTargetEntry,
} from '../src/core/spawnRules';

const entries: WeightedTargetEntry[] = [
  { item: 'flatterer', weight: 30 },
  { item: 'quickfeather', weight: 10 },
  { item: 'armored', weight: 5 },
];

describe('Spawnregeln', () => {
  it('Intervall liegt in den Grenzen', () => {
    const rng = new Rng(3);
    for (let i = 0; i < 200; i++) {
      const d = nextSpawnDelay({ baseMs: 1200, minMs: 500, maxMs: 2200 }, 2.5, 2, rng);
      expect(d).toBeGreaterThanOrEqual(500);
      expect(d).toBeLessThanOrEqual(2200);
    }
  });

  it('höherer Schwierigkeitsfaktor verkürzt Intervalle', () => {
    const r1 = new Rng(9);
    const a = nextSpawnDelay({ baseMs: 1200, minMs: 200, maxMs: 5000 }, 0.8, 1, r1);
    const r2 = new Rng(9);
    const b = nextSpawnDelay({ baseMs: 1200, minMs: 200, maxMs: 5000 }, 2.2, 1, r2);
    expect(b).toBeLessThan(a);
  });

  it('Zielwahl ist mit gleichem Seed deterministisch', () => {
    const seq = (seed: number) => {
      const rng = new Rng(seed);
      return Array.from({ length: 30 }, () =>
        chooseTargetType(entries, {}, 3, null, rng),
      );
    };
    expect(seq(11)).toEqual(seq(11));
  });

  it('aktive Typen werden gedämpft (Anti-Duplikat)', () => {
    const rng = new Rng(4);
    const counts = { flatterer: 6 };
    let flattererPicks = 0;
    for (let i = 0; i < 60; i++) {
      if (chooseTargetType(entries, counts, 3, 'flatterer', rng) === 'flatterer') flattererPicks++;
    }
    expect(flattererPicks).toBeLessThan(15);
  });

  it('Formationen liefern die angeforderte Anzahl an Offset-Paaren', () => {
    for (const shape of ['v', 'line', 'cluster', 'ring'] as const) {
      expect(formationOffsets(shape, 7, 30)).toHaveLength(7);
    }
    const line = formationOffsets('line', 3, 40);
    expect(line[2].dx).toBe(80);
    expect(line[2].dy).toBe(0);
  });
});
