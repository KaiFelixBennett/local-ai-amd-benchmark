/**
 * Mini-boss entity: multi-phase flight, visible armor/HP, illusion copies
 * for the night bird, dramatic intro and a satisfying defeat sequence.
 */

import { BOSSES, type BossDef, type BossId } from "../../config/birds";

export interface BossHitResult {
  killed: boolean;
  phaseChanged: boolean;
  wasIllusion: boolean;
}

interface Illusion {
  sprite: Phaser.GameObjects.Sprite;
  phaseOffset: number;
  alive: boolean;
}

export class BossEntity {
  sprite: Phaser.GameObjects.Sprite;
  def: BossDef;
  hp: number;
  maxHp: number;
  active = false;
  introLeft = 0;
  private scene: Phaser.Scene;
  private t = 0;
  private phase = 1;
  private illusions: Illusion[] = [];
  private baseX = 0;
  private baseY = 0;
  private w = 1280;
  private h = 720;
  private defeated = false;

  constructor(scene: Phaser.Scene) {
    this.scene = scene;
    this.def = BOSSES.panzerkippe;
    this.hp = 0;
    this.maxHp = 0;
    this.sprite = scene.add.sprite(-500, -500, "boss_panzerkippe_1").setVisible(false).setDepth(15);
  }

  spawn(bossId: BossId, fromLeft: boolean): void {
    this.def = BOSSES[bossId];
    this.hp = this.def.hp;
    this.maxHp = this.def.hp;
    this.phase = 1;
    this.active = true;
    this.defeated = false;
    this.introLeft = this.def.introSeconds;
    this.t = 0;
    this.w = this.scene.scale.width;
    this.h = this.scene.scale.height;
    this.baseX = fromLeft ? this.w * 0.3 : this.w * 0.7;
    this.baseY = this.h * 0.3;
    this.sprite
      .setTexture(`boss_${bossId}_1`)
      .setPosition(fromLeft ? -160 : this.w + 160, this.baseY)
      .setScale(this.def.scale)
      .setAlpha(1)
      .setAngle(0)
      .setVisible(true)
      .setFlipX(!fromLeft)
      .play(`flap_${bossId}`);
    this.sprite.setDepth(15);

    // Illusions for the night bird.
    if (bossId === "schattenkiez") {
      for (let i = 0; i < 2; i++) {
        const ill = this.scene.add
          .sprite(-500, -500, `boss_schattenkiez_${1 + i}`)
          .setAlpha(0)
          .setScale(this.def.scale * 0.92)
          .setDepth(14)
          .setVisible(false);
        this.illusions.push({ sprite: ill, phaseOffset: i * 2.1, alive: false });
      }
    }
  }

  get name(): string {
    return this.def.nameKey;
  }

  /** Advance boss behavior. Returns false when the boss left the stage. */
  update(dt: number): boolean {
    if (!this.active) return false;
    this.t += dt;

    if (this.introLeft > 0) {
      this.introLeft -= dt;
      // Dramatic hover-in: glide toward the anchor point.
      const targetX = this.baseX;
      this.sprite.x += (targetX - this.sprite.x) * Math.min(1, dt * 2.2);
      this.sprite.y = this.baseY + Math.sin(this.t * 3) * 10;
      return true;
    }

    const phaseSpeed = [1, 1.5, 2.2][this.phase - 1] ?? 1;
    const sweep = Math.sin(this.t * 0.55 * phaseSpeed);
    const dive =
      this.phase >= 2
        ? Math.max(0, Math.sin(this.t * 0.9 * phaseSpeed)) * this.h * 0.22
        : 0;
    this.sprite.x = this.baseX + sweep * this.w * 0.3;
    this.sprite.y = this.baseY + Math.sin(this.t * 1.3 * phaseSpeed) * 40 + dive;
    this.sprite.setFlipX(Math.cos(this.t * 0.55 * phaseSpeed) < 0);
    this.sprite.setAngle(Math.cos(this.t * 0.55 * phaseSpeed) * 8);

    // Illusions mirror the boss with offsets (night bird only).
    for (const ill of this.illusions) {
      if (!ill.alive) continue;
      ill.sprite.setPosition(
        this.sprite.x + Math.sin(this.t * 1.7 + ill.phaseOffset) * 130,
        this.sprite.y + Math.cos(this.t * 1.4 + ill.phaseOffset) * 70,
      );
      ill.sprite.setAlpha(0.4 + Math.sin(this.t * 4 + ill.phaseOffset) * 0.15);
      ill.sprite.setFlipX(this.sprite.flipX);
    }

    return true;
  }

  /** Ellipse hit test; illusions are checked as separate targets. */
  hitTest(px: number, py: number): { hit: boolean; precision: number; illusion: boolean } {
    if (!this.active || this.defeated || this.introLeft > 0) {
      return { hit: false, precision: 1, illusion: false };
    }
    const scale = this.def.scale;
    const dx = (px - this.sprite.x) / scale;
    const dy = (py - this.sprite.y) / scale;
    const nx = dx / this.def.hitbox.halfW;
    const ny = dy / this.def.hitbox.halfH;
    const d = Math.sqrt(nx * nx + ny * ny);
    if (d <= 1) {
      return { hit: true, precision: d, illusion: false };
    }
    // Illusions
    for (const ill of this.illusions) {
      if (!ill.alive || !ill.sprite.visible) continue;
      const ix = (px - ill.sprite.x) / (scale * 0.92);
      const iy = (py - ill.sprite.y) / (scale * 0.92);
      const inx = ix / this.def.hitbox.halfW;
      const iny = iy / this.def.hitbox.halfH;
      if (inx * inx + iny * iny <= 1) {
        return { hit: true, precision: 1, illusion: true };
      }
    }
    return { hit: false, precision: 1, illusion: false };
  }

  /** Break an illusion (no damage, humorous poof). */
  popIllusion(): boolean {
    for (const ill of this.illusions) {
      if (!ill.alive) continue;
      ill.alive = false;
      ill.sprite.setAlpha(0);
      ill.sprite.setVisible(false);
      return true;
    }
    return false;
  }

  /** Spawn the illusion copies (called when phase 3 starts). */
  activateIllusions(): void {
    for (const ill of this.illusions) {
      ill.alive = true;
      ill.sprite.setVisible(true).setAlpha(0.4);
    }
  }

  /** Apply one bullet. Handles phase transitions and defeat. */
  damage(): BossHitResult {
    if (!this.active || this.defeated || this.introLeft > 0) {
      return { killed: false, phaseChanged: false, wasIllusion: false };
    }
    this.hp -= 1;
    const phaseNow = Math.min(
      this.def.phases,
      1 + Math.floor(((this.def.hp - this.hp) / this.def.hp) * this.def.phases),
    );
    const phaseChanged = phaseNow > this.phase;
    this.phase = phaseNow;
    // Armor texture states for armored bosses.
    const armor = this.def.shape.armor ?? 0;
    if (armor > 0) {
      const left = Math.max(0, Math.min(armor, Math.ceil((this.hp / this.maxHp) * armor)));
      if (left > 0) {
        this.sprite.setTexture(`boss_${this.def.id}_armor${left}`);
        this.scene.time.delayedCall(120, () => {
          if (this.active && !this.defeated) this.sprite.play(`flap_${this.def.id}`, true);
        });
      }
    }
    if (this.hp <= 0) {
      this.defeated = true;
      return { killed: true, phaseChanged, wasIllusion: false };
    }
    return { killed: false, phaseChanged, wasIllusion: false };
  }

  /** Defeat animation: spin, fall, fade. Returns when done via callback. */
  defeat(onDone: () => void): void {
    this.sprite.setTexture(`boss_${this.def.id}_dead`);
    this.sprite.stop();
    for (const ill of this.illusions) {
      ill.alive = false;
      ill.sprite.setVisible(false);
    }
    this.scene.tweens.add({
      targets: this.sprite,
      angle: 360,
      y: this.sprite.y + 180,
      alpha: 0,
      duration: 1100,
      ease: "Cubic.easeIn",
      onComplete: () => {
        this.active = false;
        this.sprite.setVisible(false).setPosition(-500, -500).setAngle(0).setAlpha(1);
        onDone();
      },
    });
  }

  deactivate(): void {
    this.active = false;
    this.defeated = false;
    this.sprite.setVisible(false).setPosition(-500, -500).setAlpha(1).setAngle(0);
    for (const ill of this.illusions) {
      ill.alive = false;
      ill.sprite.setVisible(false).setAlpha(0);
    }
  }
}