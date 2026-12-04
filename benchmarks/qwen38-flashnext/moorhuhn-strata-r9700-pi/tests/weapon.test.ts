import { describe, expect, it } from 'vitest';
import { WeaponSystem } from '../src/systems/weaponState';

describe('weapon system', () => {
  it('fires until the magazine is empty', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: null,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 900,
      minFireIntervalMs: 100,
    });
    for (let i = 0; i < 6; i++) {
      w.update(200);
      expect(w.fire().fired).toBe(true);
    }
    expect(w.ammo).toBe(0);
    w.update(200);
    expect(w.fire().fired).toBe(false);
  });

  it('blocks rapid fire with the minimum interval', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: null,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 900,
      minFireIntervalMs: 100,
    });
    expect(w.fire().fired).toBe(true);
    expect(w.fire().reason).toBe('cooldown');
    w.update(100);
    expect(w.fire().fired).toBe(true);
  });

  it('auto reloads when the magazine empties', () => {
    const w = new WeaponSystem({
      magazine: 2,
      total: null,
      autoReload: true,
      manualReloadAllowed: true,
      reloadMs: 500,
      minFireIntervalMs: 10,
    });
    w.fire();
    w.update(20);
    const second = w.fire();
    expect(second.becameEmpty).toBe(true);
    expect(second.autoReloadStarted).toBe(true);
    expect(w.phase).toBe('reloading');
    w.update(499);
    expect(w.phase).toBe('reloading');
    w.update(2);
    expect(w.phase).toBe('ready');
    expect(w.ammo).toBe(2);
  });

  it('manual reload refills the magazine', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: null,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 300,
      minFireIntervalMs: 10,
    });
    w.fire();
    w.fire();
    w.update(50);
    expect(w.startReload().started).toBe(true);
    expect(w.fire().reason).toBe('reloading');
    w.update(300);
    expect(w.ammo).toBe(6);
  });

  it('cancelling a reload keeps the elapsed progress (tactical cancel)', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: null,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 1000,
      minFireIntervalMs: 10,
    });
    w.fire();
    w.update(50);
    w.startReload();
    w.update(600);
    expect(w.reloadProgress).toBeCloseTo(0.6, 2);
    expect(w.cancelReload()).toBe(true);
    expect(w.phase).toBe('ready');
    w.startReload();
    expect(w.reloadProgress).toBeCloseTo(0.6, 2);
    w.update(400);
    expect(w.ammo).toBe(6);
  });

  it('full magazines refuse a reload', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: null,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 300,
      minFireIntervalMs: 10,
    });
    expect(w.startReload().started).toBe(false);
  });

  it('precision mode limits the total number of shots', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: 10,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 200,
      minFireIntervalMs: 10,
    });
    expect(w.totalRemaining).toBe(10);
    for (let i = 0; i < 6; i++) {
      w.update(50);
      w.fire();
    }
    expect(w.ammo).toBe(0);
    expect(w.reserve).toBe(4);
    w.startReload();
    w.update(200);
    expect(w.ammo).toBe(4);
    expect(w.reserve).toBe(0);
    for (let i = 0; i < 4; i++) {
      w.update(50);
      expect(w.fire().fired).toBe(true);
    }
    expect(w.outOfAmmoForGood).toBe(true);
    expect(w.phase).toBe('noReserve');
    expect(w.startReload().started).toBe(false);
  });

  it('empty is distinct from noReserve', () => {
    const w = new WeaponSystem({
      magazine: 1,
      total: 2,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 100,
      minFireIntervalMs: 10,
    });
    w.fire();
    expect(w.stateLabel).toBe('empty');
    expect(w.empty).toBe(true);
    w.startReload();
    w.update(100);
    w.fire();
    expect(w.stateLabel).toBe('noReserve');
  });

  it('grantAmmo rescues an empty gun (zen mercy, pickups)', () => {
    const w = new WeaponSystem({
      magazine: 3,
      total: 3,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 100,
      minFireIntervalMs: 10,
    });
    w.fire();
    w.update(20);
    w.fire();
    w.update(20);
    w.fire();
    expect(w.outOfAmmoForGood).toBe(true);
    w.grantAmmo(2);
    expect(w.ammo).toBe(2);
    expect(w.outOfAmmoForGood).toBe(false);
    w.update(20);
    expect(w.fire().fired).toBe(true);
  });

  it('reset returns to a full magazine', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: 30,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 100,
      minFireIntervalMs: 10,
    });
    w.fire();
    w.reset();
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(24);
    expect(w.shotsSpent).toBe(0);
    expect(w.phase).toBe('ready');
  });

  it('hints when the magazine is nearly empty', () => {
    const w = new WeaponSystem({
      magazine: 6,
      total: null,
      autoReload: false,
      manualReloadAllowed: true,
      reloadMs: 100,
      minFireIntervalMs: 10,
    });
    expect(w.update(10).needsReloadHint).toBe(false);
    w.fire();
    w.update(20);
    w.fire();
    w.update(20);
    w.fire();
    w.update(20);
    w.fire();
    expect(w.update(20).needsReloadHint).toBe(true);
  });
});
