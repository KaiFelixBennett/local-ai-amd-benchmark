export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 720;
export const GAME_RATIO = GAME_WIDTH / GAME_HEIGHT;

export const STORAGE_KEY = 'moorland-mayhem-save-v1';
export const CURRENT_SAVE_VERSION = 3;

export const TUTORIAL_HITS_STEP_1 = 3;
export const TUTORIAL_HITS_STEP_2 = 6;

export const MAX_ACTIVE_PARTICLES_QUALITY: Record<QualityLevel, number> = {
  low: 130,
  medium: 260,
  high: 420,
};

export type QualityLevel = 'low' | 'medium' | 'high';

export const QUALITY_LEVELS: readonly QualityLevel[] = ['low', 'medium', 'high'] as const;

export const HUD_THEME_IDS = ['classic', 'minimal', 'brass'] as const;
export type HudThemeId = (typeof HUD_THEME_IDS)[number];

export const RETICLE_IDS = ['cross', 'dot', 'ring', 'chevron', 'bloom'] as const;
export type ReticleId = (typeof RETICLE_IDS)[number];

export const WEAPON_SKIN_IDS = ['walnut', 'copper', 'moonsteel', 'ember'] as const;
export type WeaponSkinId = (typeof WEAPON_SKIN_IDS)[number];

export const CROSSHAIR_COLORS = ['cream', 'amber', 'coral', 'cyan', 'mint'] as const;
export type CrosshairColorId = (typeof CROSSHAIR_COLORS)[number];
