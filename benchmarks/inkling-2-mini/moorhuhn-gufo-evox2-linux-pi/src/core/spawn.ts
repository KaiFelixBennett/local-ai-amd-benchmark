/**
 * Pure spawn rules: which kind gets picked, under which conditions.
 * Deterministic given an Rng + state.
 */
import { TARGETS, MAPS, SWARM_UNITS } from './config';
import type { Rng } from './rng';
import type { MapId, ModeId, TargetKind } from './types';

export interface SpawnState {
  map: MapId;
  mode: ModeId;
  difficulty: number; // 0.8..2.4
  timeElapsedMs: number;
  goldBoost: number; // extra gold weight from events (1 = normal)
  recentGold: number; // how many spawns since last gold
  exclusiveBoost: boolean; // allow exclusive map targets
}

export function baseWeightFor(kind: TargetKind, state: SpawnState): number {
  const cfg = TARGETS[kind];
  let w = cfg.weight;
  if (cfg.rarity === 'boss') return 0;

  if (kind === 'sturmvogel' && !MAPS[state.map].exclusive.includes('sturmvogel')) return 0;
  if (kind === 'nebelfluesterer' && !MAPS[state.map].exclusive.includes('nebelfluesterer') && state.timeElapsedMs > 10000 && state.difficulty < 1.05) w *= 0.5;
  if (kind === 'goldschnabel') {
    w *= Math.min(1.6, state.goldBoost);
    // gold shouldn't be too frequent: slightly reduce when recently appeared
    if (state.recentGold < 1) w *= 0.4;
  }
  // exclusive kinds get bonus weight in their map
  if (MAPS[state.map].exclusive.includes(kind)) w *= 1.6;

  // swarms appear as groups; weight removed-unit cap handled by caller
  return w;
}

export function pickTargetKind(rng: Rng, state: SpawnState): TargetKind {
  const kinds = Object.keys(TARGETS) as TargetKind[];
  const weighted: { value: TargetKind; weight: number }[] = [];
  for (const kind of kinds) {
    const w = baseWeightFor(kind, state);
    if (w > 0) weighted.push({ value: kind, weight: w });
  }
  if (weighted.length === 0) return 'flatterer';
  return rng.weighted(weighted);
}

/** Decide whether the spawner should fire right now. */
export function shouldSpawn(nowMs: number, lastSpawnMs: number, baseIntervalMs: number, difficulty: number): boolean {
  const interval = baseIntervalMs / difficulty;
  return nowMs - lastSpawnMs >= interval;
}

/** Spawn interval in ms given difficulty (clamped). */
export function spawnInterval(min: number, max: number, difficulty: number): number {
  const base = min + (max - min) * 0.5;
  return base / Math.max(0.6, difficulty);
}

export { SWARM_UNITS };
