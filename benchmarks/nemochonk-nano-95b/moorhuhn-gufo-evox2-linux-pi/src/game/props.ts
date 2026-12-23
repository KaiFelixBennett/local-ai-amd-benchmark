import Phaser from 'phaser';
import type { PropKind } from '../core/types';

export class Prop extends Phaser.GameObjects.Container {
  readonly kind: PropKind;
  readonly id: number;
  cooldown = 0;
  private reaction = 0;
  private baseY: number;
  private highlighted = false;
  private readonly visual: Phaser.GameObjects.Graphics;
  private readonly rotor: Phaser.GameObjects.Graphics;
  private readonly halo: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, kind: PropKind, id: number, x: number, y: number, scale = 1) {
    super(scene, x, y);
    this.kind = kind;
    this.id = id;
    this.baseY = y;
    this.visual = scene.add.graphics();
    this.rotor = scene.add.graphics();
    this.halo = scene.add.graphics();
    this.add([this.halo, this.visual, this.rotor]);
    this.setScale(scale);
    this.draw();
    scene.add.existing(this);
  }

  update(delta: number): void {
    this.cooldown = Math.max(0, this.cooldown - delta);
    this.reaction = Math.max(0, this.reaction - delta * 0.003);
    if (this.kind === 'windmill')
      this.rotor.setRotation(this.rotor.rotation + delta * 0.0015 * (1 + this.reaction * 5));
    if (this.kind === 'firefly' || this.kind === 'ghostLight') {
      this.setY(this.baseY + Math.sin(this.rotor.rotation + this.id) * 4);
      this.rotor.setRotation(this.rotor.rotation + delta * 0.002);
    }
    if (this.kind === 'water') this.halo.setAlpha(0.25 + Math.sin(this.rotor.rotation) * 0.1);
    this.rotor.setRotation(this.rotor.rotation + (this.kind === 'water' ? delta * 0.001 : 0));
  }

  hitTest(x: number, y: number): boolean {
    if (this.cooldown > 0) return false;
    const radius = this.kind === 'water' ? 72 : this.kind === 'lighthouse' ? 55 : 38;
    return Math.hypot(x - this.x, y - this.y) <= radius * this.scaleX;
  }

  trigger(): boolean {
    if (this.cooldown > 0) return false;
    this.cooldown = 5200;
    this.reaction = 1;
    return true;
  }

  setHighlight(value: boolean): void {
    if (this.highlighted === value) return;
    this.highlighted = value;
    this.drawHalo();
  }

  private drawHalo(): void {
    this.halo.clear();
    if (this.highlighted && this.cooldown <= 0) {
      this.halo.lineStyle(2, 0xfff1b8, 0.7);
      this.halo.strokeCircle(0, 0, 43 + Math.sin(this.rotor.rotation * 4) * 2);
    }
    if (
      this.kind === 'lantern' ||
      this.kind === 'pumpkin' ||
      this.kind === 'firefly' ||
      this.kind === 'ghostLight' ||
      this.kind === 'moonwell'
    ) {
      this.halo.fillStyle(
        this.kind === 'pumpkin' ? 0xffb44f : 0xb8ffd9,
        0.08 + this.reaction * 0.12,
      );
      this.halo.fillCircle(0, 0, this.kind === 'moonwell' ? 65 : 45);
    }
  }

  private draw(): void {
    const g = this.visual;
    const r = this.rotor;
    g.clear();
    r.clear();
    g.lineStyle(3, 0x26363a, 1);
    switch (this.kind) {
      case 'windmill':
        g.fillStyle(0x76513d, 1);
        g.fillRect(-5, -5, 10, 70);
        g.strokeRect(-5, -5, 10, 70);
        g.fillStyle(0xa87a52, 1);
        g.fillCircle(0, 0, 15);
        r.fillStyle(0xe0c28b, 1);
        r.lineStyle(3, 0x4a4038, 1);
        for (let index = 0; index < 4; index += 1) {
          r.save();
          r.rotateCanvas((index * Math.PI) / 2);
          r.fillTriangle(0, 0, 8, -48, 24, -42);
          r.strokeTriangle(0, 0, 8, -48, 24, -42);
          r.restore();
        }
        r.fillCircle(0, 0, 8);
        break;
      case 'lantern':
        g.fillStyle(0x4d4540, 1);
        g.fillRect(-4, 0, 8, 65);
        g.fillStyle(0x2f3b3d, 1);
        g.fillRoundedRect(-17, -35, 34, 43, 7);
        g.strokeRoundedRect(-17, -35, 34, 43, 7);
        g.fillStyle(0xffd77b, 0.9);
        g.fillRoundedRect(-10, -28, 20, 28, 5);
        g.fillStyle(0xfff4c4, 1);
        g.fillCircle(0, -14, 5);
        break;
      case 'cans':
        [-22, 0, 22].forEach((x, index) => {
          g.fillStyle(index === 1 ? 0x78a7a0 : 0xb76e55, 1);
          g.fillRoundedRect(x - 10, -30 + index * 5, 20, 34, 4);
          g.strokeRoundedRect(x - 10, -30 + index * 5, 20, 34, 4);
          g.fillStyle(0xd9d5b8, 1);
          g.fillEllipse(x, -30 + index * 5, 20, 6);
        });
        break;
      case 'sign':
        g.fillStyle(0x65483a, 1);
        g.fillRect(-4, -5, 8, 65);
        g.fillStyle(0x9b6c47, 1);
        g.fillRoundedRect(-38, -42, 76, 42, 5);
        g.strokeRoundedRect(-38, -42, 76, 42, 5);
        g.fillStyle(0xead6a1, 1);
        g.fillCircle(-22, -22, 4);
        g.fillCircle(22, -22, 4);
        g.fillStyle(0x4b4237, 1);
        g.fillRect(-23, -28, 46, 5);
        g.fillRect(-17, -17, 34, 5);
        break;
      case 'bell':
        g.fillStyle(0x5b4436, 1);
        g.fillRect(-35, -48, 70, 8);
        g.fillStyle(0xd7a84e, 1);
        g.fillTriangle(-25, 5, 0, -40, 25, 5);
        g.fillRect(-30, 3, 60, 10);
        g.strokeTriangle(-25, 5, 0, -40, 25, 5);
        g.fillStyle(0x5b4436, 1);
        g.fillCircle(0, 17, 7);
        break;
      case 'scarecrow':
        g.fillStyle(0x6c4b38, 1);
        g.fillRect(-4, -10, 8, 70);
        g.fillRect(-40, 5, 80, 7);
        g.fillStyle(0x8ea36c, 1);
        g.fillTriangle(-25, 10, 0, -25, 25, 10);
        g.fillRect(-20, 8, 40, 35);
        g.fillStyle(0xd6b477, 1);
        g.fillCircle(0, -28, 17);
        g.fillStyle(0x5a4937, 1);
        g.fillEllipse(0, -43, 55, 10);
        g.fillRect(-17, -62, 34, 20);
        g.fillStyle(0x26363a, 1);
        g.fillCircle(-6, -30, 2.5);
        g.fillCircle(6, -30, 2.5);
        break;
      case 'pumpkin':
        g.fillStyle(0xe98b3f, 1);
        g.fillEllipse(0, 5, 62, 48);
        g.fillEllipse(-17, 5, 30, 46);
        g.fillEllipse(17, 5, 30, 46);
        g.fillStyle(0x6d7542, 1);
        g.fillRect(-4, -28, 8, 20);
        g.fillEllipse(10, -24, 22, 8);
        g.fillStyle(0x593c31, 1);
        g.fillTriangle(-18, 0, -8, 0, -13, 8);
        g.fillTriangle(8, 0, 18, 0, 13, 8);
        break;
      case 'mushroom':
        g.fillStyle(0xe6d6ae, 1);
        g.fillRoundedRect(-8, -5, 16, 40, 6);
        g.fillStyle(0xc76f68, 1);
        g.fillEllipse(0, -8, 58, 35);
        g.fillCircle(-15, -17, 5);
        g.fillCircle(12, -12, 6);
        g.fillStyle(0xf5d6a0, 0.5);
        g.fillCircle(-28, -35, 4);
        g.fillCircle(25, -42, 3);
        break;
      case 'water':
        g.fillStyle(0x376f78, 0.75);
        g.fillEllipse(0, 12, 140, 42);
        g.lineStyle(2, 0x9bd4c6, 0.65);
        g.strokeEllipse(0, 12, 110 + this.reaction * 35, 28 + this.reaction * 12);
        g.strokeEllipse(0, 12, 65 + this.reaction * 50, 16 + this.reaction * 18);
        break;
      case 'bucket':
        g.fillStyle(0x718b8c, 1);
        g.fillTriangle(-23, -25, 23, -25, 16, 25);
        g.fillTriangle(-23, -25, -16, 25, 16, 25);
        g.lineStyle(4, 0x3d4a49, 1);
        g.beginPath();
        g.arc(0, -20, 28, Math.PI, 0);
        g.strokePath();
        g.fillStyle(0xa9c0b7, 1);
        g.fillEllipse(0, -25, 46, 10);
        break;
      case 'treeHole':
        g.fillStyle(0x5b4638, 1);
        g.fillRoundedRect(-35, -65, 70, 130, 25);
        g.strokeRoundedRect(-35, -65, 70, 130, 25);
        g.fillStyle(0x252d2d, 1);
        g.fillEllipse(0, -5, 38, 52);
        g.fillStyle(0xb8e6c6, 0.8);
        g.fillCircle(-8, -10, 4);
        g.fillCircle(8, -10, 4);
        break;
      case 'reeds':
        for (let index = -3; index <= 3; index += 1) {
          g.lineStyle(4, index % 2 === 0 ? 0x71835a : 0x97a66b, 1);
          g.beginPath();
          g.moveTo(index * 7, 35);
          g.lineTo(index * 10 + this.reaction * index * 2, -45 - Math.abs(index) * 5);
          g.strokePath();
          if (index % 2 === 0) {
            g.fillStyle(0x70503b, 1);
            g.fillEllipse(index * 10, -45 - Math.abs(index) * 5, 8, 22);
          }
        }
        break;
      case 'wagon':
        g.fillStyle(0x805b42, 1);
        g.fillRect(-42, -28, 84, 35);
        g.strokeRect(-42, -28, 84, 35);
        g.lineStyle(5, 0x3d4140, 1);
        g.strokeCircle(-27, 18, 18);
        g.strokeCircle(27, 18, 18);
        g.lineStyle(2, 0x9a8060, 1);
        [-27, 27].forEach((x) => {
          for (let i = 0; i < 4; i += 1) {
            const a = (i * Math.PI) / 2;
            g.beginPath();
            g.moveTo(x, 18);
            g.lineTo(x + Math.cos(a) * 16, 18 + Math.sin(a) * 16);
            g.strokePath();
          }
        });
        break;
      case 'weatherVane':
        g.fillStyle(0x4b5b5c, 1);
        g.fillRect(-3, -45, 6, 105);
        g.lineStyle(3, 0x4b5b5c, 1);
        g.beginPath();
        g.moveTo(-35, -35);
        g.lineTo(35, -35);
        g.strokePath();
        r.fillStyle(0xd1b46a, 1);
        r.fillTriangle(-30, -35, -5, -48, -5, -22);
        r.fillTriangle(30, -35, 5, -48, 5, -22);
        r.fillEllipse(0, -35, 25, 15);
        r.fillTriangle(8, -40, 25, -35, 8, -30);
        break;
      case 'bottle':
        g.fillStyle(0x5d9b79, 0.85);
        g.fillRoundedRect(-13, -25, 26, 55, 8);
        g.fillRect(-6, -43, 12, 20);
        g.fillStyle(0xd7c58e, 1);
        g.fillRect(-7, -47, 14, 7);
        g.fillStyle(0xe9e0b9, 0.8);
        g.fillRect(-9, -5, 18, 18);
        g.fillStyle(0xffffff, 0.45);
        g.fillRect(-7, -18, 4, 32);
        break;
      case 'firefly':
        for (let index = 0; index < 5; index += 1) {
          const angle = index * 2.4 + this.rotor.rotation;
          const x = Math.cos(angle) * (15 + index * 4);
          const y = Math.sin(angle * 1.3) * 25;
          g.fillStyle(0xcfff8a, 0.15);
          g.fillCircle(x, y, 10);
          g.fillStyle(0xefffb0, 1);
          g.fillCircle(x, y, 3);
        }
        break;
      case 'ghostLight':
        g.fillStyle(0xb9f5dc, 0.18);
        g.fillCircle(0, 0, 42);
        g.fillStyle(0xc9f8e5, 0.75);
        g.fillCircle(0, -5, 18);
        g.fillTriangle(-16, 3, 0, 35, 16, 3);
        g.fillStyle(0x34494a, 1);
        g.fillCircle(-6, -8, 3);
        g.fillCircle(6, -8, 3);
        break;
      case 'lighthouse':
        g.fillStyle(0xe2d6b8, 1);
        g.fillTriangle(-24, 60, 24, 60, 15, -65);
        g.fillTriangle(-24, 60, -15, -65, 15, -65);
        g.fillStyle(0xb85f54, 1);
        g.fillRect(-20, 15, 40, 18);
        g.fillRect(-16, -25, 32, 16);
        g.fillStyle(0x34494f, 1);
        g.fillRect(-22, -75, 44, 12);
        g.fillRect(-15, -98, 30, 24);
        g.fillStyle(0xffe9a0, 0.85);
        g.fillRect(-10, -93, 20, 15);
        r.fillStyle(0xffe9a0, 0.08 + this.reaction * 0.1);
        r.fillTriangle(0, -85, 130, -115, 130, -55);
        break;
      case 'moonwell':
        g.fillStyle(0x596076, 1);
        g.fillEllipse(0, 20, 90, 45);
        g.fillRect(-45, -5, 90, 25);
        g.fillStyle(0x282d4b, 1);
        g.fillEllipse(0, -5, 72, 30);
        g.fillStyle(0xa99be8, 0.4 + this.reaction * 0.3);
        g.fillEllipse(0, -5, 52, 19);
        g.fillStyle(0xd9d0ff, 0.8);
        g.fillCircle(-12, -9, 4);
        g.fillCircle(15, -2, 3);
        break;
      case 'driftwood':
        g.fillStyle(0x786554, 1);
        g.fillRoundedRect(-48, -12, 96, 25, 12);
        g.strokeRoundedRect(-48, -12, 96, 25, 12);
        g.fillStyle(0xa18b6c, 1);
        g.fillEllipse(43, 0, 18, 23);
        g.fillStyle(0x5e5144, 1);
        g.fillEllipse(43, 0, 9, 13);
        g.lineStyle(2, 0x4f4940, 1);
        g.beginPath();
        g.moveTo(-30, -5);
        g.lineTo(20, 5);
        g.strokePath();
        break;
    }
    this.drawHalo();
  }
}
