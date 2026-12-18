import { describe, expect, it } from 'vitest';
import { PARALLAX_AMPLITUDE_X, PARALLAX_AMPLITUDE_Y, parallaxOffset } from './parallax';

const W = 1280;
const H = 720;

describe('parallaxOffset', () => {
  it('is zero when the pointer is at the screen center', () => {
    expect(parallaxOffset(W / 2, H / 2, W, H, 0.5)).toEqual({ x: 0, y: 0 });
  });

  it('moves layers opposite the pointer', () => {
    const left = parallaxOffset(0, H / 2, W, H, 0.5);
    const right = parallaxOffset(W, H / 2, W, H, 0.5);
    expect(left.x).toBeGreaterThan(0);
    expect(right.x).toBeLessThan(0);
    expect(left.x).toBeCloseTo(-right.x, 6);

    const top = parallaxOffset(W / 2, 0, W, H, 0.5);
    const bottom = parallaxOffset(W / 2, H, W, H, 0.5);
    expect(top.y).toBeGreaterThan(0);
    expect(bottom.y).toBeLessThan(0);
  });

  it('scales magnitude with the factor: nearer layers move more', () => {
    const near = parallaxOffset(0, 0, W, H, 0.9);
    const far = parallaxOffset(0, 0, W, H, 0.2);
    expect(Math.abs(near.x)).toBeGreaterThan(Math.abs(far.x));
    expect(Math.abs(near.y)).toBeGreaterThan(Math.abs(far.y));
    expect(near.x).toBeCloseTo(PARALLAX_AMPLITUDE_X * 0.9, 6);
    expect(far.y).toBeCloseTo(PARALLAX_AMPLITUDE_Y * 0.2, 6);
  });

  it('clamps nothing: an off-screen pointer keeps the linear trend', () => {
    const off = parallaxOffset(-200, H / 2, W, H, 1);
    expect(off.x).toBeGreaterThan(PARALLAX_AMPLITUDE_X);
  });

  it('degrades safely for a zero-sized viewport', () => {
    expect(parallaxOffset(10, 10, 0, 0, 0.5)).toEqual({ x: 0, y: 0 });
  });
});