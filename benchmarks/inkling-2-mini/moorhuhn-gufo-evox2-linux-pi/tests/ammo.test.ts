import { describe, it, expect } from 'vitest';
import { createAmmo, reloadDurationMs, canShoot, shoot, finishReload, canReload } from '../src/core/ammo';
import { MODES } from '../src/core/config';

describe('ammo', () => {
  it('createAmmo respects the mode', () => {
    const classic = createAmmo(MODES.classic);
    expect(classic.mag).toBe(classic.size);
    expect(classic.reserve).toBeNull(); // unlimited

    const precision = createAmmo(MODES.precision);
    expect(precision.reserve).toBe(MODES.precision.ammoTotal! - MODES.precision.ammoMag);
  });

  it('reloadDurationMs is longer for precision mode', () => {
    expect(reloadDurationMs(MODES.precision)).toBeGreaterThan(reloadDurationMs(MODES.classic));
  });

  it('canShoot blocks during reload', () => {
    const a = createAmmo(MODES.classic);
    expect(canShoot(a)).toBe(true);
    expect(canShoot({ ...a, reloading: true })).toBe(false);
    expect(canShoot({ ...a, mag: 0 })).toBe(false);
  });

  it('shoot decrements mag and never goes below zero', () => {
    const a = createAmmo(MODES.classic);
    const s = shoot(a);
    expect(s.mag).toBe(a.mag - 1);
    const empty = shoot({ ...a, mag: 0 });
    expect(empty.mag).toBe(0);
  });

  it('finishReload refills mag from reserve and drains reserve', () => {
    const a = createAmmo(MODES.precision);
    const depleted = { ...a, mag: 0 };
    const refilled = finishReload(depleted);
    expect(refilled.mag).toBe(refilled.size);
    expect(refilled.reserve).toBe((a.reserve ?? 0) - (a.size ?? 0));
  });

  it('finishReload with empty reserve stays empty', () => {
    const a = createAmmo(MODES.precision);
    const empty = { ...a, mag: 0, reserve: 0 };
    const refilled = finishReload(empty);
    expect(refilled.mag).toBe(0);
  });

  it('canReload requires mag < size or explicit request', () => {
    const a = createAmmo(MODES.classic);
    expect(canReload(a, false)).toBe(false);
    expect(canReload({ ...a, mag: a.size - 1 }, true)).toBe(true);
    expect(canReload({ ...a, mag: 0 }, false)).toBe(true);
    expect(canReload({ ...a, mag: a.size - 1, reloading: true }, false)).toBe(false);
  });
});
