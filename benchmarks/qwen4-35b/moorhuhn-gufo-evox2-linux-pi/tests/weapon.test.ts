import { describe, expect, it } from 'vitest';
import { Weapon } from '../src/systems/weapon';
import { BALANCE } from '../src/config/balance';

const cfg = {
  magSize: 6,
  reloadMs: 1000,
  fireCooldownMs: 100,
  autoReload: true,
};

describe('Weapon state machine', () => {
  it('starts with a full magazine', () => {
    const w = new Weapon(cfg);
    expect(w.mag).toBe(6);
    expect(w.phase).toBe('ready');
  });

  it('fires and decrements', () => {
    const w = new Weapon(cfg);
    const r = w.fire(0);
    expect(r.ok).toBe(true);
    expect(w.mag).toBe(5);
  });

  it('respects fire cooldown', () => {
    const w = new Weapon(cfg);
    expect(w.fire(0).ok).toBe(true);
    expect(w.fire(10).ok).toBe(false);
    expect(w.fire(150).ok).toBe(true);
  });

  it('empties after magSize shots', () => {
    const w = new Weapon(cfg);
    for (let i = 0; i < 6; i++) {
      expect(w.fire(i * 200).ok).toBe(true);
    }
    expect(w.mag).toBe(0);
    expect(w.phase).toBe('empty');
    expect(w.fire(2000).ok).toBe(false);
  });

  it('auto reloads after emptying (delayed)', () => {
    const w = new Weapon(cfg);
    for (let i = 0; i < 6; i++) w.fire(i * 200);
    // not yet: within autoReloadDelayMs (last shot at t=1000, delay 180ms)
    let res = w.update(1100);
    expect(res.autoReloadStarted).toBe(false);
    // after the delay
    res = w.update(1300);
    expect(res.autoReloadStarted).toBe(true);
    expect(w.phase).toBe('reloading');
    // completes (reload started ~1300, takes 1000ms)
    res = w.update(2600);
    expect(res.reloadFinished).toBe(true);
    expect(w.mag).toBe(6);
    expect(w.phase).toBe('ready');
  });

  it('manual reload works and refills', () => {
    const w = new Weapon(cfg);
    w.fire(0);
    w.fire(200);
    const r = w.startReload(400);
    expect(r.ok).toBe(true);
    expect(w.phase).toBe('reloading');
    w.update(1500);
    expect(w.mag).toBe(6);
  });

  it('cannot reload when full', () => {
    const w = new Weapon(cfg);
    const r = w.startReload(0);
    expect(r.ok).toBe(false);
  });

  it('cannot fire while reloading', () => {
    const w = new Weapon(cfg);
    w.fire(0);
    w.startReload(100);
    expect(w.fire(200).ok).toBe(false);
  });

  it('reload can be canceled (tactical)', () => {
    const w = new Weapon(cfg);
    w.fire(0);
    w.startReload(100);
    const canceled = w.cancelReload(300);
    expect(canceled).toBe(true);
    expect(w.phase).toBe('ready');
    expect(w.mag).toBe(5); // shells not recovered
    // and can fire again
    expect(w.fire(500).ok).toBe(true);
  });

  it('precision mode: no auto reload, finite ammo', () => {
    const w = new Weapon({ ...cfg, autoReload: false, totalAmmo: 12 });
    for (let i = 0; i < 6; i++) w.fire(i * 200);
    expect(w.phase).toBe('empty');
    w.update(2000);
    expect(w.phase).toBe('empty'); // stays empty
    // manual reload takes from the pool
    w.startReload(3000);
    w.update(4100);
    expect(w.mag).toBe(6);
    expect(w.totalAmmo).toBe(6);
    // exhaust the pool: 6 more shots, one more reload, 6 more shots
    for (let i = 0; i < 6; i++) w.fire(5000 + i * 200);
    w.startReload(6500);
    w.update(8000);
    expect(w.totalAmmo).toBe(0);
    for (let i = 0; i < 6; i++) w.fire(9000 + i * 200);
    const r = w.startReload(11_000);
    expect(r.ok).toBe(false);
    expect(w.phase).toBe('empty');
  });

  it('reload progress is reported', () => {
    const w = new Weapon(cfg);
    w.fire(0);
    w.startReload(0);
    expect(w.reloadProgress(0)).toBe(0);
    expect(w.reloadProgress(500)).toBeCloseTo(0.5);
    expect(w.reloadProgress(1200)).toBe(1);
  });

  it('reset restores everything', () => {
    const w = new Weapon({ ...cfg, totalAmmo: 10 });
    w.fire(0);
    w.reset();
    expect(w.mag).toBe(6);
    expect(w.totalAmmo).toBe(10);
    expect(w.phase).toBe('ready');
  });

  it('default weapon config matches balance', () => {
    expect(BALANCE.weapon.magSize).toBe(6);
  });
});
