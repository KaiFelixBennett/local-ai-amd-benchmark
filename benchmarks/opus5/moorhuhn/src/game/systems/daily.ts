/**
 * Daily challenge: a reproducible seed derived from the local calendar date
 * plus deterministic modifiers and map selection.
 */
import { hashString, Rng } from '../core/rng';
import type { MapId } from '../types';
import { MAP_IDS } from '../config/maps';

export type DailyModifierId =
  'none' | 'goldRush' | 'foggy' | 'windy' | 'swarmDay' | 'ironclad' | 'sharpshooter';

export interface DailyModifier {
  id: DailyModifierId;
  spawnRateMul: number;
  speedMul: number;
  typeWeights: Partial<Record<string, number>>;
  baseWind: number;
  baseFog: number;
  perfectBonusMul: number;
}

export const DAILY_MODIFIERS: readonly DailyModifier[] = [
  { id: 'none', spawnRateMul: 1, speedMul: 1, typeWeights: {}, baseWind: 0, baseFog: 0, perfectBonusMul: 1 },
  {
    id: 'goldRush',
    spawnRateMul: 1,
    speedMul: 1.05,
    typeWeights: { goldschnabel: 3, taeuscher: 2 },
    baseWind: 0,
    baseFog: 0,
    perfectBonusMul: 1,
  },
  {
    id: 'foggy',
    spawnRateMul: 1,
    speedMul: 0.95,
    typeWeights: { nebelfluesterer: 3 },
    baseWind: 0,
    baseFog: 0.25,
    perfectBonusMul: 1,
  },
  {
    id: 'windy',
    spawnRateMul: 1,
    speedMul: 1.05,
    typeWeights: { kurvensegler: 2, sturmvogel: 1 },
    baseWind: 80,
    baseFog: 0,
    perfectBonusMul: 1,
  },
  {
    id: 'swarmDay',
    spawnRateMul: 1.05,
    speedMul: 1,
    typeWeights: { schwarmvogel: 3 },
    baseWind: 0,
    baseFog: 0,
    perfectBonusMul: 1,
  },
  {
    id: 'ironclad',
    spawnRateMul: 0.95,
    speedMul: 1,
    typeWeights: { panzerpelz: 3.5 },
    baseWind: 0,
    baseFog: 0,
    perfectBonusMul: 1,
  },
  {
    id: 'sharpshooter',
    spawnRateMul: 0.9,
    speedMul: 1.1,
    typeWeights: { schnellfeder: 2.5 },
    baseWind: 0,
    baseFog: 0,
    perfectBonusMul: 1.6,
  },
];

export interface DailySetup {
  dateKey: string;
  seed: number;
  map: MapId;
  modifier: DailyModifier;
}

/** YYYY-MM-DD in the player's local time zone. */
export function localDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = (date.getMonth() + 1).toString().padStart(2, '0');
  const d = date.getDate().toString().padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function dailySeed(dateKey: string): number {
  return hashString(`featherstorm-daily:${dateKey}`);
}

export function dailySetup(date: Date): DailySetup {
  const dateKey = localDateKey(date);
  const seed = dailySeed(dateKey);
  const rng = new Rng(seed).fork('setup');
  const map = rng.pick(MAP_IDS);
  const modifier = rng.pick(DAILY_MODIFIERS);
  return { dateKey, seed, map, modifier };
}

export function modifierById(id: DailyModifierId): DailyModifier {
  return DAILY_MODIFIERS.find((m) => m.id === id) ?? DAILY_MODIFIERS[0]!;
}
