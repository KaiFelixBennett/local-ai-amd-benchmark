import { describe, expect, it } from 'vitest';
import { DifficultyDirector } from '../src/core/difficulty';

const cfg = { min: 0.7, max: 1.8, step: 0.15, adjustEveryMs: 1000 };

const good = { accuracy: 0.9, combo: 15, avgReactionMs: 300, misses: 0, elapsedFrac: 0.5 };
const bad = { accuracy: 0.2, combo: 0, avgReactionMs: 900, misses: 12, elapsedFrac: 0.5 };

describe('Difficulty Director', () => {
  it('fordert gute Spieler', () => {
    const d = new DifficultyDirector(cfg);
    for (let t = 0; t < 10_000; t += 1000) d.update(t, good);
    expect(d.factor).toBeGreaterThan(1);
  });

  it('schont schwache Spieler', () => {
    const d = new DifficultyDirector(cfg);
    for (let t = 0; t < 10_000; t += 1000) d.update(t, bad);
    expect(d.factor).toBeLessThan(1);
  });

  it('bleibt immer innerhalb der Grenzen', () => {
    const d = new DifficultyDirector(cfg);
    for (let t = 0; t < 200_000; t += 1000) d.update(t, good);
    expect(d.factor).toBeLessThanOrEqual(cfg.max);
    const d2 = new DifficultyDirector(cfg);
    for (let t = 0; t < 200_000; t += 1000) d2.update(t, bad);
    expect(d2.factor).toBeGreaterThanOrEqual(cfg.min);
  });

  it('passt sich nur mit fester Rate an', () => {
    const d = new DifficultyDirector(cfg);
    d.update(0, good);
    const f1 = d.factor;
    for (let t = 1; t < 1000; t++) d.update(t, good);
    expect(d.factor).toBe(f1);
  });

  it('Hebebeträge sind begrenzt (kein Sprung)', () => {
    const d = new DifficultyDirector(cfg);
    const before = d.factor;
    d.update(0, good);
    expect(Math.abs(d.factor - before)).toBeLessThanOrEqual(cfg.step + 0.2);
  });
});
