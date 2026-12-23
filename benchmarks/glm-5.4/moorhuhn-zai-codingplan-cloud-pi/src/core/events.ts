/**
 * Typisierter Event-Bus. Entkoppelt Spiellogik, Darstellung, Audio und UI,
 * ohne globale Zustände zu erzeugen. Jede Szene/jedes System erhält eine
 * eigene Instanz und räumt beim Beenden auf.
 */
type Handler<T> = (payload: T) => void;

export type EventMap = {
  shot: { x: number; y: number; ammoLeft: number };
  shotEmpty: { x: number; y: number };
  reloadStart: { durationMs: number };
  reloadCancel: { reason: 'fire' | 'empty' };
  reloadDone: { ammo: number };
  hit: {
    x: number;
    y: number;
    target: string;
    id: number;
    perfect: boolean;
    points: number;
    combo: number;
    fatal: boolean;
    breakdown?: unknown;
  };
  miss: { x: number; y: number; brokeCombo: boolean };
  comboMilestone: { combo: number; multiplier: number };
  comboLost: { combo: number };
  phaseChanged: { phase: string; index: number };
  eventStarted: { id: string; label: string; durationSec: number };
  eventEnded: { id: string };
  bossSpawned: { id: string; hp: number };
  bossDamaged: { id: string; hp: number; maxHp: number; phase: number };
  bossDefeated: { id: string; reward: number };
  chainStep: { chain: string; step: number; label: string };
  chainComplete: { chain: string; steps: number; bonus: number };
  scoreChanged: { score: number; delta: number; x?: number; y?: number; label?: string };
  timeWarning: { secondsLeft: number };
  roundTick: { timeLeft: number; elapsed: number };
  roundEnded: { reason: 'time' | 'ammo' | 'quit' };
  targetSpawned: { id: number; kind: string };
  targetEscaped: { id: number; kind: string };
  environmentHit: { kind: string; points: number; label: string };
  swarmCleared: { size: number; seconds: number; bonus: number };
  timeScaleChanged: { scale: number };
  announcement: { title: string; subtitle?: string; tone?: 'info' | 'good' | 'great' | 'warn' };
  tick: { dtMs: number };
};

export class EventBus {
  private handlers = new Map<keyof EventMap, Set<Handler<never>>>();

  on<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): () => void {
    let set = this.handlers.get(event);
    if (!set) {
      set = new Set();
      this.handlers.set(event, set);
    }
    set.add(handler);
    return () => {
      this.off(event, handler);
    };
  }

  once<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): () => void {
    const off = this.on(event, (p) => {
      off();
      handler(p);
    });
    return off;
  }

  off<K extends keyof EventMap>(event: K, handler: Handler<EventMap[K]>): void {
    this.handlers.get(event)?.delete(handler);
  }

  emit<K extends keyof EventMap>(event: K, payload: EventMap[K]): void {
    const set = this.handlers.get(event);
    if (!set) return;
    for (const h of Array.from(set)) {
      (h as Handler<EventMap[K]>)(payload);
    }
  }

  clear(): void {
    this.handlers.clear();
  }
}
