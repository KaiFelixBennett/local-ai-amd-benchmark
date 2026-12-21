/**
 * Voice limiter: global cap, per-id cap (steals the oldest of that id first),
 * per-id minimum retrigger interval, and a safety sweep for voices whose
 * `onended` never arrived.
 */
import type { Synth } from './synth';

export interface VoiceLimit {
  /** Max concurrent voices of this id. */
  readonly max: number;
  /** Minimum seconds between two triggers of this id. */
  readonly minInterval: number;
}

interface ActiveVoice {
  readonly key: string;
  readonly synth: Synth;
  readonly started: number;
}

export class VoicePool {
  private readonly active: ActiveVoice[] = [];
  private readonly lastTrigger = new Map<string, number>();

  constructor(private readonly globalMax = 32) {}

  get count(): number {
    return this.active.length;
  }

  /** Returns false when the id was triggered too recently. Records the trigger otherwise. */
  allow(key: string, now: number, limit: VoiceLimit): boolean {
    const last = this.lastTrigger.get(key);
    if (last !== undefined && now - last < limit.minInterval && now >= last) return false;
    this.lastTrigger.set(key, now);
    return true;
  }

  /** Steals voices so that one more voice of `key` fits. */
  makeRoom(key: string, now: number, limit: VoiceLimit): void {
    let sameCount = 0;
    for (const v of this.active) if (v.key === key) sameCount++;
    while (sameCount >= limit.max) {
      const idx = this.active.findIndex((v) => v.key === key);
      if (idx < 0) break;
      this.steal(idx, now);
      sameCount--;
    }
    while (this.active.length >= this.globalMax) this.steal(0, now);
  }

  add(key: string, synth: Synth, now: number): void {
    this.active.push({ key, synth, started: now });
  }

  remove(synth: Synth): void {
    const idx = this.active.findIndex((v) => v.synth === synth);
    if (idx >= 0) this.active.splice(idx, 1);
  }

  /** Force-releases voices that should have ended long ago (e.g. lost onended). */
  sweep(now: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const v = this.active[i] as ActiveVoice;
      if (now > v.synth.endTime + 2) {
        this.active.splice(i, 1);
        v.synth.abort();
      }
    }
  }

  stopAll(now: number): void {
    while (this.active.length > 0) this.steal(0, now);
  }

  private steal(idx: number, now: number): void {
    const [v] = this.active.splice(idx, 1);
    if (v) v.synth.stop(now, 0.025);
  }
}
