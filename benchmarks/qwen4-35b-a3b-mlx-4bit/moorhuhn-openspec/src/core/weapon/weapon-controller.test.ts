import { describe, expect, it } from 'vitest';
import { WeaponController, type WeaponState } from './weapon-controller';

describe('WeaponController', () => {
  it('starts ready with a full magazine', () => {
    const w = new WeaponController();
    expect(w.state).toBe('ready');
    expect(w.shotsRemaining).toBe(6);
  });

  it('fires six times then becomes empty', () => {
    const w = new WeaponController();
    const results = Array.from({ length: 6 }, () => w.fire());
    expect(results).toEqual(['fired', 'fired', 'fired', 'fired', 'fired', 'fired']);
    expect(w.state).toBe('empty');
    expect(w.shotsRemaining).toBe(0);
  });

  it('rejects clicks while empty without consuming rounds', () => {
    const w = new WeaponController();
    for (let i = 0; i < 6; i++) w.fire();
    expect(w.fire()).toBe('empty');
    expect(w.shotsRemaining).toBe(0);
  });

  it('rejects fire while reloading', () => {
    const w = new WeaponController();
    w.startReload();
    expect(w.fire()).toBe('reloading');
    expect(w.shotsRemaining).toBe(6);
  });

  it('auto-reloads after the empty delay', () => {
    const w = new WeaponController({ autoReloadDelayMs: 100, reloadDurationMs: 200 });
    for (let i = 0; i < 6; i++) w.fire();
    expect(w.state).toBe('empty');
    w.update(120);
    expect(w.state).toBe('reloading');
    w.update(250);
    expect(w.state).toBe('ready');
    expect(w.shotsRemaining).toBe(6);
  });

  it('completes a manual reload and refills', () => {
    const w = new WeaponController({ reloadDurationMs: 100 });
    w.fire();
    w.fire();
    expect(w.startReload()).toBe(true);
    expect(w.state).toBe('reloading');
    w.update(150);
    expect(w.state).toBe('ready');
    expect(w.shotsRemaining).toBe(6);
  });

  it('cancels a reload back to empty', () => {
    const w = new WeaponController({ reloadDurationMs: 500 });
    for (let i = 0; i < 6; i++) w.fire();
    w.update(300); // auto-reload started
    expect(w.state).toBe('reloading');
    expect(w.cancelReload()).toBe(true);
    expect(w.state).toBe('empty');
    expect(w.shotsRemaining).toBe(0);
  });

  it('does not cancel a ready weapon', () => {
    const w = new WeaponController();
    expect(w.cancelReload()).toBe(false);
  });

  it('notifies state listeners in order ready→empty→reloading→ready', () => {
    const w = new WeaponController({ autoReloadDelayMs: 50, reloadDurationMs: 50 });
    const seen: WeaponState[] = [];
    w.onStateChange((state) => seen.push(state));
    for (let i = 0; i < 6; i++) w.fire();
    w.update(60);
    w.update(60);
    expect(seen).toEqual(['empty', 'reloading', 'ready']);
  });

  it('unsubscribes state listeners', () => {
    const w = new WeaponController();
    let calls = 0;
    const unsubscribe = w.onStateChange(() => calls++);
    unsubscribe();
    w.startReload();
    expect(calls).toBe(0);
  });
});
describe('weapon-controller autoReload option', () => {
  it('defaults to auto-reloading', () => {
    const w = new WeaponController({ autoReloadDelayMs: 100 });
    expect(w.autoReload).toBe(true);
  });

  it('keeps the magazine empty past the auto-reload delay when disabled', () => {
    const w = new WeaponController({ autoReloadDelayMs: 100, autoReload: false });
    for (let i = 0; i < 6; i++) w.fire();
    expect(w.state).toBe('empty');
    w.update(5000);
    expect(w.state).toBe('empty');
    expect(w.shotsRemaining).toBe(0);
  });

  it('still allows a manual reload when auto-reload is disabled', () => {
    const w = new WeaponController({ reloadDurationMs: 200, autoReload: false });
    for (let i = 0; i < 6; i++) w.fire();
    expect(w.startReload()).toBe(true);
    expect(w.state).toBe('reloading');
    w.update(200);
    expect(w.state).toBe('ready');
    expect(w.shotsRemaining).toBe(6);
  });
});
