import Phaser from 'phaser';
import { TARGET_CONFIGS, type TargetConfig, type TargetTypeId } from '../../config/targets';
import type { SpawnPlan } from '../systems/SpawnDirector';
import { TARGET_TEXTURE_SIZE, targetTextureKey } from '../art/dimensions';

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - Math.min(1, Math.max(0, t));
  return 1 - u * u * u;
}

function cubic(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

export interface TargetPosition {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/**
 * Gepoolter Flugakteur. Die Flugbahn wird analytisch aus der Flugzeit berechnet;
 * Trefferflächen, Tiefenwirkung und Täuscher-/Panzerzustände leben hier.
 */
export class TargetActor extends Phaser.GameObjects.Image {
  activeInRound = false;
  uid = 0;
  type: TargetTypeId = 'moorflatterer';
  config: TargetConfig = TARGET_CONFIGS.moorflatterer;
  plan: SpawnPlan | null = null;

  ageMs = 0;
  spawnedAtMs = 0;
  hp = 1;
  maxHp = 1;
  variant = 0;
  texFrame = 0;
  renderScale = 1;
  baseScale = 1;
  hitRadius = 24;
  displayScale = 1;
  depthValue = 1;
  speedValue = 100;
  rotationValue = 0;

  disguised = false;
  revealed = false;
  revealAtMs = 1800;
  justRevealed = false;
  wasDisguisedWhenHit = false;

  hitFlashMs = 0;
  fleeing = false;
  fleeMs = 0;
  fleeStartX = 0;
  fleeStartY = 0;
  fleeVx = 0;
  fleeVy = 0;
  onScreen = false;
  enteredAtMs = 0;
  expiredMs = 14_000;
  private currentTextureKey = '';

  constructor(scene: Phaser.Scene) {
    super(scene, -300, -300, targetTextureKey('moorflatterer', 0, 0));
    scene.add.existing(this);
    this.setOrigin(0.5, 0.5);
    this.setVisible(false);
    this.setActive(false);
    this.setDepth(14);
  }

  configure(plan: SpawnPlan, uid: number, spawnedAtMs: number): void {
    this.plan = plan;
    this.uid = uid;
    this.type = plan.type;
    this.config = TARGET_CONFIGS[plan.type];
    this.activeInRound = true;
    this.ageMs = 0;
    this.spawnedAtMs = spawnedAtMs;
    this.maxHp = Math.max(1, this.config.hp);
    this.hp = this.maxHp;
    this.variant = this.type === 'panzerpelz' ? 3 : this.type === 'taeuscher' ? 0 : 0;
    this.texFrame = 0;
    this.baseScale = this.config.size / TARGET_TEXTURE_SIZE;
    this.renderScale = this.baseScale * plan.sizeJitter;
    this.hitRadius = this.config.hitRadius * plan.sizeJitter;
    this.displayScale = 1;
    this.depthValue = plan.depth;
    this.speedValue = this.config.speed;
    this.disguised = this.type === 'taeuscher';
    this.revealed = !this.disguised;
    this.revealAtMs = 1450 + Math.abs(plan.rotationSeed) * 750;
    this.justRevealed = false;
    this.wasDisguisedWhenHit = false;
    this.hitFlashMs = 0;
    this.fleeing = false;
    this.fleeMs = 0;
    this.onScreen = false;
    this.enteredAtMs = 0;
    this.expiredMs =
      plan.kind === 'bezier'
        ? plan.pathDurationMs + 900
        : plan.kind === 'hover'
          ? plan.travelMs + plan.hoverWaitMs + 3200
          : Math.max(4500, plan.pathDurationMs * 0.92);
    this.currentTextureKey = '';
    this.setActive(true);
    this.setVisible(true);
    this.setAlpha(this.config.behavior === 'fog' ? 0.82 : 1);
    this.setFlipX(plan.flipX);
    this.refreshTexture(true);
    const pos = this.positionAt(0);
    this.setPosition(pos.x, pos.y);
    this.setScale(this.renderScale);
    this.setRotation(0);
  }

  deactivate(): void {
    this.activeInRound = false;
    this.plan = null;
    this.setVisible(false);
    this.setActive(false);
    this.setPosition(-300, -300);
  }

  positionAt(ageMs: number): TargetPosition {
    const plan = this.plan;
    if (!plan) return { x: -300, y: -300, vx: 0, vy: 0 };
    const t = ageMs / 1000;
    switch (plan.kind) {
      case 'bezier': {
        const pts = plan.bezier;
        if (!pts) return { x: plan.startX, y: plan.startY, vx: 0, vy: 0 };
        const u = Math.min(1, Math.max(0, ageMs / Math.max(200, plan.travelMs)));
        const p3x = plan.hoverX;
        const p3y = plan.hoverY;
        const x = cubic(pts[0], pts[2], pts[4], p3x, u);
        const y = cubic(pts[1], pts[3], pts[5], p3y, u);
        if (u >= 1) {
          // Nach dem Kurvenende tangential weiterfliegen.
          const extra = (ageMs - plan.travelMs) / 1000;
          const ex = (p3x - pts[4]) * 0.8;
          const ey = (p3y - pts[5]) * 0.8;
          return { x: x + ex * extra * 1.8, y: y + ey * extra * 1.8, vx: ex * 1.8, vy: ey * 1.8 };
        }
        const du = 0.01;
        const u2 = Math.min(1, u + du);
        const nx = cubic(pts[0], pts[2], pts[4], p3x, u2);
        const ny = cubic(pts[1], pts[3], pts[5], p3y, u2);
        const dt = Math.max(0.001, (u2 - u) * (plan.travelMs / 1000));
        return { x, y, vx: (nx - x) / dt, vy: (ny - y) / dt };
      }
      case 'hover': {
        const travelSec = Math.max(0.1, plan.travelMs / 1000);
        const waitSec = Math.max(0.1, plan.hoverWaitMs / 1000);
        if (t <= travelSec) {
          const u = easeOutCubic(t / travelSec);
          const x = lerp(plan.startX, plan.hoverX, u);
          const y = lerp(plan.startY, plan.hoverY, u);
          return { x, y, vx: plan.vx, vy: plan.vy };
        }
        const afterTravel = t - travelSec;
        if (afterTravel <= waitSec) {
          const wobble = afterTravel * 5.2 + plan.phase;
          return {
            x: plan.hoverX + Math.sin(wobble) * 14,
            y: plan.hoverY + Math.cos(wobble * 0.83) * 18,
            vx: Math.cos(wobble) * 60,
            vy: -Math.sin(wobble * 0.83) * 60,
          };
        }
        const leaveSec = afterTravel - waitSec;
        const dir = plan.hoverX < 640 ? -1 : 1;
        const driftX = dir * 210 * leaveSec + plan.vx * 0.35 * leaveSec;
        const driftY = -110 * leaveSec - 110 * leaveSec * leaveSec;
        return {
          x: plan.hoverX + driftX,
          y: plan.hoverY + driftY,
          vx: dir * 210 + plan.vx * 0.35,
          vy: -110 - 220 * leaveSec,
        };
      }
      case 'dive': {
        const x = plan.startX + plan.vx * t + Math.sin(t * plan.frequency + plan.phase) * plan.amplitude * 0.45;
        const y = plan.startY + plan.vy * t + 0.5 * plan.gravity * t * t;
        return {
          x,
          y,
          vx: plan.vx + Math.cos(t * plan.frequency + plan.phase) * plan.amplitude * 0.45 * plan.frequency,
          vy: plan.vy + plan.gravity * t,
        };
      }
      case 'zigzag': {
        const tri = Math.asin(Math.sin(t * plan.frequency + plan.phase)) / (Math.PI / 2);
        const x = plan.startX + plan.vx * t;
        const y = plan.startY + plan.vy * t + tri * plan.amplitude;
        return {
          x,
          y,
          vx: plan.vx,
          vy: plan.vy + Math.cos(t * plan.frequency + plan.phase) * plan.amplitude * plan.frequency * 0.8,
        };
      }
      case 'formation': {
        const x = plan.startX + plan.formationDx + plan.vx * t;
        const y = plan.startY + plan.formationDy + plan.vy * t + Math.sin(t * plan.frequency + plan.phase) * plan.amplitude * 0.4;
        return { x, y, vx: plan.vx, vy: plan.vy + Math.cos(t * plan.frequency + plan.phase) * plan.amplitude * 0.4 * plan.frequency };
      }
      case 'storm': {
        const x = plan.startX + plan.vx * t;
        const y =
          plan.startY +
          plan.vy * t +
          Math.sin(t * plan.frequency + plan.phase) * plan.amplitude * 0.72 +
          Math.sin(t * plan.frequency * 2.1 + plan.phase * 0.5) * 14;
        return {
          x,
          y,
          vx: plan.vx,
          vy: plan.vy + Math.cos(t * plan.frequency + plan.phase) * plan.amplitude * 0.72 * plan.frequency,
        };
      }
      case 'spiral': {
        const baseX = plan.startX + plan.vx * t;
        const angle = t * plan.frequency + plan.phase;
        const radius = plan.amplitude * Math.min(1, 0.35 + t * 0.5);
        const x = baseX + Math.cos(angle * 0.55) * radius * 0.5;
        const y = plan.startY + plan.vy * t + Math.sin(angle) * radius;
        return {
          x,
          y,
          vx: plan.vx - Math.sin(angle * 0.55) * radius * 0.5 * plan.frequency * 0.55,
          vy: plan.vy + Math.cos(angle) * radius * plan.frequency,
        };
      }
      case 'wave':
      case 'sine':
      case 'depth':
      default: {
        const waveAmp = plan.kind === 'depth' ? plan.amplitude * 0.32 : plan.amplitude;
        const x = plan.startX + plan.vx * t;
        const y = plan.startY + plan.vy * t + Math.sin(t * plan.frequency + plan.phase) * waveAmp;
        const vy = plan.vy + Math.cos(t * plan.frequency + plan.phase) * waveAmp * plan.frequency;
        return { x, y, vx: plan.vx, vy };
      }
    }
  }

  updateActor(dtMs: number): void {
    if (!this.activeInRound || !this.plan) return;
    this.ageMs += dtMs;
    if (this.hitFlashMs > 0) this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);

    const plan = this.plan;
    const cfg = this.config;
    if (this.disguised && !this.revealed && this.ageMs >= this.revealAtMs) {
      this.revealed = true;
      this.variant = 1;
      this.justRevealed = true;
    }

    if (this.fleeing) {
      this.fleeMs += dtMs;
      const s = this.fleeMs / 1000;
      const x = this.fleeStartX + this.fleeVx * s;
      const y = this.fleeStartY + this.fleeVy * s - 25 * s * s + Math.sin(s * 12) * 7;
      this.setPosition(x, y);
      this.rotationValue = Math.sin(s * 13) * 0.12;
    } else {
      const pos = this.positionAt(this.ageMs);
      this.setPosition(pos.x, pos.y);
      this.speedValue = Math.hypot(pos.vx, pos.vy);
      const slope = Math.atan2(pos.vy, Math.max(80, Math.abs(pos.vx)));
      this.rotationValue = Math.max(-0.32, Math.min(0.32, slope * 0.55 + Math.sin(this.ageMs / 420 + plan.rotationSeed * 4) * 0.055));
      // Sanftes Auf- und Abgleiten in der Tiefe.
      let depthScale = 1 + Math.sin(this.ageMs / 780 + plan.depthPhase) * 0.045;
      if (cfg.behavior === 'depth') {
        depthScale = 0.9 + Math.sin(this.ageMs / 900 + plan.depthPhase) * 0.22;
        this.depthValue = plan.depth * (0.88 + Math.sin(this.ageMs / 900 + plan.depthPhase) * 0.16);
        this.setAlpha(0.84 + Math.sin(this.ageMs / 900 + plan.depthPhase) * 0.14 + 0.14);
      } else {
        this.depthValue = plan.depth;
        if (cfg.behavior === 'fog') {
          this.setAlpha(0.7 + Math.sin(this.ageMs / 600 + plan.depthPhase) * 0.14);
        }
      }
      this.displayScale = plan.sizeJitter * depthScale;
      this.renderScale = this.baseScale * this.displayScale;
      this.hitRadius = cfg.hitRadius * this.displayScale;
    }

    const x = this.x;
    const y = this.y;
    const inside = x >= 0 && x <= 1280 && y >= 0 && y <= 720;
    if (inside) this.onScreen = true;

    if (!this.fleeing && cfg.canFlee && this.ageMs > this.expiredMs && inside && this.onScreen) {
      const dir = x < 640 ? -1 : 1;
      this.startFlee(x + dir * 60, y < 360 ? -80 : 80);
    }

    // Flügelschlag (0 = oben, 1 = unten) und Trefferbild (2).
    const wingCycle = Math.floor((this.ageMs + Math.abs(plan.rotationSeed) * 260) / 155) % 2;
    const frame = this.hitFlashMs > 0 ? 2 : wingCycle;
    this.texFrame = frame;
    this.refreshTexture(false);

    this.setScale(this.renderScale);
    this.setRotation(this.flipX ? -this.rotationValue : this.rotationValue);
  }

  private refreshTexture(force: boolean): void {
    const key = targetTextureKey(this.type, this.variant, this.texFrame);
    if (!force && key === this.currentTextureKey) return;
    this.currentTextureKey = key;
    this.setTexture(key);
  }

  private panzerStageFor(hp: number): number {
    return Math.max(0, Math.min(3, hp));
  }

  /** Trifft das Ziel. Rückgabe: true, wenn es zerstört wurde. */
  takeHit(): boolean {
    if (!this.activeInRound) return false;
    this.wasDisguisedWhenHit = this.type === 'taeuscher' && !this.revealed;
    this.hitFlashMs = 125;
    this.hp -= 1;
    if (this.type === 'panzerpelz') {
      this.variant = this.panzerStageFor(this.hp);
    }
    if (this.hp <= 0) {
      if (this.type === 'taeuscher') this.variant = 1;
      this.texFrame = 2;
      this.refreshTexture(true);
      return true;
    }
    this.texFrame = 2;
    this.refreshTexture(true);
    return false;
  }

  /** Verwandelt das Ziel in einen fliehenden Akteur (Umgebungsschreck, Ablauf). */
  startFlee(fromX: number, fromY: number): void {
    if (!this.plan || this.fleeing) return;
    this.fleeing = true;
    this.fleeMs = 0;
    this.fleeStartX = this.x;
    this.fleeStartY = this.y;
    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    const baseSpeed = 330 + this.config.speed * 0.5;
    let nx = dx / len;
    let ny = dy / len;
    if (Math.abs(nx) < 0.25) nx = this.x < 640 ? -1 : 1;
    if (Math.abs(ny) < 0.15) ny = -0.4;
    this.fleeVx = nx * baseSpeed;
    this.fleeVy = ny * baseSpeed - 80;
  }

  /** Prüft Punktgenauigkeit gegen die Kreishitbox; liefert 0..1 (0 = Kornmitte). */
  precisionAt(px: number, py: number): { hit: boolean; ratio: number; distance: number } {
    const dx = px - this.x;
    const dy = py - this.y;
    const distance = Math.hypot(dx, dy);
    const ratio = distance / Math.max(1, this.hitRadius);
    return { hit: distance <= this.hitRadius, ratio: Math.min(1, ratio), distance };
  }
}
