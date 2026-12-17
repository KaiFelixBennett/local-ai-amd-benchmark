import { describe, expect, it } from 'vitest';
import { Weapon } from '../src/core/weapon';

describe('weapon / reload system', () => {
  it('fires six rounds then enters empty and auto-reloads', () => {
    const w = new Weapon({ magSize: 6, reloadTime: 0.7, autoReload: true, reserveAmmo: null });
    for (let i = 0; i < 6; i++) expect(w.fire()).toBe(true);
    expect(w.ammo).toBe(0);
    expect(w.state).toBe('reloading');
    expect(w.isReady).toBe(false);
    expect(w.update(0.35)).toBe(false);
    expect(w.update(0.36)).toBe(true);
    expect(w.ammo).toBe(6);
    expect(w.state).toBe('ready');
  });

  it('dry fire returns false and notifies auto reload', () => {
    const w = new Weapon({ magSize: 1, reloadTime: 0.5, autoReload: true, reserveAmmo: null });
    w.fire();
    expect(w.state).toBe('reloading');
    expect(w.fire()).toBe(false);
    w.cancelReload();
    expect(w.state).toBe('empty');
    expect(w.fire()).toBe(false);
    expect(w.notifyDryClick()).toBe(true);
    expect(w.state).toBe('reloading');
  });

  it('precision mode does not auto reload and consumes reserve', () => {
    const w = new Weapon({ magSize: 2, reloadTime: 0.5, autoReload: false, reserveAmmo: 2 });
    w.fire();
    w.fire();
    expect(w.state).toBe('empty');
    expect(w.state).not.toBe('reloading');
    expect(w.notifyDryClick()).toBe(false);
    expect(w.startReload()).toBe(true);
    w.update(0.5);
    expect(w.ammo).toBe(2);
    expect(w.reserveAmmo).toBe(0);
    w.fire();
    w.fire();
    expect(w.canReload()).toBe(false);
    expect(w.startReload()).toBe(false);
  });

  it('tactical reload can be cancelled and completes with correct ammo', () => {
    const w = new Weapon({ magSize: 6, reloadTime: 1, autoReload: true, reserveAmmo: null });
    w.fire();
    w.fire();
    expect(w.ammo).toBe(4);
    expect(w.startReload()).toBe(true);
    expect(w.cancelReload()).toBe(true);
    expect(w.ammo).toBe(4);
    expect(w.state).toBe('ready');
    expect(w.startReload()).toBe(true);
    w.update(1);
    expect(w.ammo).toBe(6);
    expect(w.startReload()).toBe(false);
  });
});
