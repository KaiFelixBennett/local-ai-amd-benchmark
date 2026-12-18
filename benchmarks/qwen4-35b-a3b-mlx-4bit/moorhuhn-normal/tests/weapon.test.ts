import { describe, expect, it } from 'vitest';
import { WEAPON } from '../src/config/balance';
import { Weapon, type WeaponConfig } from '../src/systems/weapon';

function classicCfg(overrides: Partial<WeaponConfig> = {}): WeaponConfig {
  return {
    magazineSize: WEAPON.magazineSize, // 6
    reserveAmmo: null,
    autoReload: true,
    reloadMs: WEAPON.reloadMs, // 900
    autoReloadDelayMs: WEAPON.autoReloadDelayMs, // 320
    ...overrides,
  };
}

function precisionCfg(): WeaponConfig {
  return {
    magazineSize: 6,
    reserveAmmo: WEAPON.precision.reserveAmmo, // 24
    autoReload: false,
    reloadMs: WEAPON.precision.reloadMs, // 1100
    autoReloadDelayMs: WEAPON.autoReloadDelayMs,
  };
}

describe('Weapon (classic rules)', () => {
  it('starts ready with a full magazine', () => {
    const w = new Weapon(classicCfg());
    expect(w.getState()).toBe('ready');
    expect(w.getAmmoInMag()).toBe(6);
    expect(w.canFire()).toBe(true);
  });

  it('fires six shots, then reports empty', () => {
    const w = new Weapon(classicCfg());
    for (let i = 0; i < 5; i++) {
      const r = w.fire(i * 100);
      expect(r.fired).toBe(true);
      expect(r.justEmptied).toBe(false);
    }
    const last = w.fire(500);
    expect(last.fired).toBe(true);
    expect(last.justEmptied).toBe(true);
    expect(last.ammoInMag).toBe(0);
    expect(w.getState()).toBe('empty');
    expect(w.canFire()).toBe(false);
    // 7th shot does nothing
    expect(w.fire(600).fired).toBe(false);
  });

  it('auto-reloads after the delay when empty', () => {
    const w = new Weapon(classicCfg());
    for (let i = 0; i < 6; i++) w.fire(i * 50);
    // Not yet: delay is 320ms after the last shot (t=250)
    expect(w.update(400).autoReloadStarted).toBe(false);
    const r = w.update(250 + WEAPON.autoReloadDelayMs);
    expect(r.autoReloadStarted).toBe(true);
    expect(w.getState()).toBe('reloading');
    expect(w.isReloading()).toBe(true);
    // Reload completes after reloadMs
    const done = w.update(250 + WEAPON.autoReloadDelayMs + WEAPON.reloadMs);
    expect(done.reloadCompleted).toBe(true);
    expect(w.getState()).toBe('ready');
    expect(w.getAmmoInMag()).toBe(6);
  });

  it('manual reload works and is blocked while busy or full', () => {
    const w = new Weapon(classicCfg());
    for (let i = 0; i < 3; i++) w.fire(i * 100);
    const r1 = w.reload(300);
    expect(r1.started).toBe(true);
    expect(w.reload(400).reason).toBe('busy');
    w.update(300 + WEAPON.reloadMs);
    expect(w.getAmmoInMag()).toBe(6);
    expect(w.reload(2000).reason).toBe('full');
  });

  it('firing is impossible while reloading', () => {
    const w = new Weapon(classicCfg());
    for (let i = 0; i < 3; i++) w.fire(i * 100);
    w.reload(300);
    expect(w.canFire()).toBe(false);
    expect(w.fire(350).fired).toBe(false);
  });

  it('reset() restores a full magazine', () => {
    const w = new Weapon(classicCfg());
    for (let i = 0; i < 6; i++) w.fire(i * 50);
    w.reset();
    expect(w.getState()).toBe('ready');
    expect(w.getAmmoInMag()).toBe(6);
  });
});

describe('Weapon (precision rules)', () => {
  it('has a limited reserve and no auto-reload', () => {
    const w = new Weapon(precisionCfg());
    expect(w.getReserve()).toBe(24);
    for (let i = 0; i < 6; i++) w.fire(i * 50);
    expect(w.getState()).toBe('empty');
    // Even after a long time, nothing happens automatically.
    expect(w.update(10_000).autoReloadStarted).toBe(false);
    expect(w.getState()).toBe('empty');
  });

  it('manual reload consumes reserve ammo', () => {
    const w = new Weapon(precisionCfg());
    for (let i = 0; i < 6; i++) w.fire(i * 50);
    const r = w.reload(300);
    expect(r.started).toBe(true);
    expect(r.reserve).toBe(24);
    w.update(300 + WEAPON.precision.reloadMs);
    expect(w.getAmmoInMag()).toBe(6);
    expect(w.getReserve()).toBe(18);
  });

  it('partial reload when the reserve is smaller than the magazine', () => {
    const w = new Weapon(precisionCfg());
    // Drain the reserve by firing + reloading repeatedly.
    for (let round = 0; round < 3; round++) {
      for (let i = 0; i < 6; i++) w.fire(round * 10_000 + i * 50);
      w.reload(round * 10_000 + 500);
      w.update(round * 10_000 + 500 + WEAPON.precision.reloadMs);
    }
    // 24 - 18 = 6 left in reserve; the 4th reload takes only what is left.
    expect(w.getReserve()).toBe(6);
    for (let i = 0; i < 6; i++) w.fire(40_000 + i * 50);
    w.reload(40_500);
    w.update(40_500 + WEAPON.precision.reloadMs);
    expect(w.getAmmoInMag()).toBe(6);
    expect(w.getReserve()).toBe(0);
    // Now empty and no ammo left → no reload possible.
    for (let i = 0; i < 6; i++) w.fire(50_000 + i * 50);
    expect(w.reload(50_500).reason).toBe('no_ammo');
  });

  it('totalShots counts magazine + reserve', () => {
    const w = new Weapon(precisionCfg());
    expect(w.totalShots()).toBe(30);
    w.fire(0);
    expect(w.totalShots()).toBe(29);
  });

  it('unlimited reserve reports null totalShots', () => {
    const w = new Weapon(classicCfg());
    expect(w.totalShots()).toBeNull();
  });
});