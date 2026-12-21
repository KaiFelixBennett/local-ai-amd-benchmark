import type { App } from '../app/App';
import type { RoundSummary } from '../game/systems/summary';
import type { MapId, ModeId } from '../game/types';
import type { RoundOutcome } from '../progression/applyRound';
import type { UIManager } from './UIManager';

export type ScreenId =
  | 'title'
  | 'main'
  | 'modes'
  | 'maps'
  | 'daily'
  | 'howto'
  | 'settings'
  | 'highscores'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'credits'
  | 'results'
  | 'pause';

export interface ScreenParams {
  mode?: ModeId;
  map?: MapId;
  summary?: RoundSummary;
  outcome?: RoundOutcome;
  tab?: string;
  /** Opened as overlay on top of the pause menu. */
  overlay?: boolean;
}

export interface ScreenInstance {
  el: HTMLElement;
  dispose?: () => void;
  /** Return true when Escape was handled internally. */
  onEscape?: () => boolean;
}

export interface UiContext {
  app: App;
  ui: UIManager;
  t: (key: string, params?: Record<string, string | number>) => string;
  num: (n: number) => string;
  pct: (n: number) => string;
}

export type ScreenFactory = (ctx: UiContext, params: ScreenParams) => ScreenInstance;
