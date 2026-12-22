import { BOSS_CONFIGS, bossForMap, type BossId } from '../../config/bosses';
import { EVENT_CONFIGS, type EventId } from '../../config/events';
import { MAP_CONFIGS, type MapId } from '../../config/maps';
import type { ModeConfig } from '../../config/modes';
import { SeededRng } from '../../core/rng';

export interface TimelineEntry {
  eventId: EventId;
  startMs: number;
  endMs: number;
  durationMs: number;
  bossId?: BossId;
  deterministicTag?: string;
}

export interface EventTransition {
  started: TimelineEntry | null;
  ended: TimelineEntry | null;
  active: TimelineEntry | null;
}

const GENERAL_EVENTS: readonly EventId[] = [
  'fog',
  'crosswind',
  'thunderstorm',
  'goldenSwarm',
  'balloonBonus',
  'rainFront',
  'frogChoir',
  'fireflyNight',
  'timeRift',
  'featherstorm',
];

export class EventDirector {
  private readonly mode: ModeConfig;
  private readonly mapId: MapId;
  private readonly rng: SeededRng;
  private readonly timeline: TimelineEntry[];
  private cursor = 0;
  private current: TimelineEntry | null = null;
  private endlessNextStartMs = 27_000;
  private endlessEventCount = 0;

  constructor(mode: ModeConfig, mapId: MapId, seed: number) {
    this.mode = mode;
    this.mapId = mapId;
    this.rng = new SeededRng(seed ^ 0x51ed270b);
    this.timeline = mode.durationMs === null ? [] : this.buildFiniteTimeline(mode.durationMs);
  }

  get active(): TimelineEntry | null {
    return this.current;
  }

  get allScheduled(): readonly TimelineEntry[] {
    return this.timeline;
  }

  update(elapsedMs: number): EventTransition {
    let started: TimelineEntry | null = null;
    let ended: TimelineEntry | null = null;

    if (this.current && elapsedMs >= this.current.endMs) {
      ended = this.current;
      this.current = null;
      if (this.mode.durationMs === null) {
        this.scheduleNextEndless(elapsedMs);
      }
    }

    if (!this.current) {
      if (this.mode.durationMs === null) {
        if (this.endlessEventCount === 0 && elapsedMs === 0) {
          // Endlosmodus startet bewusst ohne Event, damit der Einstieg ruhig bleibt.
        }
        if (elapsedMs >= this.endlessNextStartMs) {
          started = this.createEndlessEvent(elapsedMs);
          this.current = started;
          this.endlessEventCount++;
        }
      } else {
        while (this.cursor < this.timeline.length && (this.timeline[this.cursor]?.startMs ?? Infinity) <= elapsedMs) {
          const candidate = this.timeline[this.cursor++]!;
          if (elapsedMs < candidate.endMs) {
            started = candidate;
            this.current = candidate;
            break;
          }
        }
      }
    }

    return { started, ended, active: this.current };
  }

  /** Beendet den aktuellen Boss-Event sofort (Sieg oder Entkommen). */
  forceFinishCurrent(): void {
    if (!this.current) return;
    const wasBoss = this.current.eventId === 'boss';
    this.current = null;
    if (this.mode.durationMs === null && wasBoss) this.scheduleNextEndless(this.endlessNextStartMs);
  }

  private scheduleNextEndless(elapsedMs: number): void {
    const pressure = Math.min(0.42, elapsedMs / 260_000);
    const min = 13_000 * (1 - pressure);
    const max = 24_000 * (1 - pressure);
    this.endlessNextStartMs = elapsedMs + Math.round(this.rng.range(min, max));
  }

  private createEndlessEvent(elapsedMs: number): TimelineEntry {
    const map = MAP_CONFIGS[this.mapId];
    let eventId: EventId;
    const useBoss = this.mode.bossEnabled && (this.endlessEventCount + 1) % 4 === 0;
    if (useBoss) {
      eventId = 'boss';
    } else if (this.endlessEventCount % 3 === 0) {
      eventId = map.specialEvent;
    } else {
      const pool = [...GENERAL_EVENTS];
      eventId = this.rng.pick(pool);
    }
    return this.makeEntry(eventId, elapsedMs, elapsedMs + 5000);
  }

  private makeEntry(eventId: EventId, startMs: number, fallbackEnd: number): TimelineEntry {
    const bossId = eventId === 'boss' ? bossForMap(this.mapId) : undefined;
    let durationMs: number;
    let endMs = fallbackEnd;
    if (eventId === 'boss' && bossId) {
      const boss = BOSS_CONFIGS[bossId];
      durationMs = boss.introMs + boss.fightMs + 250;
      endMs = startMs + durationMs;
    } else {
      const cfg = EVENT_CONFIGS[eventId];
      durationMs = cfg.durationMs;
      endMs = startMs + durationMs;
    }
    return { eventId, startMs, endMs, durationMs, bossId };
  }

  private buildFiniteTimeline(durationMs: number): TimelineEntry[] {
    const entries: TimelineEntry[] = [];
    if (this.mode.eventCount <= 0) return entries;
    const map = MAP_CONFIGS[this.mapId];

    const specialStart = Math.round(durationMs * 0.34);
    entries.push(this.makeEntry(map.specialEvent, specialStart, specialStart + EVENT_CONFIGS[map.specialEvent].durationMs));

    if (this.mode.eventCount >= 3) {
      const available = map.eventPool.filter((id) => id !== map.specialEvent && id !== 'featherstorm');
      if (available.length > 0) {
        const picked = this.rng.pick(available);
        const start = Math.round(durationMs * 0.785);
        const entry = this.makeEntry(picked, start, start + EVENT_CONFIGS[picked].durationMs);
        entries.push(entry);
      }
    }

    if (this.mode.bossEnabled) {
      const bossId = bossForMap(this.mapId);
      const boss = BOSS_CONFIGS[bossId];
      const start = Math.round(durationMs * (durationMs <= 110_000 ? 0.58 : 0.575));
      const duration = boss.introMs + boss.fightMs + 250;
      entries.push({
        eventId: 'boss',
        startMs: start,
        endMs: start + duration,
        durationMs: duration,
        bossId,
      });
    }

    if (this.mode.eventCount >= 2) {
      const start = Math.round(durationMs * 0.89);
      const end = Math.max(start + 4000, durationMs + 1000);
      entries.push({
        eventId: 'featherstorm',
        startMs: start,
        endMs: end,
        durationMs: EVENT_CONFIGS.featherstorm.durationMs,
      });
    }

    return entries.sort((a, b) => a.startMs - b.startMs);
  }
}
