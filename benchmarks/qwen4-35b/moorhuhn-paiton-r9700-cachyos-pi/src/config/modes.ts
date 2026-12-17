/**
 * Game mode definitions. Each mode tweaks duration, combo behavior, ammo,
 * scoring and event frequency on top of the classic dramaturgy.
 */

import type { AmmoConfig } from "../logic/ammo";
import { DEFAULT_AMMO, PRECISION_AMMO } from "../logic/ammo";
import type { ComboConfig } from "../logic/combo";
import { DEFAULT_COMBO } from "../logic/combo";
import type { SpawnPhase } from "../logic/spawn";
import { classicPhases } from "../logic/spawn";

export type ModeId = "classic" | "blitz" | "precision" | "endless" | "daily" | "zen";

export interface ModeDef {
  id: ModeId;
  nameKey: string;
  descKey: string;
  /** Round duration in seconds; 0 = endless. */
  duration: number;
  combo: ComboConfig;
  ammo: AmmoConfig;
  /** Multiplier applied to all scored points. */
  scoreMultiplier: number;
  /** Event frequency multiplier (0 = no random events). */
  eventRate: number;
  /** Bosses may appear. */
  bosses: boolean;
  /** Misses damage the combo (zen: almost not). */
  missPenaltyScale: number;
  /** Unlock level in the player progression (1 = always). */
  unlockLevel: number;
  /** Custom phases (undefined = classic dramaturgy). */
  phases?: SpawnPhase[];
  /** Calm ambience (zen). */
  calm: boolean;
}

function blitzPhases(): SpawnPhase[] {
  const base = classicPhases();
  return base.map((p) => ({
    ...p,
    from: Math.round(p.from / 2),
    to: p.to >= 999 ? 999 : Math.round(p.to / 2),
    spawnInterval: p.spawnInterval * 0.62,
    maxConcurrent: Math.min(p.maxConcurrent + 1, 8),
  }));
}

export const MODES: Record<ModeId, ModeDef> = {
  classic: {
    id: "classic",
    nameKey: "mode.classic.name",
    descKey: "mode.classic.desc",
    duration: 120,
    combo: DEFAULT_COMBO,
    ammo: DEFAULT_AMMO,
    scoreMultiplier: 1,
    eventRate: 1,
    bosses: true,
    missPenaltyScale: 1,
    unlockLevel: 1,
    calm: false,
  },
  blitz: {
    id: "blitz",
    nameKey: "mode.blitz.name",
    descKey: "mode.blitz.desc",
    duration: 60,
    combo: { ...DEFAULT_COMBO, windowSeconds: 2.0, stepsPerMultiplier: 3, maxMultiplier: 10 },
    ammo: { ...DEFAULT_AMMO, reloadSeconds: 0.8 },
    scoreMultiplier: 1.25,
    eventRate: 1.4,
    bosses: true,
    missPenaltyScale: 1,
    unlockLevel: 2,
    phases: blitzPhases(),
    calm: false,
  },
  precision: {
    id: "precision",
    nameKey: "mode.precision.name",
    descKey: "mode.precision.desc",
    duration: 120,
    combo: { ...DEFAULT_COMBO, windowSeconds: 4.5, stepsPerMultiplier: 4 },
    ammo: PRECISION_AMMO,
    scoreMultiplier: 1.5,
    eventRate: 0.7,
    bosses: false,
    missPenaltyScale: 1.5,
    unlockLevel: 3,
    calm: false,
  },
  endless: {
    id: "endless",
    nameKey: "mode.endless.name",
    descKey: "mode.endless.desc",
    duration: 0,
    combo: DEFAULT_COMBO,
    ammo: DEFAULT_AMMO,
    scoreMultiplier: 1,
    eventRate: 1.2,
    bosses: true,
    missPenaltyScale: 1,
    unlockLevel: 4,
    calm: false,
  },
  daily: {
    id: "daily",
    nameKey: "mode.daily.name",
    descKey: "mode.daily.desc",
    duration: 120,
    combo: DEFAULT_COMBO,
    ammo: DEFAULT_AMMO,
    scoreMultiplier: 1,
    eventRate: 1,
    bosses: true,
    missPenaltyScale: 1,
    unlockLevel: 1,
    calm: false,
  },
  zen: {
    id: "zen",
    nameKey: "mode.zen.name",
    descKey: "mode.zen.desc",
    duration: 180,
    combo: { ...DEFAULT_COMBO, windowSeconds: 6, missPenalty: 0, decayPerSecond: 0 },
    ammo: { ...DEFAULT_AMMO, autoReload: true },
    scoreMultiplier: 0.8,
    eventRate: 0.5,
    bosses: false,
    missPenaltyScale: 0,
    unlockLevel: 2,
    calm: true,
  },
};

export const MODE_ORDER: ModeId[] = [
  "classic",
  "blitz",
  "precision",
  "endless",
  "daily",
  "zen",
];

export function isModeUnlocked(modeId: ModeId, level: number): boolean {
  return level >= MODES[modeId].unlockLevel;
}