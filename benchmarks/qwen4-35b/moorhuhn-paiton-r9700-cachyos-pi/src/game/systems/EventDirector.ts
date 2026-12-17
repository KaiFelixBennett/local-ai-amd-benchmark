/**
 * Event director: schedules dynamic round events (fog, wind, storm, golden
 * swarm, …), announces them and exposes their mechanical modifiers
 * (score multiplier, spawn rate, wind push, time scale) to the scene.
 */

import { EVENTS, eventsForMap, type EventDef, type EventId } from "../../config/events";
import type { Rng } from "../../logic/rng";
import type { MapId } from "../../config/maps";

export type SpecialKind = NonNullable<EventDef["special"]>;

export interface EventModifiers {
  scoreMultiplier: number;
  spawnRate: number;
  windPush: number;
  timeScale: number;
  tint: number | null;
  ambient?: { wind?: number; water?: number; critters?: number };
}

const NO_MODS: EventModifiers = {
  scoreMultiplier: 1,
  spawnRate: 1,
  windPush: 0,
  timeScale: 1,
  tint: null,
};

export class EventDirector {
  private rng: Rng;
  private mapId: MapId;
  private eventRate: number;
  private candidates: EventId[];
  private nextIn: number;
  private active: { def: EventDef; left: number } | null = null;
  private mods: EventModifiers = { ...NO_MODS };

  constructor(rng: Rng, mapId: MapId, eventRate: number) {
    this.rng = rng;
    this.mapId = mapId;
    this.eventRate = eventRate;
    this.candidates = eventsForMap(mapId);
    this.nextIn = this.scheduleDelay();
  }

  private scheduleDelay(): number {
    if (this.eventRate <= 0) return Infinity;
    return this.rng.range(16, 30) / this.eventRate;
  }

  get activeEvent(): EventDef | null {
    return this.active?.def ?? null;
  }

  get modifiers(): EventModifiers {
    return this.mods;
  }

  /**
   * Advance timers. Returns the event id when one just started or ended so
   * the scene can react (announce, specials, ambience).
   */
  tick(
    dt: number,
  ): { started?: EventDef; ended?: EventDef; special?: SpecialKind } {
    if (this.active) {
      this.active.left -= dt;
      if (this.active.left <= 0) {
        const def = this.active.def;
        this.active = null;
        this.mods = { ...NO_MODS };
        this.nextIn = this.scheduleDelay();
        return { ended: def };
      }
    } else {
      this.nextIn -= dt;
      if (this.nextIn <= 0 && this.candidates.length > 0) {
        const id = this.rng.weighted(this.candidates, this.candidates.map(() => 1));
        if (id) {
          const def = EVENTS[id];
          this.active = { def, left: def.duration };
          this.mods = {
            scoreMultiplier: def.scoreMultiplier,
            spawnRate: def.spawnRate,
            windPush: def.windPush ?? 0,
            timeScale: def.timeScale ?? 1,
            tint: def.tint ?? null,
            ambient: def.ambient,
          };
          return { started: def, special: def.special };
        }
      }
    }
    return {};
  }

  /** Scripted event (map special event, boss intro drama, tutorial). */
  trigger(id: EventId): { started?: EventDef; special?: SpecialKind } | null {
    if (this.active) return null;
    const def = EVENTS[id];
    if (!def) return null;
    this.active = { def, left: def.duration };
    this.mods = {
      scoreMultiplier: def.scoreMultiplier,
      spawnRate: def.spawnRate,
      windPush: def.windPush ?? 0,
      timeScale: def.timeScale ?? 1,
      tint: def.tint ?? null,
      ambient: def.ambient,
    };
    return { started: def, special: def.special };
  }

  /** Force the map's special event once (dramaturgy beat). */
  triggerMapSpecial(): { started?: EventDef; special?: SpecialKind } | null {
    const mapSpecial = this.candidates.find((id) => EVENTS[id].maps?.includes(this.mapId));
    if (mapSpecial) return this.trigger(mapSpecial);
    return this.trigger(this.candidates[0]);
  }
}