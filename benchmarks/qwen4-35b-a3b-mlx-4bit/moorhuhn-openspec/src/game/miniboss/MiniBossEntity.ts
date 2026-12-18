import Phaser from 'phaser';
import { particleCount } from '../../core/accessibility/particles';
import type { SettingsStore } from '../../core/save/settings-store';
import { createRng } from '../../core/rng/seeded-rng';
import {
  MINIBOSS_BOUNDS,
  type MiniBossDefinition,
  type MiniBossId,
} from '../../core/miniboss/miniboss-definitions';
import { MiniBossState, type MiniBossReward } from '../../core/miniboss/miniboss-state';
import { MiniBossEvents } from '../scenes/SceneKey';
import { minibossTextureKey, minibossWingKey } from './miniboss-textures';

export type MiniBossHitOwner = 'boss' | 'decoy';

export interface MiniBossHitCandidate {
  x: number;
  y: number;
  radius: number;
  owner: MiniBossHitOwner;
  /** Decoy slot index; -1 for the boss itself. */
  decoyIndex: number;
}

export interface MiniBossHitInfo {
  id: MiniBossId;
  /** True when a decoy absorbed the shot (no HP change). */
  decoy: boolean;
  destroyed: boolean;
  phaseChanged: boolean;
  fromPhase: number;
  toPhase: number;
  hpFraction: number;
  x: number;
  y: number;
}

export interface MiniBossEntityOptions {
  scene: Phaser.Scene;
  definition: MiniBossDefinition;
  /** Seed for intro edge, anchor and visual randomness. */
  visualSeed: number;
  onDefeated: (entity: MiniBossEntity, reward: MiniBossReward) => void;
  onEscaped: (entity: MiniBossEntity) => void;
  onPhaseChanged: (id: MiniBossId, phaseIndex: number) => void;
}

type EntityPhase = 'intro' | 'fighting' | 'defeated' | 'escaping';

interface Decoy {
  image: Phaser.GameObjects.Image;
  angle: number;
  alive: boolean;
  respawnAtMs: number;
}

const DECOY_RESPAWN_MS = 3500;
const DIVE_PERIOD_S = 3.2;
const DIVE_DURATION_S = 0.9;
const DIVE_DEPTH = 150;

/**
 * A rare mini-boss: spectacular invulnerable intro, per-phase pattern
 * movement, health bar, illusion decoys, clear hit reactions, defeat burst
 * and timeout escape. Never attacks the player.
 */
export class MiniBossEntity {
  readonly definition: MiniBossDefinition;
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly state: MiniBossState;
  private readonly onDefeated: (entity: MiniBossEntity, reward: MiniBossReward) => void;
  private readonly onEscaped: (entity: MiniBossEntity) => void;
  private readonly onPhaseChanged: (id: MiniBossId, phaseIndex: number) => void;

  private readonly body: Phaser.GameObjects.Image;
  private readonly wing: Phaser.GameObjects.Image;
  private readonly barBg: Phaser.GameObjects.Rectangle;
  private readonly barFill: Phaser.GameObjects.Rectangle;
  private readonly decoys: Decoy[] = [];

  private phase: EntityPhase = 'intro';
  private timeS = 0;
  private diveTimerS = 0;
  private diveProgressS = -1;
  private knock = { x: 0, y: 0 };
  private anchor = { x: 0, y: 0 };
  private baseX = 0;
  private baseY = 0;
  private facingLeft = false;
  private escapeVel = { x: 0, y: 0 };
  private destroyed = false;

  /** Scene clock at spawn; used for reaction-time statistics. */
  readonly spawnedAtMs: number;

  constructor(options: MiniBossEntityOptions) {
    const { scene, definition, visualSeed, onDefeated, onEscaped, onPhaseChanged } = options;
    this.scene = scene;
    this.definition = definition;
    this.state = new MiniBossState(definition);
    this.onDefeated = onDefeated;
    this.onEscaped = onEscaped;
    this.onPhaseChanged = onPhaseChanged;
    this.spawnedAtMs = scene.time.now;

    const rng = createRng(visualSeed);
    const { width, height } = scene.scale;
    this.anchor = {
      x: rng.range(width * 0.25, width * 0.75),
      y: rng.range(height * 0.22, height * 0.55),
    };
    const fromLeft = rng.next() < 0.5;
    const startX = fromLeft ? -140 : width + 140;
    const startY = this.anchor.y + rng.range(-80, 80);

    this.wing = scene.add.image(0, 0, minibossWingKey(definition.id)).setOrigin(0, 0.5);
    this.body = scene.add.image(0, 0, minibossTextureKey(definition.id));
    this.container = scene.add.container(startX, startY, [this.wing, this.body]);
    this.container.setDepth(55);
    this.container.setScale(definition.size * 0.6);

    // Health bar in world space above the boss.
    this.barBg = scene.add.rectangle(0, 0, 96, 10, 0x1d232b, 0.85).setDepth(140);
    this.barFill = scene.add.rectangle(-46, 0, 92, 6, 0x7ee787).setOrigin(0, 0.5).setDepth(141);

    // Intro fly-in (invulnerable).
    scene.tweens.add({
      targets: this.container,
      x: this.anchor.x,
      y: this.anchor.y,
      duration: definition.introMs,
      ease: 'Sine.easeInOut',
      onComplete: () => {
        if (this.destroyed) return;
        this.phase = 'fighting';
        this.baseX = this.anchor.x;
        this.baseY = this.anchor.y;
        this.container.setScale(definition.size * 1.18);
        scene.tweens.add({
          targets: this.container,
          scale: definition.size,
          duration: 200,
          ease: 'Back.easeOut',
        });
      },
    });

    if (definition.phases.some((p) => p.illusion)) this.spawnDecoys();
  }

  get isDestroyed(): boolean {
    return this.destroyed;
  }

  /** True while the intro is running (shots are ignored). */
  get isInvulnerable(): boolean {
    return this.phase === 'intro';
  }

  /** World-space hitbox radius. */
  get hitRadius(): number {
    return this.definition.hitboxRadius * this.container.scale;
  }

  /** Current flight speed in px/s (for the score pipeline). */
  get speed(): number {
    return 120 * this.currentPhase.speedScale;
  }

  /** Fixed apparent depth for the score pipeline. */
  get depthScale(): number {
    return 1;
  }

  get currentPhase() {
    return this.state.currentPhase;
  }

  /** 1 → full health, 0 → destroyed; drives the HUD boss bar. */
  get hpFraction(): number {
    return this.state.hpFraction;
  }

  /** Boss plus live decoys as hit candidates. */
  getHitCandidates(): MiniBossHitCandidate[] {
    const candidates: MiniBossHitCandidate[] = [
      {
        x: this.container.x,
        y: this.container.y,
        radius: this.hitRadius,
        owner: 'boss',
        decoyIndex: -1,
      },
    ];
    this.decoys.forEach((decoy, index) => {
      if (!decoy.alive) return;
      candidates.push({
        x: decoy.image.x,
        y: decoy.image.y,
        radius: this.definition.hitboxRadius * 0.7,
        owner: 'decoy',
        decoyIndex: index,
      });
    });
    return candidates;
  }

  update(dtMs: number): void {
    if (this.destroyed) return;
    const dt = dtMs / 1000;
    this.timeS += dt;

    if (this.phase === 'intro') {
      // The intro tween controls position; the bar stays hidden.
      this.updateBar();
      return;
    }

    if (this.phase === 'escaping') {
      this.container.x += this.escapeVel.x * dt;
      this.container.y += this.escapeVel.y * dt;
      this.container.rotation += dt * 3;
      const { width, height } = this.scene.scale;
      if (
        this.container.x < -160 ||
        this.container.x > width + 160 ||
        this.container.y < -160 ||
        this.container.y > height + 160
      ) {
        this.finishEscape();
      }
      this.updateBar();
      return;
    }

    if (this.phase === 'fighting') {
      this.move(dt);
      this.updateDecoys(dt);
    }

    // Knockback decay (visual only).
    const decay = Math.exp(-dt * 8);
    this.knock.x *= decay;
    this.knock.y *= decay;

    this.container.setPosition(
      this.baseX + this.knock.x,
      this.baseY + this.knock.y,
    );
    this.updateBar();
  }

  /** Applies a hit; decoys absorb, the boss loses HP. Null when invulnerable. */
  registerHit(owner: MiniBossHitOwner, decoyIndex = -1): MiniBossHitInfo | null {
    if (
      this.destroyed ||
      this.phase === 'intro' ||
      this.phase === 'defeated' ||
      this.phase === 'escaping'
    ) {
      return null;
    }

    if (owner === 'decoy') {
      const decoy = this.decoys[decoyIndex];
      if (!decoy?.alive) return null;
      this.killDecoy(decoy);
      return {
        id: this.definition.id,
        decoy: true,
        destroyed: false,
        phaseChanged: false,
        fromPhase: this.state.phaseIndex,
        toPhase: this.state.phaseIndex,
        hpFraction: this.state.hpFraction,
        x: decoy.image.x,
        y: decoy.image.y,
      };
    }

    const result = this.state.registerHit();
    if (!result) return null;

    // Clear hit reaction: flash + knockback + feather burst.
    this.body.setTintFill(0xffffff);
    this.scene.time.delayedCall(90, () => this.body.clearTint());
    const awayX = this.container.x - this.scene.scale.width / 2;
    const awayY = this.container.y - this.scene.scale.height / 2;
    const len = Math.hypot(awayX, awayY) || 1;
    this.knock.x += (awayX / len) * 26;
    this.knock.y += (awayY / len) * 26;
    this.burst(this.container.x, this.container.y, 8, 0xf5e9c8);

    if (result.phaseChanged) {
      this.body.setTint(0xffd766);
      this.scene.time.delayedCall(220, () => this.body.clearTint());
      this.burst(this.container.x, this.container.y, 12, 0xffd766);
      this.onPhaseChanged(this.definition.id, result.toPhase);
      this.scene.events.emit(MiniBossEvents.PhaseChanged, {
        id: this.definition.id,
        phaseIndex: result.toPhase,
      });
    }

    // All decoys vanish when the boss is hit.
    for (const decoy of this.decoys) {
      if (decoy.alive) this.killDecoy(decoy);
    }

    const info: MiniBossHitInfo = {
      id: this.definition.id,
      decoy: false,
      destroyed: result.destroyed,
      phaseChanged: result.phaseChanged,
      fromPhase: result.fromPhase,
      toPhase: result.toPhase,
      hpFraction: result.hpFraction,
      x: this.container.x,
      y: this.container.y,
    };

    if (result.destroyed) {
      this.defeat();
    }
    return info;
  }

  /** Missed shot during the fight: tracked for the no-miss reward. */
  registerMiss(): void {
    if (this.phase === 'fighting') this.state.registerMiss();
  }

  /** Timeout: the boss escapes; no reward. */
  startEscape(): void {
    if (this.destroyed || this.phase === 'escaping' || this.phase === 'defeated') return;
    // Stop a running intro tween so it cannot fight the escape movement.
    this.scene.tweens.killTweensOf(this.container);
    const { width, height } = this.scene.scale;
    const awayX = this.container.x - width / 2;
    const awayY = this.container.y - height / 2;
    const len = Math.hypot(awayX, awayY) || 1;
    const boost = 420;
    this.escapeVel = { x: (awayX / len) * boost, y: (awayY / len) * boost };
    this.phase = 'escaping';
    for (const decoy of this.decoys) {
      if (decoy.alive) this.killDecoy(decoy);
    }
    this.scene.events.emit(MiniBossEvents.Escaped, { id: this.definition.id });
  }

  destroy(): void {
    this.destroyed = true;
    this.scene.tweens.killTweensOf(this.container);
    for (const decoy of this.decoys) decoy.image.destroy();
    this.barBg.destroy();
    this.barFill.destroy();
    this.container.destroy();
  }

  // --- internals -----------------------------------------------------------

  private move(dt: number): void {
    const phase = this.currentPhase;
    const speed = phase.speedScale;
    const t = this.timeS;
    const { width, height } = this.scene.scale;

    let x = this.anchor.x;
    let y = this.anchor.y;

    switch (phase.pattern) {
      case 'sweep': {
        x += 180 * Math.sin(t * 0.5 * speed);
        y += 60 * Math.sin(t * 0.23 * speed + 1.3);
        if (phase.dive) {
          this.diveTimerS += dt;
          if (this.diveProgressS < 0 && this.diveTimerS >= DIVE_PERIOD_S / speed) {
            this.diveTimerS = 0;
            this.diveProgressS = 0;
          }
          if (this.diveProgressS >= 0) {
            this.diveProgressS += dt;
            const p = Math.min(this.diveProgressS / DIVE_DURATION_S, 1);
            // Smooth down-and-back swoop.
            y += DIVE_DEPTH * Math.sin(Math.PI * p);
            if (p >= 1) this.diveProgressS = -1;
          }
        }
        break;
      }
      case 'zigzag': {
        const tri = 2 * Math.abs(((t * 0.9 * speed) % 2) - 1) - 1;
        x += 220 * tri;
        y += 40 * Math.sin(t * 1.7 * speed);
        break;
      }
      case 'drift': {
        x += 90 * Math.sin(t * 0.3 * speed);
        y += 50 * Math.sin(t * 0.47 * speed + 2.1);
        break;
      }
    }

    // Fair movement: always inside the play bounds.
    this.baseX = Math.max(70, Math.min(width - 70, x));
    this.baseY = Math.max(60, Math.min(height - 90, y));

    const dx = this.baseX - this.container.x;
    if (Math.abs(dx) > 0.5) this.facingLeft = dx < 0;
    this.body.setFlipY(this.facingLeft);
    this.wing.setScale(1, 0.55 + 0.45 * Math.sin(t * (5 + speed * 2)));
  }

  private updateBar(): void {
    const fraction = this.state.hpFraction;
    const offset = this.hitRadius + 24;
    this.barBg.setPosition(this.container.x, this.container.y - offset);
    this.barFill.setPosition(this.container.x - 46, this.container.y - offset);
    this.barFill.width = Math.max(0, 92 * fraction);
    this.barFill.fillColor = fraction > 0.5 ? 0x7ee787 : fraction > 0.25 ? 0xffd766 : 0xe5534b;
    const visible = this.phase === 'fighting' || this.phase === 'escaping';
    this.barBg.setVisible(visible);
    this.barFill.setVisible(visible);
  }

  private spawnDecoys(): void {
    for (let i = 0; i < MINIBOSS_BOUNDS.maxDecoys; i += 1) {
      const image = this.scene.add
        .image(0, 0, minibossTextureKey(this.definition.id))
        .setAlpha(0.55)
        .setScale(this.definition.size * 0.8)
        .setDepth(54);
      this.decoys.push({ image, angle: i * Math.PI, alive: true, respawnAtMs: 0 });
    }
  }

  private updateDecoys(dt: number): void {
    const now = this.scene.time.now;
    const orbit = 74 * this.container.scale;
    this.decoys.forEach((decoy, index) => {
      if (!decoy.alive) {
        if (now >= decoy.respawnAtMs && this.currentPhase.illusion && this.phase === 'fighting') {
          decoy.alive = true;
          decoy.image.setVisible(true).setAlpha(0);
          this.scene.tweens.add({ targets: decoy.image, alpha: 0.55, duration: 250 });
        }
        return;
      }
      decoy.angle += dt * 1.2;
      decoy.image.setPosition(
        this.container.x + Math.cos(decoy.angle + index * Math.PI) * orbit,
        this.container.y + Math.sin(decoy.angle + index * Math.PI) * orbit * 0.6,
      );
    });
  }

  private killDecoy(decoy: Decoy): void {
    decoy.alive = false;
    decoy.respawnAtMs = this.scene.time.now + DECOY_RESPAWN_MS;
    this.burst(decoy.image.x, decoy.image.y, 6, 0x6d5a9e);
    this.scene.tweens.add({
      targets: decoy.image,
      alpha: 0,
      scale: decoy.image.scale * 0.5,
      duration: 200,
      onComplete: () => decoy.image.setVisible(false),
    });
  }

  private defeat(): void {
    this.phase = 'defeated';
    const reward = this.state.reward();
    this.burst(this.container.x, this.container.y, 22, 0xffd766);
    this.scene.events.emit(MiniBossEvents.Defeated, {
      id: this.definition.id,
      x: this.container.x,
      y: this.container.y,
    });
    for (const decoy of this.decoys) {
      if (decoy.alive) this.killDecoy(decoy);
    }
    this.scene.tweens.add({
      targets: this.container,
      rotation: this.container.rotation + Math.PI * 4,
      scale: this.definition.size * 0.5,
      alpha: 0,
      duration: 500,
      ease: 'Quad.easeIn',
      onComplete: () => this.finish(),
    });
    this.onDefeated(this, reward);
  }

  private finishEscape(): void {
    this.finish();
    this.onEscaped(this);
  }

  private finish(): void {
    this.destroyed = true;
    this.destroy();
  }

  private burst(x: number, y: number, count: number, tint: number): void {
    const density = (this.scene.registry.get('settings') as SettingsStore)
      .settings.particleDensity;
    const n = particleCount(count, density);
    if (n === 0) return;
    const emitter = this.scene.add.particles(x, y, 'smoke', {
      speed: { min: 60, max: 200 },
      lifespan: 600,
      quantity: n,
      tint,
      scale: { start: 0.6, end: 0.1 },
      emitting: false,
    });
    emitter.setDepth(60);
    emitter.explode(n);
    this.scene.time.delayedCall(800, () => emitter.destroy());
  }
}