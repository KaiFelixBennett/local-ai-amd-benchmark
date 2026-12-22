import { EVENT_CONFIGS, type EventId } from '../../config/events';
import type { MapId } from '../../config/maps';
import { MAP_CONFIGS } from '../../config/maps';
import { MODE_CONFIGS, type ModeConfig } from '../../config/modes';
import { TARGET_CONFIGS, TARGET_IDS, type TargetTypeId } from '../../config/targets';
import type { DifficultyState } from '../../core/types';
import { SeededRng } from '../../core/rng';
import { clamp } from './scoring';

export type TargetWeightTable = Record<TargetTypeId, number>;

export function emptyWeightTable(): TargetWeightTable {
  return Object.fromEntries(TARGET_IDS.map((id) => [id, 0])) as unknown as TargetWeightTable;
}

const WEATHER_EVENTS: ReadonlySet<EventId> = new Set<EventId>(['thunderstorm', 'crosswind', 'rainFront']);

export function isStormWeatherEvent(eventId: EventId | null): boolean {
  return eventId !== null && WEATHER_EVENTS.has(eventId);
}

/**
 * Kombiniert Karten-Gewichte, Event-Overrides und Wetterregeln.
 * Sturmvögel sind ausschließlich während Wetterereignissen aktiv.
 */
export function effectiveWeights(mapId: MapId, eventId: EventId | null = null): TargetWeightTable {
  const weights = emptyWeightTable();
  const map = MAP_CONFIGS[mapId];
  for (const id of TARGET_IDS) {
    weights[id] = Math.max(0, map.targetWeights[id] ?? 0);
  }
  const stormAllowed = eventId !== null && isStormWeatherEvent(eventId);
  if (eventId && eventId !== 'boss') {
    const overrides = EVENT_OVERRIDE_WEIGHTS[eventId] ?? {};
    for (const [id, weight] of Object.entries(overrides)) {
      if (id in weights) weights[id as TargetTypeId] = weight ?? 0;
    }
  }
  if (mapId !== 'sturmklippen' || !stormAllowed) weights.sturmvogel = 0;
  if (stormAllowed && mapId === 'sturmklippen' && weights.sturmvogel <= 0) weights.sturmvogel = 10;
  if (!MAP_CONFIGS[mapId].targetWeights.schnellfeder) weights.schnellfeder = 0;
  if (!MAP_CONFIGS[mapId].targetWeights.taeuscher) weights.taeuscher = 0;
  if (!MAP_CONFIGS[mapId].targetWeights.kurvensegler) weights.kurvensegler = 0;
  if (!MAP_CONFIGS[mapId].targetWeights.panzerpelz) weights.panzerpelz = 0;
  if (!MAP_CONFIGS[mapId].targetWeights.nebelfluesterer) weights.nebelfluesterer = 0;
  return weights;
}


const EVENT_OVERRIDE_WEIGHTS: Record<EventId, Partial<Record<TargetTypeId, number>>> = Object.fromEntries(
  (Object.keys(EVENT_CONFIGS) as EventId[]).map((id) => [id, EVENT_CONFIGS[id].spawnOverride as Partial<Record<TargetTypeId, number>>]),
) as Record<EventId, Partial<Record<TargetTypeId, number>>>;

export function totalWeight(weights: TargetWeightTable): number {
  return TARGET_IDS.reduce((sum, id) => sum + weights[id], 0);
}

/**
 * Wählt eine Zielart gewichtet aus. Ein erhöhter specialChance-Wert bevorzugt
 * seltene und anspruchsvolle Arten, ohne sie zu garantiert zu machen.
 */
export function chooseTargetType(
  rng: SeededRng,
  weights: TargetWeightTable,
  specialChance = 0,
  minElapsedSec = 0,
): TargetTypeId {
  const available = TARGET_IDS.filter((id) => weights[id] > 0);
  if (available.length === 0) return 'moorflatterer';
  const pool =
    rng.chance(clamp(specialChance, 0, 1))
      ? available.filter((id) => isSpecialTarget(id))
      : available;
  const usePool = pool.length > 0 ? pool : available;
  return rng.weightedPick(usePool, (id) => {
    let weight = weights[id];
    if (TARGET_CONFIGS[id].minElapsed > minElapsedSec) weight *= 0.08;
    return weight;
  });
}

export function isSpecialTarget(id: TargetTypeId): boolean {
  return (
    id === 'goldschnabel' ||
    id === 'panzerpelz' ||
    id === 'taeuscher' ||
    id === 'kurvensegler' ||
    id === 'sturmvogel'
  );
}

export function isRareTarget(id: TargetTypeId): boolean {
  return id === 'goldschnabel';
}

export interface DelayInput {
  rng: SeededRng;
  mode: ModeConfig;
  difficulty: DifficultyState;
  phaseRate: number;
  eventRate: number;
  minElapsedSec?: number;
  bossActive?: boolean;
}

export function nextSpawnDelayMs(input: DelayInput): number {
  const { rng, mode, difficulty, phaseRate, eventRate, bossActive } = input;
  const base = rng.range(mode.spawnIntervalMinMs, mode.spawnIntervalMaxMs);
  const divisor = Math.max(0.3, mode.spawnRateBase * difficulty.spawnRateMult * phaseRate * eventRate);
  const delay = base / divisor;
  const bossFactor = bossActive ? 1.65 : 1;
  return Math.round(clamp(delay * bossFactor, 170, 3400));
}

export function maxActiveTargetsFor(mode: ModeConfig, difficulty: DifficultyState): number {
  return Math.max(3, mode.maxTargets + difficulty.maxTargetsBonus);
}

export function spawnRateForEvent(active: boolean): number {
  return active ? 1.22 : 1;
}

export function shouldSpawnBossInRound(modeId: string, elapsedMs: number, durationMs: number | null): boolean {
  const mode = MODE_CONFIGS[modeId as keyof typeof MODE_CONFIGS];
  if (!mode || !mode.bossEnabled) return false;
  if (durationMs === null) return Math.floor(elapsedMs / 75_000) >= 1;
  return elapsedMs >= durationMs * 0.655 && elapsedMs < durationMs * 0.86;
}

export function bossAttemptFraction(mode: ModeConfig): number {
  if (!mode.bossEnabled || mode.durationMs === null) return 0.62;
  return 0.575;
}

export function bossFightFraction(mode: ModeConfig): number {
  if (!mode.bossEnabled || mode.durationMs === null) return 0.68;
  return 0.78;
}
