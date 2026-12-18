import { describe, expect, it } from 'vitest';
import { pickHitTarget, type HitCandidate } from './hit-detection';

const circle = (x: number, y: number, radius: number): HitCandidate => ({ x, y, radius });

describe('pickHitTarget', () => {
  it('returns null when the aim point is outside every hitbox', () => {
    expect(pickHitTarget({ x: 0, y: 0 }, [circle(100, 0, 20)])).toBeNull();
  });

  it('picks the hitbox containing the aim point', () => {
    const pick = pickHitTarget({ x: 5, y: 0 }, [circle(100, 0, 20), circle(0, 0, 30)]);
    expect(pick?.index).toBe(1);
  });

  it('picks the nearest center among overlapping hitboxes', () => {
    const pick = pickHitTarget({ x: 4, y: 0 }, [circle(0, 0, 30), circle(10, 0, 30)]);
    expect(pick?.index).toBe(0);
  });

  it('reports precision as distance over radius', () => {
    const pick = pickHitTarget({ x: 10, y: 0 }, [circle(0, 0, 20)]);
    expect(pick?.precision).toBeCloseTo(0.5);
  });

  it('flags perfect hits inside the inner region', () => {
    expect(pickHitTarget({ x: 8, y: 0 }, [circle(0, 0, 20)])?.perfect).toBe(true);
    expect(pickHitTarget({ x: 9, y: 0 }, [circle(0, 0, 20)])?.perfect).toBe(false);
  });

  it('honours a custom perfect ratio', () => {
    const pick = pickHitTarget({ x: 9, y: 0 }, [circle(0, 0, 20)], 0.5);
    expect(pick?.perfect).toBe(true);
  });
});