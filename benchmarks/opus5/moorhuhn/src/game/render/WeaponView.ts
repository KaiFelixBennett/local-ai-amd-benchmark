/**
 * The on-screen shotgun: aims at the crosshair, kicks back with recoil, shows a
 * muzzle flash and smoke, pumps shells in during reload and ejects casings.
 */
import Phaser from 'phaser';
import type { Settings } from '../../save/schema';
import { DEPTH, VIEW_H, VIEW_W } from '../config/world';
import { clamp, damp } from '../core/math';
import type { GunSkinId } from './art/contracts';
import { GUN_ART } from './art/gun';
import type { Effects } from './Effects';
import { texKey } from './TextureFactory';

const PIVOT_X = VIEW_W * 0.74;
const PIVOT_Y = VIEW_H + 70;

export class WeaponView {
  private readonly scene: Phaser.Scene;
  private readonly effects: Effects;
  private readonly getSettings: () => Settings;
  private container!: Phaser.GameObjects.Container;
  private body!: Phaser.GameObjects.Image;
  private pump!: Phaser.GameObjects.Image;
  private flash!: Phaser.GameObjects.Image;
  private recoil = 0;
  private recoilAngle = 0;
  private pumpOffset = 0;
  private lower = 0;
  private angle = -Math.PI / 2;
  private skin: GunSkinId = 'oak';
  private visible = false;

  constructor(scene: Phaser.Scene, effects: Effects, getSettings: () => Settings) {
    this.scene = scene;
    this.effects = effects;
    this.getSettings = getSettings;
  }

  create(skin: GunSkinId): void {
    this.skin = skin;
    const b = GUN_ART.body;
    this.container = this.scene.add.container(PIVOT_X, PIVOT_Y).setScrollFactor(0).setDepth(DEPTH.gun);
    this.body = this.scene.add.image(-b.pivot.x, -b.pivot.y, texKey.gunBody(skin)).setOrigin(0, 0);
    this.pump = this.scene.add
      .image(-b.pivot.x + b.pumpRest.x, -b.pivot.y + b.pumpRest.y, texKey.gunPump(skin))
      .setOrigin(0, 0);
    this.flash = this.scene.add
      .image(-b.pivot.x + b.muzzle.x, -b.pivot.y + b.muzzle.y, texKey.particle('muzzleFlash'))
      .setOrigin(0.1, 0.5)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.container.add([this.body, this.pump, this.flash]);
    this.container.setScale(0.95);
    this.setVisible(false);
  }

  setSkin(skin: GunSkinId): void {
    if (skin === this.skin) return;
    this.skin = skin;
    this.body.setTexture(texKey.gunBody(skin));
    this.pump.setTexture(texKey.gunPump(skin));
  }

  setVisible(v: boolean): void {
    this.visible = v && this.getSettings().showGun;
    this.container.setVisible(this.visible);
  }

  /** Muzzle position in screen coordinates. */
  muzzleScreen(out: { x: number; y: number }): { x: number; y: number } {
    const b = GUN_ART.body;
    const lx = (b.muzzle.x - b.pivot.x - this.recoil * 40) * this.container.scaleX;
    const ly = (b.muzzle.y - b.pivot.y) * this.container.scaleY;
    const cos = Math.cos(this.container.rotation);
    const sin = Math.sin(this.container.rotation);
    out.x = this.container.x + lx * cos - ly * sin;
    out.y = this.container.y + lx * sin + ly * cos;
    return out;
  }

  private readonly muzzle = { x: 0, y: 0 };

  fire(): void {
    const s = this.getSettings();
    this.recoil = 1;
    this.recoilAngle = s.reducedMotion ? 0.05 : 0.14;
    if (!this.visible) return;
    this.flash
      .setAlpha(1)
      .setScale(0.9 + Math.random() * 0.4, 0.8 + Math.random() * 0.3)
      .setAngle(Math.random() * 10 - 5);
    this.scene.tweens.killTweensOf(this.flash);
    this.scene.tweens.add({ targets: this.flash, alpha: 0, duration: 70, ease: 'Quad.Out' });
    this.muzzleScreen(this.muzzle);
    this.effects.burst('smoke', this.muzzle.x, this.muzzle.y, 5, 0xe8e0d8, true);
    this.effects.burst('sparks', this.muzzle.x, this.muzzle.y, 6, 0xffd27a, true);
  }

  shellInserted(): void {
    this.pumpOffset = 1;
  }

  reloadComplete(): void {
    this.pumpOffset = 1.4;
    if (!this.visible) return;
    const b = GUN_ART.body;
    const cos = Math.cos(this.container.rotation);
    const sin = Math.sin(this.container.rotation);
    const lx = b.pumpRest.x - b.pivot.x;
    const ly = b.pumpRest.y - b.pivot.y;
    this.effects.burst(
      'smoke',
      this.container.x + lx * cos - ly * sin,
      this.container.y + lx * sin + ly * cos,
      2,
      0xcfc6bc,
      true,
    );
  }

  update(dtMs: number, aimX: number, aimY: number, reloading: boolean): void {
    const dt = dtMs / 1000;
    const target = Math.atan2(aimY - PIVOT_Y, aimX - PIVOT_X);
    this.angle = damp(this.angle, target, 22, dt);
    this.recoil = damp(this.recoil, 0, 12, dt);
    this.recoilAngle = damp(this.recoilAngle, 0, 10, dt);
    this.pumpOffset = damp(this.pumpOffset, 0, 9, dt);
    this.lower = damp(this.lower, reloading ? 1 : 0, 10, dt);

    const facingLeft = Math.cos(this.angle) < 0;
    const kickDir = facingLeft ? 1 : -1;
    const rot =
      this.angle + kickDir * this.recoilAngle * this.recoil + (facingLeft ? -1 : 1) * this.lower * 0.35;
    this.container.setRotation(rot);
    this.container.setScale(0.95, facingLeft ? -0.95 : 0.95);
    const back = this.recoil * 38;
    this.container.setPosition(
      PIVOT_X - Math.cos(this.angle) * back,
      PIVOT_Y - Math.sin(this.angle) * back + this.lower * 60,
    );
    const b = GUN_ART.body;
    this.pump.setX(-b.pivot.x + b.pumpRest.x - clamp(this.pumpOffset, 0, 1.4) * 34);
  }

  destroy(): void {
    this.container?.destroy(true);
  }
}
