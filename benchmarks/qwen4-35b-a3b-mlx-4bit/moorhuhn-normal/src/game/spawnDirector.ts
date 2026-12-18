import type { EventId, MapId, PhaseTag, TargetId } from '../core/types';
import { type Rng } from '../core/rng';
import { DifficultyDirector, type DirectorOutput, type DirectorStats } from '../systems/director';
import { SpawnPlanner, type SpawnDecision } from '../systems/spawner';
import type { PhasePlanEntry } from '../config/modes';
import { SPAWN } from '../config/balance';

/** A spawn decision that also carries its formation group id. */
export interface StaggeredDecision extends SpawnDecision {
  /** Formation group id, or null for solo spawns. */
  formationId: number | null;
}

interface QueuedMember {
  decision: StaggeredDecision;
  spawnAtMs: number;
}

/**
 * Glue between the pure systems (DifficultyDirector + SpawnPlanner) and the
 * hunt scene: owns the spawn cadence, staggers formation members over time
 * and exposes the director's current intensity/reason for the debug view.
 *
 * Effective interval:
 *   director.spawnIntervalMs × phase.spawnMul ÷ mode.spawnRateMul ÷ eventSpawnMul
 * with ±15% seeded jitter so waves never feel metronomic (and dailies stay
 * reproducible — the jitter stream is part of the round seed).
 */
export class SpawnDirector {
  intensity = 0;
  lastReason = '';
  lastOutput: DirectorOutput | null = null;

  private planner: SpawnPlanner;
  private director: DifficultyDirector;
  private modeSpawnRateMul: number;
  private nextSpawnAtMs = Infinity;
  private queue: QueuedMember[] = [];
  private formationId = 1;
  private jitterRng: Rng;

  constructor(mapId: MapId, rng: Rng, playerLevel: number, modeSpawnRateMul: number) {
    this.planner = new SpawnPlanner(mapId, rng);
    this.director = new DifficultyDirector(playerLevel);
    this.modeSpawnRateMul = modeSpawnRateMul;
    this.jitterRng = rng.fork('cadence');
  }

  setPlayerLevel(level: number): void {
    this.director.setPlayerLevel(level);
  }

  /**
   * Advance the spawn cadence. Returns the next decision to instantiate
   * (one bird at a time — formations are staggered internally), or null.
   */
  update(
    nowMs: number,
    phaseEntry: PhasePlanEntry,
    activeEvents: readonly EventId[],
    stats: DirectorStats,
    eventSpawnMul: number,
  ): StaggeredDecision | null {
    const out = this.director.update(stats, phaseEntry.intensity, phaseEntry.spawnMul);
    this.lastOutput = out;
    this.intensity = out.intensity;
    this.lastReason = out.reason;

    // Staggered formation members first.
    const head = this.queue[0];
    if (head && nowMs >= head.spawnAtMs) {
      this.queue.shift();
      return head.decision;
    }

    if (nowMs < this.nextSpawnAtMs) return null;

    const interval =
      (out.spawnIntervalMs * phaseEntry.spawnMul) /
      this.modeSpawnRateMul /
      Math.max(0.1, eventSpawnMul);
    this.nextSpawnAtMs = nowMs + interval * (0.85 + this.jitterRng.next() * 0.3);

    const decision = this.planner.plan(phaseEntry.phase, out, activeEvents);
    if (!decision) return null;

    if (decision.formation && decision.count > 1) {
      return this.stagger(decision, nowMs);
    }
    return { ...decision, formationId: null };
  }

  /** Force a specific target (events, prop chains, ground flush). */
  forceSpawn(
    nowMs: number,
    targetId: TargetId,
    phase: PhaseTag,
    opts?: { count?: number },
  ): StaggeredDecision | null {
    const decision = this.planner.planForced(targetId, phase, opts);
    if (!decision) return null;
    if (decision.count > 1) {
      return this.stagger(decision, nowMs);
    }
    return { ...decision, formationId: null };
  }

  /** Arm the first spawn wave (call at round start). */
  start(nowMs: number): void {
    this.nextSpawnAtMs = nowMs + 900;
  }

  /** Drop pending formation members (round end). */
  reset(): void {
    this.queue.length = 0;
    this.nextSpawnAtMs = Infinity;
    this.formationId = 1;
  }

  /** Pending formation members (debug view). */
  get pendingCount(): number {
    return this.queue.length;
  }

  /** Split a multi-bird decision into a lead + staggered queue. */
  private stagger(decision: SpawnDecision, nowMs: number): StaggeredDecision {
    const id = this.formationId++;
    const stagger = decision.delayMs || SPAWN.formationDelayMs;
    for (let i = 1; i < decision.count; i++) {
      this.queue.push({
        decision: { ...decision, count: 1, formationId: id },
        spawnAtMs: nowMs + i * stagger,
      });
    }
    return { ...decision, count: 1, formationId: id };
  }
}
