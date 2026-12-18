import type Phaser from 'phaser';
import type { Settings } from '../systems/save';

/**
 * Camera juice hub: screenshake, hitstop, slow-motion and flashes — all
 * respecting the accessibility settings (screenshake slider, reduced motion,
 * reduced flashes). Also owns the world time-scale pipeline:
 *
 *   worldScale = frozen ? 0 : slowMo ? slowMoScale : baseTimeScale
 *
 * where baseTimeScale comes from active events (e.g. time-rift props) and
 * slowMo is a temporary effect. The hunt scene multiplies its movement dt by
 * `worldScale` while timers/phases keep using real time.
 */
export class CameraFx {
  /** Current multiplier applied to world movement dt (0..~1.5). */
  worldScale = 1;

  private camera: Phaser.Cameras.Scene2D.Camera;
  private getSettings: () => Settings;
  private frozenUntilMs = 0;
  private slowMoEndsAtMs = 0;
  private slowMoScale = 1;
  private baseTimeScale = 1;

  constructor(camera: Phaser.Cameras.Scene2D.Camera, getSettings: () => Settings) {
    this.camera = camera;
    this.getSettings = getSettings;
  }

  /** Short freeze-frame on impactful hits (game feel). */
  hitstop(ms: number): void {
    const now = this.sceneNow();
    this.frozenUntilMs = Math.max(this.frozenUntilMs, now + ms);
  }

  /** Slow-motion window (time-rift props, boss kills). */
  slowMo(scale: number, ms: number): void {
    const now = this.sceneNow();
    this.slowMoScale = scale;
    this.slowMoEndsAtMs = Math.max(this.slowMoEndsAtMs, now + ms);
  }

  /** Event-driven base time scale (1 = normal). */
  setBaseTimeScale(scale: number): void {
    this.baseTimeScale = scale;
  }

  /**
   * Screenshake with intensity ~0..1. Honors the user's shake slider and
   * the reduced-motion setting (which damps it to 25%).
   */
  shake(intensity: number): void {
    const s = this.getSettings();
    const damp = s.reducedMotion ? 0.25 : 1;
    const strength = intensity * s.screenshake * damp;
    if (strength <= 0.001) return;
    const duration = Math.round(90 + strength * 260);
    this.camera.shake(duration, Math.min(0.06, strength * 0.05));
  }

  /** Full-screen flash (lightning, boss intro). Skipped under reducedFlashes. */
  flash(ms: number, r = 255, g = 255, b = 255): void {
    const s = this.getSettings();
    if (s.reducedFlashes) return;
    this.camera.flash(ms, r, g, b);
  }

  /** Quick fade-in from black at round start. */
  fadeIn(ms: number): void {
    // NB: camera.fade() fades TO black and stays there; fadeIn is the reverse.
    this.camera.fadeIn(ms, 0, 0, 0);
  }

  /** Recompute worldScale — call once per frame with the scene clock. */
  update(nowMs: number): void {
    if (nowMs < this.frozenUntilMs) {
      this.worldScale = 0;
      return;
    }
    if (nowMs < this.slowMoEndsAtMs) {
      this.worldScale = this.slowMoScale;
      return;
    }
    this.worldScale = this.baseTimeScale;
  }

  get isFrozen(): boolean {
    return this.sceneNow() < this.frozenUntilMs;
  }

  /** Reset all transient effects (round start/end). */
  reset(): void {
    this.frozenUntilMs = 0;
    this.slowMoEndsAtMs = 0;
    this.slowMoScale = 1;
    this.baseTimeScale = 1;
    this.worldScale = 1;
    this.camera.resetFX();
  }

  private sceneNow(): number {
    return this.camera.scene.time.now;
  }
}