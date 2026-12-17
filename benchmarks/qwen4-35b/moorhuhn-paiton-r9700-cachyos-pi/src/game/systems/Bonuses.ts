/**
 * Bonus trackers: chain reactions (ordered object hits within a time
 * window) and swarm wipe-outs (all formation members within a time limit).
 */

import type { ChainDef } from "../../config/environment";

const CHAIN_WINDOW_S = 5;

export interface ChainHitResult {
  chainId: string;
  completed: boolean;
  stations: number;
  /** Next object id the player should hit (chain step activated). */
  next?: string;
}

export class ChainTracker {
  private progress = new Map<string, { step: number; lastHit: number }>();

  constructor(private chains: ChainDef[]) {}

  /**
   * Register a hit on an environment object. Returns chain information when
   * the object belongs to a chain.
   */
  hit(objectId: string, nowS: number): ChainHitResult | null {
    for (const chain of this.chains) {
      const idx = chain.steps.indexOf(objectId);
      if (idx < 0) continue;

      if (idx === 0) {
        this.progress.set(chain.id, { step: 0, lastHit: nowS });
        return {
          chainId: chain.id,
          completed: false,
          stations: 1,
          next: chain.steps[1],
        };
      }

      const prog = this.progress.get(chain.id);
      if (
        prog &&
        prog.step === idx - 1 &&
        nowS - prog.lastHit <= CHAIN_WINDOW_S
      ) {
        const step = idx;
        prog.step = step;
        prog.lastHit = nowS;
        if (step === chain.steps.length - 1) {
          this.progress.delete(chain.id);
          return {
            chainId: chain.id,
            completed: true,
            stations: chain.steps.length,
          };
        }
        return {
          chainId: chain.id,
          completed: false,
          stations: step + 1,
          next: chain.steps[step + 1],
        };
      }
    }
    return null;
  }

  /** Expire stale chain progress. */
  update(nowS: number): void {
    for (const [id, prog] of this.progress) {
      if (nowS - prog.lastHit > CHAIN_WINDOW_S) this.progress.delete(id);
    }
  }

  reset(): void {
    this.progress.clear();
  }

  rewardFor(chainId: string): number {
    return this.chains.find((c) => c.id === chainId)?.reward ?? 0;
  }
}

export interface SwarmInfo {
  total: number;
  killed: number;
  startS: number;
}

export class SwarmTracker {
  private swarms = new Map<number, SwarmInfo>();
  private nextId = 1;

  begin(total: number, nowS: number): number {
    const id = this.nextId++;
    this.swarms.set(id, { total, killed: 0, startS: nowS });
    return id;
  }

  /** Register a swarm member killed. Returns clear info when all are down. */
  kill(id: number, nowS: number): { cleared: boolean; durationMs: number } | null {
    const swarm = this.swarms.get(id);
    if (!swarm) return null;
    swarm.killed += 1;
    if (swarm.killed >= swarm.total) {
      this.swarms.delete(id);
      return { cleared: true, durationMs: (nowS - swarm.startS) * 1000 };
    }
    return null;
  }

  /** Drop swarms that were never completed and got too old. */
  update(nowS: number): void {
    for (const [id, swarm] of this.swarms) {
      if (nowS - swarm.startS > 12) this.swarms.delete(id);
    }
  }

  reset(): void {
    this.swarms.clear();
  }
}