/**
 * Achievement / challenge engine. Pure state machine fed with round events.
 * Definitions live in config/achievements.ts; this module only tracks
 * progress and unlocks, so tests can drive it without any game code.
 */

export type AchTrack =
  | "noMissStreak"
  | "perfectStreak"
  | "swarmClear"
  | "bossNoMiss"
  | "chainStations"
  | "goldDuringStorm"
  | "accuracy80"
  | "hiddenFound"
  | "totalScore"
  | "roundsPlayed";

export interface AchievementDef {
  id: string;
  track: AchTrack;
  /** Progress needed to unlock. */
  target: number;
}

export type AchEvent =
  | { type: "hit"; birdId: string; perfect: boolean }
  | { type: "miss" }
  | { type: "swarmCleared"; killed: number; total: number; durationMs: number }
  | { type: "bossKilled"; missFree: boolean }
  | { type: "chain"; stations: number }
  | { type: "goldDuringStorm" }
  | { type: "hiddenFound"; mapId: string; objectId: string; totalOnMap: number }
  | { type: "roundEnded"; accuracy: number; hits: number; score: number }
  | { type: "roundStarted" };

export interface AchProgressEntry {
  progress: number;
  unlocked: boolean;
}

export type AchState = Record<string, AchProgressEntry>;

export class AchievementEngine {
  private state: AchState = {};
  private noMiss = 0;
  private perfect = 0;

  constructor(private defs: AchievementDef[], initial: AchState = {}) {
    this.state = { ...initial };
    for (const def of defs) {
      if (!this.state[def.id]) this.state[def.id] = { progress: 0, unlocked: false };
    }
  }

  getState(): AchState {
    return this.state;
  }

  private bump(id: string, value: number, absolute = false): boolean {
    const entry = this.state[id];
    if (!entry || entry.unlocked) return false;
    const def = this.defs.find((d) => d.id === id);
    if (!def) return false;
    const next = absolute ? Math.max(entry.progress, value) : entry.progress + value;
    if (next >= def.target) {
      entry.progress = def.target;
      entry.unlocked = true;
      return true;
    }
    entry.progress = next;
    return false;
  }

  /** Apply one event. Returns the ids that just unlocked. */
  apply(event: AchEvent): string[] {
    const unlocked: string[] = [];
    const unlock = (id: string): void => {
      if (this.bump(id, Number.POSITIVE_INFINITY, true)) unlocked.push(id);
    };

    switch (event.type) {
      case "hit": {
        this.noMiss += 1;
        if (event.perfect) this.perfect += 1;
        else this.perfect = 0;
        for (const def of this.defs) {
          if (def.track === "noMissStreak" && this.bump(def.id, this.noMiss, true))
            unlocked.push(def.id);
          if (def.track === "perfectStreak" && this.bump(def.id, this.perfect, true))
            unlocked.push(def.id);
        }
        break;
      }
      case "miss": {
        this.noMiss = 0;
        this.perfect = 0;
        break;
      }
      case "swarmCleared": {
        if (event.total >= 4 && event.killed >= event.total && event.durationMs <= 3000) {
          for (const def of this.defs)
            if (def.track === "swarmClear") unlock(def.id);
        }
        break;
      }
      case "bossKilled": {
        if (event.missFree) {
          for (const def of this.defs)
            if (def.track === "bossNoMiss") unlock(def.id);
        }
        break;
      }
      case "chain": {
        for (const def of this.defs)
          if (def.track === "chainStations" && this.bump(def.id, event.stations, true))
            unlocked.push(def.id);
        break;
      }
      case "goldDuringStorm": {
        for (const def of this.defs)
          if (def.track === "goldDuringStorm") unlock(def.id);
        break;
      }
      case "hiddenFound": {
        // event.totalOnMap carries the absolute number of hidden objects
        // found on that map (cumulative across rounds).
        for (const def of this.defs) {
          if (def.track === "hiddenFound" && this.bump(def.id, event.totalOnMap, true))
            unlocked.push(def.id);
        }
        break;
      }
      case "roundEnded": {
        for (const def of this.defs) {
          if (def.track === "accuracy80" && event.hits >= 15 && event.accuracy >= 0.8)
            unlock(def.id);
          if (def.track === "totalScore" && this.bump(def.id, event.score, true))
            unlocked.push(def.id);
        }
        break;
      }
      case "roundStarted": {
        for (const def of this.defs)
          if (def.track === "roundsPlayed" && this.bump(def.id, 1))
            unlocked.push(def.id);
        break;
      }
    }
    return unlocked;
  }
}

/** Merge persisted progress into an engine (for the menu display). */
export function mergeAchState(
  defs: AchievementDef[],
  saved: AchState,
): AchState {
  const out: AchState = {};
  for (const def of defs) {
    out[def.id] = saved[def.id] ?? { progress: 0, unlocked: false };
  }
  return out;
}