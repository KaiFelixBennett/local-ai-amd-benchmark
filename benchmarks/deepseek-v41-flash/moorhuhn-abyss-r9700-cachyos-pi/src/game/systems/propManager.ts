import type Phaser from 'phaser';
import type { MapSpec } from '../../core/config';
import { propsForMap, type PropDef } from '../data/props';
import { chainsForMap, type ChainDef, type ChainStep } from '../data/chains';
import type { FxSystem } from './fx';
import type { AudioManager } from '../audio/AudioManager';

export interface PropCallbacks {
  onPoints: (points: number, x: number, y: number, label?: string) => void;
  onSpawn: (kind: string, count: number, origin?: { x: number; y: number }) => void;
  onEvent: (eventId: string) => void;
  onChain: (chain: ChainDef) => void;
  onFlash: () => void;
  onShake: (strength: number) => void;
}

export interface PropRuntime {
  def: PropDef;
  sprite: Phaser.GameObjects.Image;
  blades?: Phaser.GameObjects.Image;
  found: boolean;
  cooldown: number;
  chainTriggered: boolean;
}

const DESIGN_WIDTH = 1920;
const DESIGN_HEIGHT = 1080;

export class PropManager {
  private scene: Phaser.Scene;
  private fx: FxSystem;
  private audio: AudioManager;
  private callbacks: PropCallbacks;
  private map: MapSpec;
  private props: PropRuntime[] = [];
  private chains: ChainDef[] = [];
  private foundHidden = new Set<string>();
  private chainCount = 0;

  constructor(
    scene: Phaser.Scene,
    fx: FxSystem,
    audio: AudioManager,
    callbacks: PropCallbacks,
    map: MapSpec,
  ) {
    this.scene = scene;
    this.fx = fx;
    this.audio = audio;
    this.callbacks = callbacks;
    this.map = map;
    this.chains = chainsForMap(map.id);
    this.build();
  }

  private build(): void {
    this.clear();
    for (const def of propsForMap(this.map.id)) {
      const texture = `prop-${def.kind}`;
      if (!this.scene.textures.exists(texture)) continue;
      const x = def.x * DESIGN_WIDTH;
      const y = def.y * DESIGN_HEIGHT;
      const sprite = this.scene.add.image(x, y, texture).setOrigin(0.5, 1);
      const natural = this.scene.textures.get(texture).getSourceImage() as { width: number; height: number };
      sprite.setDisplaySize(natural.width * def.scale, natural.height * def.scale);
      sprite.setDepth(10 + def.depth * 40);
      if (def.hidden) sprite.setAlpha(0.22);
      sprite.setData('propId', def.id);
      const runtime: PropRuntime = { def, sprite, found: false, cooldown: 0, chainTriggered: false };
      if (def.kind === 'windmill' && this.scene.textures.exists('prop-windmill-blades')) {
        const blades = this.scene.add.image(x - natural.width * def.scale * 0.0, y - natural.height * def.scale * 0.0, 'prop-windmill-blades');
        blades.setOrigin(0.5, 0.5);
        blades.setDisplaySize(natural.width * def.scale * 0.72, natural.width * def.scale * 0.72);
        blades.setPosition(x, y - natural.height * def.scale * 0.795);
        blades.setDepth(sprite.depth + 1);
        blades.setAlpha(0.95);
        this.scene.tweens.add({
          targets: blades,
          rotation: Math.PI * 2,
          duration: 14000,
          repeat: -1,
          ease: 'Linear',
        });
        runtime.blades = blades;
      }
      this.props.push(runtime);
    }
  }

  get hiddenTotal(): number {
    return propsForMap(this.map.id).filter((entry) => entry.hidden).length;
  }

  get hiddenFound(): number {
    return this.foundHidden.size;
  }

  get chainMax(): number {
    return this.chainCount;
  }

  get allHiddenFound(): boolean {
    return this.hiddenFound >= this.hiddenTotal;
  }

  update(dt: number): void {
    for (const runtime of this.props) {
      if (runtime.cooldown > 0) runtime.cooldown = Math.max(0, runtime.cooldown - dt);
      if (runtime.def.hidden && !runtime.found) {
        const glint = 0.18 + Math.max(0, Math.sin(this.scene.time.now / 900 + runtime.sprite.x)) * 0.12;
        runtime.sprite.setAlpha(glint);
      }
    }
  }

  hitTest(x: number, y: number): PropRuntime | null {
    let best: PropRuntime | null = null;
    for (const runtime of this.props) {
      if (runtime.cooldown > 0) continue;
      const bounds = runtime.sprite.getBounds();
      const padding = 16;
      if (x >= bounds.x - padding && x <= bounds.right + padding && y >= bounds.y - padding && y <= bounds.bottom + padding) {
        if (!best || runtime.sprite.depth > best.sprite.depth) best = runtime;
      }
    }
    return best;
  }

  /** Returns true when the prop absorbed the shot. */
  hit(x: number, y: number): boolean {
    const runtime = this.hitTest(x, y);
    if (!runtime) {
      // water splash anywhere in the lower band
      if (y > DESIGN_HEIGHT * 0.8) {
        this.fx.splash(x, y);
        this.audio.play('splash', { gain: 0.4 });
        this.callbacks.onPoints(35, x, y);
        return true;
      }
      return false;
    }
    runtime.cooldown = 3.5;
    const wasHidden = runtime.def.hidden && !runtime.found;
    if (wasHidden) {
      runtime.found = true;
      runtime.sprite.setAlpha(1);
      this.foundHidden.add(runtime.def.id);
      this.fx.confetti(runtime.sprite.x, runtime.sprite.y, 18);
      this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 80, `GEHEIM! +${runtime.def.points}`, '#ffe9a0', 34);
    } else {
      }
    this.callbacks.onPoints(runtime.def.points * (wasHidden ? 2 : 1), runtime.sprite.x, runtime.sprite.y, wasHidden ? 'hidden' : undefined);
    this.react(runtime);
    if (runtime.def.chain && !runtime.chainTriggered) {
      runtime.chainTriggered = true;
      const chain = this.chains.find((entry) => entry.trigger === runtime.def.id || entry.id === runtime.def.chain);
      if (chain) this.runChain(chain, runtime.sprite.x, runtime.sprite.y);
    }
    return true;
  }

  private react(runtime: PropRuntime): void {
    const sprite = runtime.sprite;
    const x = sprite.x;
    const y = sprite.y;
    switch (runtime.def.kind) {
      case 'windmill':
        this.audio.play('chain', { gain: 0.6 });
        if (runtime.blades) {
          this.scene.tweens.add({
            targets: runtime.blades,
            rotation: runtime.blades.rotation + Math.PI * 6,
            duration: 1200,
            ease: 'Cubic.Out',
            onComplete: () => {
              runtime.blades?.setRotation(runtime.blades.rotation);
            },
          });
        }
        this.fx.leaves(x, y - 120, 8);
        break;
      case 'lantern':
        this.audio.play('click', { gain: 0.5 });
        this.scene.tweens.add({ targets: sprite, rotation: 0.25, duration: 120, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
        this.fx.spark(x, y - 100, 8, 0xffe9a0);
        break;
      case 'cans':
        this.audio.play('hitArmor', { gain: 0.4, pitch: 1.6 });
        this.scene.tweens.add({ targets: sprite, angle: -12, x: x + 24, duration: 160, yoyo: true, ease: 'Bounce.Out' });
        this.fx.spark(x, y - 40, 10, 0xc8d8e0);
        break;
      case 'sign':
        this.audio.play('chain', { gain: 0.5 });
        this.scene.tweens.add({ targets: sprite, angle: 0.12, duration: 140, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
        this.fx.dust(x, y - 40);
        break;
      case 'bell':
        this.audio.play('bell', { gain: 0.5 });
        this.scene.tweens.add({ targets: sprite, angle: 0.18, duration: 220, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
        this.fx.ring(x, y - 60, 0xffe9a0, 0.8);
        break;
      case 'scarecrow':
        this.audio.play('chain', { gain: 0.5 });
        this.scene.tweens.add({ targets: sprite, angle: 0.18, duration: 200, yoyo: true, repeat: 1, ease: 'Bounce.Out' });
        this.fx.feathers(x, y - 120, 6);
        break;
      case 'pumpkin':
        this.audio.play('hit', { gain: 0.6, pitch: 0.7 });
        this.scene.tweens.add({ targets: sprite, scaleY: sprite.scaleY * 0.55, duration: 120, yoyo: true, ease: 'Bounce.Out' });
        this.fx.confetti(x, y - 40, 10);
        break;
      case 'mushroom':
        this.audio.play('whoosh', { gain: 0.4, pitch: 1.5 });
        this.fx.chalk(x, y - 40);
        this.fx.smoke(x, y - 60, 5);
        break;
      case 'bucket':
        this.audio.play('hitArmor', { gain: 0.5, pitch: 1.2 });
        this.scene.tweens.add({ targets: sprite, y: y + 90, duration: 260, yoyo: true, ease: 'Bounce.Out' });
        this.fx.dust(x, y);
        break;
      case 'wagon':
        this.audio.play('chain', { gain: 0.5 });
        this.scene.tweens.add({ targets: sprite, x: x + 30, duration: 180, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
        this.fx.dust(x, y);
        break;
      case 'bottle':
        this.audio.play('splash', { gain: 0.4, pitch: 1.4 });
        this.fx.spark(x, y - 60, 14, 0xa8e0c0);
        sprite.setVisible(false);
        this.scene.time.delayedCall(6000, () => sprite.setVisible(true));
        break;
      case 'vane':
        this.audio.play('whoosh', { gain: 0.4, pitch: 1.2 });
        this.scene.tweens.add({ targets: sprite, angle: 0.4, duration: 160, yoyo: true, repeat: 1, ease: 'Sine.InOut' });
        break;
      case 'hollow':
        this.audio.play('click', { gain: 0.4, pitch: 1.7 });
        this.fx.feathers(x, y - 80, 8);
        this.fx.floatText(x, y - 140, 'HUU-HUU!', '#f0d890', 24);
        break;
      case 'reeds':
        this.audio.play('whoosh', { gain: 0.5, pitch: 0.8 });
        this.fx.leaves(x, y - 60, 12);
        this.scene.tweens.add({ targets: sprite, angle: 0.06, duration: 180, yoyo: true, repeat: 2, ease: 'Sine.InOut' });
        break;
      case 'ghostlight':
        this.audio.play('rare', { gain: 0.3 });
        this.scene.tweens.add({ targets: sprite, scale: sprite.scale * 1.3, alpha: 1, duration: 180, yoyo: true, ease: 'Sine.Out' });
        this.fx.spark(x, y - 60, 14, 0xb58cff);
        break;
      case 'frog':
        this.audio.play('click', { gain: 0.4, pitch: 1.9 });
        this.scene.tweens.add({ targets: sprite, y: y - 40, duration: 220, yoyo: true, ease: 'Bounce.Out' });
        this.fx.splash(x, y);
        break;
      case 'balloon':
        this.audio.play('balloon', { gain: 0.5 });
        this.fx.confetti(x, y - 40, 16);
        sprite.setVisible(false);
        break;
      default:
        break;
    }
    this.fx.spark(x, y - 20, 6, 0xffe9a0);
  }

  private runChain(chain: ChainDef, x: number, y: number): void {
    this.chainCount += 1;
    this.callbacks.onChain(chain);
    for (const step of chain.steps) {
      this.scene.time.delayedCall(step.at, () => this.applyStep(step, chain, x, y));
    }
  }

  private applyStep(step: ChainStep, chain: ChainDef, x: number, y: number): void {
    switch (step.action) {
      case 'sound':
        if (step.sound) this.audio.play(step.sound, { gain: 0.6 });
        break;
      case 'fx':
        this.applyEffect(step.effect, x, y);
        break;
      case 'spawn':
        if (step.spawn) this.callbacks.onSpawn(step.spawn.kind, step.spawn.count, { x, y });
        break;
      case 'event':
        if (step.event) this.callbacks.onEvent(step.event);
        break;
      case 'bonus':
        if (step.bonus?.points) {
          this.callbacks.onPoints(step.bonus.points, x, y - 40, 'chain');
          this.fx.floatText(x, y - 100, `KETTE +${step.bonus.points}`, '#ffe9a0', 32);
        }
        break;
      case 'text':
        this.fx.floatText(x, y - 130, 'KETTENREAKTION!', '#ffd86a', 34);
        break;
      case 'flash':
        this.callbacks.onFlash();
        break;
      case 'shake':
        this.callbacks.onShake(0.8);
        break;
      default:
        break;
    }
    if (step.bonus?.multiplier) this.callbacks.onEvent('goldenswarm');
    void chain;
  }

  private applyEffect(effect: string | undefined, x: number, y: number): void {
    switch (effect) {
      case 'ropeSnap':
        this.fx.spark(x, y - 140, 12, 0xd8c8a0);
        break;
      case 'bucketFall':
        this.fx.dust(x, y + 40);
        break;
      case 'bellRing':
        this.fx.ring(x, y - 40, 0xffe9a0, 1);
        break;
      case 'hatFly':
        this.fx.feathers(x, y - 160, 10);
        break;
      case 'pumpkinPop':
        this.fx.confetti(x, y - 40, 22);
        break;
      case 'frogJump':
        this.fx.splash(x, y);
        break;
      case 'lanternSwing':
        this.fx.spark(x, y - 100, 10, 0xffe9a0);
        break;
      case 'spores':
        this.fx.chalk(x, y - 50);
        break;
      case 'wheelRoll':
        this.fx.dust(x, y);
        break;
      case 'bottleDrop':
        this.fx.spark(x, y - 80, 8, 0xa8e0c0);
        break;
      case 'shatter':
        this.fx.spark(x, y - 60, 18, 0xc8e8d0);
        break;
      case 'signBreak':
        this.fx.leaves(x, y - 40, 12);
        break;
      case 'windmillSpin':
        this.fx.leaves(x, y - 120, 16);
        break;
      case 'ghostPulse':
        this.fx.ring(x, y - 60, 0xb58cff, 1.4);
        this.fx.spark(x, y - 60, 20, 0xb58cff);
        break;
      default:
        this.fx.spark(x, y, 10);
        break;
    }
  }

  clear(): void {
    for (const runtime of this.props) {
      runtime.sprite.destroy();
      runtime.blades?.destroy();
    }
    this.props = [];
    this.foundHidden.clear();
    this.chainCount = 0;
  }

  destroy(): void {
    this.clear();
    this.chains = [];
  }
}
