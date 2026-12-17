/**
 * Small typed event bus. Game systems communicate through this instead of
 * touching each other's state or the DOM directly.
 */

import type { RoundResult } from "../logic/rank";
import type { MapId } from "../config/maps";

export interface GameEvents {
  "hud:update": {
    timeLeft: number;
    score: number;
    combo: number;
    multiplier: number;
    windowLeft: number;
    ammo: { state: string; rounds: number; reserve: number; progress: number };
    eventName?: string;
    boss?: { name: string; hp: number; maxHp: number } | null;
  };
  "score:popup": { x: number; y: number; points: number; perfect: boolean; label?: string };
  "hitmarker": { x: number; y: number; perfect: boolean };
  "event:announce": { nameKey: string; id: string };
  "event:ended": { id: string };
  "toast": { key: string; params?: (string | number)[] };
  "round:start": { mode: string; map: MapId };
  "round:end": RoundResult;
  "game:pause": undefined;
  "game:resume": undefined;
  "menu:map": { mapId: MapId };
  "ui:fullscreen": undefined;
  "audio:gesture": undefined;
}

type Handler<T> = (payload: T) => void;

class EventBus {
  private handlers = new Map<keyof GameEvents, Set<Handler<never>>>();

  on<K extends keyof GameEvents>(
    event: K,
    handler: Handler<GameEvents[K]>,
  ): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    const h = handler as Handler<never>;
    set.add(h);
    return () => set?.delete(h);
  }

  emit<K extends keyof GameEvents>(event: K, payload: GameEvents[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of set) (h as Handler<GameEvents[K]>)(payload);
  }

  offAll(): void {
    this.handlers.clear();
  }
}

export const bus = new EventBus();