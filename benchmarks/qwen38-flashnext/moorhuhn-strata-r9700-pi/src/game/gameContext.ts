/** Shared runtime services plus the "what are we playing right now" session. */

import type Phaser from 'phaser';
import type { GameModeId, MapId, QualityTier } from '../core/types';
import type { SaveStore } from '../save/storage';
import type { I18n } from '../i18n';
import type { AudioDirector } from '../audio/AudioDirector';
import type { SettingsSave } from '../save/schema';
import type { RoundOutcome, HudSnapshot } from './round/RoundController';
import { dailySeedFromDate, dailyKeyFromDate } from '../core/rng';

export interface GameContext {
  save: SaveStore;
  i18n: I18n;
  audio: AudioDirector;
  settings: SettingsSave;
  session: SessionState;
  ui: UiBridge;
}

export interface SessionState {
  mode: GameModeId;
  map: MapId;
  seed: number;
  seedLabel: string;
  daily: boolean;
}

export interface RoundLaunchOptions {
  mode: GameModeId;
  map: MapId;
  daily?: boolean;
  seed?: number;
}

/** what the DOM layer offers the game (HUD, banners, results) */
export interface UiBridge {
  hud(snapshot: HudSnapshot): void;
  lastHud(): HudSnapshot;
  announce(titleKey: string, subKey: string | null, accent: string, icon: string, ms?: number): void;
  narration(textKey: string, params?: Record<string, string | number>): void;
  paused(isPaused: boolean): void;
  roundEnded(outcome: RoundOutcome): void;
}

export function makeSession(
  opts: RoundLaunchOptions,
  save: SaveStore,
  now: Date = new Date(),
): SessionState {
  if (opts.daily) {
    const seed = opts.seed ?? dailySeedFromDate(now);
    return { mode: opts.mode, map: opts.map, seed, seedLabel: dailyKeyFromDate(now), daily: true };
  }
  const seed = opts.seed ?? (Math.floor(Math.abs(save.state.stats.roundsPlayed + Date.now() / 1000) * 7919) % 2147483647);
  return { mode: opts.mode, map: opts.map, seed, seedLabel: seed.toString(36).toUpperCase(), daily: false };
}

export function qualityFor(settings: SettingsSave): QualityTier {
  return settings.quality;
}

export type PhaserSceneName = 'boot' | 'attract' | 'round';

export function sceneTexturesExist(scene: Phaser.Scene, keys: string[]): boolean {
  return keys.every((key) => scene.textures.exists(key));
}
