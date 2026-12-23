import Phaser from 'phaser';
import { CROSSHAIRS } from '../core/config';
import type { Settings } from '../core/types';

export class GunView extends Phaser.GameObjects.Container {
  private readonly bodyGraphic: Phaser.GameObjects.Graphics;
  private readonly barrel: Phaser.GameObjects.Graphics;
  private readonly flash: Phaser.GameObjects.Graphics;
  private recoil = 0;
  private muzzle = 0;
  private reload = 0;
  private skin = '#9a6748';
  private flashesEnabled = true;

  constructor(scene: Phaser.Scene) {
    super(scene, 1100, 645);
    this.bodyGraphic = scene.add.graphics();
    this.barrel = scene.add.graphics();
    this.flash = scene.add.graphics();
    this.add([this.bodyGraphic, this.barrel, this.flash]);
    this.drawBody();
    this.drawBarrel();
    scene.add.existing(this);
    this.setDepth(40);
  }

  setSkin(color: string): void {
    this.skin = color;
    this.drawBody();
    this.drawBarrel();
  }
  setFlashesEnabled(enabled: boolean): void {
    this.flashesEnabled = enabled;
  }

  shoot(): void {
    this.recoil = 1;
    this.muzzle = 90;
  }

  update(delta: number, reloading: boolean, reloadProgress: number): void {
    this.recoil = Math.max(0, this.recoil - delta * 0.009);
    this.muzzle = Math.max(0, this.muzzle - delta);
    this.reload += ((reloading ? 1 : 0) - this.reload) * Math.min(1, delta * 0.012);
    this.setRotation(-this.recoil * 0.12 - this.reload * 0.22);
    this.setPosition(1100 + this.recoil * 9, 645 + this.recoil * 7 + this.reload * 14);
    this.barrel.setRotation(-this.recoil * 0.18 + this.reload * 0.5);
    this.flash.setAlpha(this.flashesEnabled && this.muzzle > 0 && !reloading ? 1 : 0);
    this.flash.setRotation(this.recoil * 0.4);
    if (reloading) this.barrel.setY(8 + Math.sin(reloadProgress * Math.PI * 4) * 5);
    else this.barrel.setY(0);
  }

  private drawBody(): void {
    const g = this.bodyGraphic;
    g.clear();
    g.fillStyle(0x26363a, 1);
    g.lineStyle(4, 0x17262b, 1);
    g.fillRoundedRect(-52, -12, 105, 48, 15);
    g.strokeRoundedRect(-52, -12, 105, 48, 15);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(this.skin).color, 1);
    g.fillRoundedRect(-45, -7, 88, 30, 10);
    g.fillStyle(0xd6b36a, 1);
    g.fillRoundedRect(-28, 2, 42, 8, 4);
    g.fillStyle(0x4b5b58, 1);
    g.fillCircle(30, 12, 13);
    g.fillStyle(0x9fb0a0, 1);
    g.fillCircle(30, 12, 6);
    g.fillStyle(0x6e4939, 1);
    g.fillRoundedRect(35, 18, 28, 58, 9);
    g.strokeRoundedRect(35, 18, 28, 58, 9);
    g.fillStyle(0xf0d38a, 1);
    g.fillCircle(-39, 6, 5);
  }

  private drawBarrel(): void {
    const g = this.barrel;
    g.clear();
    g.fillStyle(0x34484c, 1);
    g.lineStyle(4, 0x17262b, 1);
    g.fillRoundedRect(-112, -25, 85, 25, 8);
    g.strokeRoundedRect(-112, -25, 85, 25, 8);
    g.fillStyle(0x89a29a, 1);
    g.fillRoundedRect(-106, -20, 65, 7, 3);
    g.fillStyle(0x26363a, 1);
    g.fillEllipse(-110, -12, 18, 25);
    this.flash.clear();
    this.flash.fillStyle(0xffd36a, 0.95);
    this.flash.fillTriangle(-112, -12, -155, -35, -145, -12);
    this.flash.fillTriangle(-112, -12, -155, 12, -145, -12);
    this.flash.fillStyle(0xfff4c2, 1);
    this.flash.fillCircle(-116, -12, 13);
    this.flash.fillStyle(0xf29a52, 0.65);
    this.flash.fillCircle(-137, -12, 22);
  }
}

export class CrosshairView extends Phaser.GameObjects.Container {
  private readonly rings: Phaser.GameObjects.Graphics;
  private settings: Settings;
  private pulse = 0;
  private hitMarker = 0;
  private reloadProgress = 0;
  private reloading = false;
  private empty = false;

  constructor(scene: Phaser.Scene, settings: Settings) {
    super(scene, 640, 360);
    this.settings = { ...settings };
    this.rings = scene.add.graphics();
    this.add(this.rings);
    scene.add.existing(this);
    this.setDepth(100);
  }

  setSettings(settings: Settings): void {
    this.settings = { ...settings };
    this.draw();
  }
  move(x: number, y: number): void {
    this.setPosition(x, y);
  }
  shoot(): void {
    this.pulse = 1;
  }
  hit(): void {
    this.hitMarker = 170;
  }
  setReload(progress: number, reloading: boolean, empty: boolean): void {
    this.reloadProgress = progress;
    this.reloading = reloading;
    this.empty = empty;
    this.draw();
  }

  update(delta: number): void {
    this.pulse = Math.max(0, this.pulse - delta * 0.009);
    this.hitMarker = Math.max(0, this.hitMarker - delta);
    this.setScale(this.settings.crosshairSize * (1 + this.pulse * 0.22));
    this.draw();
  }

  private color(): number {
    if (this.settings.colorBlindSafe) return 0x75c9ff;
    const id = this.settings.crosshairColor as keyof typeof CROSSHAIRS;
    return Phaser.Display.Color.HexStringToColor(CROSSHAIRS[id]?.color ?? '#9fffd8').color;
  }

  private draw(): void {
    const g = this.rings;
    g.clear();
    const color = this.empty ? 0xff8c78 : this.color();
    const alpha = this.reloading ? 0.55 : 1;
    g.lineStyle(2, color, alpha);
    g.strokeCircle(0, 0, 20);
    g.lineStyle(2, 0x152a2d, alpha * 0.65);
    g.strokeCircle(0, 0, 23);
    g.lineStyle(2, color, alpha);
    const tick = 29 + this.pulse * 5;
    g.beginPath();
    g.moveTo(-tick, 0);
    g.lineTo(-12, 0);
    g.moveTo(tick, 0);
    g.lineTo(12, 0);
    g.moveTo(0, -tick);
    g.lineTo(0, -12);
    g.moveTo(0, tick);
    g.lineTo(0, 12);
    g.strokePath();
    g.fillStyle(color, 1);
    g.fillCircle(0, 0, 2.5);
    if (this.reloading) {
      g.lineStyle(4, 0xf5d47a, 0.95);
      g.beginPath();
      g.arc(0, 0, 31, -Math.PI / 2, -Math.PI / 2 + this.reloadProgress * Math.PI * 2);
      g.strokePath();
    }
    if (this.hitMarker > 0) {
      g.lineStyle(
        3,
        this.settings.highContrastHits ? 0xffffff : color,
        Math.min(1, this.hitMarker / 80),
      );
      const d = 10;
      const o = 17;
      g.beginPath();
      g.moveTo(-o, -o);
      g.lineTo(-d, -d);
      g.moveTo(o, -o);
      g.lineTo(d, -d);
      g.moveTo(-o, o);
      g.lineTo(-d, d);
      g.moveTo(o, o);
      g.lineTo(d, d);
      g.strokePath();
    }
  }
}
