import { describe, expect, it } from 'vitest';
import { particleCount, particleFrequency } from './particles';

describe('particleCount', () => {
  it('returns the base count at density 1', () => {
    expect(particleCount(12, 1)).toBe(12);
  });

  it('halves a burst at density 0.5', () => {
    expect(particleCount(12, 0.5)).toBe(6);
  });

  it('rounds fractional results', () => {
    expect(particleCount(9, 0.5)).toBe(5);
  });

  it('suppresses emission at density 0', () => {
    expect(particleCount(12, 0)).toBe(0);
    expect(particleCount(12, -1)).toBe(0);
  });

  it('never rounds a positive base below one particle', () => {
    expect(particleCount(1, 0.2)).toBe(1);
  });
});

describe('particleFrequency', () => {
  it('keeps the base interval at density 1', () => {
    expect(particleFrequency(420, 1)).toBe(420);
  });

  it('lengthens the interval at reduced density', () => {
    expect(particleFrequency(420, 0.5)).toBe(840);
  });

  it('returns 0 (skip) at density 0', () => {
    expect(particleFrequency(420, 0)).toBe(0);
  });
});