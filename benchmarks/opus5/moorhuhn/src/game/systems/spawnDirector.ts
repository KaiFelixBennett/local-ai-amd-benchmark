/**
 * Spawn Director: decides WHAT spawns WHEN.
 *
 * Determinism: every decision derives its randomness from a per-order RNG
 * (seed + order index), and concurrency limits use the director's own schedule
 * bookkeeping (spawn time + path duration) instead of the live entity list.
 * Given the same seed and the same context values (daily mode: non-adaptive
 * difficulty, planned events) the spawn sequence is therefore identical.
 */
import type { SpawnConfig } from '../config/balance';
import type { ScriptedSpawn } from '../config/events';
import type { PhaseDef } from '../config/modes';
import { TARGETS, TARGET_IDS } from '../config/targets';
import { hashString, Rng } from '../core/rng';
import { buildPath } from '../paths/pathFactory';
import { pathDuration, type PathSpec } from '../paths/trajectory';
import type { EventId, MapId, TargetTypeId } from '../types';

export interface SpawnContext {
  time: number;
  map: MapId;
  phase: PhaseDef;
  difficulty: number;
  activeEvents: ReadonlySet<EventId>;
  /** Combined multipliers from mode, events and daily modifiers. */
  spawnRateMul: number;
  speedMul: number;
  typeWeights: Partial<Record<TargetTypeId, number>>;
}

export interface SpawnOrder {
  orderIndex: number;
  type: TargetTypeId;
  variant: number;
  speed: number;
  path: PathSpec;
  groupId: number;
  groupSize: number;
  /** Spawned by a scripted event or chain rather than the random table. */
  scripted: boolean;
}

/** Types that count as "special" and are scaled by the phase's specials factor. */
const SPECIAL_TYPES: ReadonlySet<TargetTypeId> = new Set<TargetTypeId>([
  'goldschnabel',
  'taeuscher',
  'panzerpelz',
  'nebelfluesterer',
  'schnellfeder',
]);

interface Scheduled {
  type: TargetTypeId;
  endsAt: number;
}

export class SpawnDirector {
  readonly config: SpawnConfig;
  private readonly seed: number;
  private orderCounter = 0;
  private groupCounter = 0;
  private scheduleCounter = 0;
  nextSpawnAt: number;
  private lastGroupAt = -Infinity;
  private lastSpecialAt = -Infinity;
  private readonly scheduled: Scheduled[] = [];

  constructor(seed: number, config: SpawnConfig, firstSpawnAt = 0.8) {
    this.seed = seed;
    this.config = config;
    this.nextSpawnAt = firstSpawnAt;
  }

  private orderRng(label: string, index: number): Rng {
    return new Rng(hashString(`${this.seed}:${label}:${index}`));
  }

  /** Number of scheduled (not necessarily alive) instances at `time`. */
  scheduledCount(time: number, type?: TargetTypeId): number {
    let n = 0;
    for (let i = this.scheduled.length - 1; i >= 0; i--) {
      const s = this.scheduled[i]!;
      if (s.endsAt <= time) {
        this.scheduled.splice(i, 1);
        continue;
      }
      if (type === undefined || s.type === type) n++;
    }
    return n;
  }

  /** Spawn rules as a pure filter – exported for tests via the instance. */
  isEligible(type: TargetTypeId, ctx: SpawnContext): boolean {
    const rule = TARGETS[type].spawn;
    if (rule.scriptedOnly || rule.weight <= 0) return false;
    if (ctx.time < rule.minRoundTime) return false;
    if (ctx.difficulty < rule.minDifficulty) return false;
    if (rule.maps && !rule.maps.includes(ctx.map)) return false;
    if (rule.requiresEvent && !rule.requiresEvent.some((e) => ctx.activeEvents.has(e))) return false;
    if (this.scheduledCount(ctx.time, type) >= rule.maxConcurrent) return false;
    if (rule.group && ctx.time - this.lastGroupAt < this.config.groupCooldownSec) return false;
    if (SPECIAL_TYPES.has(type) && ctx.time - this.lastSpecialAt < this.config.specialCooldownSec)
      return false;
    return true;
  }

  typeWeight(type: TargetTypeId, ctx: SpawnContext): number {
    const rule = TARGETS[type].spawn;
    let w = rule.weight * (ctx.typeWeights[type] ?? 1);
    if (SPECIAL_TYPES.has(type)) w *= ctx.phase.specials;
    return w;
  }

  eligibleTypes(ctx: SpawnContext): TargetTypeId[] {
    return TARGET_IDS.filter((t) => this.isEligible(t, ctx));
  }

  /** Seconds until the next regular spawn for the given context. */
  intervalFor(ctx: SpawnContext, rng: Rng): number {
    const rate = Math.max(0.05, ctx.phase.spawnRate * ctx.spawnRateMul * ctx.difficulty);
    const jitter = 1 + rng.range(-this.config.intervalJitter, this.config.intervalJitter);
    return Math.max(this.config.minIntervalSec, (this.config.baseIntervalSec / rate) * jitter);
  }

  /** Advance the schedule; pushes due orders into `out`. */
  update(ctx: SpawnContext, out: SpawnOrder[]): void {
    let guard = 0;
    while (ctx.time >= this.nextSpawnAt && guard++ < 8) {
      const index = this.orderCounter++;
      const rng = this.orderRng('regular', index);
      const at = this.nextSpawnAt;
      const decisionCtx = at === ctx.time ? ctx : { ...ctx, time: at };
      if (this.scheduledCount(at) >= this.config.maxActive) {
        this.nextSpawnAt = at + 0.25;
        continue;
      }
      const type = rng.weighted(this.eligibleTypes(decisionCtx), (t) => this.typeWeight(t, decisionCtx));
      this.nextSpawnAt = at + this.intervalFor(decisionCtx, rng);
      if (!type) continue;
      this.createOrders(type, decisionCtx, rng, out, false);
    }
  }

  private createOrders(
    type: TargetTypeId,
    ctx: SpawnContext,
    rng: Rng,
    out: SpawnOrder[],
    scripted: boolean,
    options: {
      variant?: number;
      fromBottom?: boolean;
      originX?: number;
      originY?: number;
      count?: number;
    } = {},
  ): void {
    const cfg = TARGETS[type];
    const kind = rng.weighted(cfg.paths, (p) => p.weight)?.kind ?? 'linear';
    const speed =
      rng.range(cfg.speed[0], cfg.speed[1]) * ctx.phase.speed * ctx.speedMul * Math.pow(ctx.difficulty, 0.6);
    const groupSize =
      options.count ?? (cfg.spawn.group ? rng.int(cfg.spawn.group.min, cfg.spawn.group.max) : 1);
    const variant = options.variant ?? (cfg.art.variants > 1 && type === 'bonusballon' ? rng.int(0, 2) : 0);
    const path = buildPath(rng, {
      kind,
      speed,
      depthMin: cfg.depth[0],
      depthMax: cfg.depth[1],
      map: ctx.map,
      fromBottom: options.fromBottom,
      originX: options.originX,
      originY: options.originY,
    });
    const groupId = groupSize > 1 ? ++this.groupCounter : 0;
    if (groupSize > 1) this.lastGroupAt = ctx.time;
    if (SPECIAL_TYPES.has(type)) this.lastSpecialAt = ctx.time;
    const dir = path.x1 >= path.x0 ? 1 : -1;
    const duration = pathDuration(path);
    for (let i = 0; i < groupSize; i++) {
      const member: PathSpec = i === 0 ? path : { ...path, stops: path.stops, points: path.points };
      if (i > 0) {
        // V formation behind the leader.
        const row = Math.ceil(i / 2);
        const side = i % 2 === 0 ? 1 : -1;
        member.offsetX = -dir * row * 46;
        member.offsetY = side * row * 30;
      }
      if (!scripted) this.scheduled.push({ type, endsAt: ctx.time + duration });
      out.push({
        orderIndex: this.scheduleCounter++,
        type,
        variant,
        speed,
        path: member,
        groupId,
        groupSize,
        scripted,
      });
    }
  }

  /**
   * Orders for a scripted spawn (events / chain reactions). Uses its own RNG
   * stream keyed by `label` so it never shifts the regular sequence.
   */
  scripted(
    spawn: ScriptedSpawn,
    ctx: SpawnContext,
    label: string,
    out: SpawnOrder[],
    origin?: { x: number; y: number },
  ): void {
    const rng = this.orderRng(`scripted:${label}`, 0);
    if (spawn.formation) {
      this.createOrders(spawn.type, ctx, rng, out, true, {
        variant: spawn.variant,
        fromBottom: spawn.fromBottom,
        count: spawn.count,
        originX: origin?.x,
        originY: origin?.y,
      });
      return;
    }
    this.createOrders(spawn.type, ctx, rng, out, true, {
      variant: spawn.variant,
      fromBottom: spawn.fromBottom,
      count: 1,
      originX: origin ? origin.x + rng.range(-120, 120) : undefined,
      originY: origin?.y,
    });
  }
}
