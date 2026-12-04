import Phaser from 'phaser';
import { BALANCE } from '../config/balance';
import type { ParticleKind } from '../art/particles';

/**
 * FX-Manager: Screenshake, Score-Popups (gepoolt), Hitmarker,
 * Partikel-Bursts, Mündungsfeuer, Hitstop- und Slowmo-Tracker.
 */

export interface FxSettings {
  shake: number; // 0..1
  particles: number; // 0..1
  reducedMotion: boolean;
  quality: 'low' | 'medium' | 'high';
}

interface Popup {
  text: Phaser.GameObjects.Text;
  free: boolean;
}

export class FxManager {
  private popups: Popup[] = [];
  private shakeQueue: { until: number; power: number }[] = [];
  private camOffX = 0;
  private camOffY = 0;
  private emitters: Phaser.GameObjects.Particles.ParticleEmitter[] = [];
  hitStopUntil = 0;
  slowmoUntil = 0;
  slowmoScale = 1;

  constructor(
    private scene: Phaser.Scene,
    private settings: FxSettings,
  ) {
    const perCap = settings.quality === 'low' ? 6 : settings.quality === 'medium' ? 12 : 20;
    for (const kind of ['feather', 'puff', 'sparkle', 'confetti', 'smoke', 'ring', 'drop', 'star', 'leaf', 'wisp', 'flash'] as ParticleKind[]) {
      const em = scene.add.particles(0, 0, `fx_${kind}`, {
        speed: 120,
        lifespan: 700,
        scale: { start: 1, end: 0.2 },
        emitting: false,
        quantity: perCap,
      });
      em.setDepth(8);
      this.emitters.push(em);
    }
  }

  private emitterFor(kind: ParticleKind): Phaser.GameObjects.Particles.ParticleEmitter {
    const idx = [
      'feather',
      'puff',
      'sparkle',
      'confetti',
      'smoke',
      'ring',
      'drop',
      'star',
      'leaf',
      'wisp',
      'flash',
    ].indexOf(kind);
    return this.emitters[Math.max(0, idx)];
  }

  setSettings(s: FxSettings): void {
    this.settings = s;
  }

  burst(kind: ParticleKind, x: number, y: number, count = 10, speed = 150): void {
    if (this.settings.particles <= 0) return;
    const em = this.emitterFor(kind);
    const n = Math.max(1, Math.round(count * this.settings.particles));
    em.setPosition(x, y);
    em.speed = [speed * 0.5, speed];
    em.explode(n);
  }

  /** Dauer-Effekte (Regen etc.) werden in weather.ts verwaltet. */
  ring(x: number, y: number, color = 0xffffff): void {
    void color;
    this.burst('ring', x, y, 1, 30);
  }

  hitMarker(x: number, y: number, perfect: boolean, color: string): void {
    const g = this.scene.add.graphics();
    const r = perfect ? 16 : 11;
    const c = Phaser.Display.Color.HexStringToColor(color).color;
    g.lineStyle(perfect ? 3 : 2, c, 0.95);
    g.lineBetween(x - r, y - r, x - r * 0.4, y - r * 0.4);
    g.lineBetween(x + r, y - r, x + r * 0.4, y - r * 0.4);
    g.lineBetween(x - r, y + r, x - r * 0.4, y + r * 0.4);
    g.lineBetween(x + r, y + r, x + r * 0.4, y + r * 0.4);
    g.setDepth(9);
    this.scene.tweens.add({
      targets: g,
      alpha: 0,
      scale: 1.4,
      duration: 260,
      onComplete: () => g.destroy(),
    });
  }

  popup(x: number, y: number, msg: string, color: string, big = false): void {
    const slot = this.popups.find((p) => p.free);
    let text: Phaser.GameObjects.Text;
    if (slot) {
      text = slot.text;
      slot.free = false;
    } else {
      if (this.popups.length >= BALANCE.pools.popups) return;
      text = this.scene.add.text(0, 0, '', {
        fontFamily: '"Baloo 2", "Comic Sans MS", "Segoe UI", sans-serif',
        color: '#ffffff',
        stroke: '#1b2417',
        strokeThickness: 5,
        resolution: 2,
      });
      text.setDepth(9);
      const created: Popup = { text, free: true };
      this.popups.push(created);
      text = this.spawnAndBind(created, msg, color, x, y, big);
      return;
    }
    text.setText(msg);
    text.setColor(color);
    this.animate(text, x, y, big);
  }

  private spawnAndBind(p: Popup, msg: string, color: string, x: number, y: number, big: boolean): Phaser.GameObjects.Text {
    p.text.setText(msg);
    p.text.setColor(color);
    this.animate(p.text, x, y, big);
    return p.text;
  }

  private animate(text: Phaser.GameObjects.Text, x: number, y: number, big: boolean): void {
    text.setVisible(true);
    text.setAlpha(1);
    text.setPosition(x, y);
    text.setScale(big ? 0.6 : 0.8);
    text.setFontSize(big ? 44 : 28);
    const slotRef = this.popups.find((p) => p.text === text);
    this.scene.tweens.add({
      targets: text,
      y: y - (big ? 90 : 60),
      scale: big ? 1.15 : 1,
      alpha: 0,
      duration: BALANCE.fx.popupLifetimeMs + (big ? 350 : 0),
      ease: 'Cubic.out',
      onComplete: () => {
        text.setVisible(false);
        if (slotRef) slotRef.free = true;
      },
    });
  }

  shake(power: number, ms = 140): void {
    if (this.settings.shake <= 0 || this.settings.reducedMotion) return;
    const p = Math.min(1, power) * this.settings.shake;
    const now = this.scene.time.now;
    this.shakeQueue.push({ until: now + ms, power: p * BALANCE.fx.shakeMax });
  }

  hitStop(ms: number = BALANCE.fx.hitStopMs): void {
    this.hitStopUntil = Math.max(this.hitStopUntil, this.scene.time.now + ms);
  }

  slowmo(scale: number, ms: number): void {
    this.slowmoUntil = Math.max(this.slowmoUntil, this.scene.time.now + ms);
    this.slowmoScale = scale;
  }

  /** vom Scene-Update pro Frame aufrufen */
  update(): void {
    const now = this.scene.time.now;
    let sx = 0;
    let sy = 0;
    this.shakeQueue = this.shakeQueue.filter((s) => s.until > now);
    for (const s of this.shakeQueue) {
      const remain = (s.until - now) / 140;
      const amp = s.power * Math.max(0, Math.min(1, remain));
      sx += (Math.random() - 0.5) * 2 * amp;
      sy += (Math.random() - 0.5) * 2 * amp;
    }
    if (sx !== this.camOffX || sy !== this.camOffY) {
      this.scene.cameras.main.scrollX -= sx - this.camOffX;
      this.scene.cameras.main.scrollY -= sy - this.camOffY;
      this.camOffX = sx;
      this.camOffY = sy;
    } else if (this.shakeQueue.length === 0 && (this.camOffX !== 0 || this.camOffY !== 0)) {
      this.scene.cameras.main.scrollX -= this.camOffX;
      this.scene.cameras.main.scrollY -= this.camOffY;
      this.camOffX = 0;
      this.camOffY = 0;
    }
  }

  get entityTimeScale(): number {
    return this.scene.time.now < this.slowmoUntil ? this.slowmoScale : 1;
  }

  get activeParticles(): number {
    return this.emitters.reduce((s, e) => s + e.getAliveParticleCount(), 0);
  }

  destroy(): void {
    for (const e of this.emitters) e.destroy();
    for (const p of this.popups) p.text.destroy();
    this.emitters = [];
    this.popups = [];
  }
}
