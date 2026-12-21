/**
 * Animated crosshair with impulse on shots, reload ring, empty-magazine warning
 * and hit markers. Lives in screen space and follows the pointer every frame.
 */
import Phaser from 'phaser';
import { CROSSHAIR_COLORS, type CrosshairStyle } from '../../progression/cosmetics';
import type { Settings } from '../../save/schema';
import { DEPTH } from '../config/world';
import { damp } from '../core/math';
import { texKey } from './TextureFactory';

export class Crosshair {
  private readonly scene: Phaser.Scene;
  private readonly getSettings: () => Settings;
  private sprite!: Phaser.GameObjects.Image;
  private ring!: Phaser.GameObjects.Graphics;
  private marker!: Phaser.GameObjects.Image;
  private punch = 0;
  private spread = 0;
  private time = 0;
  private style: CrosshairStyle = 'classic';
  private emptyFlash = 0;
  x = 960;
  y = 540;
  visible = false;

  constructor(scene: Phaser.Scene, getSettings: () => Settings) {
    this.scene = scene;
    this.getSettings = getSettings;
  }

  create(style: CrosshairStyle): void {
    this.style = style;
    this.sprite = this.scene.add
      .image(this.x, this.y, texKey.crosshair(style))
      .setScrollFactor(0)
      .setDepth(DEPTH.crosshair);
    this.ring = this.scene.add
      .graphics()
      .setScrollFactor(0)
      .setDepth(DEPTH.crosshair - 1);
    this.marker = this.scene.add
      .image(0, 0, texKey.hitmarker)
      .setScrollFactor(0)
      .setDepth(DEPTH.crosshair + 1)
      .setAlpha(0);
    this.setVisible(false);
  }

  setStyle(style: CrosshairStyle): void {
    if (style === this.style) return;
    this.style = style;
    this.sprite.setTexture(texKey.crosshair(style));
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.sprite.setVisible(v);
    this.ring.setVisible(v);
    if (!v) this.marker.setAlpha(0);
  }

  shotImpulse(): void {
    this.punch = 1;
    this.spread = Math.min(1, this.spread + 0.6);
  }

  emptyClick(): void {
    this.emptyFlash = 1;
  }

  hitMarker(perfect: boolean, hcOverride = false): void {
    const s = this.getSettings();
    const hc = s.highContrastHits || hcOverride;
    this.scene.tweens.killTweensOf(this.marker);
    this.marker
      .setPosition(this.x, this.y)
      .setAlpha(1)
      .setScale(perfect ? 1.25 : 0.95)
      .setAngle(perfect ? 45 : 0)
      .setTint(hc ? 0xffff00 : perfect ? 0xffd84d : 0xffffff);
    this.scene.tweens.add({
      targets: this.marker,
      alpha: 0,
      scale: perfect ? 1.7 : 1.3,
      duration: perfect ? 380 : 240,
      ease: 'Quad.Out',
    });
  }

  update(
    dtMs: number,
    x: number,
    y: number,
    reloadProgress: number | null,
    ammoFraction: number,
    magazineEmpty: boolean,
  ): void {
    const dt = dtMs / 1000;
    this.time += dt;
    this.x = x;
    this.y = y;
    const s = this.getSettings();
    this.punch = damp(this.punch, 0, 14, dt);
    this.spread = damp(this.spread, 0, 6, dt);
    this.emptyFlash = damp(this.emptyFlash, 0, 5, dt);
    const breathe = s.reducedMotion ? 0 : Math.sin(this.time * 2.2) * 0.02;
    const scale = s.crosshairSize * (0.62 + this.punch * 0.22 + this.spread * 0.08 + breathe);
    let color = CROSSHAIR_COLORS[s.crosshairColor] ?? 0xffffff;
    if (magazineEmpty) color = this.emptyFlash > 0.2 || Math.sin(this.time * 10) > 0 ? 0xff5a4a : color;
    this.sprite
      .setPosition(x, y)
      .setScale(scale)
      .setTint(color)
      .setRotation(s.reducedMotion ? 0 : this.punch * 0.25)
      .setAlpha(reloadProgress !== null ? 0.55 : 1);
    this.marker.setPosition(x, y);

    this.ring.clear();
    if (!this.visible) return;
    const radius = 50 * s.crosshairSize;
    if (reloadProgress !== null) {
      this.ring.lineStyle(9, 0x140c08, 0.75);
      this.ring.beginPath();
      this.ring.arc(x, y, radius, 0, Math.PI * 2);
      this.ring.strokePath();
      this.ring.lineStyle(5, 0xffd24d, 1);
      this.ring.beginPath();
      this.ring.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * reloadProgress);
      this.ring.strokePath();
    } else if (ammoFraction < 1) {
      // Subtle ammo pips around the crosshair.
      const pips = 6;
      const loaded = Math.round(ammoFraction * pips);
      for (let i = 0; i < pips; i++) {
        const a = Phaser.Math.DegToRad(-150 + i * 20);
        const px = x + Math.cos(a) * (radius + 6);
        const py = y + Math.sin(a) * (radius + 6);
        this.ring.fillStyle(0x140c08, 0.7);
        this.ring.fillCircle(px, py, 5.5);
        this.ring.fillStyle(i < loaded ? 0xffd24d : 0x5a4a40, 1);
        this.ring.fillCircle(px, py, 3.5);
      }
    }
  }

  destroy(): void {
    this.sprite?.destroy();
    this.ring?.destroy();
    this.marker?.destroy();
  }
}
