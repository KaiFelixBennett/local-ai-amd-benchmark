import { EVENT_DEFINITIONS, MODES } from '../config';
import type { EventKind, MapId, ModeId, TargetKind } from '../types';
import { EVENT_SCHEDULES } from '../game/content';
import type { SeededRandom } from './rng';

export interface ActiveEvent {
  kind: EventKind;
  remaining: number;
  multiplier: number;
}

export interface EventTrigger {
  kind: EventKind;
  titleKey: string;
  subtitleKey: string;
  duration: number;
  multiplier: number;
  bossKind?: TargetKind;
  effect?: 'flock' | 'balloons' | 'slow' | 'golden';
}

const EVENT_KINDS: EventKind[] = ['fog', 'wind', 'storm', 'golden-flock', 'moon', 'mass-start', 'balloons', 'rain-front', 'frog-concert', 'fireflies', 'time-rift'];
const BOSSES: TargetKind[] = ['boss-gepanzert', 'boss-akrobat', 'boss-nacht'];

export class EventDirector {
  active: ActiveEvent | null = null;
  private readonly schedule: { at: number; kind: EventKind }[] = [];
  private cursor = 0;
  private readonly rng: SeededRandom;
  private readonly mode: ModeId;

  constructor(mode: ModeId, map: MapId, rng: SeededRandom) {
    this.mode = mode;
    this.rng = rng.fork('events');
    const duration = MODES[mode].duration;
    const source = EVENT_SCHEDULES[map];
    const scale = mode === 'blitz' ? .62 : mode === 'tutorial' ? 1.4 : 1;
    for (const item of source) {
      const at = item.at * scale;
      if (!duration || at < duration - 5) this.schedule.push({ at, kind: item.kind });
    }
    if (duration > 0 && mode !== 'tutorial') {
      const finalAt = Math.max(20, duration - 12);
      if (!this.schedule.some((item) => item.kind === 'featherstorm')) this.schedule.push({ at: finalAt, kind: 'featherstorm' });
    }
    this.schedule.sort((a, b) => a.at - b.at);
  }

  update(elapsed: number, delta: number): EventTrigger[] {
    const triggers: EventTrigger[] = [];
    if (this.active) {
      this.active.remaining = Math.max(0, this.active.remaining - delta);
      if (this.active.remaining === 0) this.active = null;
    }
    while (this.cursor < this.schedule.length && this.schedule[this.cursor].at <= elapsed) {
      triggers.push(this.trigger(this.schedule[this.cursor].kind));
      this.cursor += 1;
    }
    if (this.mode === 'endless' && this.cursor >= this.schedule.length) {
      const at = (this.schedule[this.schedule.length - 1]?.at ?? 0) + 18;
      this.schedule.push({ at, kind: this.rng.pick(EVENT_KINDS) });
    }
    return triggers;
  }

  trigger(kind: EventKind): EventTrigger {
    const definition = EVENT_DEFINITIONS[kind];
    const trigger: EventTrigger = {
      kind,
      titleKey: definition.titleKey,
      subtitleKey: definition.subtitleKey,
      duration: definition.duration,
      multiplier: definition.multiplier,
    };
    if (kind === 'boss') trigger.bossKind = this.rng.pick(BOSSES);
    if (kind === 'mass-start') trigger.effect = 'flock';
    if (kind === 'balloons') trigger.effect = 'balloons';
    if (kind === 'time-rift') trigger.effect = 'slow';
    if (kind === 'golden-flock') trigger.effect = 'golden';
    this.active = { kind, remaining: definition.duration, multiplier: definition.multiplier };
    return trigger;
  }

  phase(elapsed: number): string {
    const duration = MODES[this.mode].duration;
    if (this.mode === 'tutorial') return 'tutorial';
    if (!duration) return elapsed < 30 ? 'intro' : elapsed < 90 ? 'middle' : 'finale';
    const progress = elapsed / duration;
    if (progress < .08) return 'intro';
    if (progress < .3) return 'warmup';
    if (progress < .58) return 'middle';
    if (progress < .78) return 'recovery';
    if (progress < .94) return 'finale';
    return 'featherstorm';
  }
}
