import { describe, expect, it } from 'vitest';
import { evaluatePath } from './paths';
import type { SpawnSpec } from './types';

const spec: SpawnSpec = {
  kind: 'moor',
  path: 'linear',
  x: 0,
  y: 100,
  targetX: 1000,
  targetY: 500,
  controlX: 500,
  controlY: 0,
  speed: 100,
  scale: 1,
  depth: 0.5,
  duration: 1000,
  groupId: 0,
  phase: 0,
  eventBoost: false,
};

describe('Flugbahnen', () => {
  it('startet und endet an den definierten Punkten', () => {
    expect(evaluatePath(spec, 0).x).toBe(0);
    expect(evaluatePath(spec, 1000).x).toBe(1000);
  });

  it('ändert Bézier- und Sinusbahnen die Position', () => {
    const linear = evaluatePath(spec, 250);
    const sine = evaluatePath({ ...spec, path: 'sine' }, 250);
    const bezier = evaluatePath({ ...spec, path: 'bezier' }, 250);
    expect(sine.y).not.toBe(linear.y);
    expect(bezier.y).not.toBe(linear.y);
  });
});
