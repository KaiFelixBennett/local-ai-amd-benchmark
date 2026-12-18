import { describe, expect, it } from 'vitest';
import { channelGain, clamp01 } from './mixer';

describe('mixer', () => {
  it('clamps into 0..1 and maps non-finite values to 0', () => {
    expect(clamp01(-0.5)).toBe(0);
    expect(clamp01(0.42)).toBe(0.42);
    expect(clamp01(1.5)).toBe(1);
    expect(clamp01(Number.NaN)).toBe(0);
  });

  it('multiplies master and channel with clamping', () => {
    expect(channelGain(0.8, 0.5)).toBeCloseTo(0.4, 6);
    expect(channelGain(0, 0.9)).toBe(0);
    expect(channelGain(2, 2)).toBe(1);
    expect(channelGain(-1, 0.5)).toBe(0);
  });
});