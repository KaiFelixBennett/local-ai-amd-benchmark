/**
 * Effekt-Manager: Partikel (Pool-basiert über Phaser-Emitter), Treffer-Marker,
 * Punkte-Popups, Kamera-Shake und Bildschirm-Blitz. Berücksichtigt die
 * Barrierefreiheits-Einstellungen (reduzierte Blitze, weniger Partikel).
 */
import Phaser from 'phaser';
import type { Settings } from '../core/types';

type Emitter = Phaser.GameObjects.Particles.ParticleEmitter;

export class Fx {
  private scene: Phaser.Scene;
  private settings: Settings;
  private feathers: Emitter;
  private smoke: Emitter;
  private sparks: Emitter;
  private drops: Emitter;
  private shards: Emitter;
  private sporeEmitter: Emitter;
  private confetti: Emitter;
  private starEmitter: Emitter;
  private leaves: Emitter;
  private puffs: Emitter;
  private popups: Phaser.GameObjects.Text[] = [];
  private markers: Phaser.GameObjects.Image[] = [];
  private flashes: Phaser.GameObjects.Image[] = [];
  private slowOverlay: Phaser.GameObjects.Rectangle;
  liveParticles = 0;

  constructor(scene: Phaser.Scene, settings: Settings) {
    this.scene = scene;
    this.settings = settings;
    const add = scene.add;
    this.feathers = add.particles(0, 0, 'p_feather', {
      lifespan: { min: 900, max: 1500 },
      speed: { min: 120, max: 320 },
      angle: { min: 200, max: 340 },
      gravityY: 260,
      scale: { start: 0.9, end: 0.4 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -180, max: 180 },
      quantity: 1,
      emitting: false,
    });
    this.smoke = add.particles(0, 0, 'p_smoke', {
      lifespan: { min: 500, max: 900 },
      speed: { min: 40, max: 120 },
      scale: { start: 0.5, end: 1.8 },
      alpha: { start: 0.6, end: 0 },
      quantity: 1,
      emitting: false,
    });
    this.sparks = add.particles(0, 0, 'p_spark6', {
      lifespan: { min: 150, max: 380 },
      speed: { min: 260, max: 620 },
      scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0 },
      blendMode: Phaser.BlendModes.ADD,
      quantity: 1,
      emitting: false,
    });
    this.drops = add.particles(0, 0, 'p_drop', {
      lifespan: { min: 400, max: 800 },
      speed: { min: 180, max: 480 },
      angle: { min: 230, max: 310 },
      gravityY: 700,
      scale: { start: 1, end: 0.5 },
      alpha: { start: 0.9, end: 0.2 },
      tint: 0xbfe3ff,
      quantity: 1,
      emitting: false,
    });
    this.shards = add.particles(0, 0, 'p_shard', {
      lifespan: { min: 600, max: 1000 },
      speed: { min: 160, max: 420 },
      gravityY: 600,
      scale: { start: 1, end: 0.5 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -360, max: 360 },
      quantity: 1,
      emitting: false,
    });
    this.sporeEmitter = add.particles(0, 0, 'p_spore', {
      lifespan: { min: 900, max: 1600 },
      speed: { min: 40, max: 160 },
      scale: { start: 0.8, end: 2.2 },
      alpha: { start: 0.8, end: 0 },
      quantity: 1,
      emitting: false,
    });
    this.confetti = add.particles(0, 0, 'p_confetti', {
      lifespan: { min: 1200, max: 2000 },
      speed: { min: 200, max: 520 },
      angle: { min: 220, max: 320 },
      gravityY: 500,
      scale: { start: 1.2, end: 0.6 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -540, max: 540 },
      quantity: 1,
      emitting: false,
    });
    this.starEmitter = add.particles(0, 0, 'p_star', {
      lifespan: { min: 400, max: 800 },
      speed: { min: 160, max: 420 },
      scale: { start: 1, end: 0 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -180, max: 180 },
      blendMode: Phaser.BlendModes.ADD,
      quantity: 1,
      emitting: false,
    });
    this.leaves = add.particles(0, 0, 'p_leaf', {
      lifespan: { min: 1200, max: 2200 },
      speed: { min: 100, max: 300 },
      angle: { min: 200, max: 340 },
      gravityY: 120,
      scale: { start: 1, end: 0.6 },
      alpha: { start: 1, end: 0 },
      rotate: { min: -360, max: 360 },
      quantity: 1,
      emitting: false,
    });
    this.puffs = add.particles(0, 0, 'p_snow', {
      lifespan: { min: 200, max: 400 },
      speed: { min: 60, max: 200 },
      scale: { start: 0.8, end: 1.6 },
      alpha: { start: 0.7, end: 0 },
      quantity: 1,
      emitting: false,
    });
    for (const e of [
      this.feathers,
      this.smoke,
      this.sparks,
      this.drops,
      this.shards,
      this.sporeEmitter,
      this.confetti,
      this.starEmitter,
      this.leaves,
      this.puffs,
    ]) {
      e.setDepth(300);
    }
    this.slowOverlay = scene.add
      .rectangle(0, 0, 1920, 1080, 0x6fb8ff)
      .setOrigin(0)
      .setDepth(245)
      .setAlpha(0);
  }

  private count(n: number): number {
    return Math.max(1, Math.round(n * this.settings.particleDensity));
  }

  private explode(e: Emitter, n: number, x: number, y: number, tint?: number): void {
    if (tint !== undefined) e.setParticleTint(tint);
    else e.setParticleTint(0xffffff);
    e.explode(this.count(n), x, y);
    this.liveParticles += this.count(n);
  }

  burstFeathers(x: number, y: number, body: number, wing: number): void {
    this.explode(this.feathers, 10, x, y, wing);
    this.explode(this.feathers, 6, x, y, body);
    this.explode(this.puffs, 4, x, y);
  }

  smokePuff(x: number, y: number, n = 3): void {
    this.explode(this.smoke, n, x, y);
  }

  hitSparks(x: number, y: number, perfect: boolean): void {
    this.explode(this.sparks, perfect ? 14 : 6, x, y, perfect ? 0xffe08a : 0xffffff);
    if (perfect) this.starBurst(x, y);
  }

  armorShards(x: number, y: number): void {
    this.explode(this.shards, 8, x, y);
    this.explode(this.sparks, 5, x, y, 0xffe9b0);
  }

  splash(x: number, y: number, big = false): void {
    this.explode(this.drops, big ? 18 : 8, x, y);
    this.explode(this.puffs, 3, x, y);
  }

  spores(x: number, y: number): void {
    this.explode(this.sporeEmitter, 16, x, y);
  }

  confettiBurst(x: number, y: number): void {
    this.explode(this.confetti, 24, x, y, 0xffc23d);
    this.explode(this.confetti, 16, x, y, 0xff6b9d);
    this.explode(this.confetti, 16, x, y, 0x5df2c8);
  }

  starBurst(x: number, y: number): void {
    this.explode(this.starEmitter, 6, x, y, 0xffd93b);
  }

  /** Federregen (Featherstorm): kleine Stöße über die ganze Breite. */
  featherRain(): void {
    const x = Math.random() * 1920;
    const y = Math.random() * 500;
    const colors = [0xd9c3a0, 0x8a6a4a, 0xf2b135, 0x5a3a1e, 0xffffff];
    this.explode(this.feathers, 2, x, y, colors[Math.floor(Math.random() * colors.length)]);
  }

  woodChips(x: number, y: number): void {
    this.explode(this.shards, 6, x, y, 0x9c6b3c);
  }

  glassShards(x: number, y: number): void {
    this.explode(this.shards, 10, x, y, 0x9df5ff);
  }

  leavesBlow(x: number, y: number, n = 8): void {
    this.explode(this.leaves, n, x, y, 0x8fc36a);
  }

  ghostWisps(x: number, y: number): void {
    this.explode(this.sporeEmitter, 10, x, y, 0x9df5ff);
  }

  private pooled<
    T extends Phaser.GameObjects.GameObject & {
      setActive(v: boolean): T;
      setVisible(v: boolean): T;
    },
  >(list: T[], create: () => T): T {
    const free = list.find((o) => !o.active);
    if (free) return free.setActive(true).setVisible(true);
    const o = create();
    list.push(o);
    return o;
  }

  /** Treffer-Marker (X) am Einschlagpunkt. */
  hitmarker(x: number, y: number, kind: 'hit' | 'perfect' | 'armor' | 'env' | 'boss'): void {
    const color =
      kind === 'perfect'
        ? 0xffd93b
        : kind === 'armor'
          ? 0xb8c4cc
          : kind === 'env'
            ? 0x9df5ff
            : kind === 'boss'
              ? 0xff6b6b
              : 0xffffff;
    const scale = this.settings.highContrastHits ? 0.75 : 0.5;
    const m = this.pooled(this.markers, () => this.scene.add.image(0, 0, 'p_ring').setDepth(480));
    m.setTexture('p_ring')
      .setPosition(x, y)
      .setTint(color)
      .setAlpha(1)
      .setScale(scale * 0.6)
      .setActive(true)
      .setVisible(true);
    this.scene.tweens.killTweensOf(m);
    this.scene.tweens.add({
      targets: m,
      scale: scale * 1.6,
      alpha: 0,
      duration: 220,
      ease: 'Quad.easeOut',
      onComplete: () => m.setActive(false).setVisible(false),
    });
    if (this.settings.highContrastHits) {
      const f = this.pooled(this.flashes, () =>
        this.scene.add.image(0, 0, 'p_spark6').setDepth(479),
      );
      f.setPosition(x, y)
        .setTint(color)
        .setAlpha(0.9)
        .setScale(2.2)
        .setActive(true)
        .setVisible(true);
      this.scene.tweens.killTweensOf(f);
      this.scene.tweens.add({
        targets: f,
        alpha: 0,
        scale: 3.2,
        duration: 260,
        onComplete: () => f.setActive(false).setVisible(false),
      });
    }
  }

  /** Punkte-Popup, das nach oben schwebt. */
  popup(x: number, y: number, text: string, color = '#ffffff', size = 40, big = false): void {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: '"Trebuchet MS", "Segoe UI", sans-serif',
      fontSize: '40px',
      color: '#ffffff',
      stroke: '#1a1a1a',
      strokeThickness: 7,
      fontStyle: 'bold',
    };
    const label = this.pooled(this.popups, () =>
      this.scene.add.text(0, 0, '', style).setOrigin(0.5).setDepth(490),
    );
    label
      .setText(text)
      .setColor(color)
      .setFontSize(big ? size * 1.4 : size)
      .setPosition(x, y)
      .setAlpha(1)
      .setScale(big ? 0.6 : 0.8)
      .setActive(true)
      .setVisible(true);
    this.scene.tweens.killTweensOf(label);
    this.scene.tweens.add({ targets: label, scale: 1, duration: 140, ease: 'Back.easeOut' });
    this.scene.tweens.add({
      targets: label,
      y: y - (big ? 140 : 90),
      alpha: 0,
      duration: big ? 1400 : 900,
      ease: 'Quad.easeOut',
      onComplete: () => label.setActive(false).setVisible(false),
    });
  }

  /** Kamera-Shake, skaliert mit Einstellung. */
  shake(intensity: number, durationMs = 120): void {
    const s = this.settings.screenshake;
    if (s <= 0 || this.settings.reducedMotion) return;
    this.scene.cameras.main.shake(durationMs, intensity * s * 0.012, true);
  }

  /** Bildschirm-Blitz (reduziert bei reducedFlashes). */
  screenFlash(color: number, alpha: number): void {
    const a = this.settings.reducedFlashes ? alpha * 0.2 : alpha;
    const r = this.scene.add
      .rectangle(0, 0, 1920, 1080, color)
      .setOrigin(0)
      .setDepth(246)
      .setAlpha(a);
    this.scene.tweens.add({
      targets: r,
      alpha: 0,
      duration: this.settings.reducedFlashes ? 120 : 260,
      onComplete: () => {
        r.destroy();
      },
    });
  }

  setSlowMo(on: boolean): void {
    this.scene.tweens.killTweensOf(this.slowOverlay);
    this.scene.tweens.add({ targets: this.slowOverlay, alpha: on ? 0.1 : 0, duration: 160 });
  }

  update(dtMs: number): void {
    this.liveParticles = Math.max(0, this.liveParticles - Math.round(dtMs / 16));
  }

  destroy(): void {
    for (const e of [
      this.feathers,
      this.smoke,
      this.sparks,
      this.drops,
      this.shards,
      this.sporeEmitter,
      this.confetti,
      this.starEmitter,
      this.leaves,
      this.puffs,
    ])
      e.destroy();
    for (const p of this.popups) p.destroy();
    for (const m of this.markers) m.destroy();
    for (const f of this.flashes) f.destroy();
    this.slowOverlay.destroy();
    this.popups = [];
    this.markers = [];
    this.flashes = [];
  }
}
