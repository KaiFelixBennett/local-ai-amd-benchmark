import { describe, expect, it } from 'vitest';
import { Weapon } from '../src/core/weapon';
import { MODES } from '../src/core/config';

describe('Weapon', () => {
  it('schießt bis das Magazin leer ist und lädt automatisch nach', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 1, autoReload: true, totalAmmo: null });
    for (let i = 0; i < 6; i++) expect(w.shoot()).toBe(true);
    expect(w.ammo).toBe(0);
    expect(w.state).toBe('empty');
    expect(w.shoot()).toBe(false);
    expect(w.afterShot()).toBe(true);
    expect(w.state).toBe('reloading');
    expect(w.update(500)).toBeNull();
    expect(w.update(500)).toBe('reloaded');
    expect(w.ammo).toBe(6);
    expect(w.state).toBe('ready');
  });

  it('ohne Auto-Reload bleibt die Waffe leer, bis manuell nachgeladen wird', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 1, autoReload: false, totalAmmo: 12 });
    for (let i = 0; i < 6; i++) w.shoot();
    w.afterShot();
    expect(w.state).toBe('empty');
    expect(w.startReload()).toBe(true);
    expect(w.state).toBe('reloading');
    expect(w.update(1000)).toBe('reloaded');
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(0);
  });

  it('Nachladen kann abgebrochen werden (taktischer Cancel-Reload)', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 2, autoReload: true, totalAmmo: null });
    w.shoot();
    w.shoot();
    w.shoot();
    expect(w.startReload()).toBe(true);
    expect(w.state).toBe('reloading');
    expect(w.cancelReload()).toBe(true);
    expect(w.state).toBe('ready');
    expect(w.ammo).toBe(3);
    expect(w.shoot()).toBe(true);
  });

  it('volles Magazin kann nicht nachgeladen werden', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 1, autoReload: true, totalAmmo: null });
    expect(w.startReload()).toBe(false);
  });

  it('Precision: Reserven sind begrenzt und outOfAmmo wird gemeldet', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 1, autoReload: false, totalAmmo: 8 });
    expect(w.reserve).toBe(2);
    for (let i = 0; i < 6; i++) w.shoot();
    w.startReload();
    expect(w.update(1000)).toBe('reloaded');
    expect(w.ammo).toBe(2);
    expect(w.reserve).toBe(0);
    w.shoot();
    w.shoot();
    expect(w.ammo).toBe(0);
    expect(w.totalRemaining).toBe(0);
    expect(w.startReload()).toBe(false);
    expect(w.isReloadable).toBe(false);
    expect(w.state).toBe('empty');
  });

  it('reloadProgress steigt bis 1', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 1, autoReload: true, totalAmmo: null });
    w.shoot();
    w.startReload();
    w.update(250);
    expect(w.reloadProgress).toBeCloseTo(0.25);
    w.update(1000);
    expect(w.reloadProgress).toBe(0);
  });

  it('reset stellt den Anfangszustand wieder her', () => {
    const w = new Weapon({ magazine: 6, reloadSec: 1, autoReload: true, totalAmmo: 12 });
    for (let i = 0; i < 6; i++) w.shoot();
    w.startReload();
    w.update(1000);
    w.reset();
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(6);
    expect(w.shots).toBe(0);
  });

  it('Modus-Konfigurationen sind konsistent', () => {
    expect(MODES.precision.autoReload).toBe(false);
    expect(MODES.precision.totalAmmo).toBe(48);
    expect(MODES.classic.magazine).toBe(6);
    expect(MODES.blitz.comboWindowSec).toBeLessThan(MODES.classic.comboWindowSec);
    expect(MODES.zen.missPenalty).toBe('soft');
  });
});
