/**
 * Game mode definitions including the dramaturgical round phases.
 */
import type { ModeId, RoundPhaseId } from '../types';
import type { ComboConfig, ScoringConfig, WeaponConfig } from './balance';

export type EventSlot = 'mid' | 'boss' | 'finale';

export interface PhaseDef {
  id: RoundPhaseId;
  /** Start as fraction of the round duration (or seconds into a cycle for endless). */
  start: number;
  spawnRate: number;
  speed: number;
  /** Probability multiplier for special targets. */
  specials: number;
  musicIntensity: number;
  eventSlot?: EventSlot;
}

export const STANDARD_PHASES: readonly PhaseDef[] = [
  { id: 'calm', start: 0, spawnRate: 0.85, speed: 0.9, specials: 0.5, musicIntensity: 0.2 },
  { id: 'ramp', start: 0.15, spawnRate: 1, speed: 1, specials: 1, musicIntensity: 0.45 },
  {
    id: 'midEvent',
    start: 0.37,
    spawnRate: 1.1,
    speed: 1.05,
    specials: 1.1,
    musicIntensity: 0.65,
    eventSlot: 'mid',
  },
  { id: 'recovery', start: 0.54, spawnRate: 0.72, speed: 0.95, specials: 0.9, musicIntensity: 0.35 },
  {
    id: 'intense',
    start: 0.64,
    spawnRate: 1.35,
    speed: 1.12,
    specials: 1.3,
    musicIntensity: 0.8,
    eventSlot: 'boss',
  },
  {
    id: 'finale',
    start: 0.87,
    spawnRate: 1.75,
    speed: 1.2,
    specials: 1.6,
    musicIntensity: 1,
    eventSlot: 'finale',
  },
];

export interface TimeBankConfig {
  startSec: number;
  maxSec: number;
  hitSec: number;
  perfectSec: number;
  /** Time gained per hit is multiplied by this each cycle. */
  cycleDecay: number;
  cycleLengthSec: number;
  /** Additional difficulty per completed cycle. */
  difficultyPerCycle: number;
}

export interface ModeConfig {
  id: ModeId;
  unlockLevel: number;
  /** Round length in seconds; null = open ended (endless uses timeBank, zen has no timer). */
  durationSec: number | null;
  timeBank?: TimeBankConfig;
  phases: readonly PhaseDef[];
  spawnRateMul: number;
  speedMul: number;
  combo: Partial<ComboConfig>;
  weapon: Partial<WeaponConfig>;
  scoring: Partial<ScoringConfig>;
  adaptiveDifficulty: boolean;
  events: {
    midSlot: boolean;
    bossChance: number;
    finale: boolean;
    /** Random events in open-ended modes. */
    randomIntervalSec?: readonly [number, number];
  };
  /** Multiplier applied to trickster penalties (0 = harmless). */
  penaltyScale: number;
  /** Score a solid player reaches – basis for the rank. */
  parScore: number;
  rankAccuracyWeight: number;
  xpMultiplier: number;
  quillMultiplier: number;
  calmMusic: boolean;
  /** The map is chosen by the daily seed instead of the player. */
  fixedMapBySeed: boolean;
}

export const MODES: Record<ModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    unlockLevel: 1,
    durationSec: 120,
    phases: STANDARD_PHASES,
    spawnRateMul: 1,
    speedMul: 1,
    combo: {},
    weapon: {},
    scoring: {},
    adaptiveDifficulty: true,
    events: { midSlot: true, bossChance: 0.4, finale: true },
    penaltyScale: 1,
    parScore: 9000,
    rankAccuracyWeight: 0.3,
    xpMultiplier: 1,
    quillMultiplier: 1,
    calmMusic: false,
    fixedMapBySeed: false,
  },
  blitz: {
    id: 'blitz',
    unlockLevel: 2,
    durationSec: 60,
    phases: STANDARD_PHASES,
    spawnRateMul: 1.65,
    speedMul: 1.08,
    combo: {
      baseWindowSec: 1.25,
      minWindowSec: 0.7,
      windowShrinkPerHit: 0.03,
      hitsPerTier: 3,
      multiplierPerTier: 0.75,
      maxMultiplier: 9,
    },
    weapon: { reloadStartMs: 110, shellInsertMs: 95 },
    scoring: { finaleMultiplier: 1.4 },
    adaptiveDifficulty: true,
    events: { midSlot: true, bossChance: 0.2, finale: true },
    penaltyScale: 1,
    parScore: 7500,
    rankAccuracyWeight: 0.25,
    xpMultiplier: 1.1,
    quillMultiplier: 1,
    calmMusic: false,
    fixedMapBySeed: false,
  },
  precision: {
    id: 'precision',
    unlockLevel: 3,
    durationSec: 90,
    phases: STANDARD_PHASES,
    spawnRateMul: 0.8,
    speedMul: 0.95,
    combo: { missPenalty: 'reset', baseWindowSec: 3.2 },
    weapon: { autoReload: false, reserveAmmo: 36 },
    scoring: { perfectBonus: 1.25, precisionWeight: 0.6, flawlessBonusPerHit: 15 },
    adaptiveDifficulty: true,
    events: { midSlot: true, bossChance: 0.3, finale: true },
    penaltyScale: 1,
    parScore: 5200,
    rankAccuracyWeight: 0.55,
    xpMultiplier: 1.15,
    quillMultiplier: 1.1,
    calmMusic: false,
    fixedMapBySeed: false,
  },
  endless: {
    id: 'endless',
    unlockLevel: 4,
    durationSec: null,
    timeBank: {
      startSec: 40,
      maxSec: 60,
      hitSec: 0.75,
      perfectSec: 1.4,
      cycleDecay: 0.88,
      cycleLengthSec: 60,
      difficultyPerCycle: 0.07,
    },
    phases: [
      { id: 'calm', start: 0, spawnRate: 0.85, speed: 0.95, specials: 0.8, musicIntensity: 0.3 },
      { id: 'ramp', start: 15, spawnRate: 1.05, speed: 1, specials: 1, musicIntensity: 0.55 },
      { id: 'intense', start: 35, spawnRate: 1.35, speed: 1.1, specials: 1.3, musicIntensity: 0.85 },
      { id: 'recovery', start: 52, spawnRate: 0.7, speed: 0.95, specials: 1, musicIntensity: 0.4 },
    ],
    spawnRateMul: 1,
    speedMul: 1,
    combo: {},
    weapon: {},
    scoring: {},
    adaptiveDifficulty: true,
    events: { midSlot: false, bossChance: 0.45, finale: false, randomIntervalSec: [24, 38] },
    penaltyScale: 1,
    parScore: 12000,
    rankAccuracyWeight: 0.3,
    xpMultiplier: 1,
    quillMultiplier: 1,
    calmMusic: false,
    fixedMapBySeed: false,
  },
  daily: {
    id: 'daily',
    unlockLevel: 1,
    durationSec: 120,
    phases: STANDARD_PHASES,
    spawnRateMul: 1.05,
    speedMul: 1,
    combo: {},
    weapon: {},
    scoring: {},
    // Adaptive difficulty would make spawns depend on the player – disabled for fairness.
    adaptiveDifficulty: false,
    events: { midSlot: true, bossChance: 0.5, finale: true },
    penaltyScale: 1,
    parScore: 9500,
    rankAccuracyWeight: 0.3,
    xpMultiplier: 1.25,
    quillMultiplier: 1.5,
    calmMusic: false,
    fixedMapBySeed: true,
  },
  zen: {
    id: 'zen',
    unlockLevel: 1,
    durationSec: null,
    phases: [
      { id: 'calm', start: 0, spawnRate: 0.75, speed: 0.85, specials: 0.9, musicIntensity: 0.15 },
      { id: 'ramp', start: 40, spawnRate: 0.9, speed: 0.9, specials: 1, musicIntensity: 0.3 },
      { id: 'recovery', start: 80, spawnRate: 0.7, speed: 0.85, specials: 1, musicIntensity: 0.15 },
    ],
    spawnRateMul: 0.85,
    speedMul: 0.88,
    combo: { baseWindowSec: 5, minWindowSec: 3, missPenalty: 'subtract', missSubtract: 1 },
    weapon: { reloadStartMs: 120, shellInsertMs: 90 },
    scoring: {},
    adaptiveDifficulty: false,
    events: { midSlot: false, bossChance: 0, finale: false, randomIntervalSec: [45, 70] },
    penaltyScale: 0,
    parScore: 6000,
    rankAccuracyWeight: 0.3,
    xpMultiplier: 0.6,
    quillMultiplier: 0.6,
    calmMusic: true,
    fixedMapBySeed: false,
  },
};

export const MODE_IDS: readonly ModeId[] = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen'];
