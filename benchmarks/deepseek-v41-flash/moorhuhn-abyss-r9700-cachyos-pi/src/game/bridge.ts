import type { AudioManager } from './audio/AudioManager';
import type { I18n } from '../core/i18n';
import type { Settings } from '../core/save';
import type { RunMetrics } from '../core/achievements';
import type { MapId, ModeId } from '../core/config';

export interface HudState {
  playing: boolean;
  paused: boolean;
  modeId: ModeId;
  mapId: MapId;
  timeLeft: number;
  duration: number;
  score: number;
  combo: number;
  multiplier: number;
  comboSeconds: number;
  comboProgress: number;
  ammo: number;
  magSize: number;
  reserve: number | null;
  weaponState: 'ready' | 'empty' | 'reloading';
  reloadProgress: number;
  phaseKey: string;
  eventId: string | null;
  boss: { kind: string; hp: number; maxHp: number; phase: number } | null;
  seed: number;
  tutorialStep: number;
  challengeProgress: Record<string, number>;
}

export interface RoundFinishedData {
  metrics: RunMetrics;
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  date: string;
}

export type BannerTone = 'event' | 'boss' | 'chain' | 'info';

export interface GameBridge {
  audio: AudioManager;
  i18n: I18n;
  settings: Settings;
  getSettings(): Settings;
  onHud(state: HudState): void;
  onBanner(title: string, subtitle: string, tone: BannerTone): void;
  onToast(text: string, tone?: 'info' | 'warn' | 'good'): void;
  onRoundFinished(data: RoundFinishedData): void;
  onShot(): void;
  onReload(state: 'start' | 'end'): void;
  onTutorial(step: number, total: number): void;
  onTutorialDone(): void;
  isTutorialDone(): boolean;
  markTutorialDone(): void;
  onAttractMap(mapId: MapId): void;
  onSceneReady(scene: unknown): void;
}
