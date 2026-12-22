import Phaser from 'phaser';
import { BOSS_CONFIGS, type BossConfig, type BossId } from '../../config/bosses';
import type { BossStatus } from '../../core/types';
import { BOSS_TEXTURE_SIZE, bossTextureKey } from '../art/dimensions';

function easeOutCubic(t: number): number {
  const u = 1 - Math.min(1, Math.max(0, t));
  return 1 - u * u * u;
}

export interface BossHitResult {
  hit: boolean;
  ratio: number;
  distance: number;
}

export interface BossDamageResult {
  killed: boolean;
  phaseChanged: boolean;
  newPhase: number;
  hp: number;
}

/**
 * Steuert den Mini-Boss einer Karte: cineastischer Einflug, drei Flugmuster,
 * Trefferphasen, Flucht bei Zeitablauf und Statusdaten für die HUD.
 */
export class BossController {
  private readonly sprite: Phaser.GameObjects.Image;
  private boss: BossConfig | null = null;
  private active = false;
  private intro = false;
  private hittable = false;
  private startMs = 0;
  private introEndMs = 0;
  private fightEndMs = 0;
  private hp = 0;
  private phase = 1;
  private hitFlashMs = 0;
  private visualMs = 0;
  private x = 640;
  private y = 260;
  private vx = 0;
  private vy = 0;
  private rotation = 0;
  private justEscaped = false;
  private justKilled = false;
  private hitRadius = 64;
  private activeTexture = '';

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add
      .image(-300, -300, bossTextureKey('panzerkoloss', 1, 0))
      .setOrigin(0.5, 0.5)
      .setDepth(13)
      .setVisible(false);
  }

  get isActive(): boolean {
    return this.active;
  }

  get isHittable(): boolean {
    return this.active && this.hittable;
  }

  get currentBoss(): BossConfig | null {
    return this.boss;
  }

  get xPos(): number {
    return this.x;
  }

  get yPos(): number {
    return this.y;
  }

  get consumeKilled(): boolean {
    const value = this.justKilled;
    this.justKilled = false;
    return value;
  }

  get consumeEscaped(): boolean {
    const value = this.justEscaped;
    this.justEscaped = false;
    return value;
  }

  status(): BossStatus | null {
    if (!this.boss || !this.active) return null;
    return {
      id: this.boss.id,
      hp: this.hp,
      maxHp: this.boss.maxHp,
      phase: this.phase,
      maxPhase: 3,
      intro: this.intro,
      nameKey: this.boss.nameKey,
      active: true,
    };
  }

  start(bossId: BossId, elapsedMs: number): void {
    const cfg = BOSS_CONFIGS[bossId];
    this.boss = cfg;
    this.active = true;
    this.intro = true;
    this.hittable = false;
    this.startMs = elapsedMs;
    this.introEndMs = elapsedMs + cfg.introMs;
    this.fightEndMs = this.introEndMs + cfg.fightMs;
    this.hp = cfg.maxHp;
    this.phase = 1;
    this.hitFlashMs = 0;
    this.visualMs = 0;
    this.hitRadius = cfg.hitRadius;
    this.justEscaped = false;
    this.justKilled = false;
    this.activeTexture = '';
    this.sprite.setVisible(true);
    this.sprite.setAlpha(0.15);
    this.sprite.setScale((cfg.size / BOSS_TEXTURE_SIZE) * 0.92);
    this.updatePosition(elapsedMs);
    this.refreshTexture(true);
  }

  update(elapsedMs: number, dtMs: number): void {
    if (!this.active || !this.boss) return;
    this.visualMs += dtMs;
    if (this.hitFlashMs > 0) this.hitFlashMs = Math.max(0, this.hitFlashMs - dtMs);
    if (this.intro && elapsedMs >= this.introEndMs) {
      this.intro = false;
      this.hittable = true;
    }
    if (elapsedMs >= this.fightEndMs) {
      this.active = false;
      this.hittable = false;
      this.justEscaped = true;
      return;
    }
    this.updatePosition(elapsedMs);
    // Schattenruf flackert leicht im Raum.
    let alpha = 1;
    if (this.boss.id === 'schattenruf') {
      alpha = 0.9 + Math.sin(this.visualMs / 190) * 0.06;
    }
    if (this.intro) {
      const p = Math.min(1, Math.max(0, (elapsedMs - this.startMs) / Math.max(1, this.boss.introMs)));
      alpha = 0.15 + easeOutCubic(p) * 0.85;
    }
    this.sprite.setAlpha(alpha);
    const base = (this.boss.size / BOSS_TEXTURE_SIZE) * 0.92;
    this.sprite.setScale(base * (1 + Math.sin(this.visualMs / 420) * 0.025));
    this.sprite.setPosition(this.x, this.y);
    this.sprite.setRotation(this.rotation);
    this.sprite.setFlipX(this.vx < -18);
    const frame = this.hitFlashMs > 0 ? 2 : Math.floor(this.visualMs / 190 + this.startMs / 1000) % 2;
    this.refreshTexture(false, frame);
  }

  private updatePosition(elapsedMs: number): void {
    if (!this.boss) return;
    const base = (this.boss.size / BOSS_TEXTURE_SIZE) * 0.92;
    const fightStart = this.fightPosition(0);
    if (this.intro) {
      const p = Math.min(1, Math.max(0, (elapsedMs - this.startMs) / Math.max(1, this.boss.introMs)));
      const u = easeOutCubic(p);
      const fromX = this.boss.flightKind === 'phantom' ? 1400 : this.boss.id === 'panzerkoloss' ? -180 : 1480;
      const fromY = this.boss.flightKind === 'swoop' ? 120 : 170;
      const nx = fromX + (fightStart.x - fromX) * u;
      const ny = fromY + (fightStart.y - fromY) * u + Math.sin(p * Math.PI * 3) * 16;
      this.x = nx;
      this.y = ny;
      this.vx = 0;
      this.vy = 0;
      this.rotation = Math.sin(p * Math.PI * 2) * 0.09;
      void base;
      return;
    }
    const fightMs = Math.max(1, elapsedMs - this.introEndMs);
    const pos = this.fightPosition(fightMs);
    const ahead = this.fightPosition(fightMs + 24);
    const dt = 0.024;
    this.x = pos.x;
    this.y = pos.y;
    this.vx = (ahead.x - pos.x) / dt;
    this.vy = (ahead.y - pos.y) / dt;
    const slope = Math.atan2(this.vy, Math.max(120, Math.abs(this.vx)));
    this.rotation = Math.max(-0.2, Math.min(0.2, slope * 0.5));
  }

  private fightPosition(ms: number): { x: number; y: number } {
    const t = ms / 1000;
    const kind = this.boss?.flightKind ?? 'swoop';
    if (kind === 'swoop') {
      return {
        x: 640 + Math.sin(t * 0.86 + 0.15) * 372,
        y: 252 + Math.sin(t * 1.72 + 0.7) * 82 + Math.cos(t * 0.86) * 20,
      };
    }
    if (kind === 'lissajous') {
      return {
        x: 640 + Math.sin(t * 1.32 + 0.22) * 438,
        y: 268 + Math.sin(t * 2.16 + 0.1) * 112 + Math.sin(t * 0.86 + 0.4) * 36,
      };
    }
    // Phantom: weit ausholende Schleifen mit teleportartigem Richtungswechsel.
    return {
      x: 640 + Math.sin(t * 0.78 + 0.4) * 402 * Math.cos(t * 0.37 + 0.2),
      y: 274 + Math.cos(t * 1.06 + 0.2) * 102 + Math.sin(t * 1.9) * 24,
    };
  }

  private refreshTexture(force: boolean, frame = 0): void {
    if (!this.boss) return;
    const key = bossTextureKey(this.boss.id, this.phase, frame);
    if (!force && key === this.activeTexture) return;
    this.activeTexture = key;
    this.sprite.setTexture(key);
  }

  precisionAt(px: number, py: number): BossHitResult {
    if (!this.isHittable) return { hit: false, ratio: 1, distance: 9999 };
    const distance = Math.hypot(px - this.x, py - this.y);
    const ratio = distance / Math.max(1, this.hitRadius);
    return { hit: distance <= this.hitRadius, ratio: Math.min(1, ratio), distance };
  }

  applyHit(): BossDamageResult {
    if (!this.isHittable || !this.boss) {
      return { killed: false, phaseChanged: false, newPhase: this.phase, hp: this.hp };
    }
    this.hitFlashMs = 135;
    const previousPhase = this.phase;
    this.hp = Math.max(0, this.hp - 1);
    const ratio = this.hp / this.boss.maxHp;
    this.phase = ratio > 0.62 ? 1 : ratio > 0.3 ? 2 : 3;
    this.phase = Math.min(3, Math.max(previousPhase, this.phase > previousPhase + 1 ? previousPhase + 1 : this.phase));
    const phaseChanged = this.phase !== previousPhase;
    this.refreshTexture(true, 2);
    if (this.hp <= 0) {
      this.active = false;
      this.hittable = false;
      this.justKilled = true;
      return { killed: true, phaseChanged, newPhase: this.phase, hp: 0 };
    }
    return { killed: false, phaseChanged, newPhase: this.phase, hp: this.hp };
  }

  hide(): void {
    this.active = false;
    this.hittable = false;
    this.sprite.setVisible(false);
  }

  destroy(): void {
    this.sprite.destroy();
  }
}
