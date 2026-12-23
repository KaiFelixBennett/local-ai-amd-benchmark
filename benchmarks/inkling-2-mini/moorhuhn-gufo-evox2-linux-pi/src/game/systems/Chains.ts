/**
 * Chain reactions: scheduled sets of steps with delay.
 * The scene dispatches the resulting events.
 */
import { CHAINS, type ChainStep } from '../../core/config';

export interface DispatchedStep {
  action: ChainStep['action'];
  payload: string | number | undefined;
  chainId: string;
  station: number;
  stationsTotal: number;
}

export class ChainRunner {
  private queue: { atMs: number; chainId: string; step: ChainStep; station: number; stationsTotal: number }[] = [];
  private lastCount = 0;

  /** returns number of stations (non-shake steps) */
  start(chainId: string, nowMs: number): { stations: number; name: string } | null {
    const def = CHAINS[chainId];
    if (!def) return null;
    const stations = def.steps.filter((s) => s.action !== 'shake').length;
    let station = 0;
    for (const step of def.steps) {
      const isStation = step.action !== 'shake';
      this.queue.push({ atMs: nowMs + step.delayMs, chainId, step, station: isStation ? ++station : 0, stationsTotal: stations });
    }
    this.lastCount = stations;
    return { stations, name: def.nameKey };
  }

  tick(nowMs: number): DispatchedStep[] {
    const out: DispatchedStep[] = [];
    const keep: typeof this.queue = [];
    for (const q of this.queue) {
      if (q.atMs <= nowMs) {
        out.push({ action: q.step.action, payload: q.step.payload, chainId: q.chainId, station: q.station, stationsTotal: q.stationsTotal });
      } else keep.push(q);
    }
    this.queue = keep;
    return out;
  }

  get pending(): number { return this.queue.length; }

  destroy(): void {
    this.queue = [];
  }
}
