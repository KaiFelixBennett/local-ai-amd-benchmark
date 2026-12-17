/**
 * Weapon presentation: animated crosshair + aiming barrel with recoil,
 * muzzle flash and reload motion. Pure presentation — ammo logic lives in
 * src/logic/ammo.ts and is driven by the scene.
 */

import { CROSSHAIRS, SKINS } from "../config/cosmetics";

export class WeaponVisual {
  private scene: Phaser.Scene;
  private crosshair: Phaser.GameObjects.Image;
  private gun: Phaser.GameObjects.Image;
  private muzzle: Phaser.GameObjects.Image;
  private aimX: number;
  private aimY: number;
  private recoil = 0;
  private reloadTilt = 0;
  private pulse = 0;
  private baseX: number;
  private baseY: number;

  constructor(scene: Phaser.Scene, crosshairId: string, skinId: string) {
    this.scene = scene;
    this.aimX = scene.scale.width / 2;
    this.aimY = scene.scale.height / 2;

    const cross = CROSSHAIRS.find((c) => c.id === crosshairId) ?? CROSSHAIRS[0];
    this.crosshair = scene.add
      .image(this.aimX, this.aimY, `cross_${cross.style}`)
      .setDepth(40)
      .setTint(cross.color);

    const skin = SKINS.find((s) => s.id === skinId) ?? SKINS[0];
    this.baseX = scene.scale.width * 0.85;
    this.baseY = scene.scale.height + 30;
    this.gun = scene.add.image(this.baseX, this.baseY, `gun_${skin.id}`).setOrigin(0.12, 0.85).setDepth(38).setScale(0.8);

    this.muzzle = scene.add
      .image(0, 0, "p_flash")
      .setDepth(39)
      .setVisible(false)
      .setBlendMode(Phaser.BlendModes.ADD);
  }

  setSizes(w: number, h: number): void {
    this.baseX = w * 0.85;
    this.baseY = h + 30;
  }

  /** Crosshair follows the pointer with a hint of easing (game feel). */
  update(dt: number, pointerX: number, pointerY: number, reloading: boolean): void {
    const ease = Math.min(1, dt * 30);
    this.aimX += (pointerX - this.aimX) * ease;
    this.aimY += (pointerY - this.aimY) * ease;

    this.pulse = Math.max(0, this.pulse - dt * 6);
    const sizeMul = (this.scene.registry.get("crosshairSize") as number) ?? 1;
    this.crosshair.setPosition(this.aimX, this.aimY);
    this.crosshair.setScale(sizeMul * (1 + this.pulse * 0.3));

    // Gun aims at the crosshair from the bottom center.
    const gx = this.baseX;
    const gy = this.baseY - 30;
    const angle = Math.atan2(this.aimY - gy, this.aimX - gx);
    this.reloadTilt += ((reloading ? 0.5 : 0) - this.reloadTilt) * Math.min(1, dt * 8);
    this.recoil = Math.max(0, this.recoil - dt * 7);
    this.gun.setRotation(angle + this.reloadTilt - this.recoil * 0.22);
    const kick = this.recoil * 14;
    this.gun.setPosition(gx - Math.cos(angle) * kick, gy + 30 - Math.sin(angle) * kick);

    // Muzzle flash follows the barrel tip while visible.
    if (this.muzzle.visible) {
      const tipX = gx + Math.cos(angle) * 190;
      const tipY = gy + Math.sin(angle) * 190;
      this.muzzle.setPosition(tipX, tipY);
      this.muzzle.setRotation(angle);
    }
  }

  /** Trigger kick + flash. Call on every fired shot. */
  fire(): void {
    this.recoil = 1;
    this.pulse = 1;
    const angle = this.gun.rotation;
    const gx = this.baseX;
    const gy = this.baseY - 30;
    this.muzzle
      .setPosition(gx + Math.cos(angle) * 190, gy + Math.sin(angle) * 190)
      .setRotation(angle)
      .setScale(0.9 + Math.random() * 0.5)
      .setVisible(true)
      .setAlpha(1);
    this.scene.tweens.add({
      targets: this.muzzle,
      alpha: 0,
      scale: 1.6,
      duration: 90,
      onComplete: () => this.muzzle.setVisible(false),
    });
  }

  get x(): number {
    return this.aimX;
  }

  get y(): number {
    return this.aimY;
  }

  /** World position of the barrel tip (muzzle smoke origin). */
  muzzlePos(): { x: number; y: number } {
    const angle = this.gun.rotation;
    return {
      x: this.baseX + Math.cos(angle) * 190,
      y: this.baseY - 30 + Math.sin(angle) * 190,
    };
  }

  destroy(): void {
    this.crosshair.destroy();
    this.gun.destroy();
    this.muzzle.destroy();
  }
}