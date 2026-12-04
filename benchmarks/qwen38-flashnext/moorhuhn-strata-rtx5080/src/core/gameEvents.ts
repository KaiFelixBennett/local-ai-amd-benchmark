import type { ModeId, MapId, RoundSummary } from '../types';
import type { Settings } from './settings';

/** Payload für Rundenende – ans UI. */
export interface RoundFinished {
  summary: RoundSummary;
  newBest: boolean;
  newDailyBest: boolean;
  xpEarned: number;
  coinsEarned: number;
  levelUp: boolean;
  newLevel: number;
  newUnlocks: string[]; // i18n-Keys der freigeschalteten Modi/Karten
  achievementsGained: string[]; // Achievement-IDs
  challengesGained: string[]; // Challenge-IDs
  dailyKey?: string;
}

export interface ToastPayload {
  icon: string;
  titleKey: string;
  bodyKey?: string;
  kind?: 'good' | 'bad' | 'info';
  n?: number;
}

/** Eventbus-Mappe zwischen GameScene, UI und Global-Systemen. */
export type GameEvents = {
  'round:finished': RoundFinished;
  'round:aborted': void;
  'round:start': { modeId: ModeId; mapId: MapId };
  'pause:changed': boolean;
  'pause:request': void;
  'settings:applied': Settings;
  'debug:toggle': void;
  'toast': ToastPayload;
  'achievement:unlocked': string;
}
