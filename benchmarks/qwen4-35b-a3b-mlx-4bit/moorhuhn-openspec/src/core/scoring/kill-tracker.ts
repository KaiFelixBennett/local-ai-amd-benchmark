/** Multikill and swarm-bonus detection from recent kill history. Pure. */

export interface KillTrackerOptions {
  /** Window for multikill detection (ms). */
  multiKillWindowMs?: number;
  /** Window for swarm (same-type) counting (ms). */
  swarmWindowMs?: number;
}

export interface KillFeedback {
  multiKill: boolean;
  /** Kills of the same target type inside the swarm window (incl. this one). */
  swarmCount: number;
}

interface KillRecord {
  at: number;
  id: string;
}

export class KillTracker {
  private readonly multiKillWindowMs: number;
  private readonly swarmWindowMs: number;
  private readonly kills: KillRecord[] = [];

  constructor(options: KillTrackerOptions = {}) {
    this.multiKillWindowMs = options.multiKillWindowMs ?? 1200;
    this.swarmWindowMs = options.swarmWindowMs ?? 1500;
  }

  registerKill(now: number, id: string): KillFeedback {
    this.kills.push({ at: now, id });
    this.prune(now);

    let recentKills = 0;
    let swarmCount = 0;
    for (const kill of this.kills) {
      if (now - kill.at <= this.multiKillWindowMs) recentKills += 1;
      if (now - kill.at <= this.swarmWindowMs && kill.id === id) swarmCount += 1;
    }
    return { multiKill: recentKills >= 2, swarmCount };
  }

  private prune(now: number): void {
    const cutoff = now - Math.max(this.multiKillWindowMs, this.swarmWindowMs);
    while (this.kills.length > 0 && (this.kills[0]?.at ?? Infinity) < cutoff) {
      this.kills.shift();
    }
  }
}