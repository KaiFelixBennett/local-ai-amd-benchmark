/** Shared application context used by UI screens and the App orchestrator. */
import type { Language, MapId, ModeId } from '../core/types';
import type { AudioManager } from '../audio/manager';
import type { SaveManager } from '../save/storage';
import type { TranslateFn } from '../i18n/strings';
import type { UIManager } from '../ui/UIManager';
import type { LevelInfo } from '../config/progression';

export interface AppContext {
  t: TranslateFn;
  lang: Language;
  save: SaveManager;
  audio: AudioManager;
  ui: UIManager;

  /** navigation */
  go: (screen: string, params?: Record<string, unknown>) => void;
  rerenderCurrent: () => void;
  currentScreen: () => string;

  /** round flow */
  startRound: (mode: ModeId, mapId: MapId, tutorial?: boolean) => void;
  restartRound: () => void;
  quitToMenu: () => void;
  inGame: () => boolean;

  /** settings */
  setLanguage: (lang: Language) => void;
  applySettings: () => void;
  toggleFullscreen: () => void;
  isFullscreen: () => boolean;

  /** progression helpers */
  levelInfo: () => LevelInfo;
  isModeUnlocked: (mode: ModeId) => boolean;
  isMapUnlocked: (map: MapId) => boolean;

  /** audio unlock hook (first gesture) */
  unlockAudio: () => void;
}
