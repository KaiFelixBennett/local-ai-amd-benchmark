/**
 * Deterministic rare mini-boss encounter scheduler.
 *
 * At most one encounter per round: idle → announced → active → done. The
 * boss escapes on fight timeout so rounds always progress.
 */

import { createRng, type Rng } from '../rng/seeded-rng';
import { MINI_BOSS_IDS, type MiniBossId } from './miniboss-definitions';

export type MiniBossOutcome = 'defeated' | 'escaped';

export interface MiniBossTransition {
  type: 'announced' | 'started' | 'ended';
  id: MiniBossId;
  /** Present on ended transitions. */
  outcome?: MiniBossOutcome;
}

export type MiniBossState = 'idle' | 'announced' | 'active' | 'done';

/** No encounter before this elapsed time (calm entry). */
export const MIN_CALM_MS = 25_000;
/** The encounter activates somewhere inside this window. */
export const SCHEDULE_WINDOW_MS: readonly [number, number] = [30_000, 75_000];
/** Announcement lead before the boss starts fighting. */
export const ANNOUNCE_LEAD_MS = 2_500;
/** The fight ends with an escape after this duration. */
export const MAX_FIGHT_MS = 24_000;

export class MiniBossDirector {
  private readonly rng: Rng;
  private state: MiniBossState = 'idle';
  private bossId: MiniBossId | null = null;
  private announceAtMs = 0;
  private startAtMs = 0;
  private activeSinceMs = 0;
  private announcedEmitted = false;
  private forced: MiniBossId | null = null;

  constructor(seed: number) {
    this.rng = createRng(seed);
  }

  get currentState(): MiniBossState {
    return this.state;
  }

  get activeId(): MiniBossId | null {
    return this.bossId;
  }

  /** Dev/test helper: force the next encounter to a specific boss. */
  forceNext(id: MiniBossId): void {
    this.forced = id;
  }

  /** Advances the schedule; returns transitions triggered this tick. */
  update(elapsedMs: number): MiniBossTransition[] {
    const transitions: MiniBossTransition[] = [];
    if (this.state === 'done') return transitions;

    if (this.state === 'idle') {
      if (elapsedMs < MIN_CALM_MS) return transitions;
      // Decide the encounter time once, inside the schedule window.
      const [lo, hi] = SCHEDULE_WINDOW_MS;
      this.startAtMs = this.rng.range(lo, hi);
      this.announceAtMs = this.startAtMs - ANNOUNCE_LEAD_MS;
      this.bossId = this.forced ?? this.pickBoss();
      this.state = 'announced';
      // Fall through: the announce (or even the start) may already be due.
    }

    if (this.state === 'announced' && !this.announcedEmitted && elapsedMs >= this.announceAtMs) {
      transitions.push({ type: 'announced', id: this.bossId! });
      this.announcedEmitted = true;
    }

    if (this.state === 'announced' && this.announcedEmitted && elapsedMs >= this.startAtMs) {
      transitions.push({ type: 'started', id: this.bossId! });
      this.state = 'active';
      this.activeSinceMs = elapsedMs;
    }

    if (this.state === 'active' && elapsedMs - this.activeSinceMs >= MAX_FIGHT_MS) {
      const id = this.bossId!;
      transitions.push({ type: 'ended', id, outcome: 'escaped' });
      this.state = 'done';
    }

    return transitions;
  }

  /** Called by the host when the fight ended by defeat (not timeout). */
  notifyDefeated(): void {
    if (this.state !== 'active') return;
    this.state = 'done';
  }

  private pickBoss(): MiniBossId {
    // Equal weights: uniform pick from the registry.
    const index = this.rng.int(0, MINI_BOSS_IDS.length - 1);
    return MINI_BOSS_IDS[index] ?? MINI_BOSS_IDS[0]!;
  }
}