import type { EventId } from '../../config/events';
import type { MapId } from '../../config/maps';
import type { ModeConfig } from '../../config/modes';
import {
  TARGET_CONFIGS,
  type FlightPathKind,
  type TargetConfig,
  type TargetTypeId,
} from '../../config/targets';
import type { DifficultyState } from '../../core/types';
import { SeededRng } from '../../core/rng';
import { chooseTargetType, effectiveWeights, nextSpawnDelayMs } from '../logic/spawnRules';
import { GAME_HEIGHT, GAME_WIDTH } from '../../config/constants';

export interface SpawnPlan {
  type: TargetTypeId;
  kind: FlightPathKind;
  startX: number;
  startY: number;
  vx: number;
  vy: number;
  amplitude: number;
  frequency: number;
  phase: number;
  depth: number;
  depthPhase: number;
  sizeJitter: number;
  hoverX: number;
  hoverY: number;
  hoverWaitMs: number;
  travelMs: number;
  gravity: number;
  pathDurationMs: number;
  bezier: [number, number, number, number, number, number] | null;
  groupId: string | null;
  memberIndex: number;
  formationDx: number;
  formationDy: number;
  flipX: boolean;
  rotationSeed: number;
  fleeOffsetX: number;
}

export interface SpawnPoint {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

type SpawnEdge = 'left' | 'right' | 'top' | 'bottom';

function edgeSpawn(edge: SpawnEdge, rng: SeededRng): SpawnPoint {
  const margin = 95;
  switch (edge) {
    case 'left':
      return { x: -margin, y: rng.range(150, 530), vx: 1, vy: 0 };
    case 'right':
      return { x: GAME_WIDTH + margin, y: rng.range(150, 530), vx: -1, vy: 0 };
    case 'top':
      return { x: rng.range(220, GAME_WIDTH - 220), y: -margin, vx: rng.range(-0.4, 0.4), vy: 1 };
    case 'bottom':
    default:
      return { x: rng.range(260, GAME_WIDTH - 260), y: GAME_HEIGHT + margin, vx: rng.range(-0.4, 0.4), vy: -1 };
  }
}

function makeBase(type: TargetTypeId, rng: SeededRng): SpawnPlan {
  return {
    type,
    kind: 'linear',
    startX: 0,
    startY: 0,
    vx: 0,
    vy: 0,
    amplitude: 0,
    frequency: 2.4,
    phase: rng.range(0, Math.PI * 2),
    depth: rng.range(0.82, 1.14),
    depthPhase: rng.range(0, Math.PI * 2),
    sizeJitter: rng.range(0.93, 1.08),
    hoverX: 640,
    hoverY: 320,
    hoverWaitMs: 1200,
    travelMs: 1200,
    gravity: 0,
    pathDurationMs: 4000,
    bezier: null,
    groupId: null,
    memberIndex: 0,
    formationDx: 0,
    formationDy: 0,
    flipX: false,
    rotationSeed: rng.range(-1, 1),
    fleeOffsetX: 0,
  };
}

/** Baut eine komplette Flugbahn für ein Ziel; nutzt ausschließlich den übergebenen RNG. */
export function buildSpawnPlan(
  type: TargetTypeId,
  rng: SeededRng,
  difficulty: DifficultyState,
  windX = 0,
  forcedPath?: FlightPathKind,
): SpawnPlan {
  const cfg = TARGET_CONFIGS[type];
  const plan = makeBase(type, rng);
  const speed = cfg.speed * difficulty.speedMult;
  const kind = forcedPath ?? choosePath(cfg, rng, type);
  plan.kind = kind;
  const wind = kind === 'storm' ? windX * 0.85 : windX * 0.22;

  switch (kind) {
    case 'linear':
    case 'depth': {
      const edge = pickHorizontalEdge(rng);
      const start = edgeSpawn(edge, rng);
      const targetX = edge === 'left' ? rng.range(760, 1060) : edge === 'right' ? rng.range(220, 520) : rng.range(260, 1020);
      const targetY = rng.range(150, 560);
      const dx = targetX - start.x;
      const dy = targetY - start.y;
      const len = Math.hypot(dx, dy) || 1;
      plan.startX = start.x;
      plan.startY = start.y;
      plan.vx = (dx / len) * speed;
      plan.vy = (dy / len) * speed;
      plan.pathDurationMs = 14_000;
      break;
    }
    case 'wave':
    case 'sine':
    case 'zigzag':
    case 'formation':
    case 'storm': {
      const fromLeft = rng.chance(0.5);
      const edge = fromLeft ? 'left' : 'right';
      const start = edgeSpawn(edge, rng);
      plan.startX = start.x;
      plan.startY = rng.range(190, 520);
      const dir = fromLeft ? 1 : -1;
      const extra = kind === 'storm' ? 1.15 : kind === 'zigzag' ? 1.1 : 1;
      plan.vx = dir * speed * extra;
      plan.vy = rng.range(-18, 18);
      plan.amplitude = kind === 'formation' ? rng.range(38, 58) : kind === 'zigzag' ? rng.range(58, 82) : rng.range(38, 84);
      plan.frequency = kind === 'zigzag' ? rng.range(3.2, 4.6) : kind === 'storm' ? rng.range(2.0, 3.2) : rng.range(1.7, 2.9);
      plan.pathDurationMs = 12_000;
      if (kind === 'formation') {
        plan.memberIndex = 0;
        plan.formationDx = 0;
        plan.formationDy = 0;
      }
      break;
    }
    case 'spiral': {
      const fromLeft = rng.chance(0.5);
      const start = edgeSpawn(fromLeft ? 'left' : 'right', rng);
      plan.startX = start.x;
      plan.startY = rng.range(240, 470);
      plan.vx = (fromLeft ? 1 : -1) * speed * 0.86;
      plan.vy = rng.range(-20, 20);
      plan.amplitude = rng.range(48, 78);
      plan.frequency = rng.range(4.6, 6.4);
      plan.pathDurationMs = 12_000;
      break;
    }
    case 'dive': {
      plan.startX = rng.range(260, GAME_WIDTH - 260);
      plan.startY = -90;
      plan.vx = rng.range(-90, 90) * difficulty.speedMult;
      plan.vy = rng.range(30, 80);
      plan.gravity = rng.range(220, 310);
      plan.amplitude = rng.range(20, 48);
      plan.pathDurationMs = 6_000;
      break;
    }
    case 'bezier': {
      const fromLeft = rng.chance(0.5);
      const start = edgeSpawn(fromLeft ? 'left' : 'right', rng);
      const end = edgeSpawn(fromLeft ? 'right' : 'left', rng);
      const p0x = start.x;
      const p0y = rng.range(210, 520);
      const p3x = end.x;
      const p3y = rng.range(180, 520);
      const p1x = fromLeft ? rng.range(260, 560) : rng.range(720, 1020);
      const p1y = rng.range(70, 300);
      const p2x = fromLeft ? rng.range(720, 1020) : rng.range(260, 560);
      const p2y = rng.range(390, 640);
      plan.startX = p0x;
      plan.startY = p0y;
      plan.vx = 0;
      plan.vy = 0;
      plan.bezier = [p0x, p0y, p1x, p1y, p2x, p2y];
      plan.phase = rng.range(0, Math.PI * 2);
      const approxLength = Math.hypot(p3x - p0x, p3y - p0y) * 1.25 + 320;
      plan.pathDurationMs = Math.max(3200, (approxLength / Math.max(70, speed)) * 1000);
      plan.travelMs = plan.pathDurationMs;
      plan.hoverX = p3x;
      plan.hoverY = p3y;
      break;
    }
    case 'hover': {
      const fromLeft = rng.chance(0.5);
      const start = edgeSpawn(fromLeft ? 'left' : rng.chance(0.6) ? 'right' : 'top', rng);
      const hoverX = rng.range(300, GAME_WIDTH - 300);
      const hoverY = rng.range(190, 430);
      plan.startX = start.x;
      plan.startY = start.y;
      plan.hoverX = hoverX;
      plan.hoverY = hoverY;
      const dist = Math.hypot(hoverX - start.x, hoverY - start.y);
      plan.travelMs = Math.max(650, (dist / Math.max(80, speed)) * 1000);
      plan.hoverWaitMs = rng.range(900, 2300);
      const angle = rng.range(-Math.PI * 0.85, -Math.PI * 0.15);
      plan.vx = Math.cos(angle) * speed;
      plan.vy = Math.sin(angle) * speed;
      plan.pathDurationMs = plan.travelMs + plan.hoverWaitMs + 1800;
      plan.amplitude = 14;
      plan.frequency = 3.2;
      break;
    }
    default:
      break;
  }

  if (kind !== 'bezier') plan.vx += wind;
  plan.flipX = plan.vx < 0;
  if (kind === 'hover') plan.flipX = plan.startX > plan.hoverX;
  if (kind === 'dive') plan.flipX = rng.chance(0.5);
  return plan;
}

function choosePath(cfg: TargetConfig, rng: SeededRng, type: TargetTypeId): FlightPathKind {
  if (type === 'sturmvogel') return rng.chance(0.72) ? 'storm' : 'zigzag';
  if (type === 'kurvensegler') return rng.chance(0.8) ? 'depth' : 'bezier';
  if (type === 'schwarmvogel') return 'formation';
  if (type === 'taeuscher') {
    const options: FlightPathKind[] = ['bezier', 'zigzag', 'wave'];
    return rng.pick(options);
  }
  return rng.pick(cfg.paths);
}

function pickHorizontalEdge(rng: SeededRng): 'left' | 'right' | 'top' | 'bottom' {
  const roll = rng.next();
  if (roll < 0.44) return 'left';
  if (roll < 0.88) return 'right';
  if (roll < 0.95) return 'top';
  return 'bottom';
}

export function buildSwarmPlans(
  rng: SeededRng,
  difficulty: DifficultyState,
  windX = 0,
): SpawnPlan[] {
  const groupId = `swarm_${Math.floor(rng.next() * 1_000_000)}`;
  const size = TARGET_CONFIGS.schwarmvogel.swarmSize ?? 5;
  const fromLeft = rng.chance(0.5);
  const dir = fromLeft ? 1 : -1;
  const speed = TARGET_CONFIGS.schwarmvogel.speed * difficulty.speedMult;
  const baseY = rng.range(210, 470);
  const phase = rng.range(0, Math.PI * 2);
  const freq = rng.range(1.8, 2.7);
  const amp = rng.range(30, 48);
  const baseStartX = fromLeft ? -95 : GAME_WIDTH + 95;
  const depth = rng.range(0.9, 1.08);
  const plans: SpawnPlan[] = [];
  for (let i = 0; i < size; i++) {
    const offset = i - (size - 1) / 2;
    const plan = makeBase('schwarmvogel', rng);
    plan.kind = 'formation';
    plan.startX = baseStartX;
    plan.startY = baseY;
    plan.vx = dir * speed * 1.08 + windX * 0.3;
    plan.vy = rng.range(-10, 10);
    plan.amplitude = amp;
    plan.frequency = freq;
    plan.phase = phase;
    plan.depth = depth + rng.range(-0.04, 0.04);
    plan.groupId = groupId;
    plan.memberIndex = i;
    plan.formationDx = fromLeft ? -Math.abs(offset) * 48 : Math.abs(offset) * 48;
    plan.formationDy = offset * 41;
    plan.flipX = !fromLeft;
    plan.pathDurationMs = 12_000;
    plan.rotationSeed = offset * 0.1;
    plans.push(plan);
  }
  return plans;
}

export function buildBonusTargets(
  type: TargetTypeId,
  count: number,
  rng: SeededRng,
  difficulty: DifficultyState,
  windX = 0,
): SpawnPlan[] {
  const plans: SpawnPlan[] = [];
  for (let i = 0; i < count; i++) {
    plans.push(buildSpawnPlan(type, rng, difficulty, windX));
  }
  return plans;
}

export class SpawnDirector {
  private readonly rng: SeededRng;
  private readonly mode: ModeConfig;
  private readonly mapId: MapId;
  private nextSpawnAtMs = 900;
  private nextBurstAtMs = 0;
  private pendingBurst: SpawnPlan[] = [];

  constructor(mode: ModeConfig, mapId: MapId, seed: number) {
    this.mode = mode;
    this.mapId = mapId;
    this.rng = new SeededRng(seed ^ 0x2f6e2b1d);
  }

  get rngRef(): SeededRng {
    return this.rng;
  }

  /** Plant reguläre Spawns und Event-Bursts deterministisch. */
  update(params: {
    elapsedMs: number;
    difficulty: DifficultyState;
    phaseRate: number;
    activeEventId: EventId | null;
    activeTargetCount: number;
    maxTargets: number;
    bossActive: boolean;
    windX: number;
    tutorial: boolean;
  }): SpawnPlan[] {
    const {
      elapsedMs,
      difficulty,
      phaseRate,
      activeEventId,
      activeTargetCount,
      maxTargets,
      bossActive,
      windX,
      tutorial,
    } = params;
    if (tutorial) return [];
    if (elapsedMs < this.nextSpawnAtMs) return this.flushBurst(elapsedMs);
    const spawns: SpawnPlan[] = [];

    // Auch wenn das Ziel-Limit erreicht ist, wird der nächste Termin geplant,
    // damit Daily-Seeds unter gleichen Bedingungen identisch bleiben.
    const overLimit = activeTargetCount >= maxTargets;
    if (!overLimit || this.mode.deterministic) {
      const weights = effectiveWeights(this.mapId, activeEventId);
      const type = chooseTargetType(
        this.rng,
        weights,
        difficulty.specialChance,
        elapsedMs / 1000,
      );
      if (type === 'schwarmvogel') {
        const swarm = buildSwarmPlans(this.rng, difficulty, windX);
        if (this.mode.deterministic || activeTargetCount + swarm.length <= maxTargets + 3) {
          spawns.push(...swarm);
        }
      } else {
        spawns.push(buildSpawnPlan(type, this.rng, difficulty, windX));
      }
    }

    const delay = nextSpawnDelayMs({
      rng: this.rng,
      mode: this.mode,
      difficulty,
      phaseRate,
      eventRate: activeEventId ? 1.22 : 1,
      bossActive,
    });
    this.nextSpawnAtMs = elapsedMs + delay;
    if (this.nextSpawnAtMs <= elapsedMs) this.nextSpawnAtMs = elapsedMs + 180;
    return spawns;
  }

  flushBurst(elapsedMs: number): SpawnPlan[] {
    if (elapsedMs >= this.nextBurstAtMs && this.pendingBurst.length > 0) {
      this.nextBurstAtMs = elapsedMs + 160;
      return this.pendingBurst.splice(0, 1);
    }
    return [];
  }

  scheduleBurst(plans: SpawnPlan[], nowMs: number): void {
    this.pendingBurst.push(...plans);
    this.nextBurstAtMs = nowMs;
  }
}
