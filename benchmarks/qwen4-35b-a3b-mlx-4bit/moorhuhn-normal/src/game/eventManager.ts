import type { EventId, MapId, PhaseTag, TargetId } from '../core/types';
import { EVENTS, getEvent, type EventDef, type ParticleKind } from '../config/events';
import type { Rng } from '../core/rng';

export interface EventHooks {
  onAnnounce(nameKey: string, descKey: string): void;
  /** Mass flush: spawn `count` targets bursting from the ground/reeds. */
  onGroundFlush(count: number): void;
  /** Bonus balloon event: release `count` balloons. */
  onBalloons(count: number): void;
  /** Lightning strike during a storm event. */
  onLightning(): void;
  /** Startle pulse (frog concert etc.) — birds nearby flap away. */
  onStartlePulse(): void;
}

/** Particle kinds that map to the continuous weather layer. */
const WEATHER_KINDS: ReadonlySet<ParticleKind> = new Set(['rain', 'leaves', 'fireflies', 'mist', 'spores']);

export function isWeatherKind(kind: ParticleKind | null): boolean {
  return kind !== null && WEATHER_KINDS.has(kind);
}

/**
 * Owns the dynamic-event lifecycle: weighted random scheduling between
 * events, forced events (boss intro, featherstorm finale), and the merged
 * effect getters the hunt scene polls every frame.
 *
 * Only one event is active at a time. After an event ends, the next one is
 * scheduled 6–14 s later (shortened by the director's eventBoost).
 */
export class EventManager {
  private mapId: MapId;
  private rng: Rng;
  private hooks: EventHooks;

  private activeDef: EventDef | null = null;
  private activeEndsAtMs = 0;
  private nextEventAtMs = Infinity;
  private nextLightningAtMs = Infinity;
  private nextStartleAtMs = Infinity;

  constructor(mapId: MapId, rng: Rng, hooks: EventHooks) {
    this.mapId = mapId;
    this.rng = rng;
    this.hooks = hooks;
  }

  /** Arm the first event schedule (call at round start). */
  start(nowMs: number): void {
    this.nextEventAtMs = nowMs + this.rng.range(9000, 17000);
  }

  update(nowMs: number, phase: PhaseTag, eventBoost: number): void {
    // Expire the active event.
    if (this.activeDef && nowMs >= this.activeEndsAtMs) {
      this.activeDef = null;
      const gap = this.rng.range(6000, 14000) / (1 + eventBoost * 0.6);
      this.nextEventAtMs = nowMs + gap;
    }

    if (this.activeDef) {
      const fx = this.activeDef.effects;
      // Periodic lightning.
      if (fx.lightning && nowMs >= this.nextLightningAtMs) {
        this.hooks.onLightning();
        this.nextLightningAtMs = nowMs + this.rng.range(2600, 6200);
      }
      // Periodic startle pulses.
      if (fx.startlePulse !== undefined && nowMs >= this.nextStartleAtMs) {
        this.hooks.onStartlePulse();
        this.nextStartleAtMs = nowMs + fx.startlePulse;
      }
      return;
    }

    // Schedule/roll the next random event.
    if (nowMs >= this.nextEventAtMs) {
      const def = this.pickEvent(phase, eventBoost);
      if (def) {
        this.beginActive(def, nowMs);
      } else {
        this.nextEventAtMs = nowMs + 4000;
      }
    }
  }

  /** Force a specific event (boss_appearance, featherstorm, map special). */
  forceEvent(id: EventId, nowMs: number): void {
    const def = getEvent(id);
    // A forced event replaces whatever is running.
    this.activeDef = null;
    this.beginActive(def, nowMs);
  }

  private pickEvent(phase: PhaseTag, boost: number): EventDef | null {
    const pool = EVENTS.filter(
      (e) =>
        e.weight > 0 &&
        (e.maps === undefined || e.maps.includes(this.mapId)) &&
        (e.phases === undefined || e.phases.includes(phase)),
    );
    if (pool.length === 0) return null;
    const entries = pool.map((e) => ({ item: e, weight: e.weight * (1 + boost * 0.5) }));
    return this.rng.weighted(entries);
  }

  private beginActive(def: EventDef, nowMs: number): void {
    this.activeDef = def;
    this.activeEndsAtMs = nowMs + def.durationMs;
    this.hooks.onAnnounce(def.nameKey, def.descKey);

    const fx = def.effects;
    if (fx.groundFlush !== undefined) this.hooks.onGroundFlush(fx.groundFlush);
    if (fx.balloons !== undefined) this.hooks.onBalloons(fx.balloons);
    if (fx.startlePulse !== undefined) this.nextStartleAtMs = nowMs + fx.startlePulse * 0.5;
    if (fx.lightning) {
      this.nextLightningAtMs = nowMs + this.rng.range(900, 2200);
    }
  }

  // ---------------------------------------------------------------- getters

  get active(): EventDef | null {
    return this.activeDef;
  }

  get activeId(): EventId | null {
    return this.activeDef?.id ?? null;
  }

  /** 0..1 progress through the active event (0 when none). */
  getActiveFrac(nowMs: number): number {
    if (!this.activeDef) return 0;
    const total = this.activeDef.durationMs;
    const left = this.activeEndsAtMs - nowMs;
    return Math.min(1, Math.max(0, 1 - left / total));
  }

  get windX(): number {
    return this.activeDef?.effects.windX ?? 0;
  }

  get timeScale(): number {
    return this.activeDef?.effects.timeScale ?? 1;
  }

  get spawnMul(): number {
    return this.activeDef?.effects.spawnMul ?? 1;
  }

  get speedMul(): number {
    return this.activeDef?.effects.speedMul ?? 1;
  }

  get fog(): number {
    return this.activeDef?.effects.fog ?? 0;
  }

  get tint(): number {
    return this.activeDef?.effects.tint ?? 0;
  }

  get allowTargets(): readonly TargetId[] {
    return this.activeDef?.effects.allowTargets ?? [];
  }

  get particles(): ParticleKind | null {
    return this.activeDef?.effects.particles ?? null;
  }

  get musicIntensity(): number | null {
    return this.activeDef?.effects.musicIntensity ?? null;
  }

  get lightning(): boolean {
    return this.activeDef?.effects.lightning ?? false;
  }

  /** True while any event is running (used by spawner event gates). */
  get activeIds(): readonly EventId[] {
    return this.activeDef ? [this.activeDef.id] : [];
  }

  /** Stop everything (round end / quit). */
  clear(): void {
    this.activeDef = null;
    this.nextEventAtMs = Infinity;
    this.nextLightningAtMs = Infinity;
    this.nextStartleAtMs = Infinity;
  }
}