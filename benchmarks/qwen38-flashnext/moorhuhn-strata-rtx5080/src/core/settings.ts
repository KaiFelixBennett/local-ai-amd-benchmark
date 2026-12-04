import type { Lang, QualityTier } from '../types';

export interface KeyBinds {
  reload: string[];
  pause: string[];
  debug: string[];
}

export interface Settings {
  master: number; // 0..1
  music: number;
  sfx: number;
  ambient: number;
  quality: QualityTier;
  shake: number; // 0..1 Screenshake-Stärke
  particles: number; // 0..1 Partikeldichte
  crosshairSize: number; // 0.7..1.6
  crosshairColor: string; // hex
  colorblind: boolean; // Rot-Grün-Unterstützung
  highContrastHit: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  lang: Lang;
  keybinds: KeyBinds;
}

export function defaultSettings(): Settings {
  return {
    master: 0.8,
    music: 0.7,
    sfx: 0.9,
    ambient: 0.6,
    quality: 'high',
    shake: 0.7,
    particles: 0.8,
    crosshairSize: 1,
    crosshairColor: '#ff5a3c',
    colorblind: false,
    highContrastHit: false,
    reducedMotion: false,
    reducedFlashes: false,
    lang: 'de',
    keybinds: { reload: ['r', 'KeyR'], pause: ['Escape'], debug: ['F3'] },
  };
}

function num(v: unknown, fallback: number, lo: number, hi: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback;
}
function bool(v: unknown, fallback: boolean): boolean {
  return typeof v === 'boolean' ? v : fallback;
}

/** Clampt & normalisiert rohe Nutzereinstellungen gegen Defaults. */
export function normalizeSettings(raw: unknown): Settings {
  const d = defaultSettings();
  if (typeof raw !== 'object' || raw === null) return d;
  const r = raw as Record<string, unknown>;
  return {
    master: num(r.master, d.master, 0, 1),
    music: num(r.music, d.music, 0, 1),
    sfx: num(r.sfx, d.sfx, 0, 1),
    ambient: num(r.ambient, d.ambient, 0, 1),
    quality: r.quality === 'low' || r.quality === 'medium' ? r.quality : 'high',
    shake: num(r.shake, d.shake, 0, 1),
    particles: num(r.particles, d.particles, 0, 1),
    crosshairSize: num(r.crosshairSize, d.crosshairSize, 0.7, 1.6),
    crosshairColor:
      typeof r.crosshairColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(r.crosshairColor)
        ? r.crosshairColor
        : d.crosshairColor,
    colorblind: bool(r.colorblind, d.colorblind),
    highContrastHit: bool(r.highContrastHit, d.highContrastHit),
    reducedMotion: bool(r.reducedMotion, d.reducedMotion),
    reducedFlashes: bool(r.reducedFlashes, d.reducedFlashes),
    lang: r.lang === 'en' ? 'en' : 'de',
    keybinds: {
      reload: Array.isArray((r.keybinds as KeyBinds | undefined)?.reload)
        ? ((r.keybinds as KeyBinds).reload.filter((k) => typeof k === 'string') as string[])
        : d.keybinds.reload,
      pause: Array.isArray((r.keybinds as KeyBinds | undefined)?.pause)
        ? ((r.keybinds as KeyBinds).pause.filter((k) => typeof k === 'string') as string[])
        : d.keybinds.pause,
      debug: Array.isArray((r.keybinds as KeyBinds | undefined)?.debug)
        ? ((r.keybinds as KeyBinds).debug.filter((k) => typeof k === 'string') as string[])
        : d.keybinds.debug,
    },
  };
}
