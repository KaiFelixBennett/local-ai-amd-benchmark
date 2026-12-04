/**
 * Spawn director: decides *what* appears, *how fast* and *along which path*.
 * Deterministic for a given seed, which is what makes Daily Challenges fair.
 */

import { ROUND_PHASES, SPAWN, VIEW } from '../config/balance';
import { CHAINS, type ChainDef } from '../config/envObjects';
import { MODES } from '../config/modes';
import { generatePath } from '../paths/pathGenerator';
import type { PathSpec } from '../paths/flightPaths';
import type { Rng } from '../core/rng';
import type { GameModeId, MapId, PathKindId, ScreenEdge, TargetKindId } from '../core/types';
import { BASE_SPAWN_KINDS, TARGETS } from '../config/targets';
import { clamp, lerp } from '../core/math';

export interface SpawnOrder {
  targetId: TargetKindId;
  path: PathSpec;
  formationSize: number;
  reason: 'normal' | 'event' | 'chain' | 'escort' | 'finale';
  eventId?: string;
  chainId?: string;
  scaleHint: number;
}

export interface PhaseInfo {
  id: string;
  index: number;
  progress: number;
}

export interface DirectorContext {
  progress: number;
  difficulty: number;
  activeCounts: Record<string, number>;
  activeTotal: number;
  eventKinds: TargetKindId[];
  eventSpawnIntervalScale: number;
  maxActiveOverride?: number;
  combo: number;
}

interface PhaseBias {
  kind: TargetKindId;
  add: number;
}

const PHASE_BIAS: Record<string, PhaseBias[]> = {
  calm: [
    { kind: 'moorflatterer', add: 14 },
    { kind: 'schwarm', add: 4 },
  ],
  ramp: [
    { kind: 'schnellfeder', add: 8 },
    { kind: 'kurvensegler', add: 6 },
    { kind: 'korkenzieher', add: 4 },
  ],
  midEvent: [
    { kind: 'korkenzieher', add: 8 },
    { kind: 'panzerpelz', add: 6 },
    { kind: 'nebelfluesterer', add: 5 },
  ],
  recover: [
    { kind: 'moorflatterer', add: 10 },
    { kind: 'kurvensegler', add: 4 },
  ],
  intense: [
    { kind: 'panzerpelz', add: 10 },
    { kind: 'schnellfeder', add: 10 },
    { kind: 'goldschnabel', add: 2.5 },
    { kind: 'kurvensegler', add: 6 },
  ],
  finale: [
    { kind: 'schwarm', add: 12 },
    { kind: 'korkenzieher', add: 8 },
    { kind: 'panzerpelz', add: 6 },
    { kind: 'goldschnabel', add: 3 },
  ],
};

export function phaseForProgress(progress: number): PhaseInfo {
  const p = clamp01Progress(progress);
  const phases = ROUND_PHASES.phases;
  for (let i = 0; i < phases.length; i++) {
    const phase = phases[i];
    if (!phase) continue;
    if (p >= phase.from && p <= phase.to) return { id: phase.id, index: i, progress: p };
  }
  const last = phases[phases.length - 1];
  return { id: last ? last.id : 'finale', index: phases.length - 1, progress: p };
}

function clamp01Progress(value: number): number {
  return value < 0 ? 0 : value > 1 ? 1 : value;
}

export class SpawnDirector {
  private elapsed = 0;
  private sinceLastSpawn = 0;
  private readonly rng: Rng;
  private readonly mode: GameModeId;
  private readonly map: MapId;
  private pendingOrders: SpawnOrder[] = [];
  private lastPhaseId = 'calm';
  private finaleFired = false;

  constructor(rng: Rng, mode: GameModeId, map: MapId) {
    this.rng = rng;
    this.mode = mode;
    this.map = map;
  }

  reset(): void {
    this.elapsed = 0;
    this.sinceLastSpawn = 0;
    this.pendingOrders.length = 0;
    this.lastPhaseId = 'calm';
    this.finaleFired = false;
  }

  get phase(): PhaseInfo {
    return phaseForProgress(this.elapsed / Math.max(1, MODES[this.mode].durationSec || 120));
  }

  /** Available target kinds for the current mode + map (event-only kinds excluded). */
  availableKinds(ctx: DirectorContext): TargetKindId[] {
    const out: TargetKindId[] = [];
    for (const id of BASE_SPAWN_KINDS) {
      const def = TARGETS[id];
      if (def.eventOnly) continue;
      if (def.exclusiveToMaps && !def.exclusiveToMaps.includes(this.map)) continue;
      if (def.minDifficulty !== undefined && ctx.difficulty < def.minDifficulty) continue;
      out.push(id);
    }
    for (const id of ctx.eventKinds) {
      const def = TARGETS[id];
      if (!def) continue;
      if (def.exclusiveToMaps && !def.exclusiveToMaps.includes(this.map)) continue;
      if (!out.includes(id)) out.push(id);
    }
    return out;
  }

  weightFor(id: TargetKindId, ctx: DirectorContext, phase: PhaseInfo): number {
    const def = TARGETS[id];
    if (!def || def.weight <= 0) return 0;
    let weight = def.weight;
    const biases = PHASE_BIAS[phase.id];
    if (biases) {
      for (const b of biases) if (b.kind === id) weight += b.add;
    }
    // difficulty pushes the demanding species up
    weight *= lerp(0.75, 1.4, clamp(ctx.difficulty - 0.6, 0, 1.35) / 0.75);
    // per-kind saturation
    const active = ctx.activeCounts[id] ?? 0;
    if (active >= def.maxActive) weight = 0;
    else if (active > 0) weight *= 1 / (1 + active * 0.9);
    // zen mode is gentler: punish spam of the hardest kinds
    if (this.mode === 'zen') {
      if (id === 'panzerpelz' || id === 'schnellfeder') weight *= 0.45;
      if (id === 'taeuscher') weight *= 0.5;
    }
    if (id === 'goldschnabel') weight *= clamp(ctx.difficulty, 0.6, 1.6);
    if (id === 'taeuscher') weight *= clamp(0.4 + ctx.difficulty * 0.5, 0.3, 1.1);
    return Math.max(0, weight);
  }

  /** advance time; returns the orders that must spawn now */
  update(dtSec: number, ctx: DirectorContext, difficultyFactor: number, intervalMs: number): SpawnOrder[] {
    this.elapsed += dtSec;
    this.sinceLastSpawn += dtSec * 1000;
    const phase = phaseForProgress(this.modeDurationSec > 0 ? this.elapsed / this.modeDurationSec : this.elapsed / 120);

    if (phase.id !== this.lastPhaseId) {
      this.lastPhaseId = phase.id;
      if (phase.id === 'finale' && !this.finaleFired) {
        this.finaleFired = true;
        this.queueFinale(ctx);
      }
    }

    const cap = ctx.maxActiveOverride ?? SPAWN.maxActiveTargets;
    if (this.elapsed * 1000 < SPAWN.openingGraceMs) return [];
    if (ctx.activeTotal >= cap) return [];

    const interval = intervalMs;
    if (this.sinceLastSpawn < interval) return [];
    this.sinceLastSpawn = 0;

    const kinds = this.availableKinds(ctx);
    if (kinds.length === 0) return [];

    const entries = kinds.map((id) => ({ item: id, weight: this.weightFor(id, ctx, phase) }));
    const totalWeight = entries.reduce((s, e) => s + e.weight, 0);
    if (totalWeight <= 0) return [];

    const chosen = this.rng.weighted(entries);
    const order = this.buildOrder(chosen, difficultyFactor);
    if (order) this.pendingOrders.push(order);
    // occasionally emit a second target for density in the busy phases
    if ((phase.id === 'intense' || phase.id === 'finale') && this.rng.chance(0.32 * clamp(difficultyFactor, 0.5, 1.6))) {
      const second = this.buildOrder(this.rng.weighted(entries), difficultyFactor);
      if (second) this.pendingOrders.push(second);
    }

    const out = this.pendingOrders;
    this.pendingOrders = [];
    return out;
  }

  private get modeDurationSec(): number {
    return MODES[this.mode].durationSec;
  }

  private buildOrder(targetId: TargetKindId, difficulty: number): SpawnOrder | null {
    const def = TARGETS[targetId];
    if (!def) return null;
    const kind = this.pickPathKind(def.pathKinds);
    const speedScale = lerp(0.85, 1.35, clamp((difficulty - 0.6) / 1.35, 0, 1));
    const speed = this.rng.float(def.speedRange[0], def.speedRange[1]) * speedScale;
    const scale = this.rng.float(def.scaleRange[0], def.scaleRange[1]);
    const depthSwing = def.depthSwing;
    const depthStart = clamp(this.rng.float(0.1, 0.9), 0, 1);
    const depthEnd = clamp(depthStart + this.rng.float(-depthSwing, depthSwing), 0, 1);

    const path = generatePath({
      kind,
      targetId,
      rng: this.rng,
      speed,
      depthStart,
      depthEnd,
      windFactor: def.behaviour.windSensitive ? def.behaviour.windSensitive * 0.6 : undefined,
      allowHover: def.behaviour.fleesOnMiss === false,
      durationScale: def.behaviour.windSensitive ? 0.85 : 1,
    });

    const swarm = def.behaviour.swarm;
    const formationSize = swarm
      ? Math.max(3, Math.min(swarm.size, Math.round(swarm.size * lerp(0.6, 1, clamp(difficulty - 0.55, 0, 1)))))
      : 1;

    return {
      targetId,
      path,
      formationSize,
      reason: 'normal',
      scaleHint: scale,
    };
  }

  private pickPathKind(kinds: PathKindId[]): PathKindId {
    if (kinds.length === 0) return 'line';
    return this.rng.pick(kinds);
  }

  /** event / chain helpers ------------------------------------------------- */

  queueBurst(
    targetId: TargetKindId,
    count: number,
    difficulty: number,
    formation: boolean,
    eventId?: string,
    chainId?: string,
    fromEdge?: ScreenEdge,
  ): SpawnOrder[] {
    const orders: SpawnOrder[] = [];
    const def = TARGETS[targetId];
    if (!def) return orders;
    const kind: PathKindId = formation ? 'formation' : this.pickPathKind(def.pathKinds);
    const speed = this.rng.float(def.speedRange[0], def.speedRange[1]) * lerp(0.9, 1.3, clamp(difficulty - 0.6, 0, 1));
    const path = generatePath({
      kind,
      targetId,
      rng: this.rng,
      speed,
      preferFrom: fromEdge,
      durationScale: 0.9,
    });
    orders.push({
      targetId,
      path,
      formationSize: formation ? Math.max(3, count) : 1,
      reason: chainId ? 'chain' : 'event',
      eventId,
      chainId,
      scaleHint: this.rng.float(def.scaleRange[0], def.scaleRange[1]),
    });
    this.pendingOrders.push(...orders);
    return orders;
  }

  private queueFinale(ctx: DirectorContext): void {
    const count = this.mode === 'blitz' ? 8 : 10;
    this.queueBurst('schwarm', count, clamp(ctx.difficulty, 0.8, 1.6), true);
    if (this.rng.chance(0.6)) this.queueBurst('goldschnabel', 1, clamp(ctx.difficulty, 0.9, 1.5), false);
  }

  chainDefFor(id: string): ChainDef | undefined {
    return CHAINS[id];
  }

  /** Random edge for chain reveals so the reveal never spawns on top of the prop. */
  randomEdge(): ScreenEdge {
    return this.rng.pick(['left', 'right', 'left', 'right', 'top']);
  }

  randomSideY(): number {
    return this.rng.float(VIEW.top + 80, VIEW.bottom - 220);
  }

  get elapsedSec(): number {
    return this.elapsed;
  }
}
