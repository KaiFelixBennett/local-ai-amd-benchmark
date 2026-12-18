import { describe, expect, it } from 'vitest';
import {
  ENVIRONMENT_DEFINITIONS,
  ENVIRONMENT_IDS,
} from './environment-definitions';
import { effectBoundsError, type EnvironmentEffect } from './effects';
import {
  CHAIN_DEFINITIONS,
  MIN_CHAIN_COUNT,
  chainsFor,
  validateChainRegistry,
} from './chain-registry';

describe('environment definitions', () => {
  it('ships at least ten object types', () => {
    expect(ENVIRONMENT_IDS.length).toBeGreaterThanOrEqual(10);
    for (const id of ENVIRONMENT_IDS) {
      expect(ENVIRONMENT_DEFINITIONS[id].id).toBe(id);
    }
  });

  it('has sane hit radii, scores and anchors', () => {
    for (const id of ENVIRONMENT_IDS) {
      const def = ENVIRONMENT_DEFINITIONS[id];
      expect(def.hitRadius).toBeGreaterThan(0);
      expect(def.baseScore).toBeGreaterThan(0);
      expect(def.anchor.x).toBeGreaterThanOrEqual(0);
      expect(def.anchor.x).toBeLessThanOrEqual(1);
      expect(def.anchor.y).toBeGreaterThanOrEqual(0);
      expect(def.anchor.y).toBeLessThanOrEqual(1);
    }
  });
});

describe('environment effects', () => {
  it('accepts well-formed effects', () => {
    const good: EnvironmentEffect[] = [
      { kind: 'timeSlow', factor: 0.5, durationMs: 3000 },
      { kind: 'bonusTime', seconds: 5 },
      { kind: 'multiplier', factor: 2, durationMs: 6000 },
      { kind: 'hiddenSpawn', targetId: 'goldschnabel', count: 4 },
      { kind: 'startle', radius: 260 },
    ];
    for (const effect of good) expect(effectBoundsError(effect)).toBeNull();
  });

  it('rejects out-of-bounds effects', () => {
    const bad: EnvironmentEffect[] = [
      { kind: 'timeSlow', factor: 0.1, durationMs: 3000 },
      { kind: 'timeSlow', factor: 0.5, durationMs: 9000 },
      { kind: 'bonusTime', seconds: 30 },
      { kind: 'multiplier', factor: 9, durationMs: 1000 },
      { kind: 'multiplier', factor: 2, durationMs: 20000 },
      { kind: 'hiddenSpawn', targetId: 'goldschnabel', count: 50 },
      { kind: 'startle', radius: 5000 },
    ];
    for (const effect of bad) expect(effectBoundsError(effect)).not.toBeNull();
  });
});

describe('chain registry', () => {
  it('ships at least five chains and validates cleanly', () => {
    expect(Object.keys(CHAIN_DEFINITIONS).length).toBeGreaterThanOrEqual(MIN_CHAIN_COUNT);
    expect(validateChainRegistry()).toEqual([]);
  });

  it('looks chains up by trigger', () => {
    expect(chainsFor('bucket').map((c) => c.id).sort()).toEqual([
      'bucket-bell-swarm',
      'grand-cascade',
    ]);
    expect(chainsFor('water').map((c) => c.id)).toEqual(['water-splash-bonus']);
    expect(chainsFor('bell')).toEqual([]);
  });

  it('ships the global five-station grand cascade on every map', () => {
    const cascade = CHAIN_DEFINITIONS['grand-cascade'];
    expect(cascade).toBeDefined();
    expect(cascade!.trigger).toBe('bucket');
    expect(cascade!.steps.length).toBeGreaterThanOrEqual(5);
    // Every activation target exists on all three maps (no map scope).
    for (const step of cascade!.steps) {
      if ('activate' in step) {
        expect(ENVIRONMENT_DEFINITIONS[step.activate].maps).toBeUndefined();
      }
    }
  });

  it('every chain trigger and activation exists', () => {
    for (const chain of Object.values(CHAIN_DEFINITIONS)) {
      expect(ENVIRONMENT_DEFINITIONS[chain.trigger]).toBeDefined();
      for (const step of chain.steps) {
        if ('activate' in step) {
          expect(ENVIRONMENT_DEFINITIONS[step.activate]).toBeDefined();
        }
      }
    }
  });

  it('detects broken chains', () => {
    // Temporarily inject a broken chain to prove validation catches it.
    const broken = {
      id: 'broken',
      trigger: 'nope',
      steps: [{ delayMs: -5, activate: 'bucket' }],
    };
    (CHAIN_DEFINITIONS as Record<string, unknown>)['broken'] = broken;
    const errors = validateChainRegistry();
    delete (CHAIN_DEFINITIONS as Record<string, unknown>)['broken'];
    expect(errors.some((e) => e.includes('unknown trigger nope'))).toBe(true);
    expect(errors.some((e) => e.includes('decreases'))).toBe(true);
  });
});