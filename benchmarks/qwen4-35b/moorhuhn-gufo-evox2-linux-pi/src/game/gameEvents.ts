/** Typed events emitted by the GameScene toward the DOM UI layer. */
import type { EventConfig } from '../config/events';
import type { RoundStats, Settings, SpeciesId } from '../core/types';

export interface HudState {
  timeText: string;
  timeFrac: number;
  score: number;
  scoreDisplay: number;
  combo: number;
  comboMult: number;
  comboWindowFrac: number;
  mag: number;
  magSize: number;
  totalAmmo: number | undefined;
  weaponPhase: 'ready' | 'empty' | 'reloading';
  reloadFrac: number;
  phaseIndex: number;
  phaseNameKey: string;
  misses: number;
  missLimit: number | undefined;
  eventActive: { id: string; nameKey: string; remainFrac: number } | null;
  nextEvent: { nameKey: string; inMs: number } | null;
  chainArmed: string | null;
  perfectStreak: number;
  noMissStreak: number;
}

export interface BossHudState {
  nameKey: string;
  hp: number;
  maxHp: number;
  phase: number;
}

export interface DebugState {
  fps: number;
  targets: number;
  particles: number;
  phase: number;
  difficulty: number;
  difficultyReason: string;
  seed: number;
  pools: number;
  event: string | null;
}

export type GameUiEvents = {
  'hud:update': HudState;
  'hud:boss': BossHudState | null;
  'hud:banner': { text: string; sub?: string; color?: string; durationMs?: number } | null;
  toast: { text: string; kind: 'info' | 'good' | 'bad' | 'secret' };
  shot: { x: number; y: number; hit: boolean; perfect: boolean };
  'round:end': RoundEndPayload;
  'tutorial:step': { step: number; text: string } | null;
  debug: DebugState | null;
  levelup: { level: number };
  'pause:toggle': boolean;
};

export interface EventAnnounce {
  event: EventConfig;
}

export type SpeciesFilter = SpeciesId | 'all';

export interface RoundEndPayload {
  stats: RoundStats;
  reason: 'time' | 'ammo' | 'misses' | 'zen' | 'quit';
  newRecord: boolean;
  previousBest: number;
}

export type { Settings };
