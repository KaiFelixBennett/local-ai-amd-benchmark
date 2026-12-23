/**
 * Chain reaction tracker. Pure state machine over map chain definitions:
 * shooting a prop can arm the next station; hitting every station of a chain
 * within the time window completes it and grants the reward.
 */
import type { ChainDef, MapConfig } from '../config/maps';

export interface ChainState {
  chainId: string;
  /** props that currently count as "next station" */
  armed: Set<string>;
  /** stations already hit (deduplicated) */
  done: Set<string>;
  started: boolean;
  completed: boolean;
  startedAt: number;
  lastHitAt: number;
}

export interface ChainHitResult {
  accepted: boolean;
  chainId: string | null;
  stationLabel: string | null;
  completedChain: ChainDef | null;
  /** props that just became armed */
  armedNow: string[];
}

const CHAIN_WINDOW_MS = 6000;

export class ChainTracker {
  private states = new Map<string, ChainState>();
  private map: MapConfig;

  constructor(map: MapConfig) {
    this.map = map;
    for (const chain of map.chains) {
      this.states.set(chain.id, {
        chainId: chain.id,
        armed: new Set(),
        done: new Set(),
        started: false,
        completed: false,
        startedAt: 0,
        lastHitAt: 0,
      });
    }
  }

  /** Is this prop currently an armed chain station? */
  isArmed(propId: string): boolean {
    for (const s of this.states.values()) {
      if (s.armed.has(propId)) return true;
    }
    return false;
  }

  chainDef(chainId: string): ChainDef | undefined {
    return this.map.chains.find((c) => c.id === chainId);
  }

  private stationOf(chainId: string, propId: string) {
    const def = this.chainDef(chainId)!;
    return def.stations.find((st) => st.propId === propId);
  }

  /**
   * Report a shot on `propId`. Returns whether the chain accepted it and what
   * happened (station armed, chain completed…).
   */
  hit(propId: string, now: number): ChainHitResult {
    // 1) prop is an armed next station → advance
    for (const s of this.states.values()) {
      if (s.completed || !s.armed.has(propId)) continue;
      const def = this.chainDef(s.chainId)!;
      const station = this.stationOf(s.chainId, propId);
      if (!station) continue;
      s.armed.delete(propId);
      s.done.add(propId);
      s.lastHitAt = now;
      if (s.done.size >= def.stations.length) {
        s.completed = true;
        s.armed.clear();
        return {
          accepted: true,
          chainId: s.chainId,
          stationLabel: station.labelKey,
          completedChain: def,
          armedNow: [],
        };
      }
      const armedNow: string[] = [];
      for (const nextId of station.leadsTo) {
        if (!s.done.has(nextId) && !s.armed.has(nextId)) {
          s.armed.add(nextId);
          armedNow.push(nextId);
        }
      }
      return {
        accepted: true,
        chainId: s.chainId,
        stationLabel: station.labelKey,
        completedChain: null,
        armedNow,
      };
    }

    // 2) prop starts a chain (station 0) and the chain is fresh
    for (const def of this.map.chains) {
      const s = this.states.get(def.id)!;
      if (s.completed || s.started) continue;
      if (def.stations[0].propId !== propId) continue;
      if (now - s.lastHitAt > CHAIN_WINDOW_MS || !s.started) {
        s.started = true;
        s.startedAt = now;
        s.lastHitAt = now;
        s.done.add(propId);
        const armedNow: string[] = [];
        for (const nextId of def.stations[0].leadsTo) {
          if (!s.armed.has(nextId)) {
            s.armed.add(nextId);
            armedNow.push(nextId);
          }
        }
        return {
          accepted: true,
          chainId: def.id,
          stationLabel: def.stations[0].labelKey,
          completedChain: null,
          armedNow,
        };
      }
    }
    return {
      accepted: false,
      chainId: null,
      stationLabel: null,
      completedChain: null,
      armedNow: [],
    };
  }

  /** Expire stale chains (no hit within the window). */
  update(now: number): string[] {
    const expired: string[] = [];
    for (const s of this.states.values()) {
      if (s.started && !s.completed && now - s.lastHitAt > CHAIN_WINDOW_MS) {
        s.started = false;
        s.armed.clear();
        s.done.clear();
        expired.push(s.chainId);
      }
    }
    return expired;
  }

  /** Progress of a chain in stations (for HUD/debug). */
  stationsHit(chainId: string): number {
    const s = this.states.get(chainId);
    if (!s) return 0;
    return s.done.size;
  }

  /** True when any chain currently has an armed next station. */
  isArmedAny(): boolean {
    for (const s of this.states.values()) {
      if (s.armed.size > 0) return true;
    }
    return false;
  }

  /** Label key of the first armed station (for the HUD hint). */
  armedLabel(): string | null {
    for (const s of this.states.values()) {
      for (const propId of s.armed) {
        const def = this.chainDef(s.chainId);
        const station = def?.stations.find((st) => st.propId === propId);
        if (station) return station.labelKey;
      }
    }
    return null;
  }

  reset(): void {
    for (const s of this.states.values()) {
      s.armed.clear();
      s.done.clear();
      s.started = false;
      s.completed = false;
      s.startedAt = 0;
      s.lastHitAt = 0;
    }
  }
}
