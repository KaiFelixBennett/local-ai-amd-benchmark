import { TARGET_DEFS, getTargetDef } from './config';
import { pickWeighted } from './rng';
import type { MapId, TargetType } from './types';

export type PhaseId = 0 | 1 | 2 | 3 | 4; // calm, accel, event, recovery, final

export interface SpawnContext {
  phase: PhaseId;
  elapsedSec: number;
  mapId: MapId;
  isStormActive: boolean;
  isWindActive: boolean;
  isGoldenActive: boolean;
  currentEventId: string | null;
}

const STORM_WIND_EVENTS = new Set(['storm', 'wind_gust', 'rain', 'wind']);
const GOLDEN_EVENTS = new Set(['golden_swarm']);

/** Returns true if a target type is allowed to spawn in this context. */
export function isTargetAllowed(
  type: TargetType,
  ctx: SpawnContext,
  exclusiveTypes: TargetType[],
): boolean {
  const def = getTargetDef(type);
  if (ctx.elapsedSec < def.minElapsedSec) return false;
  if (def.requiresEvent === 'wind') {
    if (!ctx.isWindActive && !ctx.isStormActive && !STORM_WIND_EVENTS.has(ctx.currentEventId ?? '')) {
      return false;
    }
  }
  if (def.requiresEvent === 'storm') {
    if (!ctx.isStormActive && ctx.currentEventId !== 'storm') return false;
  }
  if (def.requiresEvent === 'golden') {
    if (!ctx.isGoldenActive && !GOLDEN_EVENTS.has(ctx.currentEventId ?? '')) {
      return false;
    }
  }
  // Map exclusives: sturmvogel is tied to Sturmklippen, but can also appear
  // during wind events on other maps (we let the wind check handle that).
  if (type === 'sturmvogel' && !exclusiveTypes.includes(type) && !ctx.isWindActive) {
    // Allow via wind event only – above check already handled, so fine
  }
  return true;
}

export function canSpawnType(
  type: TargetType,
  ctx: SpawnContext,
  exclusiveTypes: TargetType[],
): boolean {
  return isTargetAllowed(type, ctx, exclusiveTypes);
}

export function selectTargetType(
  rng: () => number,
  ctx: SpawnContext,
  exclusiveTypes: TargetType[],
  allowSwarm: boolean,
): TargetType | null {
  const entries: Array<{ value: TargetType; weight: number }> = [];
  for (const def of TARGET_DEFS) {
    if (!allowSwarm && def.isFormation) continue;
    if (!canSpawnType(def.id, ctx, exclusiveTypes)) continue;
    const w = def.phaseWeights[ctx.phase] ?? 0;
    if (w <= 0) continue;
    entries.push({ value: def.id, weight: w });
  }
  return pickWeighted(rng, entries);
}

export function phaseFromRatio(ratio: number): PhaseId {
  if (ratio < 0.25) return 0;
  if (ratio < 0.5) return 1;
  if (ratio < 0.75) return 2;
  if (ratio < 0.85) return 3;
  return 4;
}

export function phaseFromElapsed(
  elapsedSec: number,
  totalDurationSec: number | null,
): PhaseId {
  if (totalDurationSec === null || totalDurationSec <= 0) {
    // Endless / Zen: escalate on absolute time, capped at final phase
    if (elapsedSec < 20) return 0;
    if (elapsedSec < 40) return 1;
    if (elapsedSec < 70) return 2;
    if (elapsedSec < 100) return 3;
    return 4;
  }
  return phaseFromRatio(Math.min(1, elapsedSec / totalDurationSec));
}