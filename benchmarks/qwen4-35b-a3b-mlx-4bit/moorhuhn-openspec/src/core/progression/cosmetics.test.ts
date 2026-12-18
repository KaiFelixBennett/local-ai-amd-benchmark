import { describe, expect, it } from 'vitest';
import { defaultSave } from '../save/schema';
import {
  COSMETIC_CATALOGS,
  equipCosmetic,
  findCosmetic,
  isCosmeticUnlocked,
  purchaseCosmetic,
} from './cosmetics';

describe('cosmetics', () => {
  it('gates items by level or feather purchase only', () => {
    const save = defaultSave();
    expect(isCosmeticUnlocked(save, 'crosshair', 'default')).toBe(true);
    expect(isCosmeticUnlocked(save, 'crosshair', 'ring')).toBe(false);
    save.progress.level = 2;
    expect(isCosmeticUnlocked(save, 'crosshair', 'ring')).toBe(true);
    expect(isCosmeticUnlocked(save, 'crosshair', 'dot')).toBe(false);
    expect(isCosmeticUnlocked(save, 'crosshair', 'nope')).toBe(false);
  });

  it('buys a feather cosmetic and deducts the cost once', () => {
    const save = defaultSave();
    save.progress.feathers = 300;
    const result = purchaseCosmetic(save, 'crosshair', 'feather');
    expect(result).toEqual({ ok: true, itemId: 'feather', feathersLeft: 50 });
    expect(save.progress.feathers).toBe(50);
    expect(save.progress.purchasedCosmetics).toContain('feather');
    expect(isCosmeticUnlocked(save, 'crosshair', 'feather')).toBe(true);
    expect(purchaseCosmetic(save, 'crosshair', 'feather')).toEqual({
      ok: false,
      reason: 'owned',
    });
  });

  it('rejects unknown, locked and unaffordable purchases', () => {
    const save = defaultSave();
    save.progress.feathers = 100;
    expect(purchaseCosmetic(save, 'crosshair', 'ghost')).toEqual({
      ok: false,
      reason: 'unknown',
    });
    expect(purchaseCosmetic(save, 'crosshair', 'ring')).toEqual({
      ok: false,
      reason: 'locked',
    });
    expect(purchaseCosmetic(save, 'crosshair', 'feather')).toEqual({
      ok: false,
      reason: 'unaffordable',
    });
    expect(save.progress.feathers).toBe(100);
    expect(save.progress.purchasedCosmetics).toEqual([]);
  });

  it('equips only unlocked items and stores the choice per category', () => {
    const save = defaultSave();
    expect(equipCosmetic(save, 'crosshair', 'feather')).toBe(false);
    expect(save.progress.equipped.crosshair).toBe('default');
    save.progress.level = 3;
    expect(equipCosmetic(save, 'crosshair', 'dot')).toBe(true);
    expect(equipCosmetic(save, 'hud', 'retro')).toBe(true);
    expect(save.progress.equipped).toEqual({
      crosshair: 'dot',
      hud: 'retro',
      weaponSkin: 'standard',
    });
  });

  it('has unique ids and label keys across all catalogs', () => {
    const ids = new Set<string>();
    const keys = new Set<string>();
    for (const items of Object.values(COSMETIC_CATALOGS)) {
      for (const item of items) {
        expect(ids.has(item.id)).toBe(false);
        ids.add(item.id);
        expect(keys.has(item.labelKey)).toBe(false);
        keys.add(item.labelKey);
      }
    }
    expect(findCosmetic('weaponSkin', 'phantom')?.feathers).toBe(600);
  });
});