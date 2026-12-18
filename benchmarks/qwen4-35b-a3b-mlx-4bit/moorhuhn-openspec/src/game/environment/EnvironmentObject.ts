import Phaser from 'phaser';
import type { EnvironmentDefinition } from '../../core/environment/environment-definitions';
import {
  environmentSpinKey,
  environmentTextureKey,
  hasSpinPart,
} from './environment-textures';

/** Vertical offset of the rotating part (blades/arrow) inside the container. */
function spinOffsetY(id: EnvironmentDefinition['id']): number {
  if (id === 'windmill') return -22;
  if (id === 'weathervane') return -30;
  return 0;
}

/**
 * One shootable environment prop: procedural texture, idle animation and a
 * humor reaction tween on hit.
 */
export class EnvironmentObject {
  readonly definition: EnvironmentDefinition;
  readonly container: Phaser.GameObjects.Container;

  private readonly scene: Phaser.Scene;
  private readonly base: Phaser.GameObjects.Image;
  private readonly spin: Phaser.GameObjects.Image | null;

  constructor(scene: Phaser.Scene, definition: EnvironmentDefinition, x: number, y: number) {
    this.scene = scene;
    this.definition = definition;
    this.base = scene.add.image(0, 0, environmentTextureKey(definition.id));
    this.spin = hasSpinPart(definition.id)
      ? scene.add.image(0, spinOffsetY(definition.id), environmentSpinKey(definition.id))
      : null;
    this.container = scene.add
      .container(x, y, this.spin ? [this.base, this.spin] : [this.base])
      .setDepth(40);
    this.startIdle();
  }

  get hitRadius(): number {
    return this.definition.hitRadius;
  }

  get x(): number {
    return this.container.x;
  }

  get y(): number {
    return this.container.y;
  }

  /** Plays the flash + humor reaction; returns to idle afterwards. */
  hit(): void {
    const scene = this.scene;
    scene.tweens.killTweensOf([this.base, ...(this.spin ? [this.spin] : [])]);
    const flash = scene.add
      .circle(this.container.x, this.container.y, this.definition.hitRadius, 0xfff3b0, 0.5)
      .setDepth(150);
    scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 1.4,
      duration: 260,
      onComplete: () => flash.destroy(),
    });

    const done = (): void => this.startIdle();
    switch (this.definition.humor) {
      case 'spin': {
        const target = this.spin ?? this.base;
        scene.tweens.add({ targets: target, angle: `+=720`, duration: 700, ease: 'Quad.easeOut', onComplete: done });
        break;
      }
      case 'flicker':
        scene.tweens.add({
          targets: this.base,
          alpha: 0.2,
          duration: 110,
          yoyo: true,
          repeat: 3,
          onComplete: done,
        });
        break;
      case 'rattle':
        scene.tweens.add({
          targets: this.base,
          x: 5,
          duration: 60,
          yoyo: true,
          repeat: 5,
          onComplete: () => {
            this.base.x = 0;
            done();
          },
        });
        break;
      case 'ding':
        scene.tweens.add({
          targets: [this.base, ...(this.spin ? [this.spin] : [])],
          scale: 1.18,
          duration: 140,
          yoyo: true,
          onComplete: done,
        });
        break;
      case 'collapse':
        scene.tweens.add({
          targets: this.base,
          angle: 80,
          y: 14,
          duration: 450,
          ease: 'Quad.easeIn',
          onComplete: done,
        });
        break;
      case 'spore-pop':
        scene.tweens.add({
          targets: this.base,
          scale: 1.25,
          alpha: 0.6,
          duration: 200,
          yoyo: true,
          onComplete: done,
        });
        break;
      case 'splash':
        scene.tweens.add({
          targets: this.base,
          scaleY: 0.6,
          scaleX: 1.15,
          duration: 180,
          yoyo: true,
          onComplete: done,
        });
        break;
      case 'drop':
        scene.tweens.add({
          targets: this.base,
          y: 90,
          angle: 24,
          alpha: 0.5,
          duration: 480,
          ease: 'Quad.easeIn',
          // The bucket stays down; no idle restart.
        });
        break;
      case 'shatter':
        scene.tweens.add({
          targets: this.base,
          scale: 1.3,
          alpha: 0.25,
          duration: 260,
          // Broken bottle stays broken; no idle restart.
        });
        break;
    }
  }

  destroy(): void {
    this.scene.tweens.killTweensOf([this.base, ...(this.spin ? [this.spin] : [])]);
    this.container.destroy();
  }

  private startIdle(): void {
    const scene = this.scene;
    if (this.spin) {
      scene.tweens.add({
        targets: this.spin,
        angle: 360,
        duration: this.definition.id === 'windmill' ? 5000 : 8000,
        repeat: -1,
      });
      return;
    }
    switch (this.definition.id) {
      case 'lantern':
        scene.tweens.add({
          targets: this.base,
          alpha: 0.75,
          duration: 900,
          yoyo: true,
          repeat: -1,
        });
        break;
      case 'water':
        scene.tweens.add({
          targets: this.base,
          scaleX: 1.06,
          duration: 1200,
          yoyo: true,
          repeat: -1,
        });
        break;
      default:
        scene.tweens.add({
          targets: this.base,
          y: -3,
          duration: 1400,
          yoyo: true,
          repeat: -1,
        });
        break;
    }
  }
}