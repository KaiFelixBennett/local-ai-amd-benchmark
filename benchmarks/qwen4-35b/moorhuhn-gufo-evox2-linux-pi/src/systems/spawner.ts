/**
 * Spawn & event direction. Data driven, seeded and deterministic: given the
 * same seed and the same time/phase inputs the produced spawn sequence is
 * identical (the daily challenge relies on this).
 */
import { BALANCE } from '../config/balance';
import { EVENT_LIST, eventsForMap, type EventConfig } from '../config/events';
import { MAPS } from '../config/maps';
import { MODES } from '../config/modes';
import { SPECIES, SPECIES_LIST, speciesAvailableFor } from '../config/species';
import { Rng } from '../core/rng';
import { clamp } from '../core/math';
import type { DirectorState } from './director';
import { buildPath, formationOffset, type PathParams } from './paths';
import type { MapId, ModeId, SpeciesId } from '../core/types';

export interface SpawnContext {
  /** ms since round start */
  now: number;
  /** 0..5 phase index from the mode phase plan */
  phase: number;
  /** 0..1 progress through the round (0 for endless) */
  timeFrac: number;
  mapId: MapId;
  mode: ModeId;
  activeEvent: EventConfig | null;
  director: DirectorState;
  activeCount: number;
}

export interface SpawnRequest {
  species: SpeciesId;
  path: PathParams;
  formationId?: number;
  formationIndex?: number;
  formationTotal?: number;
  /** ms to wait before actually spawning (staggering) */
  delayMs: number;
  /** request kind for UI/debug */
  kind: 'normal' | 'formation' | 'burst' | 'boss' | 'massStart';
}

export interface ScheduledEvent {
  event: EventConfig;
  startMs: number;
  endMs: number;
}

export interface BossScheduleEntry {
  species: SpeciesId;
  atMs: number;
}

/** Resolve phase index from a mode phase plan. */
export function phaseForTime(mode: ModeId, now: number): number {
  const plan = MODES[mode].phasePlan;
  for (let i = 0; i < plan.length; i++) {
    if (now < plan[i]) return i;
  }
  return plan.length - 1;
}

export class SpawnDirector {
  private rng: Rng;
  private nextSpawnAt = 0;
  private nextFormationAt = 0;
  private formationCounter = 0;
  private scheduledEvents: ScheduledEvent[] = [];
  private eventCursor = 0;
  private bossSchedule: BossScheduleEntry[] = [];
  private spawnedBosses = new Set<number>();
  private mode: ModeId;
  private mapId: MapId;
  private playerLevel: number;

  constructor(seed: number, mode: ModeId, mapId: MapId, playerLevel: number) {
    this.rng = new Rng(seed ^ 0x51ab3f);
    this.mode = mode;
    this.mapId = mapId;
    this.playerLevel = playerLevel;
    this.scheduleTimeline();
    this.nextSpawnAt = this.rng.range(600, 1400);
    this.nextFormationAt = this.rng.range(9000, 14000);
  }

  /** Pre-compute event windows and boss appearances for the round. */
  private scheduleTimeline(): void {
    const plan = MODES[this.mode].phasePlan;
    const isEndless = this.mode === 'endless';
    const candidates = eventsForMap(this.mapId).filter((e) => e.id !== 'featherstorm');
    const specialId = MAPS[this.mapId].specialEventId;

    const pickEvent = (exclude: string[]): EventConfig => {
      const pool = candidates.filter((e) => !exclude.includes(e.id));
      const weights = pool.map((e) => e.weight);
      return this.rng.weighted(pool, weights) ?? candidates[0];
    };

    if (isEndless) {
      // endless: events every ~35s, rotating
      let t = 20_000;
      let i = 0;
      while (t < 20 * 60_000) {
        const ev = pickEvent(this.scheduledEvents.map((s) => s.event.id));
        this.scheduledEvents.push({ event: ev, startMs: t, endMs: t + ev.durationMs });
        t += ev.durationMs + this.rng.range(14_000, 24_000);
        i++;
        void i;
      }
      // featherstorm finale every 90 seconds
      let ft = 75_000;
      const fs = EVENT_LIST.find((e) => e.id === 'featherstorm')!;
      while (ft < 20 * 60_000) {
        this.scheduledEvents.push({ event: fs, startMs: ft, endMs: ft + fs.durationMs });
        ft += 90_000;
      }
    } else {
      // special event at the start of phase 2 (the "event" phase)
      const evStart = plan[2];
      const first = this.rng.chance(0.4)
        ? (EVENT_LIST.find((e) => e.id === specialId) ?? pickEvent([]))
        : pickEvent([]);
      this.scheduledEvents.push({
        event: first,
        startMs: evStart,
        endMs: evStart + first.durationMs,
      });
      // occasional second event during climax
      if (this.rng.chance(0.65)) {
        const second = pickEvent([first.id, specialId]);
        const s2 = plan[4] + this.rng.range(2000, 8000);
        this.scheduledEvents.push({
          event: second,
          startMs: s2,
          endMs: s2 + second.durationMs,
        });
      }
      // spectacular finale
      const finale = EVENT_LIST.find((e) => e.id === 'featherstorm')!;
      const fStart = plan[5] - finale.durationMs - 1000;
      this.scheduledEvents.push({ event: finale, startMs: fStart, endMs: plan[5] + 4000 });
    }

    // boss schedule
    const bossPool: SpeciesId[] = ['bossIronbeak', 'bossAcrobat', 'bossNightshade'];
    if (!isEndless) {
      const mid = plan[3];
      const first = this.rng.weighted(bossPool, [
        4,
        this.playerLevel >= 3 ? 3 : 1,
        this.mapId === 'moon' || this.playerLevel >= 6 ? 3 : 1,
      ]);
      if (first) this.bossSchedule.push({ species: first, atMs: mid + 1500 });
      if (this.playerLevel >= 5 && this.rng.chance(0.6)) {
        const second = this.rng.pick(bossPool.filter((b) => b !== first));
        if (second) this.bossSchedule.push({ species: second, atMs: plan[4] + 6000 });
      }
    } else {
      let bt = 50_000;
      while (bt < 20 * 60_000) {
        const b = this.rng.pick(bossPool)!;
        this.bossSchedule.push({ species: b, atMs: bt });
        bt += this.rng.range(55_000, 80_000);
      }
    }

    this.scheduledEvents.sort((a, b) => a.startMs - b.startMs);
  }

  get events(): ScheduledEvent[] {
    return this.scheduledEvents;
  }

  /** Currently active scheduled event (or null). */
  activeEventAt(now: number): EventConfig | null {
    while (
      this.eventCursor < this.scheduledEvents.length &&
      this.scheduledEvents[this.eventCursor].endMs <= now
    ) {
      this.eventCursor++;
    }
    for (let i = this.eventCursor; i < this.scheduledEvents.length; i++) {
      const s = this.scheduledEvents[i];
      if (s.startMs > now) break;
      if (now >= s.startMs && now <= s.endMs) return s.event;
    }
    return null;
  }

  /** Boss entries whose time has come and that were not spawned yet. */
  dueBosses(now: number): BossScheduleEntry[] {
    const due: BossScheduleEntry[] = [];
    this.bossSchedule.forEach((b, i) => {
      if (!this.spawnedBosses.has(i) && now >= b.atMs) {
        this.spawnedBosses.add(i);
        due.push(b);
      }
    });
    return due;
  }

  /** Upcoming event for the HUD ("next: storm in 12s"). */
  nextEvent(now: number): ScheduledEvent | null {
    for (const s of this.scheduledEvents) {
      if (s.startMs > now) return s;
    }
    return null;
  }

  /** Main update. Returns due spawn requests (possibly empty). */
  update(ctx: SpawnContext): SpawnRequest[] {
    const out: SpawnRequest[] = [];
    const modeCfg = MODES[this.mode];

    if (ctx.now < this.nextSpawnAt) return out;
    if (ctx.activeCount >= this.directorCap(ctx)) {
      // at concurrency cap: skip this spawn slot (daily runs stay reproducible
      // because the decision sequence itself is seed-driven)
      this.nextSpawnAt = ctx.now + 200;
      return out;
    }

    // mass start event: burst spawn
    if (ctx.activeEvent?.massStart && this.rng.chance(0.5)) {
      const count = this.rng.int(4, 7);
      for (let i = 0; i < count; i++) {
        const species = this.rng.chance(0.6) ? 'flapper' : 'swarmlet';
        out.push(this.makeRequest(ctx, species, 'massStart', i * 160));
      }
      this.nextSpawnAt = ctx.now + BALANCE.spawn.baseIntervalMs * 1.6;
      return out;
    }

    // golden swarm burst
    if (ctx.activeEvent?.goldenSwarm && this.rng.chance(0.12)) {
      const count = this.rng.int(2, 4);
      for (let i = 0; i < count; i++) {
        out.push(this.makeRequest(ctx, 'goldbeak', 'burst', i * 420));
      }
      this.nextSpawnAt = ctx.now + BALANCE.spawn.baseIntervalMs * 2;
      return out;
    }

    // formations
    if (ctx.now >= this.nextFormationAt && ctx.phase >= 1) {
      this.nextFormationAt = ctx.now + this.rng.range(9000, 16000);
      this.formationCounter++;
      const total = this.rng.int(5, 8);
      const baseParams = buildPath(this.rng, 'formation');
      for (let i = 0; i < total; i++) {
        out.push({
          ...this.makeRequestRaw(ctx, 'swarmlet', baseParams, 0, 'formation'),
          formationId: this.formationCounter,
          formationIndex: i,
          formationTotal: total,
          delayMs: i * 130,
          path: formationOffset(baseParams, i, total),
        });
      }
      return out;
    }

    // single spawn
    out.push(this.makeRequest(ctx, this.pickSpecies(ctx), 'normal', 0));
    const base = BALANCE.spawn.baseIntervalMs;
    const phaseRate = [1.25, 1, 0.9, 1, 0.8, 0.72][clamp(ctx.phase, 0, 5)];
    const interval = (base * phaseRate * ctx.director.intervalScale) / modeCfg.spawnRateScale;
    this.nextSpawnAt =
      ctx.now + Math.max(BALANCE.spawn.minIntervalMs, interval * this.rng.range(0.75, 1.3));
    return out;
  }

  private directorCap(ctx: SpawnContext): number {
    return Math.min(BALANCE.spawn.maxConcurrentHard, ctx.director.maxConcurrent);
  }

  /** Weighted species pick respecting map, phase and active event. */
  pickSpecies(ctx: SpawnContext): SpeciesId {
    const pool: SpeciesId[] = [];
    const weights: number[] = [];
    for (const s of SPECIES_LIST) {
      if (s.boss) continue;
      if (s.id === 'swarmlet') continue; // formations only
      if (!speciesAvailableFor(s.id, ctx.mapId)) continue;
      if (!s.phases.includes(ctx.phase)) continue;
      if (s.id === 'stormwing' && !ctx.activeEvent) continue;
      if (s.id === 'stormwing' && ctx.activeEvent && !this.stormEventRelevant(ctx.activeEvent)) {
        continue;
      }
      let w = s.spawnWeight;
      if (ctx.activeEvent?.spawnBonus?.[s.id]) w *= ctx.activeEvent.spawnBonus[s.id]!;
      if (ctx.activeEvent?.forceStormWings && s.id === 'stormwing') w *= 6;
      // rare species benefit from the director boost
      if (w <= 5) w *= ctx.director.rareBoost;
      // decoys mimic gold during golden events
      if (s.decoy && ctx.activeEvent?.goldenSwarm) w *= 3;
      pool.push(s.id);
      weights.push(w);
    }
    return this.rng.weighted(pool, weights) ?? 'flapper';
  }

  private stormEventRelevant(ev: EventConfig): boolean {
    return Boolean(ev.wind || ev.rain || ev.forceStormWings || ev.massStart);
  }

  private makeRequest(
    ctx: SpawnContext,
    species: SpeciesId,
    kind: SpawnRequest['kind'],
    delayMs: number,
  ): SpawnRequest {
    const style = this.pickStyle(ctx, species);
    const speedScale = ctx.director.speedScale;
    const path = buildPath(this.rng, style);
    // scale duration by species speed & director speed
    const cfg = SPECIES[species];
    const avgSpeed = (cfg.speed[0] + cfg.speed[1]) / 2;
    const travel = Math.hypot(
      path.points[path.points.length - 1].x - path.points[0].x,
      path.points[path.points.length - 1].y - path.points[0].y,
    );
    path.durationMs = clamp((travel / (avgSpeed * speedScale)) * 1000, 2600, 11_000);
    return { species, path, delayMs, kind };
  }

  private makeRequestRaw(
    ctx: SpawnContext,
    species: SpeciesId,
    path: PathParams,
    delayMs: number,
    kind: SpawnRequest['kind'],
  ): SpawnRequest {
    void ctx;
    return { species, path, delayMs, kind };
  }

  private pickStyle(ctx: SpawnContext, species: SpeciesId) {
    const cfg = SPECIES[species];
    let styles = cfg.flightStyles.filter((f) => f !== 'formation');
    if (styles.length === 0) styles = ['linear'];
    // during strong wind prefer windRide for gliders
    if (species === 'glider' && ctx.activeEvent?.wind) {
      return this.rng.chance(0.5) ? ('windRide' as const) : (this.rng.pick(styles) ?? 'linear');
    }
    return this.rng.pick(styles) ?? 'linear';
  }
}
