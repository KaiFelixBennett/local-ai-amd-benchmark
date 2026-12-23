/**
 * Waffen-Darstellung: Doppellauf-Flinte mit Skin, die dem Zeiger folgt, Rückstoß,
 * Mündungsfeuer, Rauch, Fadenkreuz mit Nachlade-Ring.
 */
import Phaser from 'phaser';
import { WEAPON } from '../core/config';
import type { Settings } from '../core/types';
import type { Fx } from './fx';

const PIVOT = { x: 1760, y: 1180 };
const GUN_SCALE = 0.95;
const GUN_LENGTH = 400;

export class WeaponView {
  private scene: Phaser.Scene;
  private fx: Fx;
  private gun: Phaser.GameObjects.Image;
  private muzzle: Phaser.GameObjects.Image;
  private muzzleGlow: Phaser.GameObjects.Image;
  private crosshair: Phaser.GameObjects.Image;
  private reloadArc: Phaser.GameObjects.Graphics;
  private recoil = 0;
  private aimAngle = -2.2;
  private currentAngle = -2.2;
  private crossX = 960;
  private crossY = 540;
  private pulse = 0;
  private reloadDip = 0;
  private settings: Settings;
  private flashTimer = 0;
  private smokeTimer = 0;
  private tip = { x: 0, y: 0 };
  visible = true;
  private userVisible = true;
  private paused = false;

  constructor(scene: Phaser.Scene, fx: Fx, settings: Settings) {
    this.scene = scene;
    this.fx = fx;
    this.settings = settings;
    this.gun = scene.add
      .image(PIVOT.x, PIVOT.y, this.gunKey())
      .setOrigin(0.86, 0.55)
      .setDepth(400)
      .setScale(GUN_SCALE);
    this.muzzleGlow = scene.add
      .image(0, 0, 'glow_warm')
      .setDepth(401)
      .setVisible(false)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.muzzle = scene.add
      .image(0, 0, 'muzzle')
      .setDepth(402)
      .setVisible(false)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.reloadArc = scene.add.graphics().setDepth(501);
    this.crosshair = scene.add
      .image(960, 540, this.crossKey())
      .setDepth(500)
      .setScale(this.crossScale());
  }

  private gunKey(): string {
    const skin = this.settings.weaponSkin;
    return `gun_${skin}`;
  }

  private crossKey(): string {
    const style = this.settings.crosshairStyle;
    const color = this.settings.crosshairColor;
    const key = `ch_${style}_${color}`;
    return this.scene.textures.exists(key) ? key : 'ch_cross_classic_amber';
  }

  private crossScale(): number {
    return 0.9 * this.settings.crosshairSize;
  }

  applySettings(settings: Settings): void {
    this.settings = settings;
    this.gun.setTexture(this.gunKey());
    this.crosshair.setTexture(this.crossKey()).setScale(this.crossScale());
  }

  /** Schuss abgegeben: Rückstoß, Mündungsfeuer, Rauch. */
  onShot(): void {
    this.recoil = 1;
    this.pulse = 1;
    this.flashTimer = 70;
    this.smokeTimer = 160;
    this.muzzle
      .setVisible(true)
      .setRotation(Math.random() * Math.PI * 2)
      .setScale(0.6 + Math.random() * 0.5);
    this.muzzleGlow.setVisible(true).setScale(1.6);
    this.fx.hitSparks(this.tip.x, this.tip.y, false);
  }

  onDryFire(): void {
    this.recoil = Math.max(this.recoil, 0.25);
    this.scene.tweens.add({
      targets: this.crosshair,
      angle: { from: -8, to: 8 },
      duration: 50,
      yoyo: true,
      repeat: 1,
      onComplete: () => this.crosshair.setAngle(0),
    });
  }

  onHit(perfect: boolean): void {
    this.pulse = Math.max(this.pulse, perfect ? 1.4 : 0.8);
    this.crosshair.setTint(perfect ? 0xffd93b : 0xffffff);
    this.scene.time.delayedCall(perfect ? 260 : 120, () => this.crosshair.clearTint());
  }

  /** Nutzer-Wunsch (Fadenkreuz an/aus) – bleibt über Pausen erhalten. */
  setUserVisible(v: boolean): void {
    this.userVisible = v;
    this.applyVisible();
  }

  /** Pause: Waffe ausblenden, ohne die Nutzer-Einstellung zu ändern. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.applyVisible();
  }

  private applyVisible(): void {
    this.setVisible(this.userVisible && !this.paused);
  }

  setVisible(v: boolean): void {
    this.visible = v;
    this.gun.setVisible(v);
    this.crosshair.setVisible(v);
    this.reloadArc.setVisible(v);
    if (!v) {
      this.muzzle.setVisible(false);
      this.muzzleGlow.setVisible(false);
    }
  }

  update(dtMs: number, px: number, py: number, reloading: boolean, progress: number): void {
    const dt = dtMs / 1000;
    // Zielen
    const dx = px - PIVOT.x;
    const dy = py - PIVOT.y;
    const raw = Math.atan2(dy, dx);
    const clamped = Phaser.Math.Clamp(raw, (-Math.PI * 170) / 180, (-Math.PI * 10) / 180);
    this.aimAngle = clamped;
    this.currentAngle += (this.aimAngle - this.currentAngle) * Math.min(1, dt * 18);
    this.recoil = Math.max(0, this.recoil - dt * 7);
    const kick = this.recoil * 0.14;
    const ang = this.currentAngle + kick;
    const dir = { x: Math.cos(ang), y: Math.sin(ang) };
    const back = this.recoil * WEAPON.recoilPx * 3;
    this.reloadDip = Phaser.Math.Linear(this.reloadDip, reloading ? 1 : 0, Math.min(1, dt * 10));
    this.gun.setRotation(ang + Math.PI);
    this.gun.setPosition(PIVOT.x - dir.x * back, PIVOT.y - dir.y * back + this.reloadDip * 160);
    this.gun.setAngle(Phaser.Math.RadToDeg(ang + Math.PI));
    this.tip.x = this.gun.x - Math.cos(ang) * GUN_LENGTH * 0.62;
    this.tip.y = this.gun.y - Math.sin(ang) * GUN_LENGTH * 0.62 + 6;
    this.muzzle.setPosition(this.tip.x, this.tip.y);
    this.muzzleGlow.setPosition(this.tip.x, this.tip.y);
    if (this.flashTimer > 0) {
      this.flashTimer -= dtMs;
      if (this.flashTimer <= 0) {
        this.muzzle.setVisible(false);
        this.muzzleGlow.setVisible(false);
      }
    }
    if (this.smokeTimer > 0) {
      this.smokeTimer -= dtMs;
      if (this.smokeTimer <= 0) this.fx.smokePuff(this.tip.x, this.tip.y, 3);
    }
    // Fadenkreuz
    this.crossX += (px - this.crossX) * Math.min(1, dt * 30);
    this.crossY += (py - this.crossY) * Math.min(1, dt * 30);
    this.pulse = Math.max(0, this.pulse - dt * 5);
    const cs = this.crossScale() * (1 + this.pulse * 0.35);
    this.crosshair.setPosition(this.crossX, this.crossY).setScale(cs);
    if (this.pulse > 0) this.crosshair.setAngle(Math.sin(this.pulse * 20) * 6 * this.pulse);
    else this.crosshair.setAngle(0);
    // Nachlade-Ring
    this.reloadArc.clear();
    if (reloading) {
      const r = 40 * this.settings.crosshairSize;
      this.reloadArc.lineStyle(6, 0xffc23d, 0.95);
      this.reloadArc.beginPath();
      this.reloadArc.arc(
        this.crossX,
        this.crossY,
        r,
        -Math.PI / 2,
        -Math.PI / 2 + Math.PI * 2 * Math.max(0.01, progress),
      );
      this.reloadArc.strokePath();
      this.reloadArc.lineStyle(2, 0x1a1a1a, 0.5);
      this.reloadArc.strokeCircle(this.crossX, this.crossY, r);
    }
  }

  destroy(): void {
    this.gun.destroy();
    this.muzzle.destroy();
    this.muzzleGlow.destroy();
    this.crosshair.destroy();
    this.reloadArc.destroy();
  }
}
