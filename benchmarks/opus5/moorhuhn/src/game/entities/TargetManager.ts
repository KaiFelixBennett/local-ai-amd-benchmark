/**
 * Object pool and orchestration for all flying targets: spawning from orders,
 * updating, hit testing, flee reactions and environment interactions.
 */
import type Phaser from 'phaser';
import type { AudioEngine } from '../../audio/AudioEngine';
import { VIEW_W } from '../config/world';
import type { Effects } from '../render/Effects';
import type { SpawnOrder } from '../systems/spawnDirector';
import { Target, type TargetHitTest } from './Target';

export interface HitCandidate {
  target: Target;
  test: TargetHitTest;
}

const MAX_POOL = 72;

export class TargetManager {
  private readonly scene: Phaser.Scene;
  private readonly effects: Effects;
  private readonly audio: AudioEngine;
  private readonly pool: Target[] = [];
  readonly active: Target[] = [];
  private readonly candidates: HitCandidate[] = [];
  private readonly testScratch: TargetHitTest[] = [];
  /** Called when a target first becomes visible (world time provided by caller). */
  now = 0;
  viewLeft = 0;

  constructor(scene: Phaser.Scene, effects: Effects, audio: AudioEngine) {
    this.scene = scene;
    this.effects = effects;
    this.audio = audio;
  }

  get poolSize(): number {
    return this.pool.length + this.active.length;
  }

  get activeCount(): number {
    return this.active.length;
  }

  private acquire(): Target | null {
    const t = this.pool.pop();
    if (t) return t;
    if (this.poolSize >= MAX_POOL) return null;
    return new Target(this.scene);
  }

  spawn(order: SpawnOrder): Target | null {
    const target = this.acquire();
    if (!target) return null;
    target.resetClock();
    target.spawn(order);
    this.active.push(target);
    if (target.cfg.spawnSfx && order.groupSize <= 1)
      this.audio.play(target.cfg.spawnSfx, { volume: 0.7, pan: this.pan(target.x) });
    return target;
  }

  pan(worldX: number): number {
    return Math.max(-1, Math.min(1, ((worldX - this.viewLeft) / VIEW_W) * 2 - 1));
  }

  update(dt: number, wind: number, roundTime: number): void {
    for (let i = this.active.length - 1; i >= 0; i--) {
      const t = this.active[i]!;
      const keep = t.update(dt, wind);
      if (t.firstSeenAt === null && t.alive) {
        const sx = t.x - this.viewLeft;
        if (sx > 40 && sx < VIEW_W - 40 && t.y > 30 && t.y < 1000 && t.alphaFactor > 0.5)
          t.firstSeenAt = roundTime;
      }
      if (t.cfg.sparkle && t.alive) this.effects.trail('glow', t.centerX, t.centerY, 14, dt, 0xffe38a);
      if (t.type === 'nebelfluesterer' && t.alive)
        this.effects.trail('smoke', t.centerX, t.centerY, 4, dt, 0xd8d0f0);
      if (t.type === 'sturmvogel' && t.alive)
        this.effects.trail('sparks', t.centerX, t.centerY, 3, dt, 0x9fd8ff);
      if (!keep) {
        t.deactivate();
        this.active.splice(i, 1);
        this.pool.push(t);
      }
    }
  }

  /**
   * Collect every target under the shot. Results are sorted front to back and
   * reuse internal arrays – copy what you need before the next call.
   */
  hitTest(wx: number, wy: number, shotRadius: number): readonly HitCandidate[] {
    this.candidates.length = 0;
    let n = 0;
    for (const t of this.active) {
      let test = this.testScratch[n];
      if (!test) {
        test = { distance: 0, precision: 0, perfect: false };
        this.testScratch[n] = test;
      }
      if (t.hitTest(wx, wy, shotRadius, test)) {
        this.candidates.push({ target: t, test });
        n++;
      }
    }
    this.candidates.sort((a, b) => a.target.depthValue - b.target.depthValue);
    return this.candidates;
  }

  /** Near misses scare birds that are configured to flee. */
  scareNear(wx: number, wy: number, radiusScale = 1, roundTime = 0): number {
    let scared = 0;
    for (const t of this.active) {
      if (t.state !== 'alive' || t.cfg.fleeRadius <= 0) continue;
      const r = t.cfg.fleeRadius * radiusScale;
      const dx = t.centerX - wx;
      const dy = t.centerY - wy;
      if (dx * dx + dy * dy <= r * r) {
        t.startFlee(wx);
        scared++;
        if (t.canVoice(roundTime))
          this.audio.voice(t.cfg.voice, 'panic', { pan: this.pan(t.x), volume: 0.6 });
      }
    }
    if (scared > 0)
      this.audio.play('fleeFlap', { volume: Math.min(1, 0.4 + scared * 0.15), pan: this.pan(wx) });
    return scared;
  }

  /** Targets inside a radius (alive only). */
  inRadius(wx: number, wy: number, radius: number, out: Target[]): Target[] {
    out.length = 0;
    for (const t of this.active) {
      if (!t.alive) continue;
      const dx = t.centerX - wx;
      const dy = t.centerY - wy;
      const r = radius + t.size;
      if (dx * dx + dy * dy <= r * r) out.push(t);
    }
    return out;
  }

  pushAll(vx: number): void {
    for (const t of this.active) if (t.state === 'fleeing') t.vx += vx * 0.3;
  }

  clear(): void {
    for (const t of this.active) {
      t.deactivate();
      this.pool.push(t);
    }
    this.active.length = 0;
  }

  destroy(): void {
    this.clear();
    for (const t of this.pool) t.sprite.destroy();
    this.pool.length = 0;
  }
}
