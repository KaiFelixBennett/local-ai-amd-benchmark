import Phaser from 'phaser';
import { TARGETS } from '../config';
import type { FlightPath, TargetDefinition, TargetKind } from '../types';
import { sampleFlightPath } from '../logic/spawn';

export class TargetEntity {
  readonly id: number;
  readonly kind: TargetKind;
  readonly definition: TargetDefinition;
  readonly path: FlightPath;
  readonly formationId: number;
  private readonly scene: Phaser.Scene;
  private tintTimer: Phaser.Time.TimerEvent | null = null;
  sprite: Phaser.GameObjects.Image;
  age = 0;
  hp: number;
  dead = false;
  radius = 30;
  windOffset = 0;
  fleeTime = 0;
  private flapTimer = 0;
  private flap = false;
  private baseScale: number;
  private armorStage = 3;
  introRemaining = 0;
  bossPhase = 1;
  phaseChanged = false;

  constructor(scene: Phaser.Scene, id: number, kind: TargetKind, path: FlightPath, formationId = 0) {
    this.id = id;
    this.kind = kind;
    this.definition = TARGETS[kind];
    this.path = path;
    this.formationId = formationId;
    this.scene = scene;
    this.hp = this.definition.hp;
    const boss = kind.startsWith('boss-');
    this.baseScale = boss ? .55 : this.definition.size * .48;
    this.sprite = scene.add.image(path.start.x, path.start.y, `bird-${kind}-idle`).setDepth(20 + path.depth * 10);
    this.sprite.setScale(this.baseScale * path.depth);
    if (path.direction < 0) this.sprite.setFlipX(true);
  }

  update(delta: number, time: number, wind = 0): void {
    if (this.dead) return;
    this.age += delta;
    this.introRemaining = Math.max(0, this.introRemaining - delta);
    const introScale = this.introRemaining > 0 ? 1 - Math.pow(this.introRemaining / .45, 2) : 1;
    this.windOffset += wind * delta;
    this.fleeTime = Math.max(0, this.fleeTime - delta);
    const phaseTime = time * (this.kind === 'boss-akrobat' ? 1 + (this.bossPhase - 1) * .3 : 1);
    const sample = sampleFlightPath(this.path, this.age / this.definition.life, phaseTime);
    let x = sample.x + this.windOffset;
    let y = sample.y;
    if (this.fleeTime > 0) {
      const away = x < 640 ? -1 : 1;
      x += away * this.fleeTime * 180;
      y -= this.fleeTime * 70;
    }
    this.sprite.setPosition(x, y);
    this.sprite.setScale(this.baseScale * sample.scale * introScale);
    this.sprite.setAngle(sample.angle * 180 / Math.PI + Math.sin(time * 4 + this.path.phase) * 4);
    this.sprite.setDepth(20 + sample.scale * 10);
    this.radius = this.definition.hitRadius * (this.kind.startsWith('boss-') ? 1.45 : .8 + this.definition.size * .2) * sample.scale * introScale;
    this.flapTimer += delta;
    if (this.flapTimer > .11) {
      this.flapTimer = 0; this.flap = !this.flap;
      const armored = this.kind === 'panzerpelz' || this.kind === 'boss-gepanzert';
      if (armored && this.armorStage < 3) this.sprite.setTexture(`bird-${this.kind}-hp${this.armorStage}`);
      else this.sprite.setTexture(`bird-${this.kind}-${this.flap ? 'flap' : 'idle'}`);
    }
    if (this.kind === 'nebelfluesterer') this.sprite.setAlpha(.5 + Math.sin(time * 2.7 + this.path.phase) * .35);
    if (this.kind === 'boss-nacht' && this.bossPhase >= 2) this.sprite.setAlpha(.65 + Math.sin(time * 4) * .25);
    if (this.kind === 'goldschnabel') this.sprite.setTintFill(0xfff0a0);
    if (this.age >= this.definition.life || x < -240 || x > 1520 || y < -220 || y > 940) this.dead = true;
  }

  damage(amount = 1): boolean {
    this.hp = Math.max(0, this.hp - amount);
    if (this.kind.startsWith('boss-') && this.hp > 0) {
      const ratio = this.hp / this.definition.hp;
      const nextPhase = ratio > .66 ? 1 : ratio > .33 ? 2 : 3;
      this.phaseChanged = nextPhase !== this.bossPhase;
      this.bossPhase = nextPhase;
    }
    if (this.hp > 0) {
      if (this.kind === 'panzerpelz' || this.kind === 'boss-gepanzert') {
        this.armorStage = Math.max(1, Math.min(3, Math.ceil((this.hp / this.definition.hp) * 3)));
        this.sprite.setTexture(this.armorStage === 3 ? `bird-${this.kind}-idle` : `bird-${this.kind}-hp${this.armorStage}`);
      }
      this.sprite.setTint(0xffd0a0);
      this.tintTimer?.remove(false);
      this.tintTimer = this.scene.time.delayedCall(90, () => {
        if (this.sprite.active) this.sprite.clearTint();
        this.tintTimer = null;
      });
      return false;
    }
    this.dead = true;
    return true;
  }

  flee(): void { this.fleeTime = .65; }

  destroy(): void {
    this.tintTimer?.remove(false);
    this.sprite.destroy();
  }
}

export interface EnvironmentObject {
  id: string;
  kind: string;
  x: number;
  y: number;
  radius: number;
  sprite: Phaser.GameObjects.Image;
  cooldown: number;
  hidden: boolean;
}

export function createEnvironmentObject(scene: Phaser.Scene, id: string, kind: string, x: number, y: number, scale = 1, hidden = false): EnvironmentObject {
  const sprite = scene.add.image(x, y, `object-${kind}`).setScale(scale).setAlpha(hidden ? .35 : 1).setDepth(12);
  return { id, kind, x, y, radius: 40 * scale, sprite, cooldown: 0, hidden };
}

