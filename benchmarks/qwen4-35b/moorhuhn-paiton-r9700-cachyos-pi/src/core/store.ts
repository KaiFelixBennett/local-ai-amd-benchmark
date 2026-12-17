/**
 * Central store: holds the loaded save game and exposes mutation helpers
 * that persist immediately. The UI and game scenes read from here.
 */

import { ACHIEVEMENTS } from "../config/achievements";
import { AchievementEngine, type AchState } from "../logic/achievements";
import type { ModeId } from "../config/modes";
import type { MapId } from "../config/maps";
import {
  loadSave,
  persistSave,
  SAVE_VERSION,
  xpIntoLevel,
  type SaveGame,
  type SettingsData,
} from "./save";
import { audio } from "./audio";
import { detectLang, type Lang } from "./i18n";

export class Store {
  save: SaveGame;
  lang: Lang;

  constructor() {
    this.save = loadSave();
    this.lang = this.resolveLang();
    this.applyAudioVolumes();
  }

  private resolveLang(): Lang {
    const pref = this.save.settings.language;
    if (pref === "de") return "de";
    if (pref === "en") return "en";
    return detectLang();
  }

  persist(): void {
    this.save.version = SAVE_VERSION;
    persistSave(this.save);
  }

  updateSettings(patch: Partial<SettingsData>): void {
    this.save.settings = { ...this.save.settings, ...patch };
    if (patch.language !== undefined) this.lang = this.resolveLang();
    this.applyAudioVolumes();
    this.persist();
  }

  applyAudioVolumes(): void {
    const s = this.save.settings;
    audio.setVolumes({
      master: s.masterVolume,
      music: s.musicVolume,
      sfx: s.sfxVolume,
      ambient: s.ambientVolume,
    });
  }

  isMapUnlocked(mapId: MapId, mapUnlockLevel: number): boolean {
    return (
      this.save.progress.unlockedMaps.includes(mapId) ||
      this.level() >= mapUnlockLevel
    );
  }

  isModeUnlocked(modeId: ModeId, modeUnlockLevel: number): boolean {
    return (
      this.save.progress.unlockedModes.includes(modeId) ||
      this.level() >= modeUnlockLevel
    );
  }

  level(): number {
    return this.xpIntoLevel().level;
  }

  xpIntoLevel(): { level: number; into: number; need: number } {
    return xpIntoLevel(this.save.progress.xp);
  }

  achState(): AchState {
    return this.save.progress.achievements;
  }

  achEngine(): AchievementEngine {
    return new AchievementEngine(ACHIEVEMENTS, this.save.progress.achievements);
  }
}

export const store = new Store();