/**
 * Mini-boss entity — a multi-phase Bird with HP/armor presentation data,
 * phase transitions (speed-up + re-path + roar) and, for the Nachtschatten,
 * illusory phantom doubles.
 *
 * Phases: 1 (100%–66% HP) → 2 (66%–33%) → 3 (33%–0%). Each transition makes
 * the boss faster, re-routes its flight path and triggers a roar.
 */

import type Phaser from 'phaser';
import { getTarget } from '../config/targets';
import type { TargetId } from '../core/types';
import type { SpawnDecision } from '../systems/spawner';
import { edgePoint, FlightPath } from '../core/paths';
import type { PathKind } from '../core/types';
import { WORLD } from '../config/balance';
import type { Rng } from '../core/rng';
import { Bird, buildFlightPath } from './bird';

export interface BossHooks {
  onPhaseChange(boss: Boss, phase: number): void;
  onPhantomSpawn(phantom: Phaser.GameObjects.Image): void;
}

const PHANTOM_LIFE_MS = 1400;

export class Boss extends Bird {
  private sceneRef: Phaser.Scene;
  private hooks: BossHooks;
  private rng: Rng;
  private phase = 1;
  private phaseCount: number;
  private speedMul = 1;
  private nextPhantomAtMs = 0;
  private noMissDuringFight = true;

  /** True while the boss intro (spectacular entrance) is playing. */
  intro = true;

  constructor(scene: Phaser.Scene, hooks: BossHooks, rng: Rng) {
    super(scene);
    this.sceneRef = scene;
    this.hooks = hooks;
    this.rng = rng;
    this.phaseCount = 3;
  }

  getBossId(): TargetId {
    return this.def.id;
  }

  getPhase(): number {
    return this.phase;
  }

  getHpFrac(): number {
    return this.maxHp > 0 ? Math.max(0, this.hp / this.maxHp) : 0;
  }

  getArmorFrac(): number {
    const stages = this.def.armorStages ?? 0;
    return stages > 0 ? this.armorLeft / stages : 0;
  }

  noteMiss(): void {
    this.noMissDuringFight = false;
  }

  wasFlawless(): boolean {
    return this.noMissDuringFight;
  }

  /** Spawn the boss from a forced decision, with an intro entrance. */
  spawnBoss(decision: SpawnDecision, nowMs: number, rng: Rng): void {
    this.rng = rng;
    const def = getTarget(decision.targetId);
    this.phaseCount = def.bossPhases ?? 3;
    this.phase = 1;
    this.speedMul = 1;
    this.intro = true;
    this.noMissDuringFight = true;
    this.nextPhantomAtMs = nowMs + 2600;

    // Bosses enter from the nearest side edge at mid height, slow and imposing.
    const bossDecision: SpawnDecision = {
      ...decision,
      edgeIn: rng.chance(0.5) ? 'left' : 'right',
      scale: 1,
      speed: decision.speed * 0.7,
    };
    const path = buildFlightPath(bossDecision, rng, 'hover');
    this.spawn(bossDecision, def, path, nowMs);
    this.sprite.setDepth(70);
    // Intro: flash in with a scale punch.
    this.sprite.setScale(0.2);
    this.sprite.setAlpha(0.4);
    this.sceneRef.tweens.add({
      targets: this.sprite,
      scale: 1,
      alpha: 1,
      duration: 650,
      ease: 'Back.out',
      onComplete: () => {
        this.intro = false;
      },
    });
  }

  override update(dtMs: number, nowMs: number, windX: number): boolean {
    const alive = super.update(dtMs, nowMs, windX);

    if (this.state === 'flying' && !this.intro) {
      // Phase transitions.
      const frac = this.getHpFrac();
      const targetPhase = frac > 2 / 3 ? 1 : frac > 1 / 3 ? 2 : 3;
      if (targetPhase > this.phase && targetPhase <= this.phaseCount) {
        this.enterPhase(targetPhase, nowMs);
      }
      // Illusions (Nachtschatten).
      if (this.def.special === 'illusion' && nowMs >= this.nextPhantomAtMs) {
        this.spawnPhantom();
        this.nextPhantomAtMs = nowMs + this.rng.range(2200, 3600);
      }
    }

    return alive;
  }

  private enterPhase(phase: number, nowMs: number): void {
    this.phase = phase;
    this.speedMul = 1 + (phase - 1) * 0.3;
    this.hooks.onPhaseChange(this, phase);

    // Re-route: new path from the current position across the screen.
    const start = { x: this.sprite.x, y: this.sprite.y };
    const kinds: PathKind[] =
      this.def.id === 'akrobat'
        ? ['spiral', 'sine', 'bezier']
        : this.def.id === 'nachtschatten'
          ? ['bezier', 'spiral', 'hover']
          : ['line', 'hover', 'bezier'];
    const kind = this.rng.pick(kinds);
    const end = edgePoint(
      this.rng.chance(0.5) ? 'left' : 'right',
      this.rng.range(0.2, 0.7),
      WORLD.width,
      WORLD.height,
      140,
    );
    const params = buildFlightPath(
      { ...this.decision, pathKind: kind, speed: this.decision.speed * this.speedMul },
      this.rng,
      kind,
    ).params;
    this.path = new FlightPath(kind, {
      ...params,
      start,
      end,
      depthStart: this.depth,
      depthEnd: this.def.depthRange[1],
    });
    this.durationMs = Math.max(
      600,
      this.path.durationAtSpeed(this.decision.speed * this.speedMul),
    );
    this.t = 0;
    void nowMs;
  }

  private spawnPhantom(): void {
    const offset = this.rng.range(-140, 140);
    const phantom = this.sceneRef.add
      .image(this.sprite.x + offset, this.sprite.y + this.rng.range(-50, 50), this.sprite.texture.key)
      .setDepth(69)
      .setAlpha(0.55)
      .setScale(this.effScale * 0.95)
      .setFlipX(this.sprite.flipX)
      .setTint(this.def.accentColor);
    this.hooks.onPhantomSpawn(phantom);
    this.sceneRef.tweens.add({
      targets: phantom,
      alpha: 0,
      x: phantom.x + offset * 0.8,
      y: phantom.y - 40,
      duration: PHANTOM_LIFE_MS,
      ease: 'Sine.in',
      onComplete: () => phantom.destroy(),
    });
  }

  /** Big spectacular defeat: knock down with extra spin. */
  override kill(vx: number, vy: number): void {
    super.kill(vx * 1.4, vy * 1.2);
    this.spin *= 2;
  }
}