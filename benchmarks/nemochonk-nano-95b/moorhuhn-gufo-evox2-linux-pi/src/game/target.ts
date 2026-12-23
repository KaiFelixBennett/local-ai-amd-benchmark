import Phaser from 'phaser';
import { TARGETS } from '../core/config';
import { evaluatePath } from '../core/paths';
import type { LocationId, SpawnSpec, TargetKind } from '../core/types';

export interface TargetHit {
  kind: TargetKind;
  perfect: boolean;
  precision: number;
  destroyed: boolean;
  armorHit: boolean;
  bossDefeated: boolean;
  health: number;
  maxHealth: number;
}

export class Target extends Phaser.GameObjects.Container {
  readonly kind: TargetKind;
  readonly id: number;
  spec!: SpawnSpec;
  age = 0;
  hittable = false;
  escaped = false;
  hitsTaken = 0;
  health = 1;
  maxHealth = 1;
  private readonly bodyGraphic: Phaser.GameObjects.Graphics;
  private readonly leftWing: Phaser.GameObjects.Graphics;
  private readonly rightWing: Phaser.GameObjects.Graphics;
  private readonly armor: Phaser.GameObjects.Graphics;
  private readonly glow: Phaser.GameObjects.Graphics;
  private variant: LocationId = 'fen';
  private reaction = 0;
  private dying = 0;
  private fleeing = false;
  private fleeAge = 0;
  private fleeVX = 0;
  private fleeVY = 0;
  private baseAlpha = 1;
  private fogAmount = 0;
  private windOffset = 0;
  private wingPhase = 0;
  private lastPointAngle = 0;
  depthValue = 0.5;

  constructor(scene: Phaser.Scene, kind: TargetKind, id: number) {
    super(scene, 0, 0);
    this.kind = kind;
    this.id = id;
    this.bodyGraphic = scene.add.graphics();
    this.leftWing = scene.add.graphics();
    this.rightWing = scene.add.graphics();
    this.armor = scene.add.graphics();
    this.glow = scene.add.graphics();
    this.add([this.glow, this.leftWing, this.rightWing, this.bodyGraphic, this.armor]);
    this.draw();
    this.setVisible(false);
  }

  reset(spec: SpawnSpec): void {
    this.spec = spec;
    this.age = 0;
    this.hittable = true;
    this.escaped = false;
    this.hitsTaken = 0;
    this.maxHealth = TARGETS[this.kind].hitsRequired;
    this.health = this.maxHealth;
    this.reaction = 0;
    this.dying = 0;
    this.fleeing = false;
    this.fleeAge = 0;
    this.fogAmount = 0;
    this.windOffset = 0;
    this.depthValue = spec.depth;
    this.baseAlpha = this.kind === 'fog' ? 0.66 : 1;
    this.wingPhase = spec.phase;
    this.setPosition(spec.x, spec.y);
    this.setScale(spec.scale);
    this.setRotation(0);
    this.setAlpha(this.baseAlpha);
    this.setVisible(true);
    this.draw();
    this.drawArmor();
  }

  update(delta: number, wind = 0, timeScale = 1): void {
    if (!this.spec || !this.visible) return;
    this.wingPhase +=
      delta * 0.001 * (this.kind === 'swift' || this.kind === 'bossAcrobat' ? 24 : 15);
    if (this.dying > 0) {
      this.dying -= delta;
      this.setRotation(this.rotation + delta * 0.008);
      this.setScale(this.scaleX * (1 + delta * 0.0015), this.scaleY * (1 + delta * 0.0015));
      this.setAlpha(Math.max(0, this.dying / 240));
      if (this.dying <= 0) this.hittable = false;
      return;
    }
    if (this.fleeing) {
      this.fleeAge += delta;
      this.age += delta;
      this.setPosition(this.x + this.fleeVX * delta * 0.001, this.y + this.fleeVY * delta * 0.001);
      this.setRotation(this.rotation + delta * 0.012);
      if (this.fleeAge > 1300 || this.x < -220 || this.x > 1500 || this.y < -220 || this.y > 940)
        this.escaped = true;
      return;
    }
    this.age += delta * timeScale;
    this.windOffset += wind * delta * 0.001 * timeScale;
    const point = evaluatePath(this.spec, this.age);
    this.setPosition(point.x + this.windOffset, point.y);
    this.setScale(point.scale * (1 + this.reaction * 0.12));
    this.setRotation(point.angle * 0.12 + Math.sin(this.wingPhase * 0.25) * 0.035);
    this.lastPointAngle = point.angle;
    this.depthValue = point.depth;
    this.reaction = Math.max(0, this.reaction - delta * 0.006);
    const flap =
      Math.sin(this.wingPhase) *
      (this.kind === 'glider' || this.kind.startsWith('boss') ? 0.18 : 0.55);
    this.leftWing.setRotation(-flap);
    this.rightWing.setRotation(flap);
    this.bodyGraphic.setY(Math.sin(this.wingPhase * 0.5) * 2);
    if (this.kind === 'fog') {
      this.setAlpha(
        this.baseAlpha *
          (0.48 + (Math.sin(this.wingPhase * 0.35) + 1) * 0.25) *
          (1 - this.fogAmount * 0.65),
      );
    } else {
      this.setAlpha(this.baseAlpha * (1 - this.fogAmount * 0.72));
    }
    if (this.age >= this.spec.duration) this.escaped = true;
  }

  setFog(amount: number): void {
    this.fogAmount = amount;
  }

  setVariant(location: LocationId): void {
    this.variant = location;
    this.draw();
  }

  hitTest(x: number, y: number): { perfect: boolean; precision: number } | null {
    if (!this.hittable || this.dying > 0) return null;
    const config = TARGETS[this.kind];
    const dx = x - this.x;
    const dy = y - this.y;
    const angle = -this.rotation;
    const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
    const localY = dx * Math.sin(angle) + dy * Math.cos(angle);
    let shapeX = 1;
    let shapeY = 0.88;
    if (this.kind === 'swift' || this.kind === 'storm' || this.kind === 'bossAcrobat')
      shapeX = 1.25;
    if (this.kind === 'glider') {
      shapeX = 1.45;
      shapeY = 0.62;
    }
    if (this.kind === 'flock') {
      shapeX = 1.15;
      shapeY = 0.72;
    }
    if (this.kind.startsWith('boss')) {
      shapeX = 1.08;
      shapeY = 0.92;
    }
    const radiusX = config.hitRadius * this.scaleX * shapeX;
    const radiusY = config.hitRadius * this.scaleY * shapeY;
    const normalized = Math.sqrt((localX / radiusX) ** 2 + (localY / radiusY) ** 2);
    if (normalized > 1) return null;
    const inner = config.innerRadius / config.hitRadius;
    return { perfect: normalized <= inner, precision: 1 - normalized };
  }

  registerHit(perfect = false, precision = 1): TargetHit {
    this.hitsTaken += 1;
    this.health = Math.max(0, this.maxHealth - this.hitsTaken);
    this.reaction = 1;
    const armorHit =
      (this.kind === 'armored' && this.health > 0) ||
      (this.kind === 'bossArmor' && this.health > 0);
    this.drawArmor();
    if (this.health <= 0) {
      this.hittable = false;
      this.dying = 240;
      return {
        kind: this.kind,
        perfect,
        precision,
        destroyed: true,
        armorHit: false,
        bossDefeated: this.kind.startsWith('boss'),
        health: 0,
        maxHealth: this.maxHealth,
      };
    }
    return {
      kind: this.kind,
      perfect,
      precision,
      destroyed: false,
      armorHit,
      bossDefeated: false,
      health: this.health,
      maxHealth: this.maxHealth,
    };
  }

  fleeFrom(x: number, y: number): void {
    if (!this.hittable) return;
    const jitter = Math.sin(this.id * 12.9898 + this.wingPhase) * 0.25;
    const angle = Math.atan2(this.y - y, this.x - x) + jitter;
    this.fleeing = true;
    this.fleeAge = 0;
    this.fleeVX = Math.cos(angle) * 520;
    this.fleeVY = Math.sin(angle) * 520 - 80;
  }

  release(): void {
    this.hittable = false;
    this.setVisible(false);
  }

  get facingLeft(): boolean {
    return Math.cos(this.lastPointAngle) < 0;
  }

  private draw(): void {
    const c = TARGETS[this.kind].color;
    this.glow.clear();
    this.bodyGraphic.clear();
    this.leftWing.clear();
    this.rightWing.clear();
    this.armor.clear();
    if (this.kind === 'gold' || this.kind === 'bossNight') {
      this.glow.fillStyle(Phaser.Display.Color.HexStringToColor(c).color, 0.09);
      this.glow.fillCircle(0, 0, this.kind === 'gold' ? 62 : 88);
      this.glow.fillStyle(0xffffff, 0.18);
      this.glow.fillCircle(-18, -22, 8);
    }
    const outline = 0x24343a;
    const dark = Phaser.Display.Color.HexStringToColor(c).color;
    const light = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.HexStringToColor(c),
      Phaser.Display.Color.HexStringToColor('#fff3cf'),
    ).color;
    const wing = (graphics: Phaser.GameObjects.Graphics, side: number) => {
      graphics.fillStyle(dark, 1);
      graphics.lineStyle(3, outline, 1);
      if (this.kind === 'glider' || this.kind === 'bossAcrobat') {
        graphics.fillTriangle(0, 0, side * 72, -20, side * 48, 18);
        graphics.strokeTriangle(0, 0, side * 72, -20, side * 48, 18);
        graphics.fillStyle(light, 0.75);
        graphics.fillTriangle(side * 15, 0, side * 58, -14, side * 42, 5);
      } else if (this.kind === 'storm' || this.kind === 'bossNight') {
        graphics.fillTriangle(0, 0, side * 58, -32, side * 38, 24);
        graphics.strokeTriangle(0, 0, side * 58, -32, side * 38, 24);
      } else {
        graphics.fillEllipse(side * 22, -4, 48, 28);
        graphics.strokeEllipse(side * 22, -4, 48, 28);
        graphics.fillStyle(light, 0.45);
        graphics.fillEllipse(side * 24, -8, 30, 10);
      }
    };
    wing(this.leftWing, -1);
    wing(this.rightWing, 1);
    this.leftWing.setPosition(-10, -4);
    this.rightWing.setPosition(10, -4);

    this.bodyGraphic.fillStyle(dark, 1);
    this.bodyGraphic.lineStyle(3, outline, 1);
    if (this.kind === 'swift') {
      this.bodyGraphic.fillTriangle(-42, 0, -12, -15, -12, 15);
      this.bodyGraphic.fillEllipse(0, 0, 58, 30);
      this.bodyGraphic.strokeEllipse(0, 0, 58, 30);
      this.bodyGraphic.fillCircle(24, -8, 15);
    } else if (this.kind === 'corkscrew') {
      this.bodyGraphic.fillEllipse(0, 0, 52, 44);
      this.bodyGraphic.strokeEllipse(0, 0, 52, 44);
      this.bodyGraphic.lineStyle(5, light, 1);
      this.bodyGraphic.beginPath();
      this.bodyGraphic.moveTo(-20, 8);
      this.bodyGraphic.lineTo(-38, 18);
      this.bodyGraphic.lineTo(-30, 30);
      this.bodyGraphic.lineTo(-48, 34);
      this.bodyGraphic.strokePath();
      this.bodyGraphic.fillStyle(0xf5e8c8, 1);
      this.bodyGraphic.fillCircle(15, -10, 12);
    } else if (this.kind === 'glider') {
      this.bodyGraphic.fillEllipse(0, 0, 62, 24);
      this.bodyGraphic.strokeEllipse(0, 0, 62, 24);
      this.bodyGraphic.fillCircle(27, -5, 13);
      this.bodyGraphic.fillTriangle(-25, 0, -48, -15, -42, 12);
    } else if (this.kind === 'flock') {
      this.bodyGraphic.fillEllipse(0, 0, 34, 24);
      this.bodyGraphic.fillCircle(13, -6, 11);
    } else if (this.kind === 'decoy') {
      this.bodyGraphic.fillEllipse(0, 4, 48, 42);
      this.bodyGraphic.strokeEllipse(0, 4, 48, 42);
      this.bodyGraphic.fillTriangle(-20, -12, -28, -48, 0, -20);
      this.bodyGraphic.fillTriangle(0, -20, 28, -48, 20, -12);
      this.bodyGraphic.fillStyle(0xf7e7b0, 1);
      this.bodyGraphic.fillCircle(12, -6, 22);
      this.bodyGraphic.fillStyle(outline, 1);
      this.bodyGraphic.fillCircle(18, -10, 5);
    } else if (this.kind === 'fog' || this.kind === 'bossNight') {
      this.bodyGraphic.fillEllipse(
        0,
        0,
        this.kind === 'bossNight' ? 80 : 54,
        this.kind === 'bossNight' ? 62 : 44,
      );
      this.bodyGraphic.fillTriangle(-18, 12, -42, 52, 0, 28);
      this.bodyGraphic.fillTriangle(4, 16, 26, 48, 20, 8);
      this.bodyGraphic.fillStyle(0xe7fff4, 0.85);
      this.bodyGraphic.fillCircle(17, -12, this.kind === 'bossNight' ? 15 : 10);
    } else if (this.kind === 'storm') {
      this.bodyGraphic.fillEllipse(0, 0, 62, 38);
      this.bodyGraphic.strokeEllipse(0, 0, 62, 38);
      this.bodyGraphic.fillCircle(25, -10, 17);
      this.bodyGraphic.fillStyle(0xf6dc69, 1);
      this.bodyGraphic.fillTriangle(-22, 8, -48, 34, -8, 18);
    } else {
      const size = this.kind.startsWith('boss') ? 1.35 : 1;
      this.bodyGraphic.fillEllipse(0, 0, 58 * size, 48 * size);
      this.bodyGraphic.strokeEllipse(0, 0, 58 * size, 48 * size);
      this.bodyGraphic.fillStyle(light, 0.85);
      this.bodyGraphic.fillEllipse(-5, 8, 32 * size, 24 * size);
      this.bodyGraphic.fillStyle(dark, 1);
      this.bodyGraphic.fillCircle(23 * size, -15 * size, 18 * size);
    }

    if (!this.kind.startsWith('boss') || this.kind === 'bossAcrobat') {
      const headX = this.kind === 'swift' ? 29 : 24;
      const headY = this.kind === 'swift' ? -12 : -17;
      this.bodyGraphic.fillStyle(0xfff7dc, 1);
      this.bodyGraphic.fillCircle(headX + 3, headY - 2, this.kind === 'flock' ? 4 : 6);
      this.bodyGraphic.fillStyle(outline, 1);
      this.bodyGraphic.fillCircle(headX + 4, headY - 2, 2.5);
      this.bodyGraphic.fillStyle(0xf2a65a, 1);
      this.bodyGraphic.fillTriangle(
        headX + 10,
        headY,
        headX + 28,
        headY + 5,
        headX + 10,
        headY + 10,
      );
    }
    if (this.kind === 'gold') {
      this.bodyGraphic.fillStyle(0xfff0a6, 1);
      this.bodyGraphic.fillTriangle(5, -30, 10, -52, 20, -32);
      this.bodyGraphic.fillTriangle(18, -30, 30, -50, 31, -24);
      this.bodyGraphic.fillStyle(0xffffff, 0.9);
      this.bodyGraphic.fillCircle(-20, -20, 4);
    }
    if (this.kind === 'armored' || this.kind === 'bossArmor') this.drawArmor();
    if (this.kind === 'bossAcrobat') {
      this.bodyGraphic.lineStyle(7, 0xf07f76, 1);
      this.bodyGraphic.beginPath();
      this.bodyGraphic.moveTo(-10, -12);
      this.bodyGraphic.lineTo(-52, -30);
      this.bodyGraphic.strokePath();
      this.bodyGraphic.fillStyle(0xfff1b8, 1);
      this.bodyGraphic.fillCircle(25, -18, 7);
    }
    if (this.kind === 'bossNight') {
      this.bodyGraphic.fillStyle(0xd8ccff, 0.35);
      this.bodyGraphic.fillCircle(-45, -25, 18);
      this.bodyGraphic.fillCircle(48, 24, 13);
      this.bodyGraphic.lineStyle(3, 0xe6dcff, 0.8);
      this.bodyGraphic.strokeCircle(17, -14, 12);
    }
    if (this.variant === 'fen' && !this.kind.startsWith('boss')) {
      this.bodyGraphic.lineStyle(3, 0x9fbf72, 1);
      this.bodyGraphic.beginPath();
      this.bodyGraphic.moveTo(-8, -22);
      this.bodyGraphic.lineTo(-20, -39);
      this.bodyGraphic.strokePath();
      this.bodyGraphic.fillStyle(0xb7d77e, 1);
      this.bodyGraphic.fillEllipse(-22, -40, 12, 6);
    } else if (this.variant === 'cliffs' && !this.kind.startsWith('boss')) {
      this.bodyGraphic.fillStyle(0xf3d36b, 1);
      this.bodyGraphic.fillTriangle(-25, -8, -39, 2, -23, 5);
    } else if (this.variant === 'moon' && !this.kind.startsWith('boss')) {
      this.bodyGraphic.fillStyle(0xd8ccff, 0.9);
      this.bodyGraphic.fillCircle(-24, -25, 4);
      this.bodyGraphic.fillCircle(-31, -18, 2);
    }
  }

  private drawArmor(): void {
    this.armor.clear();
    if (this.kind !== 'armored' && this.kind !== 'bossArmor') return;
    const remaining = this.maxHealth - this.hitsTaken;
    const plates = this.kind === 'bossArmor' ? Math.ceil(remaining / 3) : remaining;
    this.armor.fillStyle(0x68777a, 1);
    this.armor.lineStyle(3, 0x27363c, 1);
    for (let index = 0; index < plates; index += 1) {
      const x = -22 + (index % 3) * 22;
      const y = -14 + Math.floor(index / 3) * 20;
      this.armor.fillRoundedRect(x - 10, y - 8, 20, 16, 5);
      this.armor.strokeRoundedRect(x - 10, y - 8, 20, 16, 5);
      this.armor.fillStyle(0xb9c4bd, 0.8);
      this.armor.fillCircle(x, y, 2);
      this.armor.fillStyle(0x68777a, 1);
    }
    if (this.kind === 'bossArmor') {
      this.armor.fillStyle(0x7d8b88, 1);
      this.armor.fillRoundedRect(5, -55, 48, 28, 10);
      this.armor.lineStyle(3, 0x27363c, 1);
      this.armor.strokeRoundedRect(5, -55, 48, 28, 10);
      this.armor.fillStyle(0xf3c969, 1);
      this.armor.fillRect(20, -47, 25, 5);
    }
  }
}
