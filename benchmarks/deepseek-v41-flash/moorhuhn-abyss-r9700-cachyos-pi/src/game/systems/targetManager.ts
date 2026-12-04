import type Phaser from 'phaser';
import { Rng } from '../../core/rng';
import type { FxSystem } from './fx';
import type { AudioManager } from '../audio/AudioManager';
import { TARGETS, type TargetKind, type TargetSpec } from '../data/targets';
import { createMotion, type Motion, type FlightArea } from '../data/paths';

export interface TargetRuntime {
  id: number;
  kind: TargetKind;
  spec: TargetSpec;
  sprite: Phaser.GameObjects.Sprite;
  motion: Motion;
  t: number;
  duration: number;
  size: number;
  depth: number;
  speed: number;
  windDrift: number;
  flee: number;
  hp: number;
  armorStage: number;
  alive: boolean;
  formationId: number | null;
  formationOffset: { x: number; y: number } | null;
  spawnElapsed: number;
  basePoints: number;
  innerRadius: number;
  hitRadius: number;
}

export interface SpawnOptions {
  area: FlightArea;
  difficulty: number;
  wind?: number;
  formation?: boolean;
  forcedEntry?: { x: number; y: number };
}

export interface HitGeometry {
  distanceFromCenter: number;
  innerRadius: number;
  hitRadius: number;
  perfect: boolean;
}

let targetIdCounter = 0;

const TILT = 0.18;

export class TargetManager {
  private scene: Phaser.Scene;
  private fx: FxSystem;
  private audio: AudioManager;
  private targets: TargetRuntime[] = [];
  private area: FlightArea;
  private formationCounter = 0;

  constructor(scene: Phaser.Scene, fx: FxSystem, audio: AudioManager, area: FlightArea) {
    this.scene = scene;
    this.fx = fx;
    this.audio = audio;
    this.area = area;
  }

  get active(): TargetRuntime[] {
    return this.targets;
  }

  get count(): number {
    return this.targets.length;
  }

  setArea(area: FlightArea): void {
    this.area = area;
  }

  private createSprite(kind: TargetKind, armorStage: number): Phaser.GameObjects.Sprite {
    const texture = kind === 'armor' ? `bird-armor-${armorStage}` : `bird-${kind}`;
    const sprite = this.scene.add.sprite(0, 0, texture, 0).setOrigin(0.5, 0.55);
    const anim = kind === 'armor' ? `armor-${armorStage}-fly` : `${kind}-fly`;
    sprite.play({ key: anim, repeat: -1 });
    return sprite;
  }

  spawn(kind: TargetKind, rng: Rng, options: SpawnOptions): TargetRuntime[] {
    const spec = TARGETS[kind];
    const group = spec.special === 'swarm' && options.formation ? Math.max(3, spec.groupSize ?? 5) : 1;
    const formationId = group > 1 ? ++this.formationCounter : null;
    const motion = createMotion(
      rng.pick(spec.paths),
      rng,
      this.area,
      rng.float(spec.speedMin, spec.speedMax),
      rng.float(spec.depthMin, spec.depthMax),
    );
    const results: TargetRuntime[] = [];
    for (let i = 0; i < group; i++) {
      const offset =
        group > 1
          ? {
              x: (i - (group - 1) / 2) * 54,
              y: Math.abs(i - (group - 1) / 2) * 22,
            }
          : null;
      const runtime = this.buildRuntime(kind, spec, motion, rng, options, formationId, offset);
      results.push(runtime);
    }
    if (group > 1) {
      // staggered wing positions keep the flock readable
      for (let i = 0; i < results.length; i++) {
        results[i]!.t = -i * 0.018;
      }
    }
    return results;
  }

  private buildRuntime(
    kind: TargetKind,
    spec: TargetSpec,
    motion: Motion,
    rng: Rng,
    options: SpawnOptions,
    formationId: number | null,
    formationOffset: { x: number; y: number } | null,
  ): TargetRuntime {
    const depth = motion.config.depth;
    const size = rng.float(spec.sizeMin, spec.sizeMax);
    const speed = motion.config.speed;
    const armorStage = spec.special === 'armor' ? 0 : 0;
    const sprite = this.createSprite(kind, armorStage);
    sprite.setDepth(20 + depth * 40);
    const runtime: TargetRuntime = {
      id: ++targetIdCounter,
      kind,
      spec,
      sprite,
      motion,
      t: 0,
      duration: motion.duration,
      size,
      depth,
      speed,
      windDrift: 0,
      flee: 0,
      hp: spec.hp,
      armorStage,
      alive: true,
      formationId,
      formationOffset,
      spawnElapsed: 0,
      basePoints: spec.basePoints,
      innerRadius: spec.innerRadius,
      hitRadius: spec.radius,
    };
    this.applyTransform(runtime, 0);
    this.targets.push(runtime);
    if (kind !== 'swarm' && this.targets.length % 3 === 1) {
      this.audio.play('whoosh', { gain: 0.35, pitch: 0.8 + rng.float(0, 0.5) });
    }
    return runtime;
  }

  private applyTransform(runtime: TargetRuntime, dt: number): void {
    const sample = runtime.motion.sample(Math.max(0, runtime.t));
    runtime.spawnElapsed += dt;
    const wind = (this.area as FlightArea & { wind?: number }).wind ?? 0;
    runtime.windDrift += wind * dt;
    let x = sample.x + runtime.windDrift;
    let y = sample.y;
    if (runtime.formationOffset) {
      x += runtime.formationOffset.x;
      y += runtime.formationOffset.y;
    }
    if (runtime.flee > 0) {
      runtime.flee = Math.max(0, runtime.flee - dt);
      const urgency = runtime.flee;
      x += Math.cos(runtime.spawnElapsed * 12) * 60 * urgency;
      y -= 120 * urgency;
    }
    // gentle idle bob for all birds
    const bob = Math.sin(runtime.spawnElapsed * 3.2 + runtime.id) * 4;
    const baseScale = runtime.size / 160;
    const depthScale = 0.76 + runtime.depth * 0.5;
    const scale = baseScale * depthScale * sample.scale;
    const facingLeft = Math.cos(sample.angle) < -0.1;
    runtime.sprite.setPosition(x, y + bob);
    runtime.sprite.setScale(scale);
    runtime.sprite.setFlipX(facingLeft);
    runtime.sprite.setRotation(Math.sin(runtime.spawnElapsed * 3.2 + runtime.id) * 0.04 + Math.cos(sample.angle) * TILT);
    runtime.sprite.setDepth(20 + runtime.depth * 40);
    runtime.hitRadius = runtime.spec.radius * scale;
    runtime.innerRadius = runtime.spec.innerRadius * scale;
    runtime.speed = sample.speed;
    if (runtime.kind === 'mist') {
      const pulse = Math.max(0, Math.sin(runtime.t * Math.PI * 5 - Math.PI / 2));
      runtime.sprite.setAlpha(0.14 + pulse * 0.86);
    }
    if (runtime.kind === 'golden') {
      runtime.sprite.setTint(0xffe9a0);
      runtime.sprite.setAlpha(0.94 + Math.sin(runtime.spawnElapsed * 8) * 0.06);
    }
  }

  update(dt: number, wind = 0): void {
    (this.area as FlightArea & { wind?: number }).wind = wind;
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const runtime = this.targets[i]!;
      if (!runtime.alive) {
        this.targets.splice(i, 1);
        continue;
      }
      runtime.t += dt / runtime.duration;
      if (runtime.t >= 1) {
        this.destroy(runtime);
        this.targets.splice(i, 1);
        continue;
      }
      this.applyTransform(runtime, dt);
      if (runtime.kind === 'mist') {
        const pulse = Math.max(0, Math.sin(runtime.t * Math.PI * 5 - Math.PI / 2));
        runtime.sprite.setAlpha(0.14 + pulse * 0.86);
      }
    }
  }

  private destroy(runtime: TargetRuntime): void {
    runtime.alive = false;
    runtime.sprite.destroy();
  }

  /** Closest hit from a shot point, preferring foreground targets. */
  hitTest(x: number, y: number): { runtime: TargetRuntime; distance: number } | null {
    let best: { runtime: TargetRuntime; distance: number } | null = null;
    for (const runtime of this.targets) {
      if (!runtime.alive) continue;
      const dx = x - runtime.sprite.x;
      const dy = y - runtime.sprite.y;
      const distance = Math.hypot(dx, dy);
      if (distance > runtime.hitRadius) continue;
      if (!best || runtime.depth > best.runtime.depth + 0.01) {
        best = { runtime, distance };
      } else if (Math.abs(runtime.depth - best.runtime.depth) <= 0.01 && distance < best.distance) {
        best = { runtime, distance };
      }
    }
    return best;
  }

  geometry(runtime: TargetRuntime, x: number, y: number): HitGeometry {
    const distance = Math.hypot(x - runtime.sprite.x, y - runtime.sprite.y);
    return {
      distanceFromCenter: distance,
      innerRadius: runtime.innerRadius,
      hitRadius: runtime.hitRadius,
      perfect: distance <= runtime.innerRadius,
    };
  }

  /**
   * Apply damage. Returns the number of armour stages broken so the caller can play the
   * plate-cracking feedback.
   */
  damage(runtime: TargetRuntime): { hpLeft: number; brokeArmor: boolean; stage: number } {
    runtime.hp -= 1;
    if (runtime.kind !== 'armor') {
      return { hpLeft: runtime.hp, brokeArmor: false, stage: runtime.armorStage };
    }
    const stages = 3;
    const hpFraction = Math.max(0, runtime.hp) / Math.max(1, runtime.spec.hp);
    const stage = Math.min(stages - 1, Math.floor((1 - hpFraction) * stages));
    const brokeArmor = stage > runtime.armorStage;
    if (brokeArmor) {
      runtime.armorStage = stage;
      runtime.sprite.setTexture(`bird-armor-${stage}`, 0);
      runtime.sprite.play({ key: `armor-${stage}-fly`, repeat: -1 });
    }
    return { hpLeft: runtime.hp, brokeArmor, stage: runtime.armorStage };
  }

  kill(runtime: TargetRuntime, featherCount = 10): void {
    this.fx.feathers(runtime.sprite.x, runtime.sprite.y, featherCount, undefined);
    runtime.sprite.setTint(0xffffff);
    this.scene.tweens.add({
      targets: runtime.sprite,
      alpha: 0,
      scale: runtime.sprite.scale * 1.35,
      rotation: runtime.sprite.rotation + 0.6,
      duration: 220,
      onComplete: () => this.destroy(runtime),
    });
    runtime.alive = false;
  }

  scareNearby(x: number, y: number, radius = 320): void {
    for (const runtime of this.targets) {
      const distance = Math.hypot(runtime.sprite.x - x, runtime.sprite.y - y);
      if (distance < radius) runtime.flee = Math.min(1.4, 0.6 + (1 - distance / radius));
    }
  }

  clear(): void {
    for (const runtime of this.targets) {
      runtime.alive = false;
      runtime.sprite.destroy();
    }
    this.targets = [];
  }

  debugLines(): string[] {
    return this.targets.map(
      (runtime) => `${runtime.kind} d=${runtime.depth.toFixed(2)} r=${runtime.hitRadius.toFixed(0)}`,
    );
  }
}
