import { createRng, type Rng } from '../rng/seeded-rng';
import {
  EVENT_DEFINITIONS,
  eventDefinition,
  type EventDefinition,
  type EventTypeId,
} from './event-definitions';
import { eventsForMap } from '../maps/map-content';
import type { MapId } from '../maps/map-definitions';

/**
 * Deterministic event scheduler: idle → announcing → active → cooldown.
 * Driven by round elapsed time so the same seed and elapsed sequence always
 * produce the same schedule.
 */
export type EventState =
  | { kind: 'idle' }
  | { kind: 'announcing'; id: EventTypeId; untilMs: number }
  | { kind: 'active'; id: EventTypeId; untilMs: number }
  | { kind: 'cooldown'; untilMs: number };

export interface EventTransition {
  type: 'announced' | 'started' | 'ended';
  id: EventTypeId;
}

/** No event may activate during the calm round entry. */
export const CALM_ENTRY_MS = 10_000;
/** Minimum time between two event activations. */
export const MIN_COOLDOWN_MS = 8_000;
/** Minimum time between one event ending and the next announcement. */
export const MIN_GAP_AFTER_END_MS = 2_000;

export class EventDirector {
  private state: EventState = { kind: 'idle' };
  private lastElapsedMs = 0;
  private lastActivationMs = Number.NEGATIVE_INFINITY;
  private lastEndMs = Number.NEGATIVE_INFINITY;
  private pendingDurationMs = 0;
  private forcedId: EventTypeId | null = null;
  private readonly rng: Rng;
  /** Map-scoped event pool; undefined means every event is eligible. */
  private readonly mapId: MapId | undefined;

  constructor(seed: number, mapId?: MapId) {
    this.rng = createRng(seed);
    this.mapId = mapId;
  }

  get current(): EventState {
    return this.state;
  }

  get activeId(): EventTypeId | null {
    return this.state.kind === 'active' ? this.state.id : null;
  }

  /** Forces the next scheduled event (dev/verification helper). */
  forceNext(id: EventTypeId): void {
    this.forcedId = id;
  }

  /** Advances the state machine; returns transitions since the last call. */
  update(elapsedMs: number): EventTransition[] {
    const dt = elapsedMs - this.lastElapsedMs;
    this.lastElapsedMs = elapsedMs;
    if (dt <= 0) return [];
    const transitions: EventTransition[] = [];
    // Bounded loop: one transition per state change, at most a few per tick.
    for (let guard = 0; guard < 8; guard += 1) {
      if (this.state.kind === 'idle' || this.state.kind === 'cooldown') {
        const earliest =
          this.state.kind === 'idle'
            ? CALM_ENTRY_MS
            : Math.max(
                this.state.untilMs,
                this.lastActivationMs + MIN_COOLDOWN_MS,
                this.lastEndMs + MIN_GAP_AFTER_END_MS,
              );
        if (elapsedMs < earliest) break;
        const definition = this.pickDefinition();
        this.pendingDurationMs = this.rng.range(definition.minDurationMs, definition.maxDurationMs);
        this.state = {
          kind: 'announcing',
          id: definition.id,
          untilMs: elapsedMs + definition.announceLeadMs,
        };
        transitions.push({ type: 'announced', id: definition.id });
        continue;
      }
      if (this.state.kind === 'announcing') {
        if (elapsedMs < this.state.untilMs) break;
        this.state = {
          kind: 'active',
          id: this.state.id,
          untilMs: elapsedMs + this.pendingDurationMs,
        };
        this.lastActivationMs = elapsedMs;
        transitions.push({ type: 'started', id: this.state.id });
        continue;
      }
      if (elapsedMs < this.state.untilMs) break;
      const id = this.state.id;
      this.lastEndMs = elapsedMs;
      this.state = {
        kind: 'cooldown',
        untilMs: Math.max(
          elapsedMs + MIN_GAP_AFTER_END_MS,
          this.lastActivationMs + MIN_COOLDOWN_MS,
        ),
      };
      transitions.push({ type: 'ended', id });
    }
    return transitions;
  }

  private pickDefinition(): EventDefinition {
    // Forced ids bypass the map filter (dev/verification helper).
    if (this.forcedId) {
      const forced = this.forcedId;
      this.forcedId = null;
      return eventDefinition(forced);
    }
    // Map filtering happens before the weighted pick so seeded schedules
    // stay deterministic per map.
    const pool = this.mapId ? eventsForMap(this.mapId) : EVENT_DEFINITIONS;
    const total = pool.reduce((sum, d) => sum + d.weight, 0);
    let roll = this.rng.next() * total;
    for (const definition of pool) {
      if (roll < definition.weight) return definition;
      roll -= definition.weight;
    }
    // Floating-point edge case: fall back to the last definition.
    const last = pool[pool.length - 1];
    if (!last) throw new Error('event registry is empty');
    return last;
  }
}