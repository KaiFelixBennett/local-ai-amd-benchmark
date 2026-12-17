/**
 * Bird entity: a pooled Phaser sprite driven by a FlightPath, with armor
 * states, humorous death reactions and hit testing. The scene owns the pool.
 */

import type { BirdDef } from "../../config/birds";
import { BIRDS } from "../../config/birds";
import { testHit, type HitTestResult } from "../../logic/scoring";
import { FlightPath, defaultPathConfig, type PathConfig } from "../paths/FlightPath";

export type DepthLane = "back" | "mid" | "front";

const LANE_SCALE: Record<DepthLane, number> = { back: 0.62, mid: 1, front: 1.45 };
const LANE_DEPTH: Record<DepthLane, number> = { back: 4, mid: 10, front: 24 };

export class BirdEntity {
  sprite!: Phaser.GameObjects.Sprite;
  def: BirdDef = BIRDS.moorflatterer;
  path: FlightPath | null = null;
  hp = 1;
  armorLeft = 0;
  active = false;
  dying = false;
  spawnTime = 0;
  lane: DepthLane = "mid";
  /** Reaction time (s) from spawn to first hit — measured by the scene. */
  firstHitAt = -1;
  /** Current horizontal velocity (for speed-based scoring). */
  vx = 0;
  private scene: Phaser.Scene;
  private baseScale = 1;
  private wobble = 0;
  private onArmorBreak: ((x: number, y: number) => void) | null = null;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
  }

  /** Spawn (or respawn from the pool) with a concrete path config. */
  spawn(
    defId: keyof typeof BIRDS,
    pathCfg: PathConfig,
    lane: DepthLane,
    now: number,
    onArmorBreak?: (x: number, y: number) => void,
    rand: () => number = Math.random,
  ): void {
    this.def = BIRDS[defId];
    this.lane = lane;
    this.hp = this.def.hp;
    this.armorLeft = this.def.shape.armor ?? 0;
    this.active = true;
    this.dying = false;
    this.spawnTime = now;
    this.firstHitAt = -1;
    this.onArmorBreak = onArmorBreak ?? null;
    this.baseScale = this.def.scale * LANE_SCALE[lane];
    this.path = new FlightPath(pathCfg, rand);

    if (!this.sprite) {
      this.sprite = this.scene.add.sprite(-500, -500, `bird_${this.def.id}_1`);
    }
    this.sprite.setTexture(`bird_${this.def.id}_1`);
    this.sprite.setScale(this.baseScale);
    this.sprite.setVisible(true);
    this.sprite.setAlpha(1);
    this.sprite.setDepth(LANE_DEPTH[lane]);
    this.sprite.setAngle(0);
    this.sprite.play(`flap_${this.def.id}`);
    this.wobble = Math.random() * Math.PI * 2;
  }

  get x(): number {
    return this.sprite?.x ?? -500;
  }

  get y(): number {
    return this.sprite?.y ?? -500;
  }

  /** Advance the path. Returns false when the bird should be recycled. */
  update(dt: number, windPush: number): boolean {
    if (!this.active || !this.path || !this.sprite) return false;
    if (this.dying) return true;
    this.path.setWindPush(windPush);
    const state = this.path.update(dt);
    this.vx = state.vx;
    this.wobble += dt;
    this.sprite.setPosition(state.x, state.y);
    const s = this.baseScale * state.scale;
    this.sprite.setScale(s);
    this.sprite.setFlipX(state.vx < 0);
    // Bank into the climb.
    const targetAngle = Phaser.Math.Clamp(state.vy * 0.045, -24, 24) * (state.vx < 0 ? -1 : 1);
    this.sprite.setAngle(
      Phaser.Math.Linear(this.sprite.angle, targetAngle, Math.min(1, dt * 8)),
    );
    return !state.done;
  }

  /** Ellipse hit test in sprite space. */
  hitTest(px: number, py: number): HitTestResult | null {
    if (!this.active || this.dying || !this.sprite) return null;
    const scale = this.sprite.scaleX || 1;
    const dx = (px - this.sprite.x) / scale;
    const dy = (py - this.sprite.y) / scale;
    const geo = {
      halfW: this.def.hitbox.halfW,
      halfH: this.def.hitbox.halfH,
      perfectRadius: this.def.hitbox.perfectRadius,
    };
    return testHit(geo, dx, dy);
  }

  /**
   * Apply one bullet. Returns true when the bird died. Armor plates break
   * off one by one (texture swap + callback for sparks).
   */
  damage(): boolean {
    if (!this.active || this.dying) return false;
    if (this.armorLeft > 0) {
      this.armorLeft -= 1;
      this.hp -= 1;
      if (this.armorLeft > 0) {
        this.sprite.setTexture(`bird_${this.def.id}_armor${this.armorLeft}`);
        this.onArmorBreak?.(this.sprite.x, this.sprite.y);
        return false;
      }
      this.sprite.play(`flap_${this.def.id}`, true);
      return this.hp <= 0 ? this.kill() : false;
    }
    this.hp -= 1;
    if (this.hp <= 0) return this.kill();
    return false;
  }

  /** Humorous death: spin/poof/etc. Returns true when fully gone. */
  kill(): boolean {
    if (this.dying) return true;
    this.dying = true;
    this.sprite.setTexture(`bird_${this.def.id}_dead`);
    this.sprite.stop();
    const spin = this.def.humor === "spin" || this.def.humor === "topple";
    this.scene.tweens.add({
      targets: this.sprite,
      angle: spin ? 360 : this.sprite.angle,
      y: this.sprite.y + (this.def.humor === "poof" ? -14 : 46),
      scale: this.def.humor === "poof" ? this.baseScale * 1.5 : this.baseScale * 0.9,
      alpha: 0,
      duration: this.def.humor === "poof" ? 380 : 620,
      ease: "Cubic.easeIn",
      onComplete: () => this.recycle(),
    });
    return true;
  }

  /** Scare reaction (environment objects spook nearby birds). */
  scare(): void {
    if (!this.active || this.dying || !this.path) return;
    this.path.spook();
  }

  recycle(): void {
    this.active = false;
    this.dying = false;
    this.path = null;
    this.onArmorBreak = null;
    if (this.sprite) {
      this.sprite.setVisible(false);
      this.sprite.stop();
      this.sprite.setPosition(-500, -500);
    }
  }

  destroy(): void {
    this.sprite?.destroy();
  }
}

/** Build a path config for a side entry. */
export function pathForSide(
  side: "left" | "right" | "top" | "bottom" | "any",
  w: number,
  h: number,
  rand: () => number,
  pattern: PathConfig["pattern"],
  speed: number,
): PathConfig {
  const cfg = defaultPathConfig();
  cfg.pattern = pattern;
  cfg.speed = speed;
  const yBand = () => 90 + rand() * (h * 0.55);
  const r = side === "any" ? (["left", "right", "top", "bottom"] as const)[Math.floor(rand() * 4)] : side;
  switch (r) {
    case "left":
      cfg.startX = -70;
      cfg.startY = yBand();
      cfg.endX = w + 70;
      cfg.endY = yBand();
      break;
    case "right":
      cfg.startX = w + 70;
      cfg.startY = yBand();
      cfg.endX = -70;
      cfg.endY = yBand();
      break;
    case "top":
      cfg.startX = 120 + rand() * (w - 240);
      cfg.startY = -70;
      cfg.endX = 120 + rand() * (w - 240);
      cfg.endY = h * 0.62;
      break;
    case "bottom":
      cfg.startX = 120 + rand() * (w - 240);
      cfg.startY = h + 60;
      cfg.endX = 120 + rand() * (w - 240);
      cfg.endY = h * 0.3;
      break;
  }
  // Pattern-specific knobs.
  switch (pattern) {
    case "sine":
      cfg.amp = 30 + rand() * 50;
      cfg.freq = 1.6 + rand() * 2.2;
      break;
    case "spiral":
      cfg.amp = 22 + rand() * 26;
      cfg.freq = 3 + rand() * 2.5;
      break;
    case "bezier":
      cfg.cp1x = (rand() - 0.5) * 300;
      cfg.cp1y = (rand() - 0.5) * 260;
      cfg.cp2x = (rand() - 0.5) * 300;
      cfg.cp2y = (rand() - 0.5) * 260;
      break;
    case "dart":
      cfg.dartInterval = 0.35 + rand() * 0.4;
      break;
    case "hover":
      cfg.hoverTime = 0.7 + rand() * 0.8;
      break;
    case "dive":
      cfg.endY = Math.min(cfg.endY, h * 0.7);
      cfg.startY = Math.min(cfg.startY, h * 0.35);
      break;
    case "depth":
      cfg.depthScaleFrom = 0.55 + rand() * 0.2;
      cfg.depthScaleTo = 1.25 + rand() * 0.35;
      cfg.amp = 20 + rand() * 30;
      cfg.freq = 1.2 + rand() * 1.5;
      break;
    case "wind":
      cfg.amp = 26 + rand() * 40;
      cfg.freq = 2 + rand() * 2;
      break;
    case "formation":
      cfg.amp = 8 + rand() * 14;
      cfg.freq = 2.4 + rand();
      cfg.cp1x = rand() * Math.PI * 2;
      break;
    default:
      cfg.amp = 10 + rand() * 20;
      cfg.freq = 1 + rand() * 1.5;
  }
  return cfg;
}