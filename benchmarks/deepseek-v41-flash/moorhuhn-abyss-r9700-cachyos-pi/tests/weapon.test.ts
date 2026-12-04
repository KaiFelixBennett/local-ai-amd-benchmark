import { describe, expect, it } from 'vitest';
import { Weapon, type WeaponConfig } from '../src/core/weapon';

const classic: WeaponConfig = {
  magSize: 6,
  reloadTime: 1000,
  cooldownMs: 100,
  autoReload: true,
  ammoLimited: null,
};

const precision: WeaponConfig = {
  magSize: 3,
  reloadTime: 1200,
  cooldownMs: 100,
  autoReload: false,
  ammoLimited: 9,
};

describe('Weapon', () => {
  it('fires, consumes ammo and respects the cooldown', () => {
    const weapon = new Weapon(classic);
    expect(weapon.fire()).toBe(true);
    expect(weapon.ammo).toBe(5);
    expect(weapon.fire()).toBe(false);
    weapon.update(100);
    expect(weapon.fire()).toBe(true);
    expect(weapon.ammo).toBe(4);
    expect(weapon.shotsFired).toBe(2);
  });

  it('empties the magazine and auto-reloads', () => {
    const weapon = new Weapon(classic);
    for (let i = 0; i < 6; i++) {
      weapon.fire();
      weapon.update(100);
    }
    expect(weapon.ammo).toBe(0);
    expect(weapon.state).toBe('empty');
    weapon.autoUpdate(16);
    expect(weapon.state).toBe('reloading');
    expect(weapon.canFire).toBe(false);
    weapon.update(1000);
    expect(weapon.ammo).toBe(6);
    expect(weapon.state).toBe('ready');
    expect(weapon.reloads).toBe(1);
  });

  it('supports manual reload and cancelling it', () => {
    const weapon = new Weapon(classic);
    weapon.fire();
    weapon.update(100);
    expect(weapon.canReload).toBe(true);
    expect(weapon.startReload()).toBe(true);
    expect(weapon.state).toBe('reloading');
    expect(weapon.cancelReload()).toBe(true);
    expect(weapon.state).toBe('ready');
    expect(weapon.ammo).toBe(5);
    expect(weapon.cancelReload()).toBe(false);
  });

  it('does not auto reload in precision mode', () => {
    const weapon = new Weapon(precision);
    weapon.fire();
    weapon.update(100);
    weapon.autoUpdate(16);
    expect(weapon.state).toBe('ready');
    for (let i = 0; i < 3; i++) {
      weapon.fire();
      weapon.update(100);
    }
    expect(weapon.ammo).toBe(0);
    expect(weapon.state).toBe('empty');
    expect(weapon.startReload()).toBe(true);
    weapon.update(1200);
    expect(weapon.ammo).toBe(3);
    expect(weapon.reserve).toBe(6);
  });

  it('runs out of finite reserve ammo', () => {
    const weapon = new Weapon({ ...precision, magSize: 2, ammoLimited: 2 });
    weapon.fire();
    weapon.update(100);
    weapon.startReload();
    weapon.update(1200);
    expect(weapon.ammo).toBe(2);
    expect(weapon.reserve).toBe(1);
    weapon.fire();
    weapon.update(100);
    weapon.startReload();
    weapon.update(1200);
    expect(weapon.reserve).toBe(0);
    expect(weapon.ammo).toBe(2);
    weapon.fire();
    weapon.update(100);
    expect(weapon.canReload).toBe(false);
    expect(weapon.startReload()).toBe(false);
  });

  it('refuses to reload a full magazine', () => {
    const weapon = new Weapon(classic);
    expect(weapon.startReload()).toBe(false);
  });

  it('reports reload progress', () => {
    const weapon = new Weapon(classic);
    weapon.fire();
    weapon.update(100);
    weapon.startReload();
    weapon.update(500);
    expect(weapon.reloadProgress).toBeCloseTo(0.5, 1);
    expect(weapon.snapshot().reloadProgress).toBeCloseTo(0.5, 1);
  });
});
