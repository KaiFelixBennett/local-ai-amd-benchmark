import { describe, it, expect } from 'vitest';
import { baseWeightFor, pickTargetKind, shouldSpawn, spawnInterval } from '../src/core/spawn';
import { makeRng } from '../src/core/rng';
import { TARGETS } from '../src/core/config';
import type { SpawnState } from '../src/core/spawn';

const baseState: SpawnState = {
  map: 'moor',
  mode: 'classic',
  difficulty: 1,
  timeElapsedMs: 0,
  goldBoost: 1,
  recentGold: 1,
  exclusiveBoost: false,
};

describe('spawn rules', () => {
  it('boss kinds never spawn via regular spawn', () => {
    const kinds = Object.keys(TARGETS) as Array<keyof typeof TARGETS>;
    for (const kind of kinds) {
      if (TARGETS[kind].rarity === 'boss') {
        expect(baseWeightFor(kind, baseState)).toBe(0);
      }
    }
  });

  it('sturmvogel only spawns in the cliffs map', () => {
    const weight = baseWeightFor('sturmvogel', { ...baseState, map: 'moor' });
    expect(weight).toBe(0);
    const cliffsWeight = baseWeightFor('sturmvogel', { ...baseState, map: 'cliffs' });
    expect(cliffsWeight).toBeGreaterThan(0);
  });

  it('goldweight reflects gold boost', () => {
    const plain = baseWeightFor('goldschnabel', { ...baseState, goldBoost: 1 });
    const boosted = baseWeightFor('goldschnabel', { ...baseState, goldBoost: 1.6 });
    expect(boosted).toBeGreaterThan(plain);
  });

  it('exclusive map kinds get bonus weight', () => {
    const weight = baseWeightFor('nebelfluesterer', { ...baseState, map: 'moon', timeElapsedMs: 0 });
    expect(weight).toBeGreaterThan(0);
  });

  it('pickTargetKind returns a valid kind', () => {
    const rng = makeRng(42);
    for (let i = 0; i < 50; i++) {
      const kind = pickTargetKind(rng, baseState);
      expect(TARGETS[kind]).toBeDefined();
    }
  });

  it('shouldSpawn is true when the interval elapsed', () => {
    expect(shouldSpawn(5000, 3000, 1000, 1)).toBe(true);
    expect(shouldSpawn(3500, 3000, 1000, 1)).toBe(false);
  });

  it('shouldSpawn respects difficulty (higher difficulty → faster spawn)', () => {
    expect(shouldSpawn(1500, 0, 1000, 2)).toBe(true);
    expect(shouldSpawn(1500, 0, 1000, 0.5)).toBe(false);
  });

  it('spawnInterval shrinks with difficulty (clamped)', () => {
    const low = spawnInterval(500, 900, 0.4); // clamped to 0.6
    const high = spawnInterval(500, 900, 2.0);
    expect(high).toBeLessThan(low);
  });
});
