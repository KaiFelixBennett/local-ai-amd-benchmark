import { describe, expect, it } from 'vitest';
import { MODE_CONFIGS } from '../src/config/modes';
import {
  canReload,
  createAmmoState,
  hasReserve,
  isEmpty,
  reloadFraction,
  startReload,
  tickAmmo,
  tryShoot,
} from '../src/game/logic/ammo';

const classicRules = {
  magazineSize: MODE_CONFIGS.classic.magazineSize,
  reloadMs: MODE_CONFIGS.classic.reloadMs,
  autoReload: MODE_CONFIGS.classic.autoReload,
  initialReserve: MODE_CONFIGS.classic.reserveAmmo,
};
const precisionRules = {
  magazineSize: MODE_CONFIGS.precision.magazineSize,
  reloadMs: MODE_CONFIGS.precision.reloadMs,
  autoReload: MODE_CONFIGS.precision.autoReload,
  initialReserve: MODE_CONFIGS.precision.reserveAmmo,
};

describe('Munitions- und Nachladesystem', () => {
  it('startet mit vollem Magazin und verbraucht pro Schuss eine Patrone', () => {
    let state = createAmmoState(classicRules);
    expect(state.magazine).toBe(6);
    expect(state.reserve).toBeNull();
    for (let i = 0; i < 3; i++) {
      const outcome = tryShoot(state);
      expect(outcome.fired).toBe(true);
      expect(outcome.emptyClick).toBe(false);
      state = outcome.state;
    }
    expect(state.magazine).toBe(3);
    expect(state.totalShots).toBe(3);
    expect(reloadFraction(state)).toBe(0);
  });

  it('lädt manuell nach und füllt das Magazin nach Ablauf des Timers', () => {
    let state = createAmmoState(classicRules);
    for (let i = 0; i < 2; i++) state = tryShoot(state).state;
    expect(canReload(state)).toBe(true);
    const started = startReload(state);
    expect(started.started).toBe(true);
    state = started.state;
    expect(state.reloading).toBe(true);
    expect(startReload(state).started).toBe(false);
    const halfway = tickAmmo(state, 500);
    expect(halfway.reloadCompleted).toBe(false);
    expect(reloadFraction(halfway.state)).toBeCloseTo(0.5 / 1.15, 3);
    const finished = tickAmmo(halfway.state, 700);
    expect(finished.reloadCompleted).toBe(true);
    expect(finished.state.magazine).toBe(6);
    expect(finished.state.reloading).toBe(false);
  });

  it('bricht Nachladen beim Schuss ab, solange noch Munition da ist', () => {
    let state = createAmmoState(classicRules);
    state = tryShoot(state).state;
    state = startReload(state).state;
    const outcome = tryShoot(state);
    expect(outcome.fired).toBe(true);
    expect(outcome.cancelledReload).toBe(true);
    expect(outcome.state.magazine).toBe(4);
    expect(outcome.state.reloading).toBe(false);
  });

  it('startet bei leerem Magazin automatisch das Nachladen (Classic)', () => {
    let state = createAmmoState(classicRules);
    let autoStarted = false;
    for (let i = 0; i < 6; i++) {
      const outcome = tryShoot(state);
      expect(outcome.fired).toBe(true);
      state = outcome.state;
      if (i === 5) autoStarted = outcome.autoReloadStarted;
    }
    expect(state.magazine).toBe(0);
    expect(autoStarted).toBe(true);
    expect(state.reloading).toBe(true);
    expect(isEmpty(state)).toBe(false);
    const done = tickAmmo(state, 2000);
    expect(done.reloadCompleted).toBe(true);
    expect(done.state.magazine).toBe(6);
  });

  it('meldet leeres Magazin bei Fehlschuss ohne Auto-Reload', () => {
    let state = createAmmoState(precisionRules);
    state = { ...state, magazine: 0 };
    const outcome = tryShoot(state);
    expect(outcome.fired).toBe(false);
    expect(outcome.emptyClick).toBe(true);
    expect(outcome.state.magazine).toBe(0);
    expect(isEmpty(state)).toBe(true);
  });

  it('verwaltet die begrenzte Präzisions-Reserve ohne automatisches Nachladen', () => {
    let state = createAmmoState(precisionRules);
    expect(state.reserve).toBe(18);
    for (let i = 0; i < 6; i++) {
      const outcome = tryShoot(state);
      state = outcome.state;
      expect(outcome.autoReloadStarted).toBe(false);
    }
    expect(state.magazine).toBe(0);
    expect(state.reloading).toBe(false);
    expect(isEmpty(state)).toBe(true);
    expect(hasReserve(state)).toBe(true);
    expect(tryShoot(state).fired).toBe(false);

    state = startReload(state).state;
    state = tickAmmo(state, 2000).state;
    expect(state.magazine).toBe(6);
    expect(state.reserve).toBe(12);

    for (let cycle = 0; cycle < 2; cycle++) {
      for (let i = 0; i < 6; i++) state = tryShoot(state).state;
      state = startReload(state).state;
      state = tickAmmo(state, 2000).state;
    }
    expect(state.magazine).toBe(6);
    expect(state.reserve).toBe(0);
    state = tryShoot(state).state;
    expect(state.magazine).toBe(5);
    expect(canReload(state)).toBe(false);
    expect(startReload(state).started).toBe(false);
    expect(hasReserve(state)).toBe(false);
  });

  it('lädt Teilbestände nur um die fehlende Menge nach', () => {
    let state = createAmmoState(precisionRules);
    for (let i = 0; i < 2; i++) state = tryShoot(state).state;
    state = startReload(state).state;
    state = tickAmmo(state, 2000).state;
    expect(state.magazine).toBe(6);
    expect(state.reserve).toBe(16);
  });

  it('kann nicht nachladen, wenn das Magazin voll ist', () => {
    const state = createAmmoState(classicRules);
    expect(canReload(state)).toBe(false);
    expect(startReload(state).started).toBe(false);
  });
});
