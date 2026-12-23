/**
 * Event scheduler — picks the next event from a small pool at deterministic marks.
 * Returns the event that started/ended this frame.
 */
import { EVENTS, type EventDef } from '../../core/config';
import type { Rng } from '../../core/rng';

export interface ActiveEvent {
  def: EventDef;
  startedAt: number;
  endsAt: number;
}

export class EventScheduler {
  private rng: Rng;
  private lastEventId: string | null = null;
  private nextAtMs = 0;
  active: ActiveEvent | null = null;

  constructor(rng: Rng, opts: { firstAtMs?: number } = {}) {
    this.rng = rng;
    this.nextAtMs = opts.firstAtMs ?? 12000;
  }

  allEvents(): EventDef[] { return EVENTS; }

  /** call every frame */
  tick(nowMs: number): { started?: EventDef; ended?: EventDef } {
    if (this.active && nowMs >= this.active.endsAt) {
      const ended = this.active.def;
      this.active = null;
      this.nextAtMs = nowMs + this.rng.range(14000, 26000);
      return { ended };
    }
    if (!this.active && nowMs >= this.nextAtMs) {
      const pool = EVENTS.filter((e) => e.id !== this.lastEventId);
      const def = pool[Math.floor(this.rng.next() * pool.length)]!;
      this.active = { def, startedAt: nowMs, endsAt: nowMs + def.durationMs };
      this.lastEventId = def.id;
      return { started: def };
    }
    return {};
  }

  activeTimeMs(nowMs: number): number {
    if (!this.active) return 0;
    return Math.max(0, this.active.endsAt - nowMs);
  }

  activeFraction(nowMs: number): number {
    if (!this.active) return 0;
    const total = this.active.endsAt - this.active.startedAt;
    return total > 0 ? (this.active.endsAt - nowMs) / total : 0;
  }
}
