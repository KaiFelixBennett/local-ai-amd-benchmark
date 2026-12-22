import type { PhasePlan, SpawnEvent, PathSpec, TargetTypeId } from './types';
import { Rng } from './rng';
import { pathPoint } from './paths';

/**
 * Spawn Director: turns (seed, mode plan, target configs) into a fully
 * deterministic schedule of spawn events. Given the same seed and config,
 * the exact same schedule comes out — required for the daily challenge.
 */

export interface TargetSpawnConfig {
  id: TargetTypeId;
  weight: number;
  /** Which path kinds this target may use. */
  paths: PathSpec['kind'][];
  /** Speed window in normalized units/second (duration is derived). */
  speedMin: number;
  speedMax: number;
  /** Only spawn during these phases (undefined = any). */
  phases?: string[];
  /** Only on these maps (undefined = all). */
  maps?: string[];
  /** Min seconds between spawns of this type. */
  cooldownSec: number;
  /** Swarm group size window. */
  groupSize?: [number, number];
}

export interface SpawnPlan {
  seed: string;
  durationSec: number;
  baseIntervalSec: number;
  phases: PhasePlan[];
  targets: TargetSpawnConfig[];
  /** Extra events pushed by the event system at fixed times (deterministic). */
  scripted: SpawnEvent[];
}

export function generateSchedule(plan: SpawnPlan, rng: Rng): SpawnEvent[] {
  const events: SpawnEvent[] = [];
  const lastSpawn: Record<string, number> = {};
  let t = 2; // small grace period at round start
  const phaseIntensity = (time: number) => {
    const frac = plan.durationSec > 0 ? time / plan.durationSec : 0;
    let intensity = 1;
    let phase: PhasePlan | undefined;
    for (const p of plan.phases) if (frac >= p.at) phase = p;
    if (phase) intensity = phase.intensity;
    return { intensity, phase: phase?.phase ?? 'calm' };
  };

  let groupId = 0;
  while (t < plan.durationSec) {
    const { intensity, phase } = phaseIntensity(t);
    const interval = Math.max(0.35, plan.baseIntervalSec / intensity);
    t += rng.range(interval * 0.7, interval * 1.3);
    if (t >= plan.durationSec) break;

    const candidates = plan.targets.filter((cfg) => {
      if (cfg.phases && !cfg.phases.includes(phase)) return false;
      if (lastSpawn[cfg.id] !== undefined && t - lastSpawn[cfg.id]! < cfg.cooldownSec) return false;
      return true;
    });
    if (candidates.length === 0) continue;
    const chosen = rng.weighted(
      candidates,
      candidates.map((c) => c.weight),
    );
    lastSpawn[chosen.id] = t;

    const kind = rng.pick(chosen.paths);
    const size = chosen.groupSize ? rng.int(chosen.groupSize[0], chosen.groupSize[1]) : 1;
    const anchor = spawnAnchor(rng);
    const exit = spawnExit(rng, anchor);
    const speed = rng.range(chosen.speedMin, chosen.speedMax);
    const duration = clampNum(distance(anchor, exit) / speed, 2.2, 9);

    for (let i = 0; i < size; i++) {
      const spec: PathSpec = {
        kind: size > 1 ? 'formation' : kind,
        params: pathParams(kind, rng),
        from: anchor,
        to: exit,
        duration,
        slot: size > 1 ? formationSlot(i, size) : undefined,
      };
      events.push({
        t: t + (size > 1 ? i * 0.18 : 0),
        typeId: chosen.id,
        path: spec,
        groupId: size > 1 ? groupId : -1,
        rngSalt: rng.int(0, 1000000),
      });
    }
    if (size > 1) groupId++;
  }
  return events.concat(plan.scripted).sort((a, b) => a.t - b.t);
}

function spawnAnchor(rng: Rng): { x: number; y: number; z: number } {
  const edge = rng.int(0, 3);
  switch (edge) {
    case 0:
      return { x: rng.range(-0.1, 1.1), y: -0.08, z: rng.range(0.2, 0.9) }; // top
    case 1:
      return { x: rng.range(-0.1, 1.1), y: 1.08, z: rng.range(0.2, 0.9) }; // bottom
    case 2:
      return { x: -0.1, y: rng.range(0.05, 0.8), z: rng.range(0.2, 0.9) }; // left
    default:
      return { x: 1.1, y: rng.range(0.05, 0.8), z: rng.range(0.2, 0.9) }; // right
  }
}

function spawnExit(
  rng: Rng,
  from: { x: number; y: number; z: number },
): { x: number; y: number; z: number } {
  const far = rng.chance(0.7);
  let x = rng.range(0.1, 0.9);
  let y = rng.range(0.1, 0.85);
  if (far) {
    if (from.x < 0.2) x = rng.range(0.9, 1.1);
    else if (from.x > 0.8) x = rng.range(-0.1, 0.1);
    if (from.y < 0.2) y = rng.range(0.85, 1.1);
    else if (from.y > 0.8) y = rng.range(-0.1, 0.1);
  }
  return { x, y, z: rng.range(0.25, 0.95) };
}

function pathParams(kind: PathSpec['kind'], rng: Rng): number[] {
  switch (kind) {
    case 'line':
      return [rng.range(-0.15, 0.15)];
    case 'bezier':
      return [rng.range(0.1, 0.9), rng.range(0.05, 0.9), rng.range(0.1, 0.9), rng.range(0.05, 0.9)];
    case 'sine':
      return [rng.range(0.04, 0.12), rng.range(1, 3), rng.range(0, Math.PI * 2)];
    case 'spiral':
      return [rng.range(1.2, 2.2), rng.range(0.06, 0.14)];
    case 'dive':
      return [rng.range(0.25, 0.55), rng.range(0.25, 0.5)];
    case 'zigzag':
      return [rng.int(3, 5), rng.range(0.05, 0.12)];
    case 'hoverstop':
      return [rng.range(0.3, 0.55), rng.range(0.15, 0.3)];
    case 'depth':
      return [rng.range(1, 2.2)];
    case 'climb':
      return [rng.range(-0.2, 0.2)];
    case 'formation':
      return [];
  }
}

function formationSlot(i: number, size: number): { x: number; y: number } {
  // Simple V formation offset in normalized units.
  const side = i % 2 === 0 ? 1 : -1;
  const rank = Math.ceil(i / 2);
  return { x: side * rank * 0.07, y: rank * 0.05 + (size > 5 ? Math.sin(i) * 0.02 : 0) };
}

function distance(a: { x: number; y: number }, b: { x: number; y: number }): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
function clampNum(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/** Sample a path to verify it stays (mostly) on screen — used by tests. */
export function pathOnScreenFraction(spec: PathSpec, samples = 24): number {
  let inside = 0;
  for (let i = 0; i <= samples; i++) {
    const p = pathPoint(spec, i / samples);
    if (p.x >= -0.12 && p.x <= 1.12 && p.y >= -0.12 && p.y <= 1.12) inside++;
  }
  return inside / (samples + 1);
}
