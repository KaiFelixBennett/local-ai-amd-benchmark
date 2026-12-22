import type { CosmeticType } from '../config/cosmetics';
import type { ModeId, PublicModeId } from '../config/modes';
import type { MapId } from '../config/maps';
import type { LanguageCode, SaveData, Settings } from '../core/types';

export type ScreenName =
  | 'menu'
  | 'mode'
  | 'map'
  | 'howto'
  | 'settings'
  | 'highscores'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'credits'
  | 'results'
  | 'pause'
  | 'tutorialDone';

export type UiSoundKind = 'click' | 'hover' | 'back' | 'start' | 'buy' | 'error' | 'toggle';
export type TranslationVars = Record<string, string | number>;
export type TranslateFn = (key: string, vars?: TranslationVars) => string;
export type KeyCaptureHandler = (event: KeyboardEvent) => void;

export interface UiTransient {
  shopTab: CosmeticType;
  highscoreFilter: 'all' | PublicModeId;
}

export interface ScreenActions {
  nav: {
    open(name: ScreenName): void;
    back(): void;
  };
  round: {
    selectMode(modeId: ModeId): void;
    selectMap(mapId: MapId): void;
    start(modeId: ModeId, mapId: MapId): void;
    startTutorial(): void;
    startDaily(): void;
  };
  settings: {
    patch(patch: Partial<Settings>): void;
    buy(cosmeticId: string): void;
    equip(cosmeticId: string): void;
    resetKeys(): void;
    setCapture(handler: KeyCaptureHandler | null): void;
    toggleFullscreen(): void;
  };
  results: {
    again(): void;
    changeMode(): void;
    toMenu(): void;
  };
  pause: {
    resume(): void;
    restart(): void;
    end(): void;
    settings(): void;
    menu(): void;
  };
  tutorialDone: {
    toMenu(): void;
  };
  ui: {
    playUi(kind: UiSoundKind): void;
    toast(textKey?: string, vars?: TranslationVars, text?: string, icon?: string, accent?: string): void;
  };
}

export interface ScreenApi {
  t: TranslateFn;
  language: LanguageCode;
  save: SaveData;
  level: number;
  settings: Settings;
  selectedMode: ModeId;
  selectedMap: MapId;
  todayKey: string;
  transient: UiTransient;
  actions: ScreenActions;
  rerender(): void;
}

export interface ScreenView {
  element: HTMLElement;
  cleanup?: () => void;
}
