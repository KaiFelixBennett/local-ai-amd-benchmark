import type { SaveGame } from '../save/schema';

export type CosmeticCategory = 'crosshair' | 'hud' | 'weaponSkin';

export interface CosmeticItem {
  id: string;
  /** i18n key for the localized item label. */
  labelKey: string;
  /** Player level that unlocks the item implicitly; absent = always available. */
  level?: number;
  /** Feather cost; items with a cost must be purchased. */
  feathers?: number;
}

/** Cosmetic crosshairs. Base item is ungated. */
export const CROSSHAIRS: readonly CosmeticItem[] = [
  { id: 'default', labelKey: 'cosmetic.crosshair.default' },
  { id: 'ring', labelKey: 'cosmetic.crosshair.ring', level: 2 },
  { id: 'dot', labelKey: 'cosmetic.crosshair.dot', level: 3 },
  { id: 'feather', labelKey: 'cosmetic.crosshair.feather', feathers: 250 },
];

/** Alternative HUD designs (cosmetic only, no stat effects). */
export const HUD_DESIGNS: readonly CosmeticItem[] = [
  { id: 'classic', labelKey: 'cosmetic.hud.classic' },
  { id: 'minimal', labelKey: 'cosmetic.hud.minimal', level: 2 },
  { id: 'retro', labelKey: 'cosmetic.hud.retro', level: 3 },
];

/** Weapon skins (cosmetic only, no stat effects). */
export const WEAPON_SKINS: readonly CosmeticItem[] = [
  { id: 'standard', labelKey: 'cosmetic.weaponSkin.standard' },
  { id: 'moor-camo', labelKey: 'cosmetic.weaponSkin.moor-camo', level: 2 },
  { id: 'gold', labelKey: 'cosmetic.weaponSkin.gold', level: 5 },
  { id: 'phantom', labelKey: 'cosmetic.weaponSkin.phantom', feathers: 600 },
];

export const COSMETIC_CATALOGS: Readonly<
  Record<CosmeticCategory, readonly CosmeticItem[]>
> = {
  crosshair: CROSSHAIRS,
  hud: HUD_DESIGNS,
  weaponSkin: WEAPON_SKINS,
};

export type PurchaseFailure = 'unknown' | 'owned' | 'locked' | 'unaffordable';

export type PurchaseResult =
  | { ok: true; itemId: string; feathersLeft: number }
  | { ok: false; reason: PurchaseFailure };

export function findCosmetic(
  category: CosmeticCategory,
  id: string,
): CosmeticItem | undefined {
  return COSMETIC_CATALOGS[category].find((item) => item.id === id);
}

/** True when the level gate is met or the item was purchased with feathers. */
export function isCosmeticUnlocked(save: SaveGame, category: CosmeticCategory, id: string): boolean {
  const item = findCosmetic(category, id);
  if (!item) return false;
  // Base items carry no level gate and no feather cost: always available.
  if (item.level === undefined && item.feathers === undefined) return true;
  if (item.level !== undefined && save.progress.level >= item.level) return true;
  return save.progress.purchasedCosmetics.includes(id);
}

/**
 * Buys a feather cosmetic with in-game feathers only. Never touches real
 * money; rejects unknown, already-owned, level-only, and unaffordable items.
 */
export function purchaseCosmetic(
  save: SaveGame,
  category: CosmeticCategory,
  id: string,
): PurchaseResult {
  const item = findCosmetic(category, id);
  if (!item) return { ok: false, reason: 'unknown' };
  if (isCosmeticUnlocked(save, category, id)) return { ok: false, reason: 'owned' };
  if (item.feathers === undefined) return { ok: false, reason: 'locked' };
  if (save.progress.feathers < item.feathers) {
    return { ok: false, reason: 'unaffordable' };
  }
  save.progress.feathers -= item.feathers;
  save.progress.purchasedCosmetics.push(id);
  return { ok: true, itemId: id, feathersLeft: save.progress.feathers };
}

/** Equips an unlocked cosmetic; returns whether the equip happened. */
export function equipCosmetic(
  save: SaveGame,
  category: CosmeticCategory,
  id: string,
): boolean {
  if (!isCosmeticUnlocked(save, category, id)) return false;
  save.progress.equipped[category] = id;
  return true;
}