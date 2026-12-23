import { EVENTS } from './config';
import type { EventKind, ModeId } from './types';
import { SeededRandom } from './rng';

export interface ActiveEvent {
  kind: EventKind;
  startedAt: number;
  endsAt: number;
  multiplier: number;
}

const CLASSIC_SCHEDULE: Array<{ at: number; kinds: EventKind[] }> = [
  { at: 16000, kinds: ['fog', 'wind'] },
  { at: 36000, kinds: ['goldenFlock', 'balloons'] },
  { at: 56000, kinds: ['storm', 'massStart'] },
  { at: 76000, kinds: ['moon', 'fireflies', 'timeRift'] },
  { at: 98000, kinds: ['featherstorm', 'storm'] },
];

export class EventDirector {
  active: ActiveEvent | null = null;
  private readonly random: SeededRandom;
  private readonly mode: ModeId;
  private scheduleIndex = 0;
  private nextRandomAt = 20000;
  private readonly schedule: Array<{ at: number; kinds: EventKind[] }>;

  constructor(seed: number, mode: ModeId, location: 'fen' | 'cliffs' | 'moon') {
    this.random = new SeededRandom(seed ^ 0xa53c9e17);
    this.mode = mode;
    this.schedule = CLASSIC_SCHEDULE.map((entry) => ({
      ...entry,
      at: entry.at * this.timeScale(),
    }));
    if (location === 'cliffs' && this.schedule[0]) this.schedule[0].kinds = ['wind', 'storm'];
    if (location === 'moon' && this.schedule[0]) this.schedule[0].kinds = ['fireflies', 'fog'];
  }

  private timeScale(): number {
    return this.mode === 'blitz' ? 0.5 : this.mode === 'precision' ? 0.84 : 1;
  }

  update(elapsed: number): ActiveEvent | null {
    if (this.active && elapsed >= this.active.endsAt) this.active = null;
    const next = this.schedule[this.scheduleIndex];
    if (next && elapsed >= next.at && !this.active) {
      const kind = this.random.pick(next.kinds);
      const config = EVENTS[kind];
      this.active = {
        kind,
        startedAt: elapsed,
        endsAt: elapsed + config.duration * this.timeScale(),
        multiplier: config.multiplier,
      };
      this.scheduleIndex += 1;
    }
    if (!this.active && this.mode === 'endless' && elapsed >= this.nextRandomAt) {
      const kinds: EventKind[] = [
        'fog',
        'wind',
        'storm',
        'goldenFlock',
        'moon',
        'massStart',
        'balloons',
        'fireflies',
        'timeRift',
        'frogConcert',
        'featherstorm',
      ];
      const kind = this.random.pick(kinds);
      const config = EVENTS[kind];
      this.active = {
        kind,
        startedAt: elapsed,
        endsAt: elapsed + config.duration,
        multiplier: config.multiplier,
      };
      this.nextRandomAt = elapsed + 24000;
    }
    return this.active;
  }

  force(kind: EventKind, elapsed: number): ActiveEvent {
    const config = EVENTS[kind];
    this.active = {
      kind,
      startedAt: elapsed,
      endsAt: elapsed + config.duration,
      multiplier: config.multiplier,
    };
    return this.active;
  }
}
