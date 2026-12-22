import { describe, it, expect } from 'vitest';
import { WeaponModel } from '../src/logic/ammo';

const cfg = {
  magazineSize: 6,
  reloadTimeSec: 1,
  autoReloadOnEmpty: true,
  totalReserve: null,
  allowTacticalReload: true,
  blockAfterShotSec: 0.1,
};

describe('weapon model', () => {
  it('fires until empty, then auto-reloads', () => {
    const w = new WeaponModel(cfg);
    for (let i = 0; i < 6; i++) expect(w.fire(i, 1).fired).toBe(true);
    expect(w.state).toBe('reloading');
    expect(w.fire(10, 0).fired).toBeFalsy();
    // reload completes
    w.tick(0.5, 0);
    w.tick(0.6, 0);
    expect(w.state).toBe('ready');
    expect(w.ammo).toBe(6);
  });

  it('dry fire on empty without auto-reload', () => {
    const w = new WeaponModel({ ...cfg, autoReloadOnEmpty: false });
    for (let i = 0; i < 6; i++) w.fire(i, 1);
    expect(w.state).toBe('empty');
    w.tick(0.2, 0);
    expect(w.fire(10, 0.2).dryFire).toBe(true);
  });

  it('manual reload refills from reserve', () => {
    const w = new WeaponModel({ ...cfg, totalReserve: 12, autoReloadOnEmpty: false });
    for (let i = 0; i < 6; i++) w.fire(i, 1);
    w.tick(0.2, 0);
    expect(w.reload().reloadStart).toBe(true);
    w.tick(0.6, 0);
    w.tick(0.6, 0);
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(6);
  });

  it('tactical reload can be cancelled when not empty', () => {
    const w = new WeaponModel(cfg);
    w.fire(0, 1);
    w.tick(1, 0);
    expect(w.reload().reloadStart).toBe(true);
    expect(w.reload().reloadCancel).toBe(true);
    expect(w.ammo).toBe(5);
  });

  it('shoot lock blocks immediate reload', () => {
    const w = new WeaponModel(cfg);
    w.fire(0, 0);
    expect(w.reload().reloadStart).toBeFalsy();
    w.tick(0.2, 0);
    expect(w.reload().reloadStart).toBe(true);
  });

  it('precision mode: empty magazine + empty reserve ends availability', () => {
    const w = new WeaponModel({ ...cfg, totalReserve: 6, autoReloadOnEmpty: false });
    for (let i = 0; i < 6; i++) w.fire(i, 1);
    w.tick(0.2, 0);
    expect(w.reload().reloadStart).toBe(true);
    w.tick(1.1, 0);
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(0);
    for (let i = 0; i < 6; i++) w.fire(i + 2, 1);
    expect(w.ammo).toBe(0);
    w.tick(0.2, 0);
    expect(w.reload().reloadStart).toBeFalsy();
    expect(w.fire(100, 0.2).dryFire).toBe(true);
  });
});
