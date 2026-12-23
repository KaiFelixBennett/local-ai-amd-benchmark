import { describe, expect, it } from 'vitest';
import { Rng } from '../src/core/rng';
import { buildPath, samplePath, SCREEN_H, SCREEN_W } from '../src/systems/paths';
import type { FlightStyleId } from '../src/core/types';

const STYLES: FlightStyleId[] = [
  'linear',
  'bezier',
  'sine',
  'spiral',
  'dive',
  'zigzag',
  'hover',
  'flee',
  'formation',
  'depthShift',
  'windRide',
];

describe('flight paths', () => {
  it('every style produces finite coordinates', () => {
    for (const style of STYLES) {
      const rng = new Rng(123);
      const params = buildPath(rng, style);
      const sample = { x: 0, y: 0, vx: 0, vy: 0, depth: 0, done: false };
      for (let t = 0; t <= 1.0001; t += 0.05) {
        samplePath(params, t * params.durationMs, sample);
        expect(Number.isFinite(sample.x), `${style} x`).toBe(true);
        expect(Number.isFinite(sample.y), `${style} y`).toBe(true);
        expect(Number.isFinite(sample.vx)).toBe(true);
        expect(Number.isFinite(sample.vy)).toBe(true);
      }
    }
  });

  it('paths stay roughly on screen', () => {
    for (const style of STYLES) {
      const rng = new Rng(77);
      const params = buildPath(rng, style);
      const sample = { x: 0, y: 0, vx: 0, vy: 0, depth: 0, done: false };
      let onScreen = 0;
      let total = 0;
      for (let t = 0.1; t <= 0.9; t += 0.1) {
        samplePath(params, t * params.durationMs, sample);
        total++;
        if (
          sample.x > -200 &&
          sample.x < SCREEN_W + 200 &&
          sample.y > -200 &&
          sample.y < SCREEN_H + 200
        ) {
          onScreen++;
        }
      }
      expect(onScreen / total, `${style} leaves screen`).toBeGreaterThan(0.6);
    }
  });

  it('is deterministic', () => {
    const p1 = buildPath(new Rng(5), 'bezier');
    const p2 = buildPath(new Rng(5), 'bezier');
    const s1 = samplePath(p1, 1000);
    const s2 = samplePath(p2, 1000);
    expect(s1.x).toBe(s2.x);
    expect(s1.y).toBe(s2.y);
  });

  it('marks done after duration', () => {
    const params = buildPath(new Rng(3), 'linear');
    const s = samplePath(params, params.durationMs + 100);
    expect(s.done).toBe(true);
  });

  it('depthShift animates depth across the range', () => {
    const params = buildPath(new Rng(9), 'depthShift');
    const early = samplePath(params, params.durationMs * 0.1);
    const late = samplePath(params, params.durationMs * 0.9);
    expect(Math.abs(early.depth - late.depth)).toBeGreaterThan(0.3);
  });

  it('formation offsets differ per member', () => {
    const base = buildPath(new Rng(13), 'formation');
    const a = samplePath(base, base.durationMs * 0.5);
    const b = samplePath(
      { ...base, points: base.points.map((p) => ({ x: p.x + 40, y: p.y })) },
      base.durationMs * 0.5,
    );
    expect(a.x).not.toBe(b.x);
  });
});
