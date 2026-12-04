/**
 * Event director: announces and runs timed round events. Deterministic from the
 * round seed; honours phase windows, map/mode restrictions and once-per-round.
 */

import { ROUND_EVENTS, type RoundEventDef } from '../config/events';
import { MODES } from '../config/modes';
import type { Rng } from '../core/rng';
import type { GameModeId, MapId } from '../core/types';
import { clamp } from '../core/math';

export interface ActiveEvent {
  def: RoundEventDef;
  /** seconds since round start when the event began (announcement starts here) */
  startedAt: number;
  endsAt: number;
  /** announcing = warning banner, mechanics not applied yet */
  state: 'announcing' | 'active';
}

export interface EventContext {
  progress: number;
  difficulty: number;
  combo: number;
  bossPending: boolean;
}

export interface EventTickResult {
  started: ActiveEvent | null;
  ended: ActiveEvent | null;
  announcement: { def: RoundEventDef; secondsLeft: number } | null;
}

export class EventDirector {
  private readonly rng: Rng;
  private readonly mode: GameModeId;
  private readonly map: MapId;
  private elapsed = 0;
  private nextCheck = 0;
  private activeValue: ActiveEvent | null = null;
  private readonly used = new Set<string>();
  private eventsSeenValue = 0;

  constructor(rng: Rng, mode: GameModeId, map: MapId) {
    this.rng = rng;
    this.mode = mode;
    this.map = map;
    this.nextCheck = 6 + rng.float(0, 4);
  }

  get active(): ActiveEvent | null {
    return this.activeValue;
  }

  get eventsSeen(): number {
    return this.eventsSeenValue;
  }

  reset(): void {
    this.elapsed = 0;
    this.activeValue = null;
    this.used.clear();
    this.eventsSeenValue = 0;
    this.nextCheck = 6 + this.rng.float(0, 4);
  }

  candidates(ctx: EventContext): RoundEventDef[] {
    const modeDef = MODES[this.mode];
    if (!modeDef.eventsEnabled && !ctx.bossPending) return [];
    return ROUND_EVENTS.filter((def) => {
      if (def.id === 'event.miniboss') return false; // bosses are queued explicitly
      if (def.oncePerRound && this.used.has(def.id)) return false;
      if (def.maps && !def.maps.includes(this.map)) return false;
      if (def.modes && !def.modes.includes(this.mode)) return false;
      if (def.minDifficulty !== undefined && ctx.difficulty < def.minDifficulty) return false;
      const [lo, hi] = def.progressRange;
      if (ctx.progress < lo || ctx.progress > hi) return false;
      return true;
    });
  }

  update(dtSec: number, ctx: EventContext): EventTickResult {
    this.elapsed += dtSec;
    const result: EventTickResult = { started: null, ended: null, announcement: null };

    if (this.activeValue) {
      const def = this.activeValue.def;
      const sinceStart = this.elapsed - this.activeValue.startedAt;
      if (sinceStart >= def.announceSec) {
        this.activeValue.state = 'active';
      } else {
        result.announcement = { def, secondsLeft: def.announceSec - sinceStart };
      }
      if (this.elapsed >= this.activeValue.endsAt) {
        result.ended = this.activeValue;
        this.activeValue = null;
      }
      return result;
    }

    if (ctx.bossPending) {
      const bossDef = ROUND_EVENTS.find((e) => e.id === 'event.miniboss');
      if (bossDef) {
        const started = this.begin(bossDef, ctx);
        if (started) result.started = started;
        return result;
      }
    }

    if (this.elapsed < this.nextCheck) return result;
    this.nextCheck = this.elapsed + 7 + this.rng.float(0, 6);

    const pool = this.candidates(ctx);
    if (pool.length === 0) return result;
    const weightScale = MODES[this.mode].eventWeightScale;
    const picked = this.rng.weighted(
      pool.map((def) => {
        let w = def.weight * weightScale;
        if (def.id === this.mapSpecialEventId()) w *= 2.1;
        if (def.progressRange[1] >= 1 && ctx.progress > 0.85) w *= 3;
        return { item: def, weight: w };
      }),
    );
    const started = this.begin(picked, ctx);
    if (started) result.started = started;
    return result;
  }

  private begin(def: RoundEventDef, ctx: EventContext): ActiveEvent | null {
    if (this.activeValue) return null;
    const duration = def.durationSec * (this.mode === 'zen' ? 0.8 : 1);
    this.activeValue = {
      def,
      startedAt: this.elapsed,
      endsAt: this.elapsed + duration,
      state: 'announcing',
    };
    if (def.oncePerRound) this.used.add(def.id);
    else this.used.add(def.id); // no back-to-back repeats inside one round
    this.eventsSeenValue += 1;
    void ctx;
    return this.activeValue;
  }

  /** Force an event (used by scripted chain reveals or the tutorial). */
  forceEvent(id: string, ctx: EventContext): ActiveEvent | null {
    const def = ROUND_EVENTS.find((e) => e.id === id);
    if (!def) return null;
    return this.begin(def, ctx);
  }

  clearEvent(): void {
    this.activeValue = null;
  }

  private mapSpecialEventId(): string {
    return { nebelmoor: 'event.mistbank', sturmklippen: 'event.rainfront', mondbruch: 'event.timetear' }[
      this.map
    ];
  }

  /** aggregate modifiers for the currently active event (neutral while announcing) */
  get modifiers(): {
    windX: number;
    windGust: number;
    fog: number;
    timeScale: number;
    scoreMult: number;
    spawnIntervalScale: number;
    tint: { color: string; alpha: number } | null;
    rain: 'none' | 'light' | 'heavy' | null;
    lightning: boolean;
    fireflies: number;
    sparkleColor: string | null;
    extraKinds: string[];
  } {
    const def = this.activeValue && this.activeValue.state === 'active' ? this.activeValue.def : undefined;
    const e = def?.effects ?? {};
    return {
      windX: e.windX ?? 0,
      windGust: e.windGust ?? 0,
      fog: e.fogDelta ?? 0,
      timeScale: e.timeScale ?? 1,
      scoreMult: e.scoreMult ?? 1,
      spawnIntervalScale: e.spawnIntervalScale ?? 1,
      tint: e.tint ?? null,
      rain: e.rainOverride ?? null,
      lightning: e.lightning ?? false,
      fireflies: e.fireflies ?? 0,
      sparkleColor: e.sparkleColor ?? null,
      extraKinds: e.extraSpawnKinds ?? [],
    };
  }

  get elapsedSec(): number {
    return this.elapsed;
  }

  get progress(): number {
    return clamp(this.elapsed / 120, 0, 1);
  }
}
