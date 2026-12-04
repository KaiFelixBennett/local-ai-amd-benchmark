import type { EventId, ModeId } from '../types';
import { BALANCE } from './balance';
import type { ComboConfig } from '../core/combo';
import type { WeaponConfig } from '../core/weapon';
import type { DifficultyConfig } from '../core/difficulty';
import type { SpawnIntervalConfig } from '../core/spawnRules';

export type RoundPhase = 'calm' | 'ramp' | 'midEvent' | 'recovery' | 'intense' | 'finale';

export interface PhaseDef {
  /** Anteil der Rundendauer (0..1); bei Endlos: Minuten-Marke/10 */
  atFrac: number;
  phase: RoundPhase;
  spawnMul: number;
  /** festes Event dieser Phase; 'auto' = Zufallsauswahl; undefined = keines */
  event?: EventId | 'auto';
}

export interface ModeDef {
  id: ModeId;
  durationMs: number; // <=0: zählt aufwärts (Endlos mit missBudget)
  missBudget?: number; // Endlos: erlaubte Fehlschüsse
  scoreUpCount?: boolean;
  spawn: SpawnIntervalConfig;
  combo: ComboConfig;
  weapon: WeaponConfig;
  difficulty: DifficultyConfig;
  rankThresholds: number[]; // C,B,A,S,SS,SSS
  phases: PhaseDef[];
  eventsEnabled: EventId[];
  eventEveryMs: number;
  bossAllowed: boolean;
  unlockLevel: number;
  zen?: boolean;
  timeScale?: number;
}

const CLASSIC_PHASES: PhaseDef[] = [
  { atFrac: 0, phase: 'calm', spawnMul: 0.7 },
  { atFrac: 0.18, phase: 'ramp', spawnMul: 1.1, event: 'auto' },
  { atFrac: 0.42, phase: 'midEvent', spawnMul: 1.15, event: 'auto' },
  { atFrac: 0.58, phase: 'recovery', spawnMul: 0.65 },
  { atFrac: 0.7, phase: 'intense', spawnMul: 1.5, event: 'auto' },
  { atFrac: 0.9, phase: 'finale', spawnMul: 2.1, event: 'auto' },
];

const ALL_EVENTS: EventId[] = [
  'fog',
  'wind',
  'storm',
  'goldswarm',
  'fullmoon',
  'reedburst',
  'balloons',
  'rainfront',
  'frogconcert',
  'timerift',
  'featherstorm',
];

export const MODE_DEFS: Record<ModeId, ModeDef> = {
  classic: {
    id: 'classic',
    durationMs: 120_000,
    spawn: { baseMs: 1300, minMs: 520, maxMs: 2400 },
    combo: BALANCE.combo.classic,
    weapon: { magSize: 6, reloadMs: 900, autoReload: true, reserveAmmo: Infinity },
    difficulty: BALANCE.difficulty.classic,
    rankThresholds: [2500, 5000, 8000, 12000, 17000, 23000],
    phases: CLASSIC_PHASES,
    eventsEnabled: ALL_EVENTS,
    eventEveryMs: 22_000,
    bossAllowed: true,
    unlockLevel: 1,
  },
  blitz: {
    id: 'blitz',
    durationMs: 60_000,
    spawn: { baseMs: 750, minMs: 320, maxMs: 1400 },
    combo: BALANCE.combo.blitz,
    weapon: { magSize: 6, reloadMs: 700, autoReload: true, reserveAmmo: Infinity },
    difficulty: { min: 0.9, max: 2.2, step: 0.15, adjustEveryMs: 4000 },
    rankThresholds: [1800, 3500, 5500, 8000, 11000, 15000],
    phases: [
      { atFrac: 0, phase: 'ramp', spawnMul: 1.1 },
      { atFrac: 0.3, phase: 'midEvent', spawnMul: 1.4, event: 'auto' },
      { atFrac: 0.55, phase: 'intense', spawnMul: 1.8, event: 'auto' },
      { atFrac: 0.8, phase: 'finale', spawnMul: 2.4, event: 'auto' },
    ],
    eventsEnabled: ['wind', 'storm', 'goldswarm', 'featherstorm', 'balloons'],
    eventEveryMs: 14_000,
    bossAllowed: false,
    unlockLevel: 2,
  },
  precision: {
    id: 'precision',
    durationMs: 120_000,
    spawn: { baseMs: 1500, minMs: 700, maxMs: 3000 },
    combo: { ...BALANCE.combo.classic, windowMs: 3200, growth: 0.7, maxMult: 10 },
    weapon: { magSize: 6, reloadMs: 1000, autoReload: false, reserveAmmo: 30 },
    difficulty: { min: 0.75, max: 1.6, step: 0.1, adjustEveryMs: 6000 },
    rankThresholds: [2500, 5000, 8000, 12000, 17000, 23000],
    phases: CLASSIC_PHASES.map((p) => ({ ...p, spawnMul: p.spawnMul * 0.8 })),
    eventsEnabled: ['fullmoon', 'fog', 'balloons', 'timerift', 'fireflynight'],
    eventEveryMs: 26_000,
    bossAllowed: true,
    unlockLevel: 3,
  },
  endless: {
    id: 'endless',
    durationMs: -1,
    missBudget: 12,
    scoreUpCount: true,
    spawn: { baseMs: 1250, minMs: 380, maxMs: 2200 },
    combo: BALANCE.combo.classic,
    weapon: { magSize: 6, reloadMs: 850, autoReload: true, reserveAmmo: Infinity },
    difficulty: BALANCE.difficulty.endless,
    rankThresholds: [4000, 8000, 13000, 19000, 27000, 36000],
    phases: [
      { atFrac: 0, phase: 'calm', spawnMul: 0.8 },
      { atFrac: 0.15, phase: 'ramp', spawnMul: 1.1, event: 'auto' },
      { atFrac: 0.35, phase: 'midEvent', spawnMul: 1.3, event: 'auto' },
      { atFrac: 0.5, phase: 'recovery', spawnMul: 0.8 },
      { atFrac: 0.65, phase: 'intense', spawnMul: 1.6, event: 'auto' },
      { atFrac: 0.85, phase: 'finale', spawnMul: 2.2, event: 'auto' },
      { atFrac: 1.5, phase: 'finale', spawnMul: 3, event: 'auto' },
    ],
    eventsEnabled: [...ALL_EVENTS, 'fireflynight'],
    eventEveryMs: 20_000,
    bossAllowed: true,
    unlockLevel: 4,
  },
  daily: {
    id: 'daily',
    durationMs: 120_000,
    spawn: { baseMs: 1250, minMs: 520, maxMs: 2300 },
    combo: BALANCE.combo.classic,
    weapon: { magSize: 6, reloadMs: 900, autoReload: true, reserveAmmo: Infinity },
    difficulty: { ...BALANCE.difficulty.classic, min: 0.85, max: 1.9 },
    rankThresholds: [2500, 5000, 8000, 12000, 17000, 23000],
    phases: CLASSIC_PHASES,
    eventsEnabled: ALL_EVENTS,
    eventEveryMs: 22_000,
    bossAllowed: true,
    unlockLevel: 3,
  },
  zen: {
    id: 'zen',
    durationMs: 240_000,
    spawn: { baseMs: 1700, minMs: 900, maxMs: 3200 },
    combo: BALANCE.combo.zen,
    weapon: { magSize: 8, reloadMs: 800, autoReload: true, reserveAmmo: Infinity },
    difficulty: { min: 0.6, max: 1.0, step: 0.06, adjustEveryMs: 8000 },
    rankThresholds: [1500, 3000, 5000, 7500, 10500, 14000],
    phases: [
      { atFrac: 0, phase: 'calm', spawnMul: 0.75 },
      { atFrac: 0.3, phase: 'ramp', spawnMul: 1, event: 'auto' },
      { atFrac: 0.6, phase: 'recovery', spawnMul: 0.7, event: 'auto' },
      { atFrac: 0.8, phase: 'ramp', spawnMul: 1.1 },
    ],
    eventsEnabled: ['fog', 'fullmoon', 'frogconcert', 'fireflynight', 'balloons', 'wind'],
    eventEveryMs: 34_000,
    bossAllowed: false,
    unlockLevel: 1,
    zen: true,
  },
  tutorial: {
    id: 'tutorial',
    durationMs: 100_000,
    spawn: { baseMs: 2000, minMs: 1200, maxMs: 3000 },
    combo: BALANCE.combo.zen,
    weapon: { magSize: 6, reloadMs: 900, autoReload: true, reserveAmmo: Infinity },
    difficulty: { min: 0.5, max: 0.5, step: 0, adjustEveryMs: 999_999 },
    rankThresholds: [0, 0, 0, 0, 0, 0],
    phases: [{ atFrac: 0, phase: 'calm', spawnMul: 1 }],
    eventsEnabled: [],
    eventEveryMs: 999_999,
    bossAllowed: false,
    unlockLevel: 1,
  },
};

/** Tutorial-Skript: Schritte mit Spawn-Anweisungen + Coach-Texten (i18n-Keys). */
export interface TutorialStep {
  id: string;
  textKey: string;
  /** spawn: Zieltyp und Menge; coach wartet auf Bedingung */
  spawn?: { type: 'flatterer' | 'goldbill' | 'armored' | 'corkscrew' | 'decoy' | 'cans'; count: number };
  wait: 'shot' | 'hit3' | 'hitGold' | 'armor2' | 'reload' | 'decoyHit' | 'cansHit' | 'done';
  durationMs: number;
}

export const TUTORIAL_STEPS: TutorialStep[] = [
  { id: 't1', textKey: 'tutorial.t1', spawn: { type: 'flatterer', count: 2 }, wait: 'shot', durationMs: 18000 },
  { id: 't2', textKey: 'tutorial.t2', spawn: { type: 'flatterer', count: 3 }, wait: 'hit3', durationMs: 20000 },
  { id: 't3', textKey: 'tutorial.t3', wait: 'reload', durationMs: 14000 },
  { id: 't4', textKey: 'tutorial.t4', spawn: { type: 'corkscrew', count: 2 }, wait: 'hit3', durationMs: 20000 },
  { id: 't5', textKey: 'tutorial.t5', spawn: { type: 'armored', count: 1 }, wait: 'armor2', durationMs: 22000 },
  { id: 't6', textKey: 'tutorial.t6', spawn: { type: 'goldbill', count: 1 }, wait: 'hitGold', durationMs: 16000 },
  { id: 't7', textKey: 'tutorial.t7', spawn: { type: 'decoy', count: 1 }, wait: 'decoyHit', durationMs: 16000 },
  { id: 't8', textKey: 'tutorial.t8', spawn: { type: 'cans', count: 1 }, wait: 'cansHit', durationMs: 14000 },
  { id: 't9', textKey: 'tutorial.t9', wait: 'done', durationMs: 10000 },
];
