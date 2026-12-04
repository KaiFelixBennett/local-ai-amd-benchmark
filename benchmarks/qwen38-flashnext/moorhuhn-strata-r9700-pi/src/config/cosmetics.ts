/** Cosmetics: crosshair shapes/colors, HUD skins, weapon finishes. No real-money purchases. */

export interface CrosshairDef {
  id: string;
  nameKey: string;
  shape: 'ring' | 'cross' | 'reticle' | 'feather' | 'scope' | 'dots' | 'trident';
  cost: number;
}

export interface CrosshairColorDef {
  id: string;
  nameKey: string;
  hex: string;
  /** alternate color used for the colour-blind friendly scheme */
  colorblindHex: string;
}

export interface HudSkinDef {
  id: string;
  nameKey: string;
  cost: number;
  style: 'classic' | 'minimal' | 'arcade';
}

export interface WeaponSkinDef {
  id: string;
  nameKey: string;
  cost: number;
  metal: string;
  wood: string;
  accent: string;
}

export const CROSSHAIRS: CrosshairDef[] = [
  { id: 'crosshair.ring', nameKey: 'crosshair.ring', shape: 'ring', cost: 0 },
  { id: 'crosshair.cross', nameKey: 'crosshair.cross', shape: 'cross', cost: 300 },
  { id: 'crosshair.reticle', nameKey: 'crosshair.reticle', shape: 'reticle', cost: 550 },
  { id: 'crosshair.feather', nameKey: 'crosshair.feather', shape: 'feather', cost: 800 },
  { id: 'crosshair.scope', nameKey: 'crosshair.scope', shape: 'scope', cost: 1200 },
  { id: 'crosshair.dots', nameKey: 'crosshair.dots', shape: 'dots', cost: 1600 },
  { id: 'crosshair.trident', nameKey: 'crosshair.trident', shape: 'trident', cost: 2200 },
];

export const CROSSHAIR_COLORS: CrosshairColorDef[] = [
  { id: 'bone', nameKey: 'color.bone', hex: '#f6efe2', colorblindHex: '#ffffff' },
  { id: 'ember', nameKey: 'color.ember', hex: '#ff8a5c', colorblindHex: '#ffb066' },
  { id: 'lichen', nameKey: 'color.lichen', hex: '#8ce88a', colorblindHex: '#f2e04a' },
  { id: 'sky', nameKey: 'color.sky', hex: '#6fd3e8', colorblindHex: '#5fc8ff' },
  { id: 'orchid', nameKey: 'color.orchid', hex: '#c49bff', colorblindHex: '#c49bff' },
  { id: 'gold', nameKey: 'color.gold', hex: '#ffd166', colorblindHex: '#ffe08a' },
  { id: 'ink', nameKey: 'color.ink', hex: '#23262e', colorblindHex: '#101318' },
];

export const HUD_SKINS: HudSkinDef[] = [
  { id: 'hud.classic', nameKey: 'hud.classic', cost: 0, style: 'classic' },
  { id: 'hud.minimal', nameKey: 'hud.minimal', cost: 400, style: 'minimal' },
  { id: 'hud.arcade', nameKey: 'hud.arcade', cost: 900, style: 'arcade' },
];

export const WEAPON_SKINS: WeaponSkinDef[] = [
  { id: 'weapon.moorland', nameKey: 'weapon.moorland', cost: 0, metal: '#6f7787', wood: '#8a6a44', accent: '#d8b04a' },
  { id: 'weapon.brass', nameKey: 'weapon.brass', cost: 500, metal: '#b08d4a', wood: '#5d4530', accent: '#ffe08a' },
  { id: 'weapon.storm', nameKey: 'weapon.storm', cost: 1000, metal: '#4f6b80', wood: '#33455f', accent: '#9fd8e8' },
  { id: 'weapon.moonlit', nameKey: 'weapon.moonlit', cost: 1800, metal: '#7f8fb8', wood: '#3b3350', accent: '#c8b4ff' },
];

export const COSMETICS = {
  crosshairs: CROSSHAIRS,
  colors: CROSSHAIR_COLORS,
  hudSkins: HUD_SKINS,
  weaponSkins: WEAPON_SKINS,
};

export function crosshairById(id: string): CrosshairDef {
  return CROSSHAIRS.find((c) => c.id === id) ?? CROSSHAIRS[0];
}

export function crosshairColorById(id: string): CrosshairColorDef {
  return CROSSHAIR_COLORS.find((c) => c.id === id) ?? CROSSHAIR_COLORS[0];
}

export function hudSkinById(id: string): HudSkinDef {
  return HUD_SKINS.find((h) => h.id === id) ?? HUD_SKINS[0];
}

export function weaponSkinById(id: string): WeaponSkinDef {
  return WEAPON_SKINS.find((w) => w.id === id) ?? WEAPON_SKINS[0];
}
