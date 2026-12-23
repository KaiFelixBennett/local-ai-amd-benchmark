/**
 * Interactive environment props: shootable scenery objects with idle
 * animation, hit reactions, hidden states and reset timers.
 */
import Phaser from 'phaser';
import type { PropDef } from '../config/maps';
import type { ChainTracker } from '../systems/chains';

export type PropState = 'idle' | 'hit' | 'broken' | 'hidden';

export interface PropHitResult {
  prop: EnvironmentProp;
  /** effect id from config */
  effect: NonNullable<PropDef['effect']>;
  score: number;
  chainResult: ReturnType<ChainTracker['hit']>;
  revealed: boolean;
}

export class EnvironmentProp {
  readonly def: PropDef;
  sprite: Phaser.GameObjects.Sprite;
  glow?: Phaser.GameObjects.Image;
  state: PropState = 'idle';
  private baseX: number;
  private baseY: number;
  private idlePhase = Math.random() * Math.PI * 2;
  private resetTimer?: Phaser.Time.TimerEvent;
  /** extra hit objects (e.g. windmill blades) */
  extras: Phaser.GameObjects.Sprite[] = [];

  constructor(scene: Phaser.Scene, def: PropDef) {
    this.def = def;
    this.baseX = def.x;
    this.baseY = def.y;
    this.sprite = scene.add.sprite(def.x, def.y, `prop_${def.kind}`);
    this.sprite.setScale(def.scale);
    this.sprite.setDepth(500 + Math.round(def.y / 10));
    if (def.hidden) {
      this.state = 'hidden';
      this.sprite.setAlpha(0.14);
    }
    // windmill gets rotating blades as a child object
    if (def.kind === 'windmill') {
      const blades = scene.add.sprite(def.x, def.y - 60 * def.scale, 'prop_windmillBlades');
      blades.setScale(def.scale);
      blades.setDepth(this.sprite.depth + 1);
      this.extras.push(blades);
      scene.tweens.add({
        targets: blades,
        angle: 360,
        duration: 4200,
        repeat: -1,
        ease: 'Linear',
      });
    }
    // glow sprites for lanterns/crystals/glowshrooms
    if (['lantern', 'crystal', 'glowshroom'].includes(def.kind)) {
      const color = def.kind === 'lantern' ? 0xffd75e : 0x8fe3ff;
      this.glow = scene.add.image(def.x, def.y - 20 * def.scale, 'p_glow');
      this.glow.setTint(color);
      this.glow.setBlendMode(Phaser.BlendModes.ADD);
      this.glow.setAlpha(0.5);
      this.glow.setScale(2.2 * def.scale);
      this.glow.setDepth(this.sprite.depth - 1);
      scene.tweens.add({
        targets: this.glow,
        alpha: { from: 0.35, to: 0.65 },
        scale: { from: 2 * def.scale, to: 2.5 * def.scale },
        duration: 1400 + Math.random() * 600,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  /** Idle sway animation (called each frame with scaled time). */
  update(nowMs: number): void {
    if (this.state === 'broken') return;
    const t = nowMs / 1000 + this.idlePhase;
    const kind = this.def.kind;
    let sway = 0;
    let bob = 0;
    switch (kind) {
      case 'weathervane':
      case 'flagpole':
        sway = Math.sin(t * 1.4) * 4;
        break;
      case 'lantern':
      case 'ghostLantern':
        sway = Math.sin(t * 1.1) * 5;
        bob = Math.sin(t * 0.8) * 3;
        break;
      case 'bucket':
        sway = Math.sin(t * 2.2) * 2;
        break;
      case 'mushroom':
      case 'glowshroom':
        bob = Math.sin(t * 1.6) * 1.5;
        break;
      default:
        break;
    }
    if (this.state === 'idle') {
      this.sprite.x = this.baseX + sway;
      this.sprite.y = this.baseY + bob;
      if (this.glow) {
        this.glow.x = this.sprite.x;
        this.glow.y = this.sprite.y - 20 * this.def.scale + bob;
      }
    }
    // hidden props glint occasionally
    if (this.state === 'hidden' && Math.random() < 0.004) {
      this.sprite.setAlpha(0.5);
      setTimeout(() => {
        if (this.sprite.active && this.state === 'hidden') this.sprite.setAlpha(0.14);
      }, 240);
    }
  }

  /** Circle hit test in world space. */
  contains(px: number, py: number): boolean {
    if (this.state === 'broken') return false;
    const r = this.def.hitRadius * this.def.scale;
    const dx = px - this.sprite.x;
    const dy = py - this.sprite.y;
    return dx * dx + dy * dy <= r * r;
  }

  /** Mark as hit; runs the visual reaction. */
  react(scene: Phaser.Scene, chains: ChainTracker, now: number): PropHitResult {
    const chainResult = chains.hit(this.def.id, now);
    const wasHidden = this.state === 'hidden';
    if (wasHidden) {
      this.state = 'idle';
      this.sprite.setAlpha(1);
      scene.tweens.add({
        targets: this.sprite,
        scale: { from: this.def.scale * 1.5, to: this.def.scale },
        duration: 300,
        ease: 'Back.easeOut',
      });
    }
    this.state = 'hit';

    const effect = this.def.effect ?? 'wobble';
    this.playReaction(scene, effect);

    // schedule reset for breakable props
    if (effect === 'break' || effect === 'clatter') {
      const resetMs = this.def.resetMs ?? 12_000;
      this.state = 'broken';
      this.resetTimer?.remove();
      this.resetTimer = scene.time.delayedCall(resetMs, () => this.reset(scene));
    } else {
      scene.time.delayedCall(500, () => {
        if (this.state === 'hit') this.state = 'idle';
      });
    }

    return {
      prop: this,
      effect,
      score: this.def.score ?? 0,
      chainResult,
      revealed: wasHidden,
    };
  }

  private playReaction(scene: Phaser.Scene, effect: NonNullable<PropDef['effect']>): void {
    const sprite = this.sprite;
    switch (effect) {
      case 'wobble':
        scene.tweens.add({
          targets: sprite,
          angle: { from: -7, to: 0 },
          duration: 500,
          ease: 'Elastic.easeOut',
        });
        break;
      case 'break':
        scene.tweens.add({
          targets: sprite,
          angle: 24,
          y: sprite.y + 26,
          alpha: 0,
          duration: 420,
          ease: 'Quad.easeIn',
        });
        break;
      case 'clatter':
        scene.tweens.add({
          targets: sprite,
          angle: 95,
          y: sprite.y + 10,
          duration: 260,
          ease: 'Bounce.easeOut',
        });
        break;
      case 'ring':
        scene.tweens.add({
          targets: sprite,
          angle: { from: -12, to: 0 },
          duration: 900,
          ease: 'Elastic.easeOut',
        });
        break;
      case 'splash':
        scene.tweens.add({
          targets: sprite,
          scaleX: { from: this.def.scale * 1.15, to: this.def.scale },
          duration: 400,
          ease: 'Sine.easeOut',
        });
        break;
      case 'spore':
        scene.tweens.add({
          targets: sprite,
          scaleY: { from: this.def.scale * 0.6, to: this.def.scale },
          duration: 500,
          ease: 'Elastic.easeOut',
        });
        break;
      case 'light':
        scene.tweens.add({
          targets: sprite,
          alpha: { from: 0.2, to: 1 },
          duration: 350,
        });
        break;
      case 'startle':
        scene.tweens.add({
          targets: sprite,
          y: sprite.y - 18,
          duration: 160,
          yoyo: true,
          ease: 'Quad.easeOut',
        });
        break;
      case 'humor':
        scene.tweens.add({
          targets: sprite,
          angle: { from: -10, to: 0 },
          duration: 600,
          ease: 'Elastic.easeOut',
        });
        break;
      default:
        break;
    }
  }

  private reset(scene: Phaser.Scene): void {
    if (!this.sprite.active) return;
    this.state = this.def.hidden ? 'hidden' : 'idle';
    this.sprite.setAlpha(this.def.hidden ? 0.14 : 1);
    this.sprite.setAngle(0);
    this.sprite.x = this.baseX;
    this.sprite.y = this.baseY;
    scene.tweens.add({
      targets: this.sprite,
      scale: { from: 0.01, to: this.def.scale },
      duration: 350,
      ease: 'Back.easeOut',
    });
  }

  destroy(): void {
    this.resetTimer?.remove();
    this.sprite.destroy();
    this.glow?.destroy();
    for (const e of this.extras) e.destroy();
  }
}
