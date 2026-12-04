import { PROGRESSION } from './config';

export interface CosmeticDef {
  id: string;
  nameKey: string;
  unlockLevel: number;
  /** css colour for crosshairs, phaser tint for skins */
  color: string;
  accent?: string;
}

export const CROSSHAIRS: CosmeticDef[] = [
  { id: 'verdant', nameKey: 'crosshair.verdant', unlockLevel: 1, color: '#b6f07a' },
  { id: 'ivory', nameKey: 'crosshair.ivory', unlockLevel: 1, color: '#f4ead2' },
  { id: 'classic', nameKey: 'crosshair.classic', unlockLevel: 1, color: '#e8c877' },
  { id: 'crimson', nameKey: 'crosshair.crimson', unlockLevel: 2, color: '#ff7a5e' },
  { id: 'azure', nameKey: 'crosshair.azure', unlockLevel: 3, color: '#7fd4ff' },
  { id: 'ember', nameKey: 'crosshair.ember', unlockLevel: 4, color: '#ffb14a' },
  { id: 'scope', nameKey: 'crosshair.scope', unlockLevel: 5, color: '#d9e7d2' },
  { id: 'feather', nameKey: 'crosshair.feather', unlockLevel: 6, color: '#e6b8ff' },
  { id: 'rainbow', nameKey: 'crosshair.rainbow', unlockLevel: 8, color: '#ff7ad9' },
];

export const HUD_THEMES: CosmeticDef[] = [
  { id: 'moss', nameKey: 'hudtheme.moss', unlockLevel: 1, color: '#c9d98a', accent: '#3c4a2c' },
  { id: 'amber', nameKey: 'hudtheme.amber', unlockLevel: 2, color: '#f0c06a', accent: '#4a3420' },
  { id: 'frost', nameKey: 'hudtheme.frost', unlockLevel: 4, color: '#a9e4f2', accent: '#223542' },
];

export const WEAPON_SKINS: CosmeticDef[] = [
  { id: 'hickory', nameKey: 'skin.hickory', unlockLevel: 1, color: '#8b5a2b', accent: '#d9b26a' },
  { id: 'blackpowder', nameKey: 'skin.blackpowder', unlockLevel: 2, color: '#3a3a42', accent: '#c8c8d0' },
  { id: 'bogiron', nameKey: 'skin.bogiron', unlockLevel: 4, color: '#4e5a4a', accent: '#9fb08a' },
  { id: 'gilded', nameKey: 'skin.gilded', unlockLevel: 6, color: '#c98f2e', accent: '#ffe2a0' },
];

export interface BadgeDef {
  id: string;
  nameKey: string;
  unlockLevel: number;
}

export const BADGES: BadgeDef[] = [
  { id: 'sharpshooter', nameKey: 'badge.sharpshooter', unlockLevel: 3 },
  { id: 'stormchaser', nameKey: 'badge.stormchaser', unlockLevel: 4 },
  { id: 'moonlit', nameKey: 'badge.moonlit', unlockLevel: 5 },
  { id: 'chainweaver', nameKey: 'badge.chainweaver', unlockLevel: 6 },
];

export function levelForXp(xp: number): number {
  let level = 1;
  for (let i = 0; i < PROGRESSION.levelThresholds.length; i++) {
    if (xp >= PROGRESSION.levelThresholds[i]!) level = i + 1;
  }
  return Math.min(level, PROGRESSION.levelThresholds.length);
}

export function xpForLevel(level: number): number {
  const index = Math.max(0, Math.min(PROGRESSION.levelThresholds.length - 1, level - 1));
  return PROGRESSION.levelThresholds[index] ?? 0;
}

export function nextLevelXp(level: number): number | null {
  const next = PROGRESSION.levelThresholds[level];
  return typeof next === 'number' ? next : null;
}

export function unlockedCosmetics(level: number): string[] {
  const ids: string[] = [];
  for (const item of [...CROSSHAIRS, ...HUD_THEMES, ...WEAPON_SKINS]) {
    if (level >= item.unlockLevel) ids.push(item.id);
  }
  for (const badge of BADGES) {
    if (level >= badge.unlockLevel) ids.push(badge.id);
  }
  return ids;
}
