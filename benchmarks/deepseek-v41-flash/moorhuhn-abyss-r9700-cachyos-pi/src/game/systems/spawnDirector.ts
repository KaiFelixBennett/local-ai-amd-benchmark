import type { MapSpec, ModeSpec } from '../../core/config';
import { PHASES } from '../../core/config';
import { spawnRateFor, speedMultiplierFor } from '../../core/difficulty';
import { TARGETS, type TargetKind } from '../data/targets';
import { BOSSES, type BossKind } from '../data/targets';
import type { Rng } from '../../core/rng';

export interface SpawnContext {
  map: MapSpec;
  mode: ModeSpec;
  difficulty: number;
  activeEvent: string | null;
  timeLeft: number;
  duration: number;
  targetsAlive: number;
  score: number;
  rng: Rng;
}

export interface SpawnPlan {
  kind: TargetKind;
  count: number;
  delayMs: number;
  formation: boolean;
}

export function phaseFor(progress: number): (typeof PHASES)[number] {
  const clamped = Math.min(0.999, Math.max(0, progress));
  for (const phase of PHASES) {
    if (clamped >= phase.from && clamped < phase.to) return phase;
  }
  return PHASES[PHASES.length - 1]!;
}

/** Filter the target table down to what this map/event/mode is allowed to spawn. */
export function eligibleTargets(ctx: SpawnContext): { kind: TargetKind; weight: number }[] {
  const phase = phaseFor(1 - ctx.timeLeft / Math.max(1, ctx.duration));
  const out: { kind: TargetKind; weight: number }[] = [];
  for (const spec of Object.values(TARGETS)) {
    if (spec.maps && !spec.maps.includes(ctx.map.id)) continue;
    if (spec.eventOnly && spec.eventOnly.length > 0 && !spec.eventOnly.includes(ctx.activeEvent ?? '')) continue;
    if (spec.kind === 'storm' && ctx.activeEvent !== 'thunder') continue;
    if (spec.kind === 'golden' && ctx.difficulty < 0.25 && phase.id === 'intro') continue;
    let weight = spec.spawnWeight;
    if (ctx.map.exclusive.includes(spec.kind)) weight *= 2.2;
    if (spec.kind === 'golden' && ctx.activeEvent === 'goldenswarm') weight *= 5;
    if (spec.kind === 'deceiver' && (ctx.activeEvent === 'ghostlights' || ctx.activeEvent === 'fogbank')) weight *= 2;
    if (spec.kind === 'swarm' && phase.id === 'finale') weight *= 1.5;
    if (spec.kind === 'armor' && ctx.difficulty < 0.28) weight *= 0.5;
    if (weight > 0) out.push({ kind: spec.kind, weight });
  }
  return out;
}

export function pickTargetKind(ctx: SpawnContext): TargetKind {
  const list = eligibleTargets(ctx);
  if (list.length === 0) return 'flatterer';
  return ctx.rng.pickWeighted(list.map((entry) => ({ value: entry.kind, weight: entry.weight })));
}

/** Time until the next spawn. The clamp keeps the finale frantic but readable. */
export function spawnIntervalMs(ctx: SpawnContext): number {
  const phase = phaseFor(1 - ctx.timeLeft / Math.max(1, ctx.duration));
  const base = 1.45;
  const rate = ctx.mode.spawnRate * phase.spawnMul * spawnRateFor(ctx.difficulty);
  const seconds = base / Math.max(0.15, rate);
  return Math.max(180, seconds * 1000 * ctx.rng.float(0.78, 1.22));
}

export function buildSpawnPlan(ctx: SpawnContext): SpawnPlan {
  const kind = pickTargetKind(ctx);
  const spec = TARGETS[kind];
  const isSwarm = spec.special === 'swarm';
  const count = isSwarm ? Math.max(3, spec.groupSize ?? 5) : 1;
  return {
    kind,
    count,
    delayMs: spawnIntervalMs(ctx),
    formation: isSwarm,
  };
}

export function targetSpeed(spec: { speedMin: number; speedMax: number }, difficulty: number, rng: Rng): number {
  const base = rng.float(spec.speedMin, spec.speedMax);
  return base * speedMultiplierFor(difficulty);
}

export interface BossSchedule {
  kind: BossKind;
  atProgress: number;
}

export function bossSchedule(mapId: string, duration: number): BossSchedule | null {
  if (duration <= 30) return null;
  const kind: BossKind =
    mapId === 'sturmklippen' ? 'whirlwing' : mapId === 'mondbruch' ? 'nightveil' : 'ironbeak';
  const boss = BOSSES[kind];
  return { kind: boss.kind, atProgress: duration >= 100 ? 0.52 : 0.6 };
}

/** How many targets may be alive at once, scaled by quality and difficulty. */
export function maxTargetsFor(difficulty: number, quality: 'low' | 'medium' | 'high'): number {
  const base = quality === 'low' ? 16 : quality === 'medium' ? 24 : 30;
  return Math.round(base + difficulty * 6);
}
