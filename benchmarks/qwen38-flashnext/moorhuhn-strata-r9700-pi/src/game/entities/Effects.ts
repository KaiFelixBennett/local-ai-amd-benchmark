/** Impact feedback: feathers, sparks, puffs, score popups. Quality-budgeted. */

import Phaser from 'phaser';
import type { QualityTier } from '../../core/types';
import { QUALITY_SETTINGS } from '../../config/balance';
import { Rng } from '../../core/rng';

export type PuffKind = 'smoke' | 'fire' | 'splash' | 'dust';

/** '#rrggbb' -> 0xrrggbb (Phaser tint format) */
function hex(color: string): number {
  const clean = color.replace('#', '');
  return parseInt(clean.length >= 6 ? clean.slice(0, 6) : clean, 16) || 0xffffff;
}

export class Effects {
  private scene: Phaser.Scene;
  private rng: Rng;
  private budget: number;
  private used = 0;
  private popups = 0;
  private readonly maxPopups = 26;

  constructor(scene: Phaser.Scene, quality: QualityTier, rng: Rng) {
    this.scene = scene;
    this.rng = rng;
    this.budget = QUALITY_SETTINGS[quality].maxParticles;
  }

  setQuality(quality: QualityTier): void {
    this.budget = QUALITY_SETTINGS[quality].maxParticles;
  }

  get active(): number {
    return this.used;
  }

  private claim(count = 1): boolean {
    if (this.used + count > this.budget) return false;
    this.used += count;
    return true;
  }

  private release(count = 1): void {
    this.used = Math.max(0, this.used - count);
  }

  private tracked(sprite: Phaser.GameObjects.Sprite | Phaser.GameObjects.Image, _life: number): void {
    sprite.setDepth(60);
    sprite.once('destroy', () => this.release(1));
  }

  /** Feathers burst out and drift down — the signature hit feedback. */
  feathers(x: number, y: number, count: number, color: string): void {
    const n = Math.min(count, 10);
    for (let i = 0; i < n; i++) {
      if (!this.claim()) return;
      const s = this.scene.add.sprite(x, y, 'tex.feather');
      s.setTint(hex(color));
      s.setScale(this.rng.float(0.6, 1.15));
      s.setAngle(this.rng.float(0, 360));
      const ang = this.rng.float(0, Math.PI * 2);
      const speed = this.rng.float(70, 260);
      this.tracked(s, 1);
      this.scene.tweens.add({
        targets: s,
        x: x + Math.cos(ang) * speed,
        y: y + Math.sin(ang) * speed * 0.6 + this.rng.float(90, 190),
        angle: s.angle + this.rng.float(-320, 320),
        alpha: 0,
        duration: this.rng.float(750, 1350),
        ease: 'Cubic.Out',
      });
    }
  }

  sparks(x: number, y: number, count: number, color: string): void {
    const n = Math.min(count, 12);
    for (let i = 0; i < n; i++) {
      if (!this.claim()) return;
      const s = this.scene.add.image(x, y, 'tex.spark');
      s.setTint(hex(color));
      this.tracked(s, 1);
      const ang = this.rng.float(0, Math.PI * 2);
      const dist = this.rng.float(24, 96);
      this.scene.tweens.add({
        targets: s,
        x: x + Math.cos(ang) * dist,
        y: y + Math.sin(ang) * dist,
        scale: 0.2,
        alpha: 0,
        duration: this.rng.float(180, 380),
        ease: 'Quad.Out',
      });
    }
  }

  puff(x: number, y: number, kind: PuffKind, scale = 1): void {
    if (!this.claim()) return;
    const s = this.scene.add.image(x, y, `tex.puff.${kind}`);
    s.setScale(scale * this.rng.float(0.7, 1));
    s.setBlendMode(kind === 'fire' ? Phaser.BlendModes.ADD : Phaser.BlendModes.NORMAL);
    this.tracked(s, 1);
    this.scene.tweens.add({
      targets: s,
      scale: scale * this.rng.float(1.6, 2.4),
      alpha: 0,
      y: y - (kind === 'smoke' ? 40 : 10),
      duration: kind === 'splash' ? 420 : 620,
      ease: 'Sine.Out',
    });
  }

  shards(x: number, y: number, count: number, color = '#a37a48'): void {
    const n = Math.min(count, 12);
    for (let i = 0; i < n; i++) {
      if (!this.claim()) return;
      const s = this.scene.add.image(x, y, 'tex.shard');
      s.setTint(hex(color));
      this.tracked(s, 1);
      const ang = this.rng.float(-Math.PI, 0);
      this.scene.tweens.add({
        targets: s,
        x: x + Math.cos(ang) * this.rng.float(50, 170),
        y: y + Math.sin(ang) * this.rng.float(40, 120) + this.rng.float(120, 240),
        angle: this.rng.float(-540, 540),
        alpha: 0,
        duration: this.rng.float(650, 1000),
        ease: 'Quad.In',
      });
    }
  }

  ring(x: number, y: number, color: string, scale = 1, duration = 320): void {
    if (!this.claim()) return;
    const s = this.scene.add.image(x, y, 'tex.ring');
    s.setTint(hex(color));
    s.setBlendMode(Phaser.BlendModes.ADD);
    s.setScale(scale * 0.35);
    this.tracked(s, 1);
    this.scene.tweens.add({
      targets: s,
      scale: scale * 1.5,
      alpha: 0,
      duration,
      ease: 'Cubic.Out',
    });
  }

  gold(x: number, y: number, count = 6): void {
    for (let i = 0; i < count; i++) {
      if (!this.claim()) return;
      const s = this.scene.add.image(x, y, 'tex.goldspark');
      this.tracked(s, 1);
      this.scene.tweens.add({
        targets: s,
        x: x + this.rng.float(-70, 70),
        y: y + this.rng.float(-90, 30),
        scale: 0.2,
        alpha: 0,
        duration: this.rng.float(420, 780),
        ease: 'Sine.Out',
      });
    }
  }

  muzzle(x: number, y: number): void {
    const s = this.scene.add.image(x, y, 'tex.muzzle');
    s.setBlendMode(Phaser.BlendModes.ADD);
    s.setScale(0.55);
    s.setDepth(70);
    this.tracked(s, 1);
    this.scene.tweens.add({
      targets: s,
      scale: 0.95,
      alpha: 0,
      duration: 110,
      ease: 'Quad.Out',
    });
  }

  /** full explosion: fireball, sparks, debris and a shockwave ring */
  explosion(x: number, y: number, scale = 1): void {
    this.puff(x, y, 'fire', 1.25 * scale);
    this.puff(x, y - 12, 'smoke', 1.5 * scale);
    this.sparks(x, y, 12, '#ffd27a');
    this.shards(x, y, 8);
    this.ring(x, y, '#ffb45c', 1.4 * scale, 420);
  }

  scorePopup(
    x: number,
    y: number,
    text: string,
    color: string,
    size = 26,
    bold = true,
  ): void {
    if (this.popups >= this.maxPopups) return;
    this.popups += 1;
    const t = this.scene.add
      .text(x, y, text, {
        fontFamily: 'Baloo 2, Trebuchet MS, system-ui, sans-serif',
        fontSize: `${size}px`,
        fontStyle: bold ? '700' : '500',
        color,
        stroke: '#10121a',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(80);
    this.scene.tweens.add({
      targets: t,
      y: y - 62,
      alpha: 0,
      scale: 1.12,
      duration: 900,
      ease: 'Cubic.Out',
      onComplete: () => {
        this.popups -= 1;
        t.destroy();
      },
    });
  }

  hitMarker(x: number, y: number, perfect: boolean): void {
    if (!this.claim()) return;
    const key = perfect ? 'tex.hitmark.perfect' : 'tex.hitmark';
    const s = this.scene.add.image(x, y, key);
    s.setBlendMode(Phaser.BlendModes.ADD);
    s.setScale(perfect ? 0.7 : 0.6);
    this.tracked(s, 1);
    this.scene.tweens.add({
      targets: s,
      scale: perfect ? 1.15 : 1,
      alpha: 0,
      angle: 22,
      duration: perfect ? 330 : 240,
      ease: 'Back.Out',
    });
  }

  clearAll(): void {
    this.used = 0;
    this.popups = 0;
    this.scene.tweens.killTweensOf(['*']);
  }
}
