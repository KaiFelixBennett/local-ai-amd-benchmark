/**
 * Settings type + defaults + clamps.
 */
import { DEFAULT_SETTINGS } from './config';

export type Settings = typeof DEFAULT_SETTINGS;

export function clampSettings(input: unknown): Settings {
  const d = DEFAULT_SETTINGS;
  const src = (input ?? {}) as Record<string, unknown>;
  const num = (v: unknown, fallback: number, min: number, max: number): number => {
    const n = typeof v === 'number' && Number.isFinite(v) ? v : fallback;
    return Math.min(max, Math.max(min, n));
  };
  const str = (v: unknown, fallback: string): string => (typeof v === 'string' ? v : fallback);
  const bool = (v: unknown, fallback: boolean): boolean => (typeof v === 'boolean' ? v : fallback);

  const rawQuality = str(src['quality'], d.quality);
  const quality = (['low', 'medium', 'high'] as const).find((q) => q === rawQuality) ?? d.quality;

  const rawWeapon = str(src['weaponSkin'], d.weaponSkin);
  const rawCross = str(src['crosshairSkin'], d.crosshairSkin);
  const rawHud = str(src['hudSkin'], d.hudSkin);

  const keysRaw = (typeof src['keys'] === 'object' && src['keys'] !== null ? src['keys'] : {}) as Record<string, unknown>;

  const rawMode = str(src['defaultMode'], d.defaultMode);
  const defaultMode = (['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'] as const).find((m) => m === rawMode) ?? d.defaultMode;
  const rawMap = str(src['defaultMap'], d.defaultMap);
  const defaultMap = (['moor', 'cliffs', 'moon'] as const).find((m) => m === rawMap) ?? d.defaultMap;
  const muted = bool(src['muted'], d.muted);

  const rawLang = str(src['language'], d.language);
  const language = (['auto', 'de', 'en'] as const).find((l) => l === rawLang) ?? d.language;

  return {
    defaultMode,
    defaultMap,
    muted,
    masterVolume: num(src['masterVolume'], d.masterVolume, 0, 1),
    musicVolume: num(src['musicVolume'], d.musicVolume, 0, 1),
    sfxVolume: num(src['sfxVolume'], d.sfxVolume, 0, 1),
    ambienceVolume: num(src['ambienceVolume'], d.ambienceVolume, 0, 1),
    quality,
    screenShake: num(src['screenShake'], d.screenShake, 0, 1),
    particleDensity: num(src['particleDensity'], d.particleDensity, 0, 1),
    crosshairSize: num(src['crosshairSize'], d.crosshairSize, 0.5, 2),
    crosshairColor: str(src['crosshairColor'], d.crosshairColor),
    colorblind: bool(src['colorblind'], d.colorblind),
    highContrastHits: bool(src['highContrastHits'], d.highContrastHits),
    reducedMotion: bool(src['reducedMotion'], d.reducedMotion),
    reduceFlash: bool(src['reduceFlash'], d.reduceFlash),
    language,
    weaponSkin: rawWeapon,
    crosshairSkin: rawCross,
    hudSkin: rawHud,
    showFPS: bool(src['showFPS'], d.showFPS),
    keys: {
      reload: str(keysRaw['reload'], d.keys.reload),
      pause: str(keysRaw['pause'], d.keys.pause),
      endRound: str(keysRaw['endRound'], d.keys.endRound),
    },
  };
}

export function applyQualityToParticles(quality: string): number {
  if (quality === 'low') return 0.4;
  if (quality === 'medium') return 0.7;
  return 1;
}
