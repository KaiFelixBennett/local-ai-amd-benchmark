import { describe, expect, it } from 'vitest';
import { Weapon } from './weapon';

const options = { magazine: 6, reserve: Infinity, reloadTime: 1000, autoReload: true };

describe('Munitions- und Nachladesystem', () => {
  it('verbraucht sechs Schuss und lädt automatisch nach', () => {
    const weapon = new Weapon(options);
    for (let index = 0; index < 6; index += 1) expect(weapon.fire(index * 10)).toBe('fired');
    expect(weapon.ammo).toBe(0);
    expect(weapon.state).toBe('reloading');
    weapon.update(1050);
    expect(weapon.ammo).toBe(6);
    expect(weapon.state).toBe('ready');
  });

  it('lädt manuell und kann den Vorgang abbrechen', () => {
    const weapon = new Weapon(options);
    weapon.fire(0);
    expect(weapon.reload(10)).toBe(true);
    expect(weapon.cancelReload()).toBe(true);
    expect(weapon.state).toBe('ready');
    expect(weapon.ammo).toBe(5);
  });

  it('lädt im Precision-Modus nicht automatisch nach', () => {
    const weapon = new Weapon({ ...options, reserve: 12, autoReload: false });
    for (let index = 0; index < 6; index += 1) weapon.fire(index);
    expect(weapon.state).toBe('empty');
    expect(weapon.fire(20)).toBe('empty');
    expect(weapon.reserve).toBe(12);
    expect(weapon.reload(30)).toBe(true);
    weapon.update(1030);
    expect(weapon.ammo).toBe(6);
    expect(weapon.reserve).toBe(6);
  });

  it('verbraucht keine Reserve bei unendlicher Reserve', () => {
    const weapon = new Weapon(options);
    weapon.fire(0);
    weapon.reload(1);
    weapon.update(1001);
    expect(weapon.reserve).toBe(Infinity);
    expect(weapon.ammo).toBe(6);
  });
});
