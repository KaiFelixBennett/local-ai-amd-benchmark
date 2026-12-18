import type Phaser from 'phaser';
import type { PropDef } from '../config/props';
import { WORLD } from '../config/balance';

/** Cooldown between two hits on the same prop (ms) — prevents double-taps. */
const HIT_COOLDOWN_MS = 600;

export type PropHitResult = 'hit' | 'cooldown' | 'hidden';

/**
 * A shootable interactive environment prop. Props sit in the world at
 * fixed positions (fractions of the world size), can be hidden until
 * revealed by a chain, and react to hits with their configured effects.
 */
export class PropEntity {
  readonly def: PropDef;
  readonly sprite: Phaser.GameObjects.Image;
  revealed: boolean;
  lastHitAtMs = -Infinity;
  /** Set while a humor animation is playing so we don't stack tweens. */
  private animating = false;

  constructor(scene: Phaser.Scene, def: PropDef) {
    this.def = def;
    this.revealed = !def.hidden;
    this.sprite = scene.add.image(def.x * WORLD.width, def.y * WORLD.height, def.texture);
    if (def.scale !== undefined) this.sprite.setScale(def.scale);
    this.sprite.setDepth(40 + def.depth * 10);
    if (def.hidden) {
      this.sprite.setVisible(false);
      // Hidden props keep a faint shimmer so observant players can find them.
      this.sprite.setAlpha(0.06);
    }
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  /** Attempt to hit the prop; respects hidden state and the hit cooldown. */
  tryHit(nowMs: number): PropHitResult {
    if (!this.revealed) return 'hidden';
    if (nowMs - this.lastHitAtMs < HIT_COOLDOWN_MS) return 'cooldown';
    this.lastHitAtMs = nowMs;
    return 'hit';
  }

  /** Reveal a hidden prop with a little sparkle pop. */
  reveal(scene: Phaser.Scene): void {
    if (this.revealed) return;
    this.revealed = true;
    this.sprite.setVisible(true);
    this.sprite.setAlpha(1);
    this.sprite.setScale(0.4);
    scene.tweens.add({
      targets: this.sprite,
      scale: this.def.scale ?? 1,
      duration: 320,
      ease: 'Back.out',
    });
  }

  /** Small reaction tween when hit (squash + wobble). Presentation only. */
  react(scene: Phaser.Scene): void {
    if (this.animating) return;
    this.animating = true;
    const base = this.def.scale ?? 1;
    scene.tweens.add({
      targets: this.sprite,
      angle: { from: -7, to: 7 },
      scaleX: base * 1.08,
      scaleY: base * 0.92,
      duration: 70,
      yoyo: true,
      repeat: 1,
      ease: 'Quad.out',
      onComplete: () => {
        this.sprite.setAngle(0);
        this.sprite.setScale(base);
        this.animating = false;
      },
    });
  }

  /** Gentle idle sway for vegetation-like props (reeds, kelp, willow...). */
  sway(scene: Phaser.Scene, amplitudeDeg: number, durationMs: number): void {
    if (this.def.hidden) return;
    scene.tweens.add({
      targets: this.sprite,
      angle: { from: -amplitudeDeg, to: amplitudeDeg },
      duration: durationMs,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.inOut',
    });
  }

  destroy(): void {
    this.sprite.destroy();
  }
}