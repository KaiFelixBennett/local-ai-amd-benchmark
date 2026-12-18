import { describe, expect, it } from 'vitest';
import { clampPointer, smoothFollow } from './pointer';

describe('clampPointer', () => {
  it('keeps in-bounds positions unchanged', () => {
    expect(clampPointer(100, 200, 1280, 720)).toEqual({ x: 100, y: 200 });
  });

  it('clamps negative and overflow positions', () => {
    expect(clampPointer(-50, 900, 1280, 720)).toEqual({ x: 0, y: 720 });
  });
});

describe('smoothFollow', () => {
  it('moves a fraction of the distance toward the target', () => {
    const next = smoothFollow({ x: 0, y: 0 }, { x: 100, y: 0 }, 0.5, 1000);
    expect(next.x).toBeCloseTo(50);
    expect(next.y).toBeCloseTo(0);
  });

  it('snaps instantly beyond the snap distance', () => {
    const next = smoothFollow({ x: 0, y: 0 }, { x: 500, y: 0 }, 0.5, 100);
    expect(next).toEqual({ x: 500, y: 0 });
  });
});