/** Typed event bus — the only cross-module communication channel. */

export interface BusEvents {
  // HUD <-> game
  hud: (data: HudState) => void;
  'hud.popup': (data: {
    text: string;
    kind: 'score' | 'bonus' | 'perfect' | 'chain' | 'combo';
    sx?: number;
    sy?: number;
  }) => void;
  'hud.banner': (data: {
    text: string;
    sub?: string;
    kind: 'event' | 'boss' | 'tutorial' | 'record';
  }) => void;
  'hud.hitmarker': (data: { perfect: boolean }) => void;
  'hud.flash': (data: { color: number; alpha: number }) => void;
  'audio.sfx': (data: { id: string; pitchVar?: number }) => void;
  'game.phase': (data: { phase: string; eventId?: string }) => void;
  'game.challenge': (data: { id: string; progress: number; completed: boolean }) => void;
  'game.roundEnd': (data: RoundEndData) => void;
  'game.pause': (data: { paused: boolean }) => void;
  'debug.stats': (data: DebugStats) => void;
}

export interface HudState {
  timeLeft: number;
  duration: number;
  score: number;
  combo: number;
  comboMult: number;
  comboWindowFrac: number;
  ammo: number;
  magSize: number;
  reserve: number | null;
  reloadFrac: number; // 0..1 while reloading
  eventLabel: string;
  eventTimeLeft: number;
  bossLabel: string | null;
  bossFrac: number;
  strikes: number;
  strikesMax: number;
  seedLabel: string | null;
  challengeLabel: string | null;
  phaseLabel: string;
  debug?: DebugStats;
}

export interface RoundEndData {
  summary: unknown;
  seedLabel?: string;
}

export interface DebugStats {
  fps: number;
  activeTargets: number;
  pooledSprites: number;
  particles: number;
  phase: string;
  difficulty: number;
  seed: string;
  event: string;
}

type Handler = (...args: never[]) => void;

export class Bus {
  private handlers = new Map<string, Set<Handler>>();

  on<K extends keyof BusEvents>(event: K, handler: BusEvents[K]): () => void {
    if (!this.handlers.has(event)) this.handlers.set(event, new Set());
    this.handlers.get(event)!.add(handler as Handler);
    return () => this.off(event, handler);
  }

  off<K extends keyof BusEvents>(event: K, handler: BusEvents[K]): void {
    this.handlers.get(event)?.delete(handler as Handler);
  }

  emit<K extends keyof BusEvents>(event: K, ...args: Parameters<BusEvents[K]>): void {
    this.handlers.get(event)?.forEach((h) => (h as (...a: unknown[]) => void)(...args));
  }

  clear(): void {
    this.handlers.clear();
  }
}

export const bus = new Bus();
