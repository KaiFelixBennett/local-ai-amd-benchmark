import type { EventId, MapId, TargetKind } from '../config/types';
import { TARGETS, spawnWeightFor } from '../config/targets';
import type { Rng } from './rng';

export interface SpawnContext {
  map: MapId;
  elapsed: number;
  weather: boolean;
  activeEvent: EventId | null;
  difficulty: number;
}

export interface SpawnCandidate {
  kind: TargetKind;
  weight: number;
}

/** Pure candidate list with every spawn rule applied (map exclusivity, weather, events, timers). */
export function spawnCandidates(ctx: SpawnContext): SpawnCandidate[] {
  const out: SpawnCandidate[] = [];
  for (const kind of Object.keys(TARGETS) as TargetKind[]) {
    const cfg = TARGETS[kind];
    if (cfg.boss) continue;
    if (cfg.minTime !== undefined && ctx.elapsed < cfg.minTime) continue;
    if (cfg.minDifficulty !== undefined && ctx.difficulty < cfg.minDifficulty) continue;
    const weight = spawnWeightFor(kind, ctx.map, ctx.weather, ctx.activeEvent);
    if (weight <= 0) continue;
    out.push({ kind, weight });
  }
  return out;
}

/** Weighted deterministic target selection. Falls back to Moorflatterer. */
export function selectTargetKind(rng: Rng, ctx: SpawnContext): TargetKind {
  const candidates = spawnCandidates(ctx);
  if (candidates.length === 0) return 'moorflatterer';
  const total = candidates.reduce((sum, c) => sum + c.weight, 0);
  let roll = rng.next() * total;
  for (const candidate of candidates) {
    roll -= candidate.weight;
    if (roll <= 0) return candidate.kind;
  }
  return candidates[candidates.length - 1]?.kind ?? 'moorflatterer';
}

export function formationSize(rng: Rng, kind: TargetKind): number {
  const range = TARGETS[kind].formation;
  if (!range) return 1;
  return rng.int(range[0], range[1]);
}

/** Boss becomes due once at bossAt (timed modes) or in repeating windows (endless). */
export function isBossDue(
  modeBossAt: number | null,
  elapsed: number,
  bossesSpawned: number,
  openEnded: boolean
): boolean {
  if (openEnded) {
    const interval = 75;
    return bossesSpawned === 0 ? elapsed >= 60 : elapsed >= (bossesSpawned + 1) * interval;
  }
  if (modeBossAt === null) return false;
  return bossesSpawned === 0 && elapsed >= modeBossAt;
}

export function eventAllowedOnMap(eventMapExclusive: MapId | undefined, map: MapId): boolean {
  return eventMapExclusive === undefined || eventMapExclusive === map;
}
