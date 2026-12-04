/** Cosmetic layer: animated crosshair with recoil, pulse and reload ring. */

import Phaser from 'phaser';
import type { CrosshairDef } from '../../config/cosmetics';
import { buildCrosshair, CROSSHAIR_KEY, type CrosshairShape } from '../../art/uiFactory';
import { WEAPON } from '../../config/balance';
import { clamp } from '../../core/math';
import type { ArtPalette } from '../../art/palette';

/** handling feel per shape (deliberate: heavier reticles lag slightly more) */
const SHAPE_SMOOTHING: Record<CrosshairShape, number> = {
  ring: 1,
  cross: 1.1,
  reticle: 0.9,
  feather: 1.15,
  scope: 0.8,
  dots: 1.25,
  trident: 1,
};

export interface CrosshairOptions {
  shape: CrosshairShape;
  color: string;
  palette: ArtPalette;
  showAmmoPips: boolean;
}

export class Crosshair {
  private scene: Phaser.Scene;
  private sprite: Phaser.GameObjects.Sprite;
  private gfx: Phaser.GameObjects.Graphics;
  private palette: ArtPalette;
  private x: number;
  private y: number;
  private targetX: number;
  private targetY: number;
  private recoil = 0;
  private pulse = 0;
  private spread = 0;
  private shape: CrosshairShape;
  private color: string;
  private smoothing: number;
  private showAmmoPips: boolean;

  constructor(scene: Phaser.Scene, opts: CrosshairOptions, startX: number, startY: number, def?: CrosshairDef) {
    this.scene = scene;
    this.palette = opts.palette;
    this.shape = def?.shape ?? opts.shape;
    this.color = opts.color;
    this.smoothing = SHAPE_SMOOTHING[this.shape] ?? 1;
    this.showAmmoPips = opts.showAmmoPips;

    buildCrosshair(scene, this.shape, this.color, 1, this.palette);
    this.sprite = scene.add.sprite(startX, startY, CROSSHAIR_KEY);
    this.sprite.setDepth(200);
    this.gfx = scene.add.graphics();
    this.gfx.setDepth(201);

    this.x = startX;
    this.y = startY;
    this.targetX = startX;
    this.targetY = startY;
  }

  setCosmetic(shape: CrosshairShape, color: string): void {
    if (shape !== this.shape || color !== this.color) {
      this.shape = shape;
      this.color = color;
      this.smoothing = SHAPE_SMOOTHING[shape] ?? 1;
      buildCrosshair(this.scene, shape, color, 1, this.palette);
      this.sprite.setTexture(CROSSHAIR_KEY);
    }
  }

  setTarget(x: number, y: number): void {
    this.targetX = x;
    this.targetY = y;
  }

  get worldX(): number {
    return this.x;
  }
  get worldY(): number {
    return this.y;
  }

  onShot(): void {
    this.recoil = 1;
    this.spread = 1;
  }

  onHit(perfect: boolean): void {
    this.pulse = perfect ? 1.4 : 1;
  }

  update(dtMs: number, weapon: WeaponStateLike): void {
    const dt = Math.min(dtMs, 50) / 1000;
    // The reticle lags the pointer slightly (weight), but the shot always uses
    // the rendered reticle position, so aim and hit box never disagree.
    const k = 1 - Math.exp(-this.smoothing * 34 * dt);
    this.x += (this.targetX - this.x) * k;
    this.y += (this.targetY - this.y) * k;

    this.recoil = Math.max(0, this.recoil - dt * 6.5);
    this.pulse = Math.max(0, this.pulse - dt * 5);
    this.spread = Math.max(0, this.spread - dt * 3.4);

    this.sprite.setPosition(this.x, this.y - this.recoil * WEAPON.recoilKickPx * 0.35);
    this.sprite.setScale(1 + this.spread * WEAPON.crosshairPulse + this.pulse * 0.12);

    this.gfx.clear();
    if (weapon.reloading) {
      const p = clamp(weapon.reloadProgress, 0, 1);
      const r = 46;
      this.gfx.lineStyle(5, 0xf2d67a, 0.9);
      this.gfx.beginPath();
      this.gfx.arc(this.x, this.y, r, -Math.PI / 2, -Math.PI / 2 + p * Math.PI * 2);
      this.gfx.strokePath();
      this.gfx.lineStyle(2, 0xffffff, 0.16);
      this.gfx.beginPath();
      this.gfx.arc(this.x, this.y, r, 0, Math.PI * 2);
      this.gfx.strokePath();
    } else if (this.showAmmoPips) {
      // ammo orbits the reticle so the player never has to look away
      const mag = weapon.magazineSize;
      const loaded = weapon.ammo;
      for (let i = 0; i < mag; i++) {
        const a = -Math.PI / 2 + (i / mag) * Math.PI * 2;
        const px = this.x + Math.cos(a) * 52;
        const py = this.y + Math.sin(a) * 52;
        this.gfx.fillStyle(i < loaded ? 0xffffff : 0x6d7480, i < loaded ? 0.85 : 0.35);
        this.gfx.fillCircle(px, py, i < loaded ? 3.4 : 2.6);
      }
    }
  }

  destroy(): void {
    this.sprite.destroy();
    this.gfx.destroy();
  }
}

/** narrow view of WeaponSystem so the cosmetic layer stays decoupled */
export interface WeaponStateLike {
  readonly reloading: boolean;
  readonly reloadProgress: number;
  readonly magazineSize: number;
  readonly ammo: number;
}
