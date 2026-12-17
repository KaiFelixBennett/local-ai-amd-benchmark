/**
 * Spawn director: turns phase data + difficulty factor + seeded RNG into a
 * stream of spawn decisions. Pure timing logic lives here; the scene reacts
 * to the callbacks.
 */

import type { Rng } from "../../logic/rng";
import { spawnIntervalFor } from "../../logic/difficulty";
import {
  decideSpawn,
  phaseAt,
  type SpawnDecision,
  type SpawnPhase,
} from "../../logic/spawn";

export interface SpawnContext {
  elapsed: number;
  activeCount: number;
  difficultyFactor: number;
  allowBoss: boolean;
}

export class SpawnDirector {
  private timer = 1.2;
  private rng: Rng;
  private phases: SpawnPhase[];

  constructor(rng: Rng, phases: SpawnPhase[]) {
    this.rng = rng;
    this.phases = phases;
  }

  /** Advance by dt seconds and fire at most one spawn decision. */
  tick(
    dt: number,
    ctx: SpawnContext,
    onSpawn: (decision: SpawnDecision) => void,
  ): void {
    this.timer -= dt;
    if (this.timer > 0) return;
    const phase = this.currentPhase(ctx.elapsed);
    const interval = spawnIntervalFor(phase.spawnInterval, ctx.difficultyFactor, {
      minInterval: 0.45,
      maxInterval: 3,
    });
    const decision = decideSpawn(
      this.rng,
      phase,
      ctx.activeCount,
      ctx.difficultyFactor,
      ctx.allowBoss,
    );
    this.timer = interval + (decision?.jitter ?? 0.25);
    if (decision) onSpawn(decision);
  }

  /** Returns the current phase (for HUD/debug). */
  currentPhase(elapsed: number): SpawnPhase {
    return phaseAt(this.phases, elapsed);
  }

  /** Force an immediate spawn (events, chains, tutorials). */
  forceSpawn(onSpawn: (decision: SpawnDecision) => void): void {
    this.timer = 0;
    this.tick(0, { elapsed: 0, activeCount: 0, difficultyFactor: 1, allowBoss: false }, onSpawn);
  }
}