/**
 * GameContext — the single composition-root contract shared by scenes,
 * entities and the HTML/CSS UI layer. Everything the game needs at runtime
 * (save data, i18n, audio, event bus, actions) is reachable from here;
 * there are no uncontrolled globals.
 */

import type { EventBus } from '../core/eventbus';
import type { Lang, MapId, ModeId, PhaseTag } from '../core/types';
import type { I18n } from '../i18n';
import type { AudioManager, SfxName, SfxOptions } from '../audio/audio';
import type { ApplyRoundResult } from '../systems/progression';
import type { RoundSummary } from '../systems/round';
import type { SaveData, Settings } from '../systems/save';

/** All HTML views managed by the UIManager. */
export type ViewId =
  | 'title'
  | 'menu'
  | 'modes'
  | 'maps'
  | 'howto'
  | 'settings'
  | 'highscores'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'credits'
  | 'results'
  | 'pause'
  | 'hud';

/**
 * Typed internal events. `undefined` payloads mark fire-and-forget signals.
 * Declared as a type alias (not an interface) so it satisfies the
 * EventBus `Record<string, unknown>` constraint via implicit index signature.
 */
export type GameEvents = {
  'round:end': { summary: RoundSummary; apply: ApplyRoundResult };
  'event:announce': { nameKey: string; descKey: string };
  'toast': { message: string; icon?: string };
  'settings:changed': undefined;
  'language:changed': { lang: Lang };
  'tutorial:step': { step: number };
  'debug:toggle': undefined;
};

export type WeaponState = 'ready' | 'empty' | 'reloading';

/** Live HUD snapshot pushed by HuntScene every frame (throttled internally). */
export interface HudState {
  modeId: ModeId;
  mapId: MapId;
  modeName: string;
  mapName: string;
  phase: PhaseTag;
  /** null = untimed mode (Zen/Endless show no countdown). */
  timeLeftMs: number | null;
  /** Endless-mode patience 0..1, null otherwise. */
  patienceFrac: number | null;
  score: number;
  scoreDelta: number;
  comboCount: number;
  comboMultiplier: number;
  /** 0..1 remaining fraction of the combo window. */
  comboFrac: number;
  ammoInMag: number;
  magazineSize: number;
  reserveAmmo: number | null;
  weaponState: WeaponState;
  /** 0..1 reload progress. */
  reloadFrac: number;
  /** Localized name of the active round event, or null. */
  eventName: string | null;
  /** 0..1 remaining fraction of the active event. */
  eventFrac: number;
  bossName: string | null;
  bossHpFrac: number;
  bossArmorFrac: number;
  /** Localized challenge-progress ticker text, or null. */
  challengeText: string | null;
  /** Temporary score multiplier from props, 1 when inactive. */
  tempMultiplier: number;
}

/** Payload for the results screen. */
export interface ResultsData {
  summary: RoundSummary;
  apply: ApplyRoundResult;
  /** Humor line key of the best shot's target (null when no hits). */
  bestShotHumorKey: string | null;
  bestShotName: string | null;
}

/** Everything the UI can ask the game to do. */
export interface GameActions {
  startRound(modeId: ModeId, mapId: MapId): void;
  pauseRound(): void;
  resumeRound(): void;
  restartRound(): void;
  quitToMenu(): void;
  navigate(view: ViewId): void;
  setLanguage(lang: Lang): void;
  updateSettings(patch: Partial<Settings>): void;
  selectCosmetic(kind: 'crosshair' | 'hud' | 'weaponSkin', id: string): void;
  resetProgress(): void;
  toggleFullscreen(): void;
  markTutorialDone(): void;
}

export interface GameContext {
  i18n: I18n;
  /** Live in-memory save; call `persist()` after mutations. */
  data: SaveData;
  persist(): void;
  audio: AudioManager;
  bus: EventBus<GameEvents>;
  actions: GameActions;
  /** Live settings shortcut (= data.settings). */
  settings(): Settings;
  isDebug(): boolean;
  playSfx(name: SfxName, options?: SfxOptions): void;
}

export type { SfxName, SfxOptions };