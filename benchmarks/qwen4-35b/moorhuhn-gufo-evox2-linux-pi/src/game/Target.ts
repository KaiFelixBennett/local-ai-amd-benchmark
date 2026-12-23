/**
 * Flying target entity. Data-driven from SpeciesConfig + PathParams.
 * Handles flight sampling, flap animation, banking, depth scaling, armor
 * phases, fog phasing, decoy shimmer and death/flee animations.
 */
import type * as Phaser from 'phaser';
import { SPECIES, type SpeciesConfig } from '../config/species';
import { samplePath, type PathParams, type PathSample } from '../systems/paths';
import { clamp } from '../core/math';
import type { SpeciesId } from '../core/types';

export type TargetState = 'flying' | 'hit' | 'dying' | 'fleeing' | 'gone';

export interface TargetHitInfo {
  /** normalized distance from center (0..1+) */
  precision: number;
  /** true when the shot landed on the inner perfect zone */
  perfect: boolean;
  worldX: number;
  worldY: number;
}

let nextTargetId = 1;

export class Target {
  readonly id: number;
  readonly species: SpeciesConfig;
  readonly speciesId: SpeciesId;
  path: PathParams;
  state: TargetState = 'flying';
  /** round time (ms, already time-scaled) at spawn */
  spawnAt: number;
  formationId?: number;

  sprite: Phaser.GameObjects.Sprite;
  private shadow: Phaser.GameObjects.Image;

  // armor
  armorHp: number;
  platesLeft: number;

  // movement extras
  private flapPhase = Math.random() * Math.PI * 2;
  private flapRate: number;
  private currentFrame = -1;
  private sample: PathSample = { x: 0, y: 0, vx: 0, vy: 0, depth: 0.6, done: false };
  private fleeOffset = { x: 0, y: 0 };
  private fogPhase = Math.random() * Math.PI * 2;

  /** accumulated alive time (ms) for reaction stats */
  aliveMs = 0;
  /** global wind vector applied on top of the path */
  wind = { x: 0, y: 0 };
  /** illusion targets (nightshade) */
  isIllusion = false;
  /** swarm membership */
  swarmId: number | null = null;

  /** boss state */
  isBoss = false;
  bossHp = 0;
  bossMaxHp = 0;
  bossPhase = 1;
  onBossHit?: (target: Target) => void;
  onBossPhase?: (target: Target, phase: number) => void;
  onBossDefeated?: (target: Target) => void;

  constructor(
    scene: Phaser.Scene,
    speciesId: SpeciesId,
    path: PathParams,
    spawnAt: number,
    opts?: { formationId?: number; illusion?: boolean },
  ) {
    this.id = nextTargetId++;
    this.species = SPECIES[speciesId];
    this.speciesId = speciesId;
    this.path = path;
    this.spawnAt = spawnAt;
    this.formationId = opts?.formationId;
    this.isIllusion = opts?.illusion ?? false;

    const key = `bird_${speciesId}_mid`;
    this.sprite = scene.add.sprite(-500, -500, key);
    this.sprite.setDepth(300);
    this.sprite.setVisible(false);
    this.shadow = scene.add.image(-500, -500, 'p_shadow').setDepth(4);
    this.shadow.setVisible(false);

    this.armorHp = this.species.armor?.hp ?? 1;
    this.platesLeft = this.species.armor?.plateCount ?? 0;
    this.isBoss = Boolean(this.species.boss);
    if (this.isBoss) {
      this.bossMaxHp = this.species.bossHp ?? 10;
      this.bossHp = this.bossMaxHp;
    }

    const avgSpeed = (this.species.speed[0] + this.species.speed[1]) / 2;
    this.flapRate = 6 + avgSpeed / 40;
  }

  get alive(): boolean {
    return this.state === 'flying' || this.state === 'hit' || this.state === 'fleeing';
  }

  /** Current rendered scale from depth (gliders animate depth strongly). */
  get renderScale(): number {
    const [minS, maxS] = this.species.scale;
    const d = this.sample.depth;
    const base = minS + (maxS - minS) * d;
    return base * (this.isIllusion ? 0.96 : 1);
  }

  get x(): number {
    return this.sprite.x;
  }
  get y(): number {
    return this.sprite.y;
  }
  get depth(): number {
    return this.sample.depth;
  }
  get speed(): number {
    return Math.hypot(this.sample.vx, this.sample.vy);
  }

  /** Activate at the path start. Resets all transient state (pool safe). */
  spawn(now: number): void {
    this.state = 'flying';
    this.spawnAt = now;
    this.aliveMs = 0;
    this.armorHp = this.species.armor?.hp ?? 1;
    this.platesLeft = this.species.armor?.plateCount ?? 0;
    this.swarmId = null;
    this.isIllusion = false;
    this.isBoss = Boolean(this.species.boss);
    this.bossHp = this.bossMaxHp;
    this.bossPhase = 1;
    this.fleeOffset.x = 0;
    this.fleeOffset.y = 0;
    this.sprite.setVisible(true);
    this.sprite.setAlpha(1);
    this.sprite.setTint(0xffffff);
    this.shadow.setVisible(true);
    samplePath(this.path, 0, this.sample);
    this.sprite.setPosition(this.sample.x, this.sample.y);
    this.updateFrame('mid');
  }

  /** Per-frame update. `now` is scaled round time in ms. */
  update(now: number, dtMs: number, quality: 'low' | 'medium' | 'high'): void {
    if (this.state === 'gone') return;
    if (this.state === 'dying') {
      // gravity fall handled by tween; just hide shadow
      this.shadow.setAlpha(Math.max(0, this.shadow.alpha - dtMs / 600));
      return;
    }
    this.aliveMs += dtMs;
    const elapsed = now - this.spawnAt + this.fleeOffset.x * 0; // flee handled via path swap
    samplePath(this.path, elapsed, this.sample);

    let px = this.sample.x + this.wind.x * (elapsed / 1000);
    let py = this.sample.y + this.wind.y * (elapsed / 1000);
    px += this.fleeOffset.x;
    py += this.fleeOffset.y;

    this.sprite.setPosition(px, py);

    // banking & facing
    const vx = this.sample.vx + this.wind.x;
    const vy = this.sample.vy + this.wind.y;
    this.sprite.setFlipX(vx < 0);
    const tilt = clamp(vy * 0.0011, -0.45, 0.45) * (vx < 0 ? -1 : 1);
    this.sprite.setRotation(this.sprite.rotation + (tilt - this.sprite.rotation) * 0.15);

    // scale from depth
    const s = this.renderScale;
    this.sprite.setScale(s);
    this.sprite.setDepth(100 + Math.round(this.sample.depth * 500));
    this.shadow.setPosition(px, py + 30 * s);
    this.shadow.setScale(s * 1.2, s * 0.9);
    this.shadow.setDepth(50 + Math.round(this.sample.depth * 100));
    this.shadow.setAlpha(0.5 * this.sample.depth);

    // flap animation
    this.flapPhase += (dtMs / 1000) * this.flapRate * (this.state === 'fleeing' ? 1.6 : 1);
    const idx = Math.floor((Math.sin(this.flapPhase) * 0.5 + 0.5) * 2.999);
    this.updateFrame(idx === 0 ? 'up' : idx === 1 ? 'mid' : 'down');

    // fog phasing for the mistwhisper (and illusions shimmer)
    if (this.speciesId === 'mistwhisper' || this.isIllusion) {
      const t = now / 1000;
      const vis = 0.5 + 0.5 * Math.sin(t * 0.9 + this.fogPhase);
      const alpha = this.isIllusion ? 0.35 + vis * 0.3 : 0.18 + vis * 0.82;
      this.sprite.setAlpha(alpha);
    }

    // path finished?
    if (this.sample.done && this.state === 'flying') {
      this.state = 'gone';
      this.despawnInstant();
    }
    void quality;
  }

  private updateFrame(frame: 'up' | 'mid' | 'down' | 'hit'): void {
    const idx = frame === 'up' ? 0 : frame === 'mid' ? 1 : frame === 'down' ? 2 : 3;
    if (idx === this.currentFrame) return;
    this.currentFrame = idx;
    this.sprite.setTexture(`bird_${this.speciesId}_${frame}`);
  }

  /** Hitbox ellipse in world space. */
  hitbox(): { cx: number; cy: number; rx: number; ry: number } {
    const s = this.renderScale;
    const [hx, hy] = this.species.hitbox;
    return { cx: this.sprite.x, cy: this.sprite.y, rx: hx * s, ry: hy * s };
  }

  /**
   * Register a bullet impact. Returns hit info or null when the shot missed
   * the hitbox. Handles armor plate progression.
   */
  takeHit(px: number, py: number): TargetHitInfo | null {
    if (this.state !== 'flying' && this.state !== 'hit') return null;
    const hb = this.hitbox();
    const dx = (px - hb.cx) / hb.rx;
    const dy = (py - hb.cy) / hb.ry;
    const norm = Math.sqrt(dx * dx + dy * dy);
    if (norm > 1) return null;
    const perfect = norm <= this.species.perfectRatio;
    return { precision: norm, perfect, worldX: px, worldY: py };
  }

  /** Apply a confirmed hit (already validated by caller). */
  applyHit(_now: number, scene: Phaser.Scene): { killed: boolean; plateBroken: boolean } {
    if (this.isBoss) {
      this.bossHp -= 1;
      if (this.platesLeft > 0) this.platesLeft -= 1;
      const phase =
        this.bossHp <= this.bossMaxHp * 0.33 ? 3 : this.bossHp <= this.bossMaxHp * 0.66 ? 2 : 1;
      if (phase !== this.bossPhase) {
        this.bossPhase = phase;
        this.onBossPhase?.(this, phase);
      }
      this.onBossHit?.(this);
      if (this.bossHp <= 0) {
        this.kill(scene, true);
        this.onBossDefeated?.(this);
        return { killed: true, plateBroken: false };
      }
      // knockback flinch
      this.sprite.setTint(0xff8888);
      scene.time.delayedCall(70, () => this.alive && this.sprite.clearTint());
      this.state = 'hit';
      scene.time.delayedCall(90, () => {
        if (this.state === 'hit') this.state = 'flying';
      });
      return {
        killed: false,
        plateBroken:
          this.platesLeft >= 0 &&
          (this.species.armor?.plateCount ?? 0) > 0 &&
          this.bossHp % 3 === 0,
      };
    }

    // armored species: plates first
    if (this.armorHp > 1) {
      this.armorHp -= 1;
      if (this.armorHp > 0) {
        this.platesLeft = Math.max(0, this.platesLeft - 1);
        this.sprite.setTint(0xaaccff);
        scene.time.delayedCall(80, () => this.alive && this.sprite.clearTint());
        // plate debris is spawned by the scene
        this.state = 'hit';
        scene.time.delayedCall(100, () => {
          if (this.state === 'hit') this.state = 'flying';
        });
        return { killed: false, plateBroken: true };
      }
    }

    this.kill(scene, false);
    return { killed: true, plateBroken: false };
  }

  /** Startle the bird: it flee off its path (used on near misses). */
  startle(scene: Phaser.Scene, now: number): void {
    if (this.state !== 'flying' || this.isBoss) return;
    if (Math.random() > this.species.fleeiness) return;
    this.state = 'fleeing';
    // keep current position, then accelerate away upward
    const dirX = this.sample.vx >= 0 ? 1 : -1;
    const startX = this.sprite.x;
    const startY = this.sprite.y;
    const fleePath: PathParams = {
      style: 'flee',
      points: [
        { x: startX, y: startY },
        { x: startX + dirX * 220, y: startY - 160 },
        { x: startX + dirX * 520, y: startY - 340 },
        { x: startX + dirX * 900, y: -160 },
      ],
      ampX: 0,
      ampY: 0,
      freq: 0,
      phase: 0,
      dir: dirX,
      durationMs: 2400,
    };
    this.path = fleePath;
    this.spawnAt = now;
    this.fleeOffset.x = 0;
    this.fleeOffset.y = 0;
    scene.time.delayedCall(2600, () => {
      if (this.state === 'fleeing') {
        this.state = 'gone';
        this.despawnInstant();
      }
    });
  }

  /** Play the death animation. */
  kill(scene: Phaser.Scene, boss: boolean): void {
    if (this.state === 'dying' || this.state === 'gone') return;
    this.state = 'dying';
    this.updateFrame('hit');
    this.clearTintSafe();
    const sprite = this.sprite;
    const fallDir = this.sample.vx >= 0 ? 1 : -1;
    scene.tweens.add({
      targets: sprite,
      y: sprite.y + 420,
      x: sprite.x + fallDir * 60,
      angle: fallDir * 240,
      alpha: 0,
      duration: boss ? 1400 : 850,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.state = 'gone';
        this.despawnInstant();
      },
    });
    this.shadow.setAlpha(0);
  }

  private clearTintSafe(): void {
    if (this.sprite.active) this.sprite.clearTint();
  }

  /** Instantly remove (pool return handled by owner). */
  despawnInstant(): void {
    this.sprite.setVisible(false);
    this.sprite.setAlpha(1);
    this.sprite.setAngle(0);
    this.clearTintSafe();
    this.shadow.setVisible(false);
    this.shadow.setAlpha(1);
    this.state = 'gone';
  }

  destroy(): void {
    this.sprite.destroy();
    this.shadow.destroy();
  }
}
