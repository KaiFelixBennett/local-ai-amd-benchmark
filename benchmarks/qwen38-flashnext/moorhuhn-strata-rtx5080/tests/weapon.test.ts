import { describe, expect, it } from 'vitest';
import { WeaponSystem } from '../src/core/weapon';

describe('Waffen- und Nachladesystem', () => {
  it('6-Schuss-Magazin: Feuer reduziert Munition', () => {
    const w = new WeaponSystem({ magSize: 6, reloadMs: 900, autoReload: false, reserveAmmo: Infinity });
    expect(w.ammo).toBe(6);
    for (let i = 0; i < 6; i++) expect(w.tryFire(0)).toBe('fired');
    expect(w.ammo).toBe(0);
    expect(w.isEmpty).toBe(true);
  });

  it('leeres Magazin ergibt dry (trockener Klick) ohne Auto-Reload', () => {
    const w = new WeaponSystem({ magSize: 1, reloadMs: 500, autoReload: false, reserveAmmo: 10 });
    expect(w.tryFire(0)).toBe('fired');
    expect(w.tryFire(1000)).toBe('dry');
    expect(w.state).not.toBe('reloading');
  });

  it('Auto-Reload startet nach dem letzten Schuss und lädt fertig', () => {
    const w = new WeaponSystem({ magSize: 1, reloadMs: 500, autoReload: true, reserveAmmo: 10 });
    expect(w.tryFire(0)).toBe('fired');
    expect(w.state).toBe('reloading');
    expect(w.tryFire(10)).toBe('busy'); // Nachladen blockiert
    w.update(1600);
    expect(w.state).toBe('ready');
    expect(w.ammo).toBe(1);
    expect(w.reserve).toBe(9);
  });

  it('während des Nachladens ist Feuer blockiert (busy)', () => {
    const w = new WeaponSystem({ magSize: 6, reloadMs: 900, autoReload: false, reserveAmmo: 30 });
    w.tryFire(0);
    expect(w.startReload(100)).toBe(true);
    expect(w.tryFire(300)).toBe('busy');
    w.update(1000);
    expect(w.state).toBe('ready');
    expect(w.ammo).toBe(6);
  });

  it('taktisches Nachladen bei vollem Magazin wird abgelehnt', () => {
    const w = new WeaponSystem({ magSize: 6, reloadMs: 900, autoReload: true, reserveAmmo: 30 });
    expect(w.startReload(0)).toBe(false);
  });

  it('Nachladen abbrechen behält Fortschritt', () => {
    const w = new WeaponSystem({ magSize: 6, reloadMs: 1000, autoReload: false, reserveAmmo: 30 });
    w.tryFire(0);
    w.startReload(100);
    w.cancelReload(700); // 600 ms Fortschritt investiert
    expect(w.state).toBe('ready');
    w.startReload(800);
    w.update(800 + 350); // 600 ms gespeichert + 350 ms = noch nicht fertig
    expect(w.state).toBe('reloading');
    w.update(800 + 420); // 600 + 420 = 1020 >= 1000 → fertig
    expect(w.state).toBe('ready');
    expect(w.ammo).toBe(6);
  });

  it('Precision-Modell: endlicher Vorrat, kein Auto-Reload', () => {
    const w = new WeaponSystem({ magSize: 6, reloadMs: 1000, autoReload: false, reserveAmmo: 6 });
    for (let i = 0; i < 6; i++) w.tryFire(i);
    expect(w.ammo).toBe(0);
    expect(w.reserve).toBe(6);
    w.startReload(100);
    w.update(1200);
    expect(w.ammo).toBe(6);
    expect(w.reserve).toBe(0);
    // Vorrat leer: Nachladen unmöglich
    w.tryFire(2000);
    expect(w.ammo).toBe(5);
    expect(w.canReload(3000)).toBe(false);
    expect(w.startReload(3000)).toBe(false);
  });

  it('Auto-Reload nach dem letzten Schuss des Magazins', () => {
    const w = new WeaponSystem({ magSize: 2, reloadMs: 500, autoReload: true, reserveAmmo: Infinity });
    w.tryFire(0);
    w.tryFire(10); // letzter Schuss → Auto-Reload mit kleiner Verzögerung
    expect(w.state).toBe('reloading');
    w.update(200);
    expect(w.state).toBe('reloading'); // Verzögerung abwarten
    w.update(700);
    expect(w.state).toBe('ready');
    expect(w.ammo).toBe(2);
  });
});
