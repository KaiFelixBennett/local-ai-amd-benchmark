/** Game mode definitions. */
import type { ModeId } from '../core/types';

export interface ModeConfig {
  id: ModeId;
  nameKey: string;
  descKey: string;
  icon: string;
  /** unlock level (0 = available from the start) */
  unlockLevel: number;
  /** dynamic difficulty director active? */
  directorEnabled: boolean;
  /** automatic reload when the magazine is empty */
  autoReload: boolean;
  /** total ammo pool for the whole round (undefined = unlimited mags) */
  totalAmmo?: number;
  /** combo window scale multiplier */
  comboWindowScale: number;
  /** spawn rate multiplier */
  spawnRateScale: number;
  /** score multiplier */
  scoreScale: number;
  /** misses end the round after this many (endless); undefined = none */
  missLimit?: number;
  /** calm mode: reduced penalties, no rush */
  zen?: boolean;
  /** deterministic daily run */
  daily?: boolean;
  /** show elapsed instead of remaining time */
  countUp?: boolean;
  /** round phase plan in ms boundaries [intro, build, event, breather, climax, finale] */
  phasePlan: number[];
  accentColor: string;
}

export const MODES: Record<ModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    nameKey: 'mode.classic.name',
    descKey: 'mode.classic.desc',
    icon: '🪶',
    unlockLevel: 0,
    directorEnabled: true,
    autoReload: true,
    comboWindowScale: 1,
    spawnRateScale: 1,
    scoreScale: 1,
    phasePlan: [14_000, 26_000, 42_000, 56_000, 96_000, 120_000],
    accentColor: '#f2a541',
  },
  blitz: {
    id: 'blitz',
    nameKey: 'mode.blitz.name',
    descKey: 'mode.blitz.desc',
    icon: '⚡',
    unlockLevel: 2,
    directorEnabled: true,
    autoReload: true,
    comboWindowScale: 0.55,
    spawnRateScale: 1.65,
    scoreScale: 1.25,
    phasePlan: [8_000, 14_000, 24_000, 32_000, 50_000, 60_000],
    accentColor: '#ffe156',
  },
  precision: {
    id: 'precision',
    nameKey: 'mode.precision.name',
    descKey: 'mode.precision.desc',
    icon: '🎯',
    unlockLevel: 5,
    directorEnabled: true,
    autoReload: false,
    totalAmmo: 48,
    comboWindowScale: 1.25,
    spawnRateScale: 0.85,
    scoreScale: 1.5,
    phasePlan: [12_000, 22_000, 34_000, 44_000, 65_000, 75_000],
    accentColor: '#7fd1ae',
  },
  endless: {
    id: 'endless',
    nameKey: 'mode.endless.name',
    descKey: 'mode.endless.desc',
    icon: '♾️',
    unlockLevel: 9,
    directorEnabled: true,
    autoReload: true,
    comboWindowScale: 1,
    spawnRateScale: 1,
    scoreScale: 1,
    missLimit: 40,
    phasePlan: [12_000, 20_000, 34_000, 46_000, 70_000, 90_000],
    accentColor: '#c58fe8',
  },
  daily: {
    id: 'daily',
    nameKey: 'mode.daily.name',
    descKey: 'mode.daily.desc',
    icon: '📅',
    unlockLevel: 0,
    directorEnabled: false,
    autoReload: true,
    comboWindowScale: 1,
    spawnRateScale: 1,
    scoreScale: 1,
    daily: true,
    phasePlan: [14_000, 26_000, 42_000, 56_000, 96_000, 120_000],
    accentColor: '#6fb7e8',
  },
  zen: {
    id: 'zen',
    nameKey: 'mode.zen.name',
    descKey: 'mode.zen.desc',
    icon: '🍃',
    unlockLevel: 0,
    directorEnabled: false,
    autoReload: true,
    comboWindowScale: 2,
    spawnRateScale: 0.7,
    scoreScale: 0.8,
    zen: true,
    countUp: true,
    phasePlan: [30_000, 60_000, 90_000, 120_000, 150_000, 180_000],
    accentColor: '#9ad1a0',
  },
};

export const MODE_LIST: ModeConfig[] = Object.values(MODES);
