/**
 * Cosmetic HUD design constants derived from the equipped `hud` skin.
 * Pure styling only — no stat effects (see `HUD_DESIGNS` in cosmetics).
 */
export interface HudTheme {
  text: string;
  accent: string;
  muted: string;
  /** Global alpha applied to HUD rows of this design. */
  alpha: number;
}

export const HUD_THEMES: Readonly<Record<string, HudTheme>> = {
  classic: { text: '#e8d9b0', accent: '#ffd766', muted: '#8fa3bf', alpha: 1 },
  minimal: { text: '#cfd8e3', accent: '#9ad1a0', muted: '#7d8fa8', alpha: 0.75 },
  retro: { text: '#ff9d4d', accent: '#ffd766', muted: '#e8d9b0', alpha: 1 },
};

export function hudThemeFor(id: string): HudTheme {
  return HUD_THEMES[id] ?? HUD_THEMES.classic!;
}