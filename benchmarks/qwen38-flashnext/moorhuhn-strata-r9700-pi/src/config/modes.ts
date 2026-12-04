/** Game mode definitions — pure data, consumed by the round controller. */

import type { GameModeId } from '../core/types';

export interface GameModeDef {
  id: GameModeId;
  nameKey: string;
  blurbKey: string;
  /** 0 means "no hard limit" (endless / zen) */
  durationSec: number;
  timeLimit: 'fixed' | 'endless' | 'none';
  ammo: {
    magazine: number;
    /** when set, the round has a fixed total number of shots (no infinite reserve) */
    total: number | null;
    autoReload: boolean;
    manualReloadAllowed: boolean;
  };
  comboWindowSec: number;
  comboMaxMultiplier: number;
  spawnIntervalScale: number;
  maxActiveTargets: number;
  difficultyStart: number;
  scoreScale: number;
  missPenaltyScale: number;
  timeBonusPerSecond: number;
  eventsEnabled: boolean;
  eventWeightScale: number;
  miniBossEnabled: boolean;
  xpScale: number;
  unlockLevel: number;
  accentColor: string;
  icon: string;
}

export const MODES: Record<GameModeId, GameModeDef> = {
  classic: {
    id: 'classic',
    nameKey: 'mode.classic',
    blurbKey: 'mode.classic.blurb',
    durationSec: 120,
    timeLimit: 'fixed',
    ammo: { magazine: 6, total: null, autoReload: true, manualReloadAllowed: true },
    comboWindowSec: 3.2,
    comboMaxMultiplier: 6,
    spawnIntervalScale: 1,
    maxActiveTargets: 14,
    difficultyStart: 0.85,
    scoreScale: 1,
    missPenaltyScale: 1,
    timeBonusPerSecond: 6,
    eventsEnabled: true,
    eventWeightScale: 1,
    miniBossEnabled: true,
    xpScale: 1,
    unlockLevel: 1,
    accentColor: '#f3c14e',
    icon: '🦩',
  },
  blitz: {
    id: 'blitz',
    nameKey: 'mode.blitz',
    blurbKey: 'mode.blitz.blurb',
    durationSec: 60,
    timeLimit: 'fixed',
    ammo: { magazine: 6, total: null, autoReload: true, manualReloadAllowed: true },
    comboWindowSec: 1.5,
    comboMaxMultiplier: 8,
    spawnIntervalScale: 0.55,
    maxActiveTargets: 18,
    difficultyStart: 1.15,
    scoreScale: 1.25,
    missPenaltyScale: 1.2,
    timeBonusPerSecond: 9,
    eventsEnabled: true,
    eventWeightScale: 1.4,
    miniBossEnabled: false,
    xpScale: 1.1,
    unlockLevel: 1,
    accentColor: '#ff7a5c',
    icon: '⚡',
  },
  precision: {
    id: 'precision',
    nameKey: 'mode.precision',
    blurbKey: 'mode.precision.blurb',
    durationSec: 100,
    timeLimit: 'fixed',
    ammo: { magazine: 6, total: 30, autoReload: false, manualReloadAllowed: true },
    comboWindowSec: 3.6,
    comboMaxMultiplier: 6,
    spawnIntervalScale: 0.9,
    maxActiveTargets: 10,
    difficultyStart: 0.8,
    scoreScale: 1.35,
    missPenaltyScale: 1.6,
    timeBonusPerSecond: 4,
    eventsEnabled: true,
    eventWeightScale: 0.8,
    miniBossEnabled: true,
    xpScale: 1.2,
    unlockLevel: 2,
    accentColor: '#6fd3e8',
    icon: '🎯',
  },
  endless: {
    id: 'endless',
    nameKey: 'mode.endless',
    blurbKey: 'mode.endless.blurb',
    durationSec: 0,
    timeLimit: 'endless',
    ammo: { magazine: 6, total: null, autoReload: true, manualReloadAllowed: true },
    comboWindowSec: 2.6,
    comboMaxMultiplier: 7,
    spawnIntervalScale: 0.95,
    maxActiveTargets: 18,
    difficultyStart: 0.8,
    scoreScale: 1,
    missPenaltyScale: 1,
    timeBonusPerSecond: 0,
    eventsEnabled: true,
    eventWeightScale: 1.25,
    miniBossEnabled: true,
    xpScale: 1.15,
    unlockLevel: 4,
    accentColor: '#b78cff',
    icon: '♾️',
  },
  daily: {
    id: 'daily',
    nameKey: 'mode.daily',
    blurbKey: 'mode.daily.blurb',
    durationSec: 120,
    timeLimit: 'fixed',
    ammo: { magazine: 6, total: null, autoReload: true, manualReloadAllowed: true },
    comboWindowSec: 2.9,
    comboMaxMultiplier: 6,
    spawnIntervalScale: 0.95,
    maxActiveTargets: 15,
    difficultyStart: 1,
    scoreScale: 1.15,
    missPenaltyScale: 1.1,
    timeBonusPerSecond: 6,
    eventsEnabled: true,
    eventWeightScale: 1,
    miniBossEnabled: true,
    xpScale: 1.25,
    unlockLevel: 2,
    accentColor: '#8ce88a',
    icon: '📅',
    // daily rounds are seeded: same spawns for everybody, same day
  },
  zen: {
    id: 'zen',
    nameKey: 'mode.zen',
    blurbKey: 'mode.zen.blurb',
    durationSec: 0,
    timeLimit: 'none',
    ammo: { magazine: 6, total: null, autoReload: true, manualReloadAllowed: true },
    comboWindowSec: 5,
    comboMaxMultiplier: 4,
    spawnIntervalScale: 1.25,
    maxActiveTargets: 8,
    difficultyStart: 0.6,
    scoreScale: 0.75,
    missPenaltyScale: 0.3,
    timeBonusPerSecond: 0,
    eventsEnabled: true,
    eventWeightScale: 0.55,
    miniBossEnabled: false,
    xpScale: 0.6,
    unlockLevel: 1,
    accentColor: '#9fd8a0',
    icon: '🌿',
  },
};

export const MODE_IDS = Object.keys(MODES) as GameModeId[];

export function getModeDef(id: GameModeId): GameModeDef {
  return MODES[id];
}
