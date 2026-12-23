/**
 * Bird — one flying target. Owns its own update/cooldown/wing animation.
 * Movement is per-kind; all numbers come from config (no magic numbers in the scene).
 */
import * as Phaser from 'phaser';
import { TARGETS } from '../core/config';
import type { TargetKind } from '../core/types';

export const DEPTH_SCALE = [0.62, 0.85, 1.15] as const;
export const DEPTH_ALPHA = [0.7, 0.88, 1] as const;
export const SWARM_WINDOW_MS = 3000;
const VISUAL_SCALE = 0.36;
const HITBOX_SCALE = 1.28;

export interface BirdSpec {
  kind: TargetKind;
  id: number;
  x: number;
  y: number;
  heading: number; // initial angle in rad
  speed: number; // px/s
  depth: 1 | 2 | 3;
  ttlMs: number;
  armor: number;
  swarmId?: number;
  swarmIndex?: number;
  /** parametric path (sine / bezier-ish). If present, movement uses it. */
  parametric?: { exitX: number; exitY: number; cycles: number; amplitude: number };
  /** scene clock ms when this bird was spawned (for reaction time) */
  createdAt?: number;
}

export interface HitResult {
  d: number; // distance from center of hitbox
  perfect: boolean;
}

const FLEE_MS = 1300;
const STAGGER_MS = 160;

export class Bird {
  readonly spec: BirdSpec;
  readonly kind: TargetKind;
  hp: number;
  readonly maxHp: number;
  depth: 1 | 2 | 3;
  radius: number;
  size: number;
  x: number;
  y: number;
  ageMs = 0;
  state: 'fly' | 'flee' | 'dead' = 'fly';
  dead = false;
  armorPlates = 0;
  alpha = 1;
  wingFrame = 0;
  private wingTimer = 0;
  private phase = Math.random() * Math.PI * 2;
  private heading: number;
  private dartTimer = 0;
  private wobbleFreq = 2.6;
  private wobbleAmp = 60;
  private fleeSpeed = 0;
  private fleeDir = 0;
  private staggerUntil = 0;
  private startX: number;
  private startY: number;
  private exitX: number;
  private exitY: number;
  private cycles: number;
  private amplitude: number;
  private windAccum = 0;
  private flickerSeed = Math.random();
  private decoyTimer = 0;
  private illusionReady = false;
  container: Phaser.GameObjects.Container;
  image: Phaser.GameObjects.Image;
  private ttlMs: number;

  constructor(scene: Phaser.Scene, spec: BirdSpec) {
    this.spec = spec;
    this.kind = spec.kind;
    this.hp = spec.armor;
    this.maxHp = spec.armor;
    this.depth = spec.depth;
    this.startX = spec.x;
    this.startY = spec.y;
    this.x = spec.x;
    this.y = spec.y;
    this.heading = spec.heading;
    this.ttlMs = spec.ttlMs;
    this.exitX = spec.parametric?.exitX ?? spec.x;
    this.exitY = spec.parametric?.exitY ?? spec.y;
    this.cycles = spec.parametric?.cycles ?? 1;
    this.amplitude = spec.parametric?.amplitude ?? 60;

    const cfg = TARGETS[spec.kind];
    this.size = cfg.size;
    const scale = DEPTH_SCALE[spec.depth - 1]! * cfg.size * VISUAL_SCALE;
    this.radius = cfg.radius * DEPTH_SCALE[spec.depth - 1]! * HITBOX_SCALE;
    this.armorPlates = spec.armor > 0 ? this.platesFor(spec.armor) : 0;

    this.container = scene.add.container(this.x, this.y).setDepth(40 + spec.depth * 2);
    this.image = scene.add.image(0, 0, '', 0);
    this.image.setScale(scale);
    this.image.setDepth(41 + spec.depth * 2);
    this.image.setOrigin(0.5, 0.5);
    this.container.add(this.image);

    this.setTextureForCurrentFrame();
    this.alpha = DEPTH_ALPHA[spec.depth - 1]!;
  }

  private platesFor(hp: number): number {
    if (hp <= 0) return 0;
    if (this.maxHp <= 4) return Math.min(3, hp);
    return Math.min(3, Math.ceil(hp / 3));
  }

  /** Texture key for the current wing frame + plates. Scene pre-renders these. */
  textureKey(frame: number, plates: number): string {
    const hasArmor = TARGETS[this.kind].armor >= 3;
    const plateSuffix = hasArmor && plates > 0 ? `_${plates}` : '';
    return `bird_${this.kind}_${frame}${plateSuffix}`;
  }

  setTextureForCurrentFrame(): void {
    const key = this.textureKey(this.wingFrame, this.armorPlates);
    if (this.image.texture.key !== key && this.image.scene.textures.exists(key)) {
      this.image.setTexture(key);
    }
  }

  setPlates(plates: number): void {
    this.armorPlates = plates;
    this.setTextureForCurrentFrame();
  }

  hitTest(px: number, py: number): HitResult | null {
    const dx = px - this.x;
    const dy = py - this.y;
    const d = Math.sqrt(dx * dx + dy * dy);
    const r = this.radius;
    if (d > r) return null;
    return { d, perfect: d <= r * 0.36 };
  }

  setAlpha(a: number): void { this.alpha = a; }

  /** Flee triggered by a miss nearby. */
  scare(): void {
    if (this.state === 'flee') return;
    this.state = 'flee';
    // flee away from screen centre
    const cx = 640, cy = 360;
    const dx = this.x - cx, dy = this.y - cy;
    const len = Math.hypot(dx, dy) || 1;
    this.fleeDir = Math.atan2(dy / len, dx / len);
    this.fleeSpeed = Math.max(260, TARGETS[this.kind].speed[1]) * 1.6;
    this.staggerUntil = 0;
  }

  /** apply damage; returns true if killed. */
  takeDamage(): boolean {
    this.hp = Math.max(0, this.hp - 1);
    if (this.maxHp >= 3) {
      this.armorPlates = this.platesFor(this.hp);
      this.setPlates(this.armorPlates);
    } else {
      this.armorPlates = 0;
      this.setPlates(0);
    }
    if (this.hp <= 0) { this.state = 'dead'; return true; }
    this.staggerUntil = this.ageMs + STAGGER_MS;
    // tiny backward push
    this.x -= Math.cos(this.heading) * 8;
    this.y -= Math.sin(this.heading) * 8;
    return false;
  }

  /** Whether the bird requests a illusion decoy spawn (boss_nacht). Scene polls this. */
  wantsIllusion(dtMs: number): boolean {
    if (this.kind !== 'boss_nacht') return false;
    this.decoyTimer -= dtMs;
    if (this.decoyTimer <= 0 && this.state === 'fly') {
      this.decoyTimer = 3800 + Math.random() * 1800;
      return true;
    }
    return false;
  }

  /** Ghostly flicker flag for nebelfluesterer/taeuuscher/nacht boss. */
  flickerAlpha(ageMs: number): number {
    if (this.kind === 'nebelfluesterer') return 0.42 + 0.52 * (0.5 + 0.5 * Math.sin(ageMs * 0.006 + this.phase));
    if (this.kind === 'taeuuscher') return 0.62 + 0.38 * Math.sin(ageMs * 0.045 + this.phase) > 0.85 ? 1 : 0.5;
    if (this.kind === 'boss_nacht') return 0.55 + 0.45 * Math.sin(ageMs * 0.005 + this.phase);
    return 1;
  }

  update(dtMs: number, windX: number): boolean {
    this.ageMs += dtMs;
    const dt = dtMs / 1000;
    if (this.ageMs > this.ttlMs) { this.dead = true; return false; }

    const age = this.ageMs;

    if (this.state === 'flee') {
      const dx = Math.cos(this.fleeDir), dy = Math.sin(this.fleeDir);
      this.x += (dx * this.fleeSpeed + windX * 130) * dt;
      this.y += dy * this.fleeSpeed * dt;
      this.alpha = 0.9;
      if (this.ageMs > this.ttlMs + FLEE_MS || this.x < -260 || this.x > 1540 || this.y < -260 || this.y > 980) this.dead = true;
    } else {
      switch (this.kind) {
        case 'schnellfeder':
        case 'boss_akrobatik':
          this.updateDart(dt, dtMs, windX);
          break;
        case 'kurvensegler':
          this.updateKurvensegler(dt, dtMs, windX);
          break;
        case 'boss_nacht':
          this.updateParametric(dt, windX, 1.25);
          break;
        case 'sturmvogel':
          this.updateParametric(dt, windX * 1.9, 1.4);
          break;
        default:
          this.updateParametric(dt, windX, 1);
          break;
      }
    }

    // wing animation
    this.wingTimer += dtMs;
    const wingInterval = this.state === 'flee' ? 85 : 135;
    if (this.wingTimer >= wingInterval) {
      this.wingTimer = 0;
      this.wingFrame = (this.wingFrame + 1) % 3;
      this.setTextureForCurrentFrame();
    }

    // alpha & flicker
    const flicker = this.flickerAlpha(age);
    const staggered = this.ageMs < this.staggerUntil;
    this.alpha = DEPTH_ALPHA[this.depth - 1]! * flicker * (staggered ? 0.72 : 1);

    // position & orientation
    const facingLeft = this.isMovingLeft();
    this.container.setPosition(this.x, this.y);
    this.container.setAlpha(this.alpha);
    const slope = this.state === 'flee' ? this.fleeDir : this.heading;
    const rot = Phaser.Math.RadToDeg(Math.atan2(Math.sin(slope), Math.abs(Math.cos(slope)))) * 0.12;
    this.container.setRotation(Phaser.Math.DegToRad(facingLeft ? rot : -rot));
    this.image.setFlipX(facingLeft);

    return true;
  }

  isMovingLeft(): boolean {
    if (this.state === 'flee') return Math.cos(this.fleeDir) < 0;
    const dx = Math.cos(this.heading);
    if (dx !== 0) return dx < 0;
    return false;
  }

  private pathPos(ageMs: number, wobbleBoost: number): { x: number; y: number } {
    const total = Math.max(1, this.ttlMs);
    const clamped = Math.min(1, Math.max(0, ageMs / total));
    const baseX = this.startX + (this.exitX - this.startX) * clamped;
    const baseY = this.startY + (this.exitY - this.startY) * clamped;
    const dx = this.exitX - this.startX;
    const dy = this.exitY - this.startY;
    const len = Math.hypot(dx, dy) || 1;
    const perpX = -dy / len;
    const perpY = dx / len;
    const amp = this.amplitude * wobbleBoost * (this.state === 'flee' ? 1.6 : 1);
    const off = Math.sin(clamped * this.cycles * Math.PI * 2 + this.phase) * amp;
    return { x: baseX + perpX * off, y: baseY + perpY * off };
  }

  private updateParametric(dt: number, windX: number, wobbleBoost: number): void {
    this.windAccum += windX * dt * 130;
    const p0 = this.pathPos(this.ageMs, wobbleBoost);
    const p1 = this.pathPos(this.ageMs + 24, wobbleBoost);
    p0.x += this.windAccum;
    p1.x += this.windAccum;
    this.heading = Math.atan2(p1.y - p0.y, p1.x - p0.x || 0.001);
    this.x = p0.x; this.y = p0.y;
  }

  private updateDart(dt: number, dtMs: number, windX: number): void {
    this.dartTimer -= dtMs;
    if (this.dartTimer <= 0) {
      const targetX = Phaser.Math.FloatBetween(-140, 1420);
      const targetY = Phaser.Math.FloatBetween(-60, 700);
      const ang = Math.atan2(targetY - this.y, targetX - this.x);
      this.heading = ang;
      this.dartTimer = this.kind === 'boss_akrobatik'
        ? Phaser.Math.FloatBetween(110, 210)
        : Phaser.Math.FloatBetween(320, 520);
    }
    // accelerate toward heading
    const spd = this.kind === 'boss_akrobatik'
      ? 480 + Math.sin(this.ageMs * 0.012) * 140
      : TARGETS[this.kind].speed[0] + (TARGETS[this.kind].speed[1] - TARGETS[this.kind].speed[0]) * 0.5;
    this.x += (Math.cos(this.heading) * spd + windX * 130) * dt;
    this.y += Math.sin(this.heading) * spd * dt;
    // gentle drift back towards the screen centre band so the bird doesn't escape
    if (this.x < 80 || this.x > 1200) this.heading = Math.PI - this.heading;
    if (this.y < -40 || this.y > 760) this.heading = Math.PI - this.heading;
    if (this.kind === 'schnellfeder') {
      this.y += Math.sin(this.ageMs * 0.009 + this.phase) * 34 * dt;
    }
  }

  private updateKurvensegler(dt: number, _dtMs: number, windX: number): void {
    // parametric but depth oscillates over time; depth affects scale & speed downstream
    this.updateParametric(dt, windX, 1.35);
    const t = Math.min(1, this.ageMs / this.ttlMs);
    const oscillation = 0.5 + 0.5 * Math.sin(t * Math.PI * 2.4 + this.phase);
    // remap depth from this oscillation — drives scale/alpha and speed
    const newDepth = (1 + Math.round(oscillation * 2)) as 1 | 2 | 3;
    if (newDepth !== this.depth) {
      this.depth = newDepth;
      const scale = DEPTH_SCALE[this.depth - 1]! * this.size * VISUAL_SCALE;
      this.radius = TARGETS[this.kind].radius * DEPTH_SCALE[this.depth - 1]! * HITBOX_SCALE;
      this.image.setScale(scale);
      this.image.setDepth(41 + this.depth * 2);
      this.container.setDepth(40 + this.depth * 2);
    }
  }

  get speed(): number {
    return TARGETS[this.kind].speed[0];
  }

  /** stale flag used by the scene for debug */
  get isDead(): boolean { return this.dead || this.state === 'dead'; }

  destroy(): void {
    this.container.destroy(true);
  }
}

export { TARGETS };
