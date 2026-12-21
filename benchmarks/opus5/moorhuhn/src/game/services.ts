/**
 * Services injected into the Phaser side by the App (no globals).
 */
import type { AudioEngine } from '../audio/AudioEngine';
import type { I18n } from '../i18n';
import type { InputManager } from '../input/InputManager';
import type { Profile, Settings } from '../save/schema';
import type { Emitter } from './core/emitter';
import type { RoundSummary } from './systems/summary';
import type { BossId, EventId, MapId, ModeId } from './types';

export interface BannerPayload {
  kind:
    | 'event'
    | 'boss'
    | 'combo'
    | 'chain'
    | 'secret'
    | 'hidden'
    | 'streak'
    | 'finale'
    | 'start'
    | 'penalty'
    | 'timeup';
  title: string;
  subtitle?: string;
  color?: string;
  eventId?: EventId;
  bossId?: BossId;
}

export interface GameUiEvents {
  loadingProgress: { fraction: number; label: string };
  bootComplete: Record<string, never>;
  mapReady: { map: MapId };
  roundStarted: { mode: ModeId; map: MapId; tutorial: boolean };
  roundEnded: { summary: RoundSummary; tutorial: boolean };
  pauseRequested: Record<string, never>;
  banner: BannerPayload;
  tutorialStep: { step: number; total: number; key: string; done: boolean };
  touchDetected: Record<string, never>;
  debugToggle: Record<string, never>;
}

export interface GameServices {
  audio: AudioEngine;
  i18n: I18n;
  input: InputManager;
  settings: () => Settings;
  profile: () => Profile;
  ui: Emitter<GameUiEvents>;
}
