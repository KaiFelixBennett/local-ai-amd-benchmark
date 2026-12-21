/**
 * Purely cosmetic unlockables – crosshairs, HUD themes, weapon skins and badges.
 * Earned with the in-game currency "Federkiele" (quills) or by level. No real money.
 */
import type { GunSkinId } from '../game/render/art/contracts';

export type CosmeticCategory = 'crosshair' | 'hud' | 'skin';

export type CrosshairStyle = 'classic' | 'dot' | 'bracket' | 'star' | 'feather' | 'ring' | 'diamond' | 'moon';
export type HudTheme = 'moorwood' | 'slate' | 'lantern' | 'parchment';

export interface CosmeticDef {
  id: string;
  category: CosmeticCategory;
  /** Required player level. */
  level: number;
  /** Price in quills (0 = free once the level is reached). */
  price: number;
}

const def = (category: CosmeticCategory, id: string, level: number, price: number): CosmeticDef => ({
  id,
  category,
  level,
  price,
});

export const CROSSHAIRS: readonly CrosshairStyle[] = [
  'classic',
  'dot',
  'bracket',
  'star',
  'feather',
  'ring',
  'diamond',
  'moon',
];
export const HUD_THEMES: readonly HudTheme[] = ['moorwood', 'slate', 'lantern', 'parchment'];
export const SKINS: readonly GunSkinId[] = ['oak', 'brass', 'moss', 'storm', 'moon', 'royal'];

export const COSMETICS: readonly CosmeticDef[] = [
  def('crosshair', 'classic', 1, 0),
  def('crosshair', 'dot', 1, 0),
  def('crosshair', 'bracket', 2, 40),
  def('crosshair', 'ring', 3, 60),
  def('crosshair', 'star', 4, 90),
  def('crosshair', 'diamond', 6, 120),
  def('crosshair', 'feather', 8, 160),
  def('crosshair', 'moon', 10, 220),
  def('hud', 'moorwood', 1, 0),
  def('hud', 'slate', 2, 50),
  def('hud', 'parchment', 4, 100),
  def('hud', 'lantern', 7, 180),
  def('skin', 'oak', 1, 0),
  def('skin', 'moss', 2, 60),
  def('skin', 'brass', 4, 120),
  def('skin', 'storm', 6, 180),
  def('skin', 'moon', 9, 260),
  def('skin', 'royal', 12, 400),
];

export const cosmeticKey = (category: CosmeticCategory, id: string): string => `${category}:${id}`;

export function findCosmetic(category: CosmeticCategory, id: string): CosmeticDef | undefined {
  return COSMETICS.find((c) => c.category === category && c.id === id);
}

export type PurchaseCheck = 'owned' | 'locked' | 'tooExpensive' | 'ok';

export function canPurchase(
  cosmetic: CosmeticDef,
  owned: readonly string[],
  level: number,
  quills: number,
): PurchaseCheck {
  if (owned.includes(cosmeticKey(cosmetic.category, cosmetic.id))) return 'owned';
  if (level < cosmetic.level) return 'locked';
  if (quills < cosmetic.price) return 'tooExpensive';
  return 'ok';
}

/** Crosshair colour presets (settings), chosen to stay visible on all maps. */
export const CROSSHAIR_COLORS: Record<string, number> = {
  white: 0xffffff,
  yellow: 0xffe14d,
  cyan: 0x4de8ff,
  magenta: 0xff5cf0,
  lime: 0xa6ff4d,
  orange: 0xff9a3c,
  red: 0xff4d4d,
};
