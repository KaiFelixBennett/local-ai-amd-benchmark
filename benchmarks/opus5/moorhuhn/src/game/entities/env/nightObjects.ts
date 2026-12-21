/**
 * Mondbruch interactive objects: ghost lights, fireflies, rune stones and the
 * ruined chapel bell.
 */
import Phaser from 'phaser';
import { EnvObject, type ChainRun } from './EnvObject';
import { BellObject } from './moorObjects';
import { texKey } from '../../render/TextureFactory';
import type { Target } from '../Target';

const scratch: Target[] = [];

interface WispChainState {
  run: ChainRun | null;
  pops: number[];
}

export class WispObject extends EnvObject {
  private wisp!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  private hiddenFor = 0;

  build(): void {
    this.hitPriority = 3;
    this.wisp = this.image('wisp', 0, 0, this.x, this.y, 40);
    this.glow = this.ctx.scene.add
      .image(this.x, this.y, texKey.particle('glow'))
      .setScrollFactor(this.sf, 1)
      .setDepth(this.baseDepth + 39)
      .setTint(0x8fffe6)
      .setScale(1.8)
      .setAlpha(0.6)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.parts.push(this.glow);
  }

  private get state(): WispChainState {
    let s = this.ctx.shared.get('wisps') as WispChainState | undefined;
    if (!s) {
      s = { run: null, pops: [] };
      this.ctx.shared.set('wisps', s);
    }
    return s;
  }

  hitTest(lx: number, ly: number): boolean {
    return this.hiddenFor <= 0 && this.inCircle(this.wisp.x, this.wisp.y, 36, lx, ly);
  }

  onShot(): boolean {
    if (this.hiddenFor > 0) return false;
    this.hiddenFor = 18;
    this.wisp.setVisible(false);
    this.glow.setVisible(false);
    this.sfx('wispPop');
    this.ctx.effects.burst('glow', this.wisp.x, this.wisp.y, 16, 0x8fffe6);
    this.ctx.effects.burst('sparks', this.wisp.x, this.wisp.y, 8, 0xc8fff4);
    this.ctx.award(35, this.wisp.x, this.wisp.y - 40);

    const s = this.state;
    const now = this.ctx.roundTime();
    s.pops = s.pops.filter((t) => now - t < 5);
    if (s.pops.length === 0 || !s.run || s.run.finished) s.run = this.ctx.startChain('wispChain');
    s.pops.push(now);
    this.ctx.advanceChain(s.run, this.wisp.x, this.wisp.y - 80);
    if (s.pops.length >= 3) {
      const run = s.run;
      s.pops.length = 0;
      s.run = null;
      if (this.ctx.startEvent('timeRift')) this.ctx.advanceChain(run, this.wisp.x, this.wisp.y - 140);
    }
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.hiddenFor > 0) {
      this.hiddenFor -= dt;
      if (this.hiddenFor <= 0) {
        this.wisp.setVisible(true).setAlpha(0);
        this.glow.setVisible(true);
        this.ctx.scene.tweens.add({ targets: this.wisp, alpha: 1, duration: 800 });
      }
      return;
    }
    const x = this.x + Math.sin(this.time * 0.6 + this.x) * 60;
    const y = this.y + Math.sin(this.time * 1.1 + this.y) * 30;
    this.wisp.setPosition(x, y);
    this.glow.setPosition(x, y).setAlpha(0.45 + Math.sin(this.time * 5) * 0.15);
    this.setFrame(this.wisp, 'wisp', 0, Math.floor(this.time * 8) % 4);
  }
}

export class FirefliesObject extends EnvObject {
  private emitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  private recharge = 0;

  build(): void {
    this.hitPriority = 40;
    const z = this.placement.zone ?? { w: 200, h: 150 };
    this.emitter = this.ctx.scene.add.particles(this.x, this.y, texKey.particle('glow'), {
      x: { min: -z.w / 2, max: z.w / 2 },
      y: { min: -z.h / 2, max: z.h / 2 },
      lifespan: { min: 1200, max: 2400 },
      speed: { min: 5, max: 30 },
      scale: { start: 0.22, end: 0.04 },
      alpha: { start: 1, end: 0 },
      tint: [0xe6ff7a, 0xb8ffb0],
      blendMode: Phaser.BlendModes.ADD,
      frequency: 90,
    });
    this.emitter.setDepth(this.baseDepth + 38);
    this.parts.push(this.emitter);
  }

  hitTest(lx: number, ly: number): boolean {
    const z = this.placement.zone ?? { w: 200, h: 150 };
    return this.recharge <= 0 && Math.abs(lx - this.x) < z.w / 2 && Math.abs(ly - this.y) < z.h / 2;
  }

  private flare(): void {
    this.recharge = 12;
    this.emitter.emitting = false;
    this.sfx('fireflyBurst');
    this.ctx.effects.burst('glow', this.x, this.y, 36, 0xe6ff7a);
    this.ctx.effects.shockwave(this.x, this.y, 0xe6ff7a, 1.5);
    for (const t of this.ctx.targets.inRadius(this.x, this.y, 300, scratch)) {
      t.reveal(4);
      t.applySlow(0.5, 3);
    }
  }

  onShot(): boolean {
    if (this.recharge > 0) return false;
    this.flare();
    this.ctx.award(40, this.x, this.y - 60);
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    this.flare();
    this.ctx.advanceChain(run, this.x, this.y - 80);
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.recharge > 0) {
      this.recharge -= dt;
      if (this.recharge <= 0) this.emitter.emitting = true;
    }
  }
}

interface RuneState {
  run: ChainRun | null;
  done: boolean;
}

export class RunestoneObject extends EnvObject {
  private stone!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  lit = 0;

  build(): void {
    this.stone = this.image('runestone', 0, this.placement.variant ?? 0);
    this.glow = this.ctx.scene.add
      .image(this.x, this.y - 110 * this.scale, texKey.particle('glow'))
      .setScrollFactor(this.sf, 1)
      .setDepth(this.baseDepth + 1)
      .setTint(0x7fe3ff)
      .setScale(3)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.parts.push(this.glow);
  }

  private get state(): RuneState {
    let s = this.ctx.shared.get('runes') as RuneState | undefined;
    if (!s) {
      s = { run: null, done: false };
      this.ctx.shared.set('runes', s);
    }
    return s;
  }

  hitTest(lx: number, ly: number): boolean {
    return this.inBounds(this.stone, lx, ly, -8);
  }

  onShot(): boolean {
    const s = this.state;
    if (this.lit > 0 || s.done) {
      this.sfx('clank', { pitch: 0.5, volume: 0.4 });
      return true;
    }
    this.lit = 30;
    this.setFrame(this.stone, 'runestone', 1, this.placement.variant ?? 0);
    this.glow.setAlpha(0.8);
    const runes = this.ctx.map.objects.filter((o) => o.kind === 'runestone').map((o) => this.ctx.byId(o.id));
    const litCount = runes.filter((r) => r instanceof RunestoneObject && r.lit > 0).length;
    this.sfx('runeGlow', { pitch: 0.8 + litCount * 0.12 });
    this.ctx.effects.burst('sparks', this.x, this.y - 110, 10, 0x7fe3ff);
    this.ctx.award(30, this.x, this.y - 200);
    if (!s.run || s.run.finished) s.run = this.ctx.startChain('eclipseChain');
    this.ctx.advanceChain(s.run, this.x, this.y - 240);
    if (litCount >= runes.length) {
      s.done = true;
      const run = s.run;
      this.ctx.schedule(600, () => {
        if (this.ctx.startEvent('eclipse')) {
          this.ctx.advanceChain(run, this.x, this.y - 300);
          this.ctx.schedule(3200, () => {
            if (this.ctx.startEvent('miniBoss', 'mondmaske'))
              this.ctx.advanceChain(run, this.x, this.y - 340);
            if (run) this.ctx.secret(run.def.id, this.x, this.y - 380);
          });
        }
      });
    }
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.lit > 0 && !this.state.done) {
      this.lit -= dt;
      this.glow.setAlpha(0.6 + Math.sin(this.time * 4) * 0.15);
      if (this.lit <= 0) {
        this.setFrame(this.stone, 'runestone', 0, this.placement.variant ?? 0);
        this.glow.setAlpha(0);
      }
    } else if (this.state.done) {
      this.glow.setAlpha(0.7 + Math.sin(this.time * 3 + this.x) * 0.2);
    }
  }
}

export class ChapelBellObject extends BellObject {
  protected override artKind: 'bellPost' | 'chapelArch' = 'chapelArch';

  override onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 20;
    this.ring(0.75);
    this.ctx.award(25, this.bell.x, this.bell.y);
    const run = this.ctx.startChain('chapelChain');
    this.ctx.advanceChain(run, this.bell.x, this.bell.y - 60);
    const tree = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    if (tree) this.ctx.schedule(800, () => tree.onTrigger(run));
    return true;
  }

  override onTrigger(): void {
    this.ring(0.75);
  }
}
