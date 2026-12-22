import type { CrosshairColorId, HudThemeId, ReticleId, WeaponSkinId } from './constants';

export type CosmeticType = 'reticle' | 'hud' | 'weapon';

export interface CosmeticDef {
  id: string;
  type: CosmeticType;
  nameKey: string;
  descKey: string;
  cost: number;
  icon: string;
  preview: string;
}

export const COSMETICS: readonly CosmeticDef[] = [
  {
    id: 'reticle.cross',
    type: 'reticle',
    nameKey: 'cosmetic.reticle.cross',
    descKey: 'cosmetic.reticle.cross.desc',
    cost: 0,
    icon: '✛',
    preview: '#fff2cf',
  },
  {
    id: 'reticle.dot',
    type: 'reticle',
    nameKey: 'cosmetic.reticle.dot',
    descKey: 'cosmetic.reticle.dot.desc',
    cost: 70,
    icon: '•',
    preview: '#ffd166',
  },
  {
    id: 'reticle.ring',
    type: 'reticle',
    nameKey: 'cosmetic.reticle.ring',
    descKey: 'cosmetic.reticle.ring.desc',
    cost: 110,
    icon: '◎',
    preview: '#8ce6df',
  },
  {
    id: 'reticle.chevron',
    type: 'reticle',
    nameKey: 'cosmetic.reticle.chevron',
    descKey: 'cosmetic.reticle.chevron.desc',
    cost: 150,
    icon: '⌃',
    preview: '#ff9576',
  },
  {
    id: 'reticle.bloom',
    type: 'reticle',
    nameKey: 'cosmetic.reticle.bloom',
    descKey: 'cosmetic.reticle.bloom.desc',
    cost: 210,
    icon: '❋',
    preview: '#d3a5ff',
  },
  {
    id: 'hud.classic',
    type: 'hud',
    nameKey: 'cosmetic.hud.classic',
    descKey: 'cosmetic.hud.classic.desc',
    cost: 0,
    icon: '▤',
    preview: '#f3b950',
  },
  {
    id: 'hud.minimal',
    type: 'hud',
    nameKey: 'cosmetic.hud.minimal',
    descKey: 'cosmetic.hud.minimal.desc',
    cost: 120,
    icon: '▫',
    preview: '#d8eee8',
  },
  {
    id: 'hud.brass',
    type: 'hud',
    nameKey: 'cosmetic.hud.brass',
    descKey: 'cosmetic.hud.brass.desc',
    cost: 190,
    icon: '◈',
    preview: '#e08a3e',
  },
  {
    id: 'weapon.walnut',
    type: 'weapon',
    nameKey: 'cosmetic.weapon.walnut',
    descKey: 'cosmetic.weapon.walnut.desc',
    cost: 0,
    icon: '▰',
    preview: '#8f5a35',
  },
  {
    id: 'weapon.copper',
    type: 'weapon',
    nameKey: 'cosmetic.weapon.copper',
    descKey: 'cosmetic.weapon.copper.desc',
    cost: 130,
    icon: '▰',
    preview: '#cf7b45',
  },
  {
    id: 'weapon.moonsteel',
    type: 'weapon',
    nameKey: 'cosmetic.weapon.moonsteel',
    descKey: 'cosmetic.weapon.moonsteel.desc',
    cost: 180,
    icon: '▰',
    preview: '#7793d6',
  },
  {
    id: 'weapon.ember',
    type: 'weapon',
    nameKey: 'cosmetic.weapon.ember',
    descKey: 'cosmetic.weapon.ember.desc',
    cost: 240,
    icon: '▰',
    preview: '#e65636',
  },
];

export const COSMETIC_BY_ID: Record<string, CosmeticDef> = Object.fromEntries(
  COSMETICS.map((item) => [item.id, item]),
);

export const STARTER_COSMETICS: readonly string[] = ['reticle.cross', 'hud.classic', 'weapon.walnut'];

export const RETICLE_EQUIP_TO_UI: Record<ReticleId, string> = {
  cross: 'reticle.cross',
  dot: 'reticle.dot',
  ring: 'reticle.ring',
  chevron: 'reticle.chevron',
  bloom: 'reticle.bloom',
};

export const HUD_EQUIP_TO_UI: Record<HudThemeId, string> = {
  classic: 'hud.classic',
  minimal: 'hud.minimal',
  brass: 'hud.brass',
};

export const WEAPON_EQUIP_TO_UI: Record<WeaponSkinId, string> = {
  walnut: 'weapon.walnut',
  copper: 'weapon.copper',
  moonsteel: 'weapon.moonsteel',
  ember: 'weapon.ember',
};

export const COSMETIC_ID_TO_EQUIP = {
  reticle: {
    'reticle.cross': 'cross',
    'reticle.dot': 'dot',
    'reticle.ring': 'ring',
    'reticle.chevron': 'chevron',
    'reticle.bloom': 'bloom',
  } as Record<string, ReticleId>,
  hud: {
    'hud.classic': 'classic',
    'hud.minimal': 'minimal',
    'hud.brass': 'brass',
  } as Record<string, HudThemeId>,
  weapon: {
    'weapon.walnut': 'walnut',
    'weapon.copper': 'copper',
    'weapon.moonsteel': 'moonsteel',
    'weapon.ember': 'ember',
  } as Record<string, WeaponSkinId>,
} as const;

export const CROSSHAIR_COLOR_HEX: Record<CrosshairColorId, string> = {
  cream: '#fff3d4',
  amber: '#ffd166',
  coral: '#ff8066',
  cyan: '#72e6df',
  mint: '#a6f4ba',
};

export const CROSSHAIR_COLOR_OVERRIDE_CB: Record<CrosshairColorId, string> = {
  cream: '#ffffff',
  amber: '#ffe600',
  coral: '#ff9d00',
  cyan: '#39d5ff',
  mint: '#77f7ff',
};
