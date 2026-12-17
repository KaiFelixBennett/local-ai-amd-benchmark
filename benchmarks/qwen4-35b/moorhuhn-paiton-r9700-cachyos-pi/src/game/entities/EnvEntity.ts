/**
 * Interactive environment object. Each object has HP, a hit area, an idle
 * animation and an effect the scene applies when it is hit. Windmill blades
 * and a few other parts animate as child images.
 */

import type { EnvObjectDef } from "../../config/environment";

const KIND_TEXTURE: Record<string, string> = {
  windmill: "env_windmill_body",
  lantern: "env_lantern",
  cans: "env_cans",
  sign: "env_sign",
  bell: "env_bell",
  scarecrow: "env_scarecrow",
  pumpkin: "env_pumpkin",
  mushroom: "env_mushroom",
  water: "env_water",
  bucket: "env_bucket",
  rope: "env_rope",
  treehole: "env_treehole",
  reeds: "env_reeds",
  cart: "env_cart",
  weathervane: "env_weathervane",
  bottle: "env_bottle",
  fireflyCluster: "env_fireflies",
  wisps: "env_wisps",
  lighthouseLamp: "env_lighthouse_lamp",
  boat: "env_boat",
  cauldron: "env_cauldron",
  balloon: "env_balloon",
};

export class EnvEntity {
  sprite: Phaser.GameObjects.Image;
  blades: Phaser.GameObjects.Image | null = null;
  def: EnvObjectDef;
  hp: number;
  active = false;
  destroyed = false;
  /** Set when this object is the next step of an active chain (glows). */
  chainTarget = false;
  hidden: boolean;
  private scene: Phaser.Scene;
  private baseScale = 1;
  private respawnX = 0;
  private respawnY = 0;
  private swayPhase = Math.random() * Math.PI * 2;
  private bladeSpeed = 0.4;

  constructor(scene: Phaser.Scene, def: EnvObjectDef) {
    this.scene = scene;
    this.def = def;
    this.hp = def.hp;
    this.hidden = Boolean(def.hidden);
    const tex = KIND_TEXTURE[def.kind] ?? "env_sign";
    this.sprite = scene.add.image(-500, -500, tex).setDepth(12).setVisible(false);
    if (def.kind === "windmill") {
      this.blades = scene.add.image(-500, -500, "env_windmill_blades").setDepth(13).setVisible(false);
    }
    if (def.hidden) {
      this.sprite.setAlpha(0.28);
      this.sprite.setDepth(11);
    }
  }

  spawn(x: number, y: number, scale = 1): void {
    this.active = true;
    this.destroyed = false;
    this.hp = this.def.hp;
    this.baseScale = scale;
    this.respawnX = x;
    this.respawnY = y;
    this.sprite
      .setPosition(x, y)
      .setScale(scale)
      .setVisible(true)
      .setAlpha(this.hidden ? 0.28 : 1)
      .setAngle(0);
    if (this.blades) {
      this.blades
        .setPosition(x, y - 78 * scale)
        .setScale(scale)
        .setVisible(true);
      this.bladeSpeed = 0.4 + Math.random() * 0.5;
    }
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  /** Rough rectangular hit area around the sprite (tight, overlaps avoided). */
  hitTest(px: number, py: number): boolean {
    if (!this.active || this.destroyed) return false;
    const w = this.sprite.displayWidth * 0.5 + 8;
    const h = this.sprite.displayHeight * 0.5 + 8;
    return (
      Math.abs(px - this.sprite.x) < w / 2 && Math.abs(py - this.sprite.y - h * 0.1) < h / 2
    );
  }

  /** Distance from click to object center (for nearest-target selection). */
  distTo(px: number, py: number): number {
    const dx = px - this.sprite.x;
    const dy = py - this.sprite.y;
    return dx * dx + dy * dy;
  }

  /** Apply one hit. Returns true when the object is destroyed. */
  damage(): boolean {
    if (!this.active || this.destroyed) return false;
    this.hp -= 1;
    // Hit reaction: quick squash.
    this.scene.tweens.add({
      targets: this.sprite,
      scaleX: this.baseScale * 1.12,
      scaleY: this.baseScale * 0.88,
      duration: 60,
      yoyo: true,
      onComplete: () => {
        if (this.sprite.active) this.sprite.setScale(this.baseScale);
      },
    });
    if (this.hp <= 0) {
      this.destroyed = true;
      return true;
    }
    return false;
  }

  /** Chain target glow so players learn what to shoot next. */
  setChainTarget(on: boolean): void {
    this.chainTarget = on;
    if (on && !this.destroyed) {
      this.sprite.setTint(0xffe07a);
      this.scene.tweens.add({
        targets: this.sprite,
        alpha: this.hidden ? 0.45 : 0.75,
        duration: 260,
        yoyo: true,
        repeat: 3,
        onComplete: () => {
          if (this.sprite.active && !this.destroyed) {
            this.sprite.clearTint();
            this.sprite.setAlpha(this.hidden ? 0.28 : 1);
          }
        },
      });
    }
  }

  /** Destroyed animation: fall + fade + particles handled by scene fx. */
  playDestroy(): void {
    this.scene.tweens.add({
      targets: this.sprite,
      angle: this.def.kind === "water" || this.def.kind === "reeds" ? 0 : 24,
      y: this.sprite.y + 26,
      alpha: 0,
      scale: this.baseScale * 0.8,
      duration: 420,
      ease: "Cubic.easeIn",
      onComplete: () => {
        this.sprite.setVisible(false);
        this.sprite.setPosition(-500, -500);
        this.sprite.setAngle(0);
        this.sprite.clearTint();
      },
    });
    if (this.blades) {
      this.scene.tweens.add({
        targets: this.blades,
        alpha: 0,
        duration: 420,
        onComplete: () => {
          this.blades?.setVisible(false);
          this.blades?.setPosition(-500, -500);
        },
      });
    }
    // Objects respawn so rounds keep rewarding; hidden ones come back faster.
    const respawnDelay = this.def.hidden ? 8000 : 14000;
    this.scene.time.delayedCall(respawnDelay, () => {
      if (!this.sprite.active) return;
      this.spawn(this.sprite.x === -500 ? this.respawnX : this.sprite.x, this.sprite.y === -500 ? this.respawnY : this.sprite.y, this.baseScale);
    });
  }

  update(dt: number, windStrength: number): void {
    if (!this.active || this.destroyed) return;
    this.swayPhase += dt;
    switch (this.def.kind) {
      case "reeds":
      case "scarecrow":
      case "sign":
        this.sprite.setAngle(Math.sin(this.swayPhase * 1.4) * (2 + windStrength * 5));
        break;
      case "weathervane":
        this.sprite.setAngle(Math.sin(this.swayPhase * 0.7) * 8 + windStrength * 10);
        break;
      case "water":
        this.sprite.setScale(this.baseScale * (1 + Math.sin(this.swayPhase * 2) * 0.02));
        break;
      case "balloon":
        this.sprite.y -= dt * 26;
        this.sprite.x += Math.sin(this.swayPhase) * dt * 18;
        if (this.sprite.y < -80) {
          this.sprite.setVisible(false);
          this.active = false;
        }
        break;
      case "fireflyCluster":
      case "wisps":
        this.sprite.setAlpha(0.7 + Math.sin(this.swayPhase * 3) * 0.25);
        break;
      default:
        break;
    }
    if (this.blades && this.blades.visible) {
      this.blades.setRotation(this.blades.rotation + dt * (this.bladeSpeed + windStrength * 2));
    }
  }

  recycle(): void {
    this.active = false;
    this.destroyed = false;
    this.sprite.setVisible(false).setPosition(-500, -500).clearTint();
    this.blades?.setVisible(false).setPosition(-500, -500);
  }
}