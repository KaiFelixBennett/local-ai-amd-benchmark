import type { Game } from 'phaser';
import type { AudioManager } from '../core/audio';
import type { EventBus } from '../core/eventBus';
import type { GameEvents } from '../core/gameEvents';
import type { SaveManager } from '../core/save';
import type { UiManager } from '../ui/ui';

/** Geteilter App-Kontext für Szenen (verhindert zirkuläre Imports nach main.ts). */
export interface AppContext {
  save: SaveManager;
  audio: AudioManager;
  bus: EventBus<GameEvents>;
  ui: UiManager;
  game: Game;
  /** Übersetzungsfunktion (aus UiManager, sprachabhängig). */
  t: (key: string, params?: Record<string, string | number>) => string;
}

let app: AppContext | null = null;

export function setApp(ctx: AppContext): void {
  app = ctx;
}

export function getApp(): AppContext {
  if (!app) throw new Error('AppContext wurde noch nicht initialisiert');
  return app;
}

export const SCENE_GAME = 'Game';
