/**
 * Effects manager: pooled particle bursts, hit markers, floating score
 * popups, screen shake and celebration confetti. All emission is
 * one-shot (explode) to keep GC pressure low; quality settings scale the
 * particle counts.
 */

import { store } from "../../core/store";

export interface FxOptions {
  reducedMotion: boolean;
  reducedFlashes: boolean;
  highContrast: boolean;
}

export class FxManager {
  private scene: Phaser.Scene;
  private opts: FxOptions;
  private emitters: Record<string, Phaser.GameObjects.Particles.ParticleEmitter> = {};
  private popups: Phaser.GameObjects.Text[] = [];
  private shakeScale = 1;

  constructor(scene: Phaser.Scene, opts: FxOptions) {
    this.scene = scene;
    this.opts = opts;
    this.createEmitters();
  }

  private q(count: number): number {
    // Live from settings so sliders and quality tiers apply mid-round.
    const s = store.save.settings;
    const qFactor = s.quality === "low" ? 0.5 : s.quality === "medium" ? 0.8 : 1;
    return Math.max(1, Math.round(count * s.particles * qFactor));
  }

  private createEmitters(): void {
    const mk = (
      key: string,
      texture: string,
      config: Phaser.Types.GameObjects.Particles.ParticleEmitterConfig,
    ): void => {
      this.emitters[key] = this.scene.add.particles(0, 0, texture, {
        ...config,
        emitting: false,
      });
      this.emitters[key].setDepth(28);
    };

    mk("feathers", "p_feather", {
      speed: { min: 60, max: 220 },
      angle: { min: 0, max: 360 },
      lifespan: 900,
      gravityY: 160,
      scale: { start: 1, end: 0.4 },
      alpha: { start: 1, end: 0 },
      rotate: { min: 0, max: 360 },
      quantity: this.q(10),
    });
    mk("smoke", "p_smoke", {
      speed: { min: 20, max: 90 },
      angle: { min: 200, max: 340 },
      lifespan: 700,
      scale: { start: 0.6, end: 1.6 },
      alpha: { start: 0.5, end: 0 },
      quantity: this.q(5),
    });
    mk("sparks", "p_spark", {
      speed: { min: 120, max: 340 },
      angle: { min: 0, max: 360 },
      lifespan: 380,
      gravityY: 300,
      scale: { start: 0.9, end: 0 },
      blendMode: "ADD",
      quantity: this.q(8),
    });
    mk("splash", "p_drop", {
      speed: { min: 90, max: 260 },
      angle: { min: 210, max: 330 },
      lifespan: 650,
      gravityY: 520,
      scale: { start: 1, end: 0.5 },
      alpha: { start: 0.9, end: 0 },
      quantity: this.q(10),
    });
    mk("puff", "p_puff", {
      speed: { min: 30, max: 120 },
      angle: { min: 0, max: 360 },
      lifespan: 550,
      scale: { start: 0.8, end: 1.8 },
      alpha: { start: 0.7, end: 0 },
      quantity: this.q(8),
    });
    mk("confetti", "p_confetti", {
      speed: { min: 120, max: 380 },
      angle: { min: 200, max: 340 },
      lifespan: 1600,
      gravityY: 300,
      scale: { start: 1, end: 0.8 },
      alpha: { start: 1, end: 0.6 },
      rotate: { min: 0, max: 360 },
      quantity: this.q(30),
      tint: [0xffc94a, 0x8aa85f, 0x6fb2d9, 0xe0644a, 0xb892e8],
    });
    mk("rain", "p_rain", {
      x: { min: -100, max: 1400 },
      y: -20,
      speedY: { min: 480, max: 620 },
      speedX: { min: -180, max: -120 },
      lifespan: 1500,
      alpha: 0.45,
      frequency: 30,
    });
    this.emitters.rain.stop();
  }

  setShakeScale(scale: number): void {
    this.shakeScale = scale;
  }

  shake(intensity: number): void {
    if (this.opts.reducedMotion || this.shakeScale <= 0) return;
    this.scene.cameras.main.shake(110, Math.min(0.02, intensity * 0.012 * this.shakeScale));
  }

  feathers(x: number, y: number, tint?: number): void {
    const e = this.emitters.feathers;
    e.particleTint = tint ?? 0xffffff;
    e.explode(this.q(10), x, y);
  }

  smoke(x: number, y: number): void {
    this.emitters.smoke.explode(this.q(5), x, y);
  }

  sparks(x: number, y: number): void {
    this.emitters.sparks.explode(this.q(8), x, y);
  }

  splash(x: number, y: number): void {
    this.emitters.splash.explode(this.q(10), x, y);
  }

  puff(x: number, y: number): void {
    this.emitters.puff.explode(this.q(8), x, y);
  }

  confetti(x: number, y: number): void {
    this.emitters.confetti.explode(this.q(30), x, y);
  }

  startRain(): void {
    this.emitters.rain.start();
  }

  stopRain(): void {
    this.emitters.rain.stop();
  }

  /** Quick flash sprite (muzzle / hit). Respects reducedFlashes. */
  flash(x: number, y: number, texture: string, scale = 1): void {
    if (this.opts.reducedFlashes) scale *= 0.6;
    const img = this.scene.add.image(x, y, texture).setDepth(29).setScale(scale);
    this.scene.tweens.add({
      targets: img,
      scale: scale * 1.5,
      alpha: 0,
      duration: 130,
      ease: "Cubic.easeOut",
      onComplete: () => img.destroy(),
    });
  }

  /** Expanding ring (perfect hit / chain complete). */
  ring(x: number, y: number, tint = 0xffffff): void {
    const img = this.scene.add.image(x, y, "p_ring").setDepth(28).setTint(tint).setScale(0.3);
    this.scene.tweens.add({
      targets: img,
      scale: 1.6,
      alpha: 0,
      duration: 320,
      ease: "Cubic.easeOut",
      onComplete: () => img.destroy(),
    });
  }

  /** Hit marker: small cross that punches and fades. */
  hitmarker(x: number, y: number, perfect: boolean): void {
    const img = this.scene.add
      .image(x, y, "p_hitflash")
      .setDepth(29)
      .setScale(perfect ? 1.15 : 0.8)
      .setTint(perfect ? 0xffe07a : this.opts.highContrast ? 0xff5d4a : 0xffffff);
    this.scene.tweens.add({
      targets: img,
      scale: perfect ? 1.7 : 1.2,
      alpha: 0,
      duration: perfect ? 260 : 180,
      ease: "Cubic.easeOut",
      onComplete: () => img.destroy(),
    });
  }

  /** Floating score popup. */
  popup(x: number, y: number, text: string, perfect: boolean, big = false): void {
    const size = big ? 30 : perfect ? 24 : 19;
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: "Trebuchet MS, sans-serif",
        fontSize: `${size}px`,
        fontStyle: "bold",
        color: perfect ? "#ffe07a" : "#ffffff",
        stroke: "#1a1408",
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(31);
    this.popups.push(t);
    this.scene.tweens.add({
      targets: t,
      y: y - 54,
      alpha: 0,
      scale: big ? 1.25 : 1.1,
      duration: big ? 1000 : 700,
      ease: "Cubic.easeOut",
      onComplete: () => {
        t.destroy();
        const i = this.popups.indexOf(t);
        if (i >= 0) this.popups.splice(i, 1);
      },
    });
  }

  activeParticles(): number {
    let n = 0;
    for (const e of Object.values(this.emitters)) {
      n += e.getAliveParticleCount?.() ?? 0;
    }
    return n;
  }

  destroy(): void {
    for (const e of Object.values(this.emitters)) e.destroy();
    for (const p of this.popups) p.destroy();
    this.popups = [];
    this.emitters = {};
  }
}