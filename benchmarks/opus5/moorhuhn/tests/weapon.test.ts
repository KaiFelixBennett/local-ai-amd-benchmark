import { describe, expect, it } from 'vitest';
import { WEAPON, type WeaponConfig } from '../src/game/config/balance';
import { WeaponState } from '../src/game/systems/weapon';

const CD = WEAPON.fireCooldownMs;
const FIRST_SHELL = WEAPON.reloadStartMs + WEAPON.shellInsertMs;

/** Fire `n` shots spaced by the cooldown starting at `start`; returns the time of the last shot. */
function emptyShots(w: WeaponState, n: number, start = 0): number {
  let t = start;
  for (let i = 0; i < n; i++) {
    expect(w.tryFire(t).kind).toBe('fired');
    t += CD;
  }
  return t - CD;
}

describe('WeaponState basics', () => {
  it('starts with a full six-shell magazine', () => {
    const w = new WeaponState(WEAPON);
    expect(WEAPON.magazineSize).toBe(6);
    expect(w.ammo).toBe(6);
    expect(w.status).toBe('ready');
    expect(w.reserve).toBeNull();
    expect(w.totalAvailable).toBe(Infinity);
  });

  it('cannot reload when the magazine is full', () => {
    const w = new WeaponState(WEAPON);
    expect(w.canReload).toBe(false);
    expect(w.startReload(0)).toBe(false);
    expect(w.reloading).toBe(false);
  });

  it('enforces the fire cooldown', () => {
    const w = new WeaponState(WEAPON);
    expect(w.tryFire(1000)).toEqual({ kind: 'fired', ammoLeft: 5, interruptedReload: false });
    expect(w.tryFire(1000 + CD - 1)).toEqual({ kind: 'cooldown' });
    expect(w.ammo).toBe(5);
    expect(w.tryFire(1000 + CD).kind).toBe('fired');
    expect(w.shotsFired).toBe(2);
  });
});

describe('WeaponState reloading', () => {
  it('auto-reloads when the last shell is fired', () => {
    const w = new WeaponState(WEAPON);
    emptyShots(w, 6);
    expect(w.ammo).toBe(0);
    expect(w.reloading).toBe(true);
    expect(w.status).toBe('reloading');
    expect(w.canReload).toBe(false);
  });

  it('cannot fire while reloading with an empty magazine', () => {
    const w = new WeaponState(WEAPON);
    const last = emptyShots(w, 6);
    expect(w.tryFire(last + CD)).toEqual({ kind: 'reloading' });
    expect(w.ammo).toBe(0);
    expect(w.shotsFired).toBe(6);
  });

  it('inserts shells one by one on schedule', () => {
    const w = new WeaponState(WEAPON);
    const last = emptyShots(w, 6);
    const first = last + FIRST_SHELL;
    expect(w.update(first - 1)).toEqual({ inserted: 0, completed: false });
    expect(w.update(first)).toEqual({ inserted: 1, completed: false });
    expect(w.ammo).toBe(1);
    expect(w.update(first + WEAPON.shellInsertMs - 1).inserted).toBe(0);
    expect(w.update(first + WEAPON.shellInsertMs).inserted).toBe(1);
    expect(w.ammo).toBe(2);
    // catch-up over a long frame
    const tick = w.update(first + WEAPON.shellInsertMs * 10);
    expect(tick.inserted).toBe(4);
    expect(tick.completed).toBe(true);
    expect(w.ammo).toBe(6);
    expect(w.reloading).toBe(false);
    expect(w.status).toBe('ready');
    expect(w.update(first + 100000)).toEqual({ inserted: 0, completed: false });
  });

  it('can fire again once a shell is loaded (tactical reload interruption)', () => {
    const w = new WeaponState(WEAPON);
    emptyShots(w, 2); // ammo 4
    expect(w.startReload(1000)).toBe(true);
    expect(w.startReload(1000)).toBe(false); // already reloading
    w.update(1000 + FIRST_SHELL);
    expect(w.ammo).toBe(5);
    const r = w.tryFire(1000 + FIRST_SHELL + 10);
    expect(r).toEqual({ kind: 'fired', ammoLeft: 4, interruptedReload: true });
    expect(w.reloading).toBe(false);
    expect(w.update(99999).inserted).toBe(0);
    expect(w.ammo).toBe(4);
  });

  it('interrupting an auto reload after the first shell works too', () => {
    const w = new WeaponState(WEAPON);
    const last = emptyShots(w, 6);
    w.update(last + FIRST_SHELL);
    const r = w.tryFire(last + FIRST_SHELL);
    expect(r).toEqual({ kind: 'fired', ammoLeft: 0, interruptedReload: true });
    // the magazine is empty again -> auto reload restarts
    expect(w.reloading).toBe(true);
  });

  it('manual reload without autoReload', () => {
    const cfg: WeaponConfig = { ...WEAPON, autoReload: false };
    const w = new WeaponState(cfg);
    const last = emptyShots(w, 6);
    expect(w.reloading).toBe(false);
    expect(w.status).toBe('empty');
    expect(w.tryFire(last + CD)).toEqual({ kind: 'empty' });
    expect(w.reloading).toBe(false);
    expect(w.canReload).toBe(true);
    expect(w.startReload(last + CD)).toBe(true);
    w.update(last + CD + FIRST_SHELL + WEAPON.shellInsertMs * 5);
    expect(w.ammo).toBe(6);
  });

  it('dry fire with autoReload starts a reload when not already reloading', () => {
    const w = new WeaponState(WEAPON);
    const last = emptyShots(w, 6);
    w.cancelReload();
    expect(w.status).toBe('empty');
    expect(w.tryFire(last + CD)).toEqual({ kind: 'empty' });
    expect(w.reloading).toBe(true);
  });

  it('reloadProgress stays within [0, 1]', () => {
    const w = new WeaponState(WEAPON);
    expect(w.reloadProgress(0)).toBe(0);
    const last = emptyShots(w, 6);
    for (let t = last; t < last + 1000; t += 17) {
      w.update(t);
      const p = w.reloadProgress(t);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(1);
    }
  });
});

describe('WeaponState reserve ammo', () => {
  const cfg: WeaponConfig = { ...WEAPON, autoReload: false, reserveAmmo: 8 };

  it('draws shells from the reserve and ends depleted', () => {
    const w = new WeaponState(cfg);
    expect(w.totalAvailable).toBe(14);
    let t = emptyShots(w, 6) + CD;
    expect(w.startReload(t)).toBe(true);
    w.update(t + 10000);
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(2);

    t = emptyShots(w, 6, t + 10000) + CD;
    expect(w.startReload(t)).toBe(true);
    const tick = w.update(t + 10000);
    expect(tick.inserted).toBe(2);
    expect(tick.completed).toBe(true);
    expect(w.ammo).toBe(2);
    expect(w.reserve).toBe(0);
    expect(w.reloading).toBe(false);
    expect(w.canReload).toBe(false);

    t = emptyShots(w, 2, t + 10000) + CD;
    expect(w.status).toBe('depleted');
    expect(w.totalAvailable).toBe(0);
    expect(w.tryFire(t)).toEqual({ kind: 'depleted' });
    expect(w.startReload(t)).toBe(false);
  });

  it('addReserve refills a limited reserve and is ignored for unlimited', () => {
    const w = new WeaponState(cfg);
    w.addReserve(4);
    expect(w.reserve).toBe(12);
    const unlimited = new WeaponState(WEAPON);
    unlimited.addReserve(4);
    expect(unlimited.reserve).toBeNull();
  });
});
