/**
 * Game mode definitions. Each mode bundles duration, ammo rules, spawn rate,
 * combo behaviour, score multiplier, rank thresholds, unlock level and the
 * dramaturgical phase plan of a round.
 */

import type { ModeId, PhaseTag, Rank } from '../core/types';
import { COMBO, RANK_THRESHOLDS, WEAPON, type ComboPreset } from './balance';

export interface AmmoDef {
  magazineSize: number;
  /** null = unlimited reserve. */
  reserveAmmo: number | null;
  autoReload: boolean;
  reloadMs: number;
}

export interface PhasePlanEntry {
  phase: PhaseTag;
  /** End of the phase in ms from round start (null = until round end). */
  untilMs: number | null;
  /** Multiplier applied to the director's spawn interval. */
  spawnMul: number;
  /** Baseline intensity floor for this phase (0..1). */
  intensity: number;
  /** Guarantee a special event during this phase. */
  guaranteedEvent?: boolean;
  /** Play the finale event (Featherstorm) at the end. */
  finale?: boolean;
}

export interface ModeDef {
  id: ModeId;
  nameKey: string;
  descKey: string;
  iconKey: string;
  /** null = untimed (Zen). */
  durationMs: number | null;
  ammo: AmmoDef;
  spawnRateMul: number;
  combo: ComboPreset;
  scoreMul: number;
  rankThresholds: Record<Rank, number>;
  unlockLevel: number;
  phasePlan: PhasePlanEntry[];
  /** Event weights override; missing events use the default table. */
  eventWeights?: Partial<Record<string, number>>;
  endless?: {
    patienceMax: number;
    patienceMissCost: number;
    patienceHitGain: number;
    rampPerMinute: number;
    bossEveryMs: number;
  };
  daily?: boolean;
  /** Precision mode scores bonus points for accuracy at the end. */
  accuracyBonus?: boolean;
}

const CLASSIC_PLAN: PhasePlanEntry[] = [
  { phase: 'intro', untilMs: 15_000, spawnMul: 0.62, intensity: 0.14 },
  { phase: 'buildup', untilMs: 45_000, spawnMul: 1.0, intensity: 0.4 },
  { phase: 'midevent', untilMs: 62_000, spawnMul: 1.08, intensity: 0.55, guaranteedEvent: true },
  { phase: 'recovery', untilMs: 78_000, spawnMul: 0.82, intensity: 0.36 },
  { phase: 'intense', untilMs: 105_000, spawnMul: 1.35, intensity: 0.8 },
  { phase: 'finale', untilMs: null, spawnMul: 1.6, intensity: 1.0, finale: true },
];

const BLITZ_PLAN: PhasePlanEntry[] = [
  { phase: 'intro', untilMs: 8_000, spawnMul: 0.8, intensity: 0.3 },
  { phase: 'buildup', untilMs: 24_000, spawnMul: 1.25, intensity: 0.6 },
  { phase: 'midevent', untilMs: 36_000, spawnMul: 1.35, intensity: 0.75, guaranteedEvent: true },
  { phase: 'intense', untilMs: 50_000, spawnMul: 1.5, intensity: 0.9 },
  { phase: 'finale', untilMs: null, spawnMul: 1.7, intensity: 1.0, finale: true },
];

const PRECISION_PLAN: PhasePlanEntry[] = [
  { phase: 'intro', untilMs: 20_000, spawnMul: 0.7, intensity: 0.2 },
  { phase: 'buildup', untilMs: 55_000, spawnMul: 0.95, intensity: 0.42 },
  { phase: 'midevent', untilMs: 75_000, spawnMul: 1.0, intensity: 0.55, guaranteedEvent: true },
  { phase: 'intense', untilMs: 100_000, spawnMul: 1.15, intensity: 0.72 },
  { phase: 'finale', untilMs: null, spawnMul: 1.25, intensity: 0.85, finale: true },
];

const ZEN_PLAN: PhasePlanEntry[] = [
  { phase: 'intro', untilMs: 20_000, spawnMul: 0.55, intensity: 0.12 },
  { phase: 'buildup', untilMs: 60_000, spawnMul: 0.8, intensity: 0.3 },
  { phase: 'midevent', untilMs: 100_000, spawnMul: 0.9, intensity: 0.4, guaranteedEvent: true },
  { phase: 'recovery', untilMs: 150_000, spawnMul: 0.8, intensity: 0.3 },
  { phase: 'intense', untilMs: 210_000, spawnMul: 1.0, intensity: 0.55 },
  { phase: 'finale', untilMs: null, spawnMul: 1.1, intensity: 0.65, finale: true },
];

export const MODES: readonly ModeDef[] = [
  {
    id: 'classic',
    nameKey: 'modes.classic.name',
    descKey: 'modes.classic.desc',
    iconKey: 'modes.classic.icon',
    durationMs: 120_000,
    ammo: {
      magazineSize: WEAPON.magazineSize,
      reserveAmmo: null,
      autoReload: true,
      reloadMs: WEAPON.reloadMs,
    },
    spawnRateMul: 1,
    combo: COMBO.classic,
    scoreMul: 1,
    rankThresholds: RANK_THRESHOLDS.classic,
    unlockLevel: 1,
    phasePlan: CLASSIC_PLAN,
  },
  {
    id: 'blitz',
    nameKey: 'modes.blitz.name',
    descKey: 'modes.blitz.desc',
    iconKey: 'modes.blitz.icon',
    durationMs: 60_000,
    ammo: {
      magazineSize: WEAPON.magazineSize,
      reserveAmmo: null,
      autoReload: true,
      reloadMs: WEAPON.reloadMs * 0.8,
    },
    spawnRateMul: 1.55,
    combo: COMBO.blitz,
    scoreMul: 1.2,
    rankThresholds: RANK_THRESHOLDS.blitz,
    unlockLevel: 2,
    phasePlan: BLITZ_PLAN,
  },
  {
    id: 'precision',
    nameKey: 'modes.precision.name',
    descKey: 'modes.precision.desc',
    iconKey: 'modes.precision.icon',
    durationMs: 120_000,
    ammo: {
      magazineSize: WEAPON.magazineSize,
      reserveAmmo: WEAPON.precision.reserveAmmo,
      autoReload: false,
      reloadMs: WEAPON.precision.reloadMs,
    },
    spawnRateMul: 0.85,
    combo: COMBO.precision,
    scoreMul: 1.35,
    rankThresholds: RANK_THRESHOLDS.precision,
    unlockLevel: 4,
    phasePlan: PRECISION_PLAN,
    accuracyBonus: true,
  },
  {
    id: 'endless',
    nameKey: 'modes.endless.name',
    descKey: 'modes.endless.desc',
    iconKey: 'modes.endless.icon',
    durationMs: null,
    ammo: {
      magazineSize: WEAPON.magazineSize,
      reserveAmmo: null,
      autoReload: true,
      reloadMs: WEAPON.reloadMs,
    },
    spawnRateMul: 1.1,
    combo: COMBO.endless,
    scoreMul: 1,
    rankThresholds: RANK_THRESHOLDS.endless,
    unlockLevel: 5,
    phasePlan: CLASSIC_PLAN,
    endless: {
      patienceMax: 100,
      patienceMissCost: 12,
      patienceHitGain: 4,
      rampPerMinute: 0.18,
      bossEveryMs: 75_000,
    },
  },
  {
    id: 'daily',
    nameKey: 'modes.daily.name',
    descKey: 'modes.daily.desc',
    iconKey: 'modes.daily.icon',
    durationMs: 120_000,
    ammo: {
      magazineSize: WEAPON.magazineSize,
      reserveAmmo: null,
      autoReload: true,
      reloadMs: WEAPON.reloadMs,
    },
    spawnRateMul: 1,
    combo: COMBO.daily,
    scoreMul: 1.1,
    rankThresholds: RANK_THRESHOLDS.daily,
    unlockLevel: 1,
    phasePlan: CLASSIC_PLAN,
    daily: true,
  },
  {
    id: 'zen',
    nameKey: 'modes.zen.name',
    descKey: 'modes.zen.desc',
    iconKey: 'modes.zen.icon',
    durationMs: null,
    ammo: {
      magazineSize: WEAPON.magazineSize,
      reserveAmmo: null,
      autoReload: true,
      reloadMs: WEAPON.reloadMs,
    },
    spawnRateMul: 0.7,
    combo: COMBO.zen,
    scoreMul: 0.8,
    rankThresholds: RANK_THRESHOLDS.zen,
    unlockLevel: 2,
    phasePlan: ZEN_PLAN,
  },
];

const modeMap = new Map<ModeId, ModeDef>();
for (const m of MODES) modeMap.set(m.id, m);

export function getMode(id: ModeId): ModeDef {
  const def = modeMap.get(id);
  if (!def) throw new Error(`Unknown mode: ${id}`);
  return def;
}

/** Endless mode uses a repeating plan; the director ramps intensity over time. */
export function phaseAt(mode: ModeDef, elapsedMs: number): PhasePlanEntry {
  const plan = mode.phasePlan;
  for (const entry of plan) {
    if (entry.untilMs === null || elapsedMs < entry.untilMs) return entry;
  }
  return plan[plan.length - 1]!;
}