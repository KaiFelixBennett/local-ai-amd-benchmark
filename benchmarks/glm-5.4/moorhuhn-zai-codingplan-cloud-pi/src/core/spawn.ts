/**
 * datengetriebener Spawn Director. Entscheidet anhand von Phase, Schwierigkeit,
 * aktuellem Ereignis und Karten-Gewichten, welches Ziel mit welcher Flugbahn
 * erscheint. Rein deterministisch für gegebenen Seed.
 */
import { TARGETS, type EventDef, type ModeDef, type PhaseDef } from './config';
import { createPath, formationOffsets, type FlightPath } from './paths';
import type { Rng } from './rng';
import type { BossId, MapId, PathKind, TargetId } from './types';

export type SpawnContext = {
  phase: PhaseDef;
  phaseIndex: number;
  difficulty: number;
  activeCount: number;
  elapsedSec: number;
  event: EventDef | null;
};

export type SpawnDecision = {
  target: TargetId;
  paths: FlightPath[];
  speed: number;
  isBoss: boolean;
  /** Ballons: gewährt Bonuszeit. */
  bonusTime: boolean;
  /** Kennzeichnet Ereignis-Spawns (z. B. goldener Schwarm). */
  tag: string | null;
};

export type SpawnDirectorOptions = {
  mode: ModeDef;
  map: MapId;
  mapWeights: Partial<Record<TargetId, number>>;
  rng: Rng;
  width: number;
  height: number;
};

export const MAP_WEIGHTS: Record<MapId, Partial<Record<TargetId, number>>> = {
  mistmoor: { mistwhisper: 1.7, goldbeak: 1.25, moorflatter: 1.2 },
  stormcliffs: { stormbird: 24, curvesailer: 1.6, swiftfeather: 1.5, moorflatter: 0.8 },
  moonmarsh: { mistwhisper: 1.6, trickster: 1.6, goldbeak: 1.15, corkscrew: 1.3 },
  frostmoor: {
    armorplume: 1.8,
    curvesailer: 1.4,
    stormbird: 1.5,
    swiftfeather: 1.2,
    trickster: 0.6,
  },
};

export class SpawnDirector {
  readonly mode: ModeDef;
  readonly map: MapId;
  private readonly mapWeights: Partial<Record<TargetId, number>>;
  private readonly rng: Rng;
  private readonly width: number;
  private readonly height: number;
  private timer = 0;
  private nextIntervalSec = 1.2;
  readonly counts: Partial<Record<TargetId, number>> = {};
  totalSpawned = 0;
  lastIntervalSec = 0;

  constructor(o: SpawnDirectorOptions) {
    this.mode = o.mode;
    this.map = o.map;
    this.mapWeights = o.mapWeights;
    this.rng = o.rng;
    this.width = o.width;
    this.height = o.height;
  }

  /** Aktuelle Spawngewichte (für Debug und Tests). */
  weightsFor(ctx: Pick<SpawnContext, 'phaseIndex' | 'event'>): {
    ids: TargetId[];
    weights: number[];
  } {
    const ids: TargetId[] = [];
    const weights: number[] = [];
    for (const def of Object.values(TARGETS)) {
      let w = def.weight * (this.mapWeights[def.id] ?? 1);
      if (def.minPhase > ctx.phaseIndex) w = 0;
      if (def.traits.includes('boss') || def.id === 'balloon') w = 0;
      if (def.onlyDuringEvents.length > 0) {
        w = ctx.event && def.onlyDuringEvents.includes(ctx.event.id) ? w : 0;
      }
      if (ctx.event) {
        switch (ctx.event.id) {
          case 'fog':
            if (def.id === 'mistwhisper') w *= 3;
            break;
          case 'wind':
          case 'storm':
          case 'rainFront':
            if (def.id === 'curvesailer') w *= 1.5;
            if (def.id === 'swiftfeather') w *= 1.3;
            break;
          case 'fullMoon':
            if (def.id === 'mistwhisper') w *= 1.5;
            break;
          case 'featherStorm':
            if (def.id === 'flockling') w *= 2;
            break;
        }
      }
      if (this.mode.zen) {
        if (def.id === 'trickster') w *= 0.4;
        if (def.id === 'armorplume') w *= 0.7;
        if (def.id === 'swiftfeather') w *= 0.8;
      }
      if (w > 0) {
        ids.push(def.id);
        weights.push(w);
      }
    }
    return { ids, weights };
  }

  pickTarget(ctx: Pick<SpawnContext, 'phaseIndex' | 'event'>): TargetId {
    const { ids, weights } = this.weightsFor(ctx);
    if (ids.length === 0) return 'moorflatter';
    return this.rng.weighted(ids, weights);
  }

  /** Basis-Spawnintervall für die aktuelle Situation. */
  intervalFor(ctx: SpawnContext): number {
    const diffMul = 0.6 + 0.4 * ctx.difficulty;
    const eventMul = ctx.event ? ctx.event.spawnMul : 1;
    return ctx.phase.spawnInterval / (this.mode.spawnRateMul * diffMul * eventMul);
  }

  /**
   * Wird pro Frame aufgerufen. Gibt höchstens eine Spawn-Entscheidung zurück,
   * wenn das Intervall abgelaufen ist und das Limit aktiver Ziele nicht erreicht ist.
   */
  update(dtSec: number, ctx: SpawnContext): SpawnDecision | null {
    this.timer += dtSec;
    if (this.timer < this.nextIntervalSec) return null;
    const maxActive = Math.round(
      ctx.phase.maxActive * (ctx.event ? Math.min(1.5, ctx.event.spawnMul) : 1),
    );
    if (ctx.activeCount >= maxActive) {
      this.timer = this.nextIntervalSec;
      return null;
    }
    this.timer = 0;
    this.nextIntervalSec = this.intervalFor(ctx) * this.rng.range(0.82, 1.18);
    this.lastIntervalSec = this.nextIntervalSec;
    return this.decide(ctx);
  }

  /** Erzeugt eine Entscheidung (Ziel + Flugbahn(en)). */
  decide(ctx: SpawnContext, forcedTarget?: TargetId): SpawnDecision {
    const id = forcedTarget ?? this.pickTarget(ctx);
    const def = TARGETS[id];
    const formation =
      def.traits.includes('formation') ||
      (!forcedTarget && this.rng.chance(ctx.phase.formationChance));
    if (formation) {
      return this.formation(ctx, def.traits.includes('formation') ? id : 'flockling');
    }
    return this.single(id, ctx, null);
  }

  single(id: TargetId, ctx: SpawnContext, tag: string | null): SpawnDecision {
    const def = TARGETS[id];
    const speed = this.speedFor(def.speed, ctx.difficulty);
    const path = createPath(this.rng.pick(def.paths), {
      width: this.width,
      height: this.height,
      speed,
      depth: this.rng.range(def.depth[0], def.depth[1]),
      depthEnd: def.traits.includes('depthShifter') ? undefined : undefined,
      rng: this.rng,
      noBottomEntry: def.traits.includes('boss') || id === 'balloon',
      fromEdge: id === 'balloon' ? 'bottom' : undefined,
    });
    this.count(id);
    return {
      target: id,
      paths: [path],
      speed,
      isBoss: def.traits.includes('boss'),
      bonusTime: false,
      tag,
    };
  }

  formation(ctx: SpawnContext, id: TargetId): SpawnDecision {
    const def = TARGETS[id];
    const count = this.rng.int(5, 7) + Math.floor(ctx.phaseIndex / 2);
    const offsets = formationOffsets(count, 52);
    const speed = this.speedFor(def.speed, ctx.difficulty);
    const kind = this.rng.pick(def.paths.filter((p) => p !== 'formation')) as PathKind;
    const fromEdge = this.rng.chance(0.8) ? (this.rng.chance(0.5) ? 'left' : 'right') : 'top';
    const paths = offsets.map((off) =>
      createPath(kind, {
        width: this.width,
        height: this.height,
        speed,
        depth: this.rng.range(def.depth[0], def.depth[1]),
        rng: this.rng,
        formationOffset: off,
        fromEdge,
      }),
    );
    this.count(id, count);
    return { target: id, paths, speed, isBoss: false, bonusTime: false, tag: 'flock' };
  }

  /** Geschwindigkeit abhängig von Zieldefinition, Schwierigkeit und Karte. */
  speedFor(range: readonly [number, number], difficulty: number): number {
    const base = this.rng.range(range[0], range[1]);
    const diffMul = 0.85 + 0.25 * Math.min(1.6, Math.max(0.6, difficulty));
    const mapMul = this.map === 'stormcliffs' ? 1.15 : 1;
    return base * diffMul * mapMul;
  }

  /** Ereignis-Spezialspawns. Gibt mehrere Entscheidungen zurück. */
  eventSpecials(kind: EventDef['special'], ctx: SpawnContext): SpawnDecision[] {
    const out: SpawnDecision[] = [];
    switch (kind) {
      case 'goldSwarm': {
        const n = 6;
        for (let i = 0; i < n; i++) out.push(this.single('goldbeak', ctx, 'goldSwarm'));
        break;
      }
      case 'reedRush': {
        const n = 12;
        for (let i = 0; i < n; i++) {
          const d = this.single('moorflatter', ctx, 'reedRush');
          out.push(d);
        }
        break;
      }
      case 'balloons': {
        const n = 8;
        for (let i = 0; i < n; i++) {
          const d = this.single('balloon', ctx, 'balloons');
          d.bonusTime = this.rng.chance(0.25);
          out.push(d);
        }
        break;
      }
      case 'featherStorm': {
        for (let i = 0; i < 3; i++) out.push(this.formation(ctx, 'flockling'));
        for (let i = 0; i < 4; i++) out.push(this.single('swiftfeather', ctx, 'featherStorm'));
        break;
      }
      default:
        break;
    }
    return out;
  }

  /** Wählt einen Mini-Boss passend zur Karte und Phase. */
  pickBoss(): BossId {
    const w: Record<BossId, number> = {
      bossIronmoor: 40,
      bossAcrobat: this.map === 'stormcliffs' ? 50 : 30,
      bossNightshade: this.map === 'moonmarsh' ? 45 : 25,
    };
    return this.rng.weighted(['bossIronmoor', 'bossAcrobat', 'bossNightshade'] as BossId[], [
      w.bossIronmoor,
      w.bossAcrobat,
      w.bossNightshade,
    ]);
  }

  spawnBoss(id?: BossId): SpawnDecision {
    const boss = id ?? this.pickBoss();
    const def = TARGETS[boss];
    const speed = this.speedFor(def.speed, 1);
    const path = createPath(this.rng.pick(def.paths), {
      width: this.width,
      height: this.height,
      speed,
      depth: def.depth[1],
      rng: this.rng,
      noBottomEntry: true,
      fromEdge: this.rng.chance(0.5) ? 'left' : 'right',
    });
    this.count(boss);
    return { target: boss, paths: [path], speed, isBoss: true, bonusTime: false, tag: 'boss' };
  }

  private count(id: TargetId, n = 1): void {
    this.counts[id] = (this.counts[id] ?? 0) + n;
    this.totalSpawned += n;
  }
}
