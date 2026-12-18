/**
 * Bird entity — a pooled, path-driven flying target.
 *
 * The bird owns NO gameplay logic: the spawn director decides what/where,
 * the shot resolver decides hits, the hunt scene orchestrates. This class
 * only advances a FlightPath, animates the flap frames, applies depth
 * scaling/tinting and runs the hit/fall/flee presentation states.
 */

import type Phaser from 'phaser';
import { WORLD } from '../config/balance';
import type { TargetDef } from '../config/targets';
import type { SpawnDecision } from '../systems/spawner';
import { edgePoint, FlightPath, type PathParams } from '../core/paths';
import type { PathKind } from '../core/types';
import type { Rng } from '../core/rng';

export type BirdState = 'flying' | 'falling' | 'fleeing' | 'gone';

/** Wing-flap frame sequence (up → mid-down → down → mid-up). */
const FLAP_SEQ = [0, 1, 2, 1] as const;

const GRAVITY = 900; // px/s² for knocked-down birds

export interface BirdHitInfo {
  precision: number;
  perfect: boolean;
}

export class Bird {
  readonly sprite: Phaser.GameObjects.Image;
  def!: TargetDef;
  decision!: SpawnDecision;
  path!: FlightPath;
  state: BirdState = 'gone';

  /** Path progress 0..1. */
  t = 0;
  durationMs = 1000;
  /** Round time (ms) when this bird spawned — for reaction-time stats. */
  spawnedAtMs = 0;

  hp = 1;
  maxHp = 1;
  /** Armor stages left (panzerpelz / panzerhorst). */
  armorLeft = 0;
  /** Hits remaining until the next armor stage breaks. */
  private hitsUntilArmorBreak = 0;

  /** Formation membership (same id = same swarm). */
  formationId: number | null = null;
  /** Set when this bird is the last alive member of its formation. */
  swarmLastAlive = false;

  private flapT = 0;
  private flapRate = 10;
  private prevX = 0;
  private vx = 0;
  private vy = 0;
  protected spin = 0;
  private fogPhase = 0;
  private fleeEndsAt = 0;
  /** Effective on-screen scale (decision scale × depth scale), cached per frame. */
  effScale = 1;
  /** Current sampled depth 0..1. */
  depth = 0.5;

  constructor(scene: Phaser.Scene) {
    this.sprite = scene.add.image(-500, -500, 'bird_moorflatterer_0');
    this.sprite.setVisible(false);
    this.sprite.setDepth(50);
  }

  /** (Re)initialize a pooled bird from a spawn decision. */
  spawn(decision: SpawnDecision, def: TargetDef, path: FlightPath, nowMs: number): void {
    this.def = def;
    this.decision = decision;
    this.path = path;
    this.state = 'flying';
    this.t = 0;
    this.spawnedAtMs = nowMs;
    this.hp = def.hp;
    this.maxHp = def.hp;
    this.armorLeft = def.armorStages ?? 0;
    const hitsPerArmor =
      this.armorLeft > 0 ? Math.max(1, Math.ceil(def.hp / this.armorLeft)) : 0;
    this.hitsUntilArmorBreak = hitsPerArmor;
    this.formationId = null;
    this.swarmLastAlive = false;
    this.flapT = 0;
    this.flapRate = 8 + decision.speed * 0.012;
    this.vx = 0;
    this.vy = 0;
    this.spin = 0;
    this.fogPhase = 0;
    this.durationMs = Math.max(400, path.durationAtSpeed(decision.speed));

    const s = this.sprite;
    s.setTexture(`${def.texture}_0`);
    s.setVisible(true);
    s.setAlpha(1);
    s.setFlipX(false);
    s.setRotation(0);
    s.setTint(0xffffff);
    s.setDepth(50 + decision.depth * 20);
    const start = path.sample(0);
    s.setPosition(start.x, start.y);
    this.prevX = start.x;
    this.depth = start.depth;
    this.effScale = decision.scale;
    s.setScale(this.effScale);
  }

  /** Current world position. */
  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  /**
   * Advance the bird. `dtMs` is already world-scaled; `windX` (px/s) is the
   * event wind drift. Returns false when the bird left the screen / died out.
   */
  update(dtMs: number, nowMs: number, windX: number): boolean {
    const s = this.sprite;
    if (this.state === 'flying') {
      this.t += dtMs / this.durationMs;
      const sample = this.path.sample(this.t);
      this.depth = sample.depth;
      this.prevX = s.x;
      s.x = sample.x + windX * (dtMs / 1000);
      s.y = sample.y;
      this.vx = s.x - this.prevX;

      // Depth-based scale + atmospheric tint (farther = smaller, hazier).
      this.effScale = this.decision.scale * (0.55 + 0.45 * this.depth);
      s.setScale(this.effScale);
      const haze = Math.round((1 - this.depth) * 90);
      const r = 255 - haze;
      const g = 255 - haze;
      const b = 255 - Math.round(haze * 0.6);
      s.setTint((r << 16) | (g << 8) | b);

      // Fog special: ghostly alpha pulse.
      if (this.def.special === 'fog') {
        this.fogPhase += dtMs * 0.002;
        s.setAlpha(0.3 + 0.55 * (0.5 + 0.5 * Math.sin(this.fogPhase)));
      }

      // Face the flight direction.
      if (Math.abs(this.vx) > 0.01) s.setFlipX(this.vx < 0);

      // Flap animation.
      this.flapT += (dtMs / 1000) * this.flapRate;
      const frame = FLAP_SEQ[Math.floor(this.flapT) % 4] ?? 0;
      s.setTexture(`${this.def.texture}_${frame}`);

      if (this.t >= 1) {
        this.state = 'gone';
        return false;
      }
      return true;
    }

    if (this.state === 'falling') {
      this.vy += GRAVITY * (dtMs / 1000);
      s.x += this.vx * (dtMs / 1000);
      s.y += this.vy * (dtMs / 1000);
      s.rotation += this.spin * (dtMs / 1000);
      s.setAlpha(Math.max(0, s.alpha - dtMs * 0.0004));
      if (s.y > WORLD.height + 120 || s.alpha <= 0.02) {
        this.state = 'gone';
        return false;
      }
      return true;
    }

    if (this.state === 'fleeing') {
      this.t += dtMs / this.durationMs;
      const sample = this.path.sample(this.t);
      s.x = sample.x;
      s.y = sample.y;
      this.flapT += (dtMs / 1000) * this.flapRate * 2.2;
      const frame = FLAP_SEQ[Math.floor(this.flapT) % 4] ?? 0;
      s.setTexture(`${this.def.texture}_${frame}`);
      if (this.t >= 1 || nowMs >= this.fleeEndsAt) {
        this.state = 'gone';
        return false;
      }
      return true;
    }

    return false;
  }

  /**
   * Apply a hit. Returns 'armor' when the armor absorbed it, 'killed' when
   * the bird died, 'survived' otherwise (hp > 1 without armor stages).
   */
  takeHit(): 'armor' | 'killed' | 'survived' {
    if (this.armorLeft > 0) {
      this.armorLeft -= 1;
      this.hitsUntilArmorBreak -= 1;
      if (this.hitsUntilArmorBreak <= 0) this.hitsUntilArmorBreak = Math.max(1, Math.ceil(this.hp / Math.max(1, this.armorLeft)));
      return 'armor';
    }
    this.hp -= 1;
    if (this.hp <= 0) {
      // Knockback is pure presentation — non-deterministic is fine here.
      this.kill(Math.random() * 320 - 160, -260);
      return 'killed';
    }
    return 'survived';
  }

  /** Knock the bird down (visual death fall). */
  kill(vx: number, vy: number): void {
    this.state = 'falling';
    this.vx = vx;
    this.vy = vy;
    this.spin = Math.random() * 12 - 6;
    this.sprite.setFlipX(false);
    this.sprite.setTint(0xffffff);
  }

  /** Startle: the bird bursts away upward and despawns (no points). */
  flee(nowMs: number, fleeMs: number, rng: Rng): void {
    if (this.state !== 'flying') return;
    const start = { x: this.sprite.x, y: this.sprite.y };
    const end = {
      x: start.x + rng.range(-260, 260),
      y: Math.max(WORLD.skyTop, start.y - rng.range(280, 460)),
    };
    this.path = new FlightPath('flee', {
      start,
      end,
      amplitude: 26,
      depthStart: this.depth,
      depthEnd: this.depth,
      ease: 'easeOut',
    });
    this.durationMs = Math.max(300, this.path.durationAtSpeed(420));
    this.t = 0;
    this.state = 'fleeing';
    this.fleeEndsAt = nowMs + fleeMs;
    this.sprite.setTint(0xffffff);
    this.sprite.setAlpha(1);
  }

  /** Recycle the sprite back into the pool. */
  despawn(): void {
    this.state = 'gone';
    this.sprite.setVisible(false);
    this.sprite.setPosition(-500, -500);
    this.sprite.setAlpha(1);
    this.sprite.setRotation(0);
    this.sprite.setTint(0xffffff);
  }
}

// ---------------------------------------------------------------- path building

/**
 * Build a FlightPath from a spawn decision. Formation members share the
 * leader's path with a slot offset (V-formation).
 */
export function buildFlightPath(
  decision: SpawnDecision,
  rng: Rng,
  kind?: PathKind,
  leader?: FlightPath,
  slot = 0,
): FlightPath {
  const pathKind = kind ?? decision.pathKind;
  const W = WORLD.width;
  const H = WORLD.height;

  if (pathKind === 'formation' && leader) {
    const side = slot % 2 === 0 ? 1 : -1;
    const rank = Math.ceil(slot / 2);
    return new FlightPath('formation', {
      ...leader.params,
      offset: { x: side * rank * 30, y: rank * 16 },
    });
  }

  const start = edgePoint(decision.edgeIn, rng.range(0.12, 0.88), W, H);
  const end = edgePoint(decision.edgeOut, rng.range(0.12, 0.88), W, H);
  const depth = decision.depth;
  const params: PathParams = { start, end, depthStart: depth, depthEnd: depth };

  switch (pathKind) {
    case 'bezier':
    case 'line': {
      const dx = end.x - start.x;
      const dy = end.y - start.y;
      const len = Math.hypot(dx, dy) || 1;
      const px = -dy / len;
      const py = dx / len;
      const bend = rng.range(-130, 130);
      params.controls = [
        { x: start.x + dx * 0.33 + px * bend * 0.6, y: start.y + dy * 0.33 + py * bend * 0.6 },
        { x: start.x + dx * 0.66 + px * bend, y: start.y + dy * 0.66 + py * bend },
      ];
      if (pathKind === 'line') params.controls = undefined;
      params.ease = 'linear';
      break;
    }
    case 'sine': {
      params.amplitude = rng.range(34, 92);
      params.frequency = rng.range(1.5, 3.5);
      break;
    }
    case 'spiral': {
      params.center = {
        x: (start.x + end.x) / 2 + rng.range(-90, 90),
        y: (start.y + end.y) / 2 + rng.range(-60, 60),
      };
      params.radius = rng.range(90, 160);
      params.turns = rng.range(1.5, 3);
      break;
    }
    case 'dive': {
      // Dive: enter high, accelerate toward the ground line.
      params.start = { x: start.x, y: Math.min(start.y, WORLD.skyTop + rng.range(0, 120)) };
      params.end = { x: end.x, y: WORLD.groundY - rng.range(20, 90) };
      const dx = params.end.x - params.start.x;
      params.controls = [
        { x: params.start.x + dx * 0.3, y: params.start.y + 40 },
        { x: params.start.x + dx * 0.7, y: params.start.y + (params.end.y - params.start.y) * 0.5 },
      ];
      params.ease = 'dive';
      break;
    }
    case 'hover': {
      params.hoverAt = rng.range(0.35, 0.65);
      params.hoverSpan = rng.range(0.2, 0.35);
      break;
    }
    case 'flee': {
      params.start = { x: rng.range(120, W - 120), y: rng.range(120, WORLD.groundY - 160) };
      params.end = { x: params.start.x + rng.range(-200, 200), y: WORLD.skyTop - 60 };
      params.amplitude = 30;
      params.ease = 'easeOut';
      break;
    }
    case 'depth_sweep': {
      // Kurvensegler: sweeps from far background to near foreground (or back).
      const toNear = rng.chance(0.5);
      params.depthStart = toNear ? Math.max(0.05, depth - 0.4) : Math.min(0.95, depth + 0.4);
      params.depthEnd = toNear ? Math.min(0.95, depth + 0.4) : Math.max(0.05, depth - 0.4);
      break;
    }
    case 'formation':
    default: {
      // No leader available: fall back to a gentle bezier.
      params.controls = [
        { x: start.x + (end.x - start.x) * 0.33, y: start.y + rng.range(-80, 80) },
        { x: start.x + (end.x - start.x) * 0.66, y: end.y + rng.range(-80, 80) },
      ];
      break;
    }
  }

  return new FlightPath(pathKind, params);
}