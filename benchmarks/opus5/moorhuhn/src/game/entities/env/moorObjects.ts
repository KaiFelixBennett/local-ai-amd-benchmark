/**
 * Nebelmoor interactive objects (also reused on other maps where it fits).
 */
import Phaser from 'phaser';
import { EnvObject, type ChainRun } from './EnvObject';
import { texKey } from '../../render/TextureFactory';
import type { Target } from '../Target';

const scratch: Target[] = [];

export class WindmillObject extends EnvObject {
  private tower!: Phaser.GameObjects.Image;
  private blades!: Phaser.GameObjects.Image;
  private spin = 0.6;

  build(): void {
    this.tower = this.image('windmill');
    const hub = this.anchor('windmill', 'hub');
    this.blades = this.image('windmillBlades', 0, 0, hub.x, hub.y, 1);
  }

  hitTest(lx: number, ly: number): boolean {
    return (
      this.inCircle(this.blades.x, this.blades.y, 150 * this.scale, lx, ly) ||
      this.inBounds(this.tower, lx, ly)
    );
  }

  onShot(): boolean {
    if (this.cooldown > 0) {
      this.spin += 2;
      return true;
    }
    this.cooldown = 3;
    this.spin = 11;
    this.sfx('windmillSpin');
    this.ctx.effects.burst('woodChips', this.worldX(this.blades.x), this.blades.y, 6);
    const dir = Math.random() < 0.5 ? -1 : 1;
    this.ctx.world.addGust(dir * 300, 2.8);
    this.ctx.targets.pushAll(dir * 400);
    this.ctx.award(30, this.worldX(this.blades.x), this.blades.y);
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    const base = 0.5 + Math.abs(this.ctx.world.wind) / 180;
    this.spin += (base - this.spin) * Math.min(1, dt * 0.8);
    this.blades.rotation += this.spin * dt;
  }
}

export class LanternObject extends EnvObject {
  private lamp!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  lit = false;

  build(): void {
    this.lamp = this.image('lantern', 0, this.placement.variant ?? 0);
    const flame = this.anchor('lantern', 'flame');
    this.glow = this.ctx.scene.add
      .image(flame.x, flame.y, texKey.particle('glow'))
      .setScrollFactor(this.sf, 1)
      .setDepth(this.baseDepth + 1)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setTint(this.placement.variant === 2 ? 0x9dffcf : 0xffc46b)
      .setScale(2.4)
      .setAlpha(0);
    this.parts.push(this.glow);
  }

  hitTest(lx: number, ly: number): boolean {
    return this.inBounds(this.lamp, lx, ly, 6) && ly < this.y - 50 * this.scale;
  }

  light(silent = false): boolean {
    if (this.lit) return false;
    this.lit = true;
    this.setFrame(this.lamp, 'lantern', 1, this.placement.variant ?? 0);
    this.glow.setAlpha(0.9);
    this.punch(this.lamp, 0.15);
    if (!silent) this.sfx('lanternOn');
    this.ctx.effects.burst('sparks', this.glow.x, this.glow.y, 8, 0xffd27a);
    return true;
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 0.4;
    if (!this.light()) {
      this.sfx('clank', { pitch: 1.6, volume: 0.5 });
      this.wobble(this.lamp, 5, 80, 1);
      return true;
    }
    this.ctx.award(50, this.glow.x, this.glow.y);
    const group = this.ctx.map.objects.filter((o) => o.kind === 'lantern').map((o) => this.ctx.byId(o.id));
    if (group.every((o) => o instanceof LanternObject && o.lit)) {
      this.ctx.addMultiplier(1.5, 10, this.glow.x, this.glow.y - 80);
    }
    return true;
  }

  override onTrigger(): void {
    this.light();
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.lit)
      this.glow.setAlpha(0.75 + Math.sin(this.time * 9 + this.x) * 0.08 + Math.sin(this.time * 23) * 0.05);
  }
}

interface Can {
  img: Phaser.GameObjects.Image;
  down: boolean;
  vx: number;
  vy: number;
  spin: number;
  flying: boolean;
}

export class CanFenceObject extends EnvObject {
  private fence!: Phaser.GameObjects.Image;
  private readonly cans: Can[] = [];
  private broken = false;

  build(): void {
    this.fence = this.image('fence');
    const left = this.anchor('fence', 'railLeft');
    const right = this.anchor('fence', 'railRight');
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const img = this.image(
        'can',
        0,
        i % 3,
        left.x + (right.x - left.x) * t,
        left.y + (right.y - left.y) * t,
        1,
      );
      this.cans.push({ img, down: false, vx: 0, vy: 0, spin: 0, flying: false });
    }
  }

  hitTest(lx: number, ly: number): boolean {
    return this.cans.some((c) => !c.down && this.inBounds(c.img, lx, ly, 8));
  }

  private launch(can: Can, towards?: number): void {
    can.down = true;
    can.flying = true;
    const dir = towards !== undefined ? Math.sign(towards - can.img.x) || 1 : Math.random() < 0.5 ? -1 : 1;
    can.vx = towards !== undefined ? (towards - can.img.x) / 1.1 : dir * (180 + Math.random() * 260);
    can.vy = -700 - Math.random() * 250;
    can.spin = dir * (8 + Math.random() * 8);
    can.img.setDepth(this.baseDepth + 20);
  }

  onShot(lx: number, ly: number): boolean {
    const can = this.cans.find((c) => !c.down && this.inBounds(c.img, lx, ly, 8));
    if (!can) return false;
    this.launch(can);
    const downCount = this.cans.filter((c) => c.down).length;
    this.sfx('clank', { pitch: 0.9 + downCount * 0.08 });
    this.ctx.effects.burst('sparks', can.img.x, can.img.y - 20, 5, 0xffe0a0);
    this.ctx.award(20, can.img.x, can.img.y - 30);
    if (downCount === this.cans.length && !this.broken) {
      this.ctx.award(300, this.fence.x, this.fence.y - 160);
      this.ctx.audio.play('comboMilestone');
    }
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    if (this.broken) return;
    this.broken = true;
    this.setFrame(this.fence, 'fence', 1);
    this.sfx('crash');
    this.ctx.effects.burst('woodChips', this.fence.x, this.fence.y - 60, 18);
    this.ctx.effects.shake(0.006, 220);
    this.ctx.advanceChain(run, this.fence.x, this.fence.y - 120);
    const pond = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    let first = true;
    for (const can of this.cans) {
      if (can.down) continue;
      this.launch(can, first && pond ? pond.x : undefined);
      first = false;
    }
    this.ctx.schedule(250, () => {
      this.sfx('clank', { pitch: 1.2 });
      this.ctx.advanceChain(run, this.fence.x, this.fence.y - 180);
    });
    if (pond) this.ctx.schedule(1150, () => pond.onTrigger(run));
  }

  override update(dt: number): void {
    super.update(dt);
    for (const can of this.cans) {
      if (!can.flying) continue;
      can.vy += 1500 * dt;
      can.img.x += can.vx * dt;
      can.img.y += can.vy * dt;
      can.img.rotation += can.spin * dt;
      // Flying cans can knock birds out of the sky – a genuine trickshot.
      if (this.ctx.scoring()) {
        for (const t of this.ctx.targets.inRadius(can.img.x, can.img.y - 20, 24, scratch))
          this.ctx.trickshot(t);
      }
      if (can.img.y > 1250) {
        can.flying = false;
        can.img.setVisible(false);
      }
    }
  }
}

export class SignObject extends EnvObject {
  private sign!: Phaser.GameObjects.Image;
  private hits = 0;

  build(): void {
    this.sign = this.image('sign');
  }

  hitTest(lx: number, ly: number): boolean {
    return this.hits < 2 && this.inBounds(this.sign, lx, ly);
  }

  onShot(): boolean {
    this.hits++;
    if (this.hits === 1) {
      this.setFrame(this.sign, 'sign', 1);
      this.sfx('woodCrack');
      this.wobble(this.sign, 6, 90, 2);
      this.ctx.effects.burst('woodChips', this.sign.x, this.sign.y - 140 * this.scale, 8);
      this.ctx.award(15, this.sign.x, this.sign.y - 160);
      return true;
    }
    const run = this.ctx.startChain('reedChain');
    const reeds = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    const dir = reeds && reeds.x < this.x ? -1 : 1;
    this.sfx('woodCrack', { pitch: 0.8 });
    this.ctx.scene.tweens.add({
      targets: this.sign,
      angle: 88 * dir,
      duration: 520,
      ease: 'Bounce.Out',
      onComplete: () => {
        this.sfx('woodFall');
        this.ctx.effects.burst('dust', this.sign.x + dir * 120, this.sign.y - 10, 14, 0xc9b28a);
        this.ctx.effects.shake(0.004, 160);
        this.ctx.advanceChain(run, this.sign.x, this.sign.y - 100);
        if (reeds) this.ctx.schedule(250, () => reeds.onTrigger(run));
      },
    });
    this.ctx.award(40, this.sign.x, this.sign.y - 160);
    return true;
  }
}

export class RopeBucketObject extends EnvObject {
  private rope!: Phaser.GameObjects.Image;
  private bucket!: Phaser.GameObjects.Image;
  private snapped = false;
  private falling = false;
  private swing = 0;

  build(): void {
    this.hitPriority = 5;
    this.rope = this.image('rope', 0, 0, this.x, this.y, 2);
    this.bucket = this.image('bucket', 0, 0, this.x, this.y + 140 * this.scale, 3);
  }

  hitTest(lx: number, ly: number): boolean {
    if (this.snapped) return false;
    const inRope = Math.abs(lx - this.rope.x) < 22 && ly > this.y - 10 && ly < this.y + 140 * this.scale;
    return inRope || this.inBounds(this.bucket, lx, ly, 4);
  }

  onShot(lx: number, ly: number): boolean {
    if (this.snapped) return false;
    if (this.inBounds(this.bucket, lx, ly, 4) && ly > this.y + 120 * this.scale) {
      this.swing += 0.5;
      this.sfx('clank', { pitch: 0.8 });
      this.ctx.award(10, this.bucket.x, this.bucket.y);
      return true;
    }
    this.snapped = true;
    this.setFrame(this.rope, 'rope', 1);
    this.sfx('ropeSnap');
    this.ctx.effects.burst('straw', this.rope.x, this.y + 40, 8, 0xc8a26a);
    const run = this.ctx.startChain('bellChain');
    this.ctx.advanceChain(run, this.rope.x, this.y);
    const bell = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    const targetY = bell instanceof BellObject ? bell.bellTop - 30 : this.bucket.y + 400;
    this.falling = true;
    this.sfx('bucketFall');
    this.ctx.scene.tweens.add({
      targets: this.bucket,
      y: targetY,
      rotation: 0.4,
      duration: 480,
      ease: 'Quad.In',
      onComplete: () => {
        this.setFrame(this.bucket, 'bucket', 1);
        this.sfx('clank', { pitch: 0.7, volume: 1 });
        this.ctx.effects.burst('droplets', this.bucket.x, this.bucket.y, 12, 0x9fc8d8);
        this.ctx.advanceChain(run, this.bucket.x, this.bucket.y);
        bell?.onTrigger(run);
        this.ctx.scene.tweens.add({
          targets: this.bucket,
          x: this.bucket.x + 90,
          y: this.ctx.world.groundY(this.bucket.x + 90) - 10,
          rotation: 2.2,
          duration: 520,
          ease: 'Bounce.Out',
        });
      },
    });
    this.ctx.award(25, this.rope.x, this.y + 60);
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.snapped) return;
    this.swing *= 1 - dt * 0.8;
    const angle =
      Math.sin(this.time * 1.4) * 0.05 +
      (this.ctx.world.wind / 900) * 0.3 +
      Math.sin(this.time * 3) * this.swing * 0.3;
    this.rope.rotation = angle;
    if (!this.falling) {
      const len = 132 * this.scale;
      this.bucket.x = this.x - Math.sin(angle) * len;
      this.bucket.y = this.y + Math.cos(angle) * len;
      this.bucket.rotation = angle;
    }
  }
}

export class BellObject extends EnvObject {
  protected bell!: Phaser.GameObjects.Image;
  private swingVel = 0;
  protected artKind: 'bellPost' | 'chapelArch' = 'bellPost';

  build(): void {
    this.image(this.artKind, 0, 0);
    const hook = this.anchor(this.artKind, 'hook');
    this.bell = this.image('bellBody', 0, 0, hook.x, hook.y, 1);
  }

  get bellTop(): number {
    return this.bell.y;
  }

  hitTest(lx: number, ly: number): boolean {
    return this.inBounds(this.bell, lx, ly, 10);
  }

  protected ring(pitch = 1): void {
    this.swingVel = 5;
    this.sfx('bell', { pitch });
    const wx = this.worldX(this.bell.x);
    this.ctx.effects.shockwave(wx, this.bell.y + 40, 0xffe2a0, 1.4);
    this.ctx.targets.scareNear(wx, this.bell.y, 3, this.ctx.roundTime());
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 1.5;
    this.ring();
    this.ctx.award(25, this.bell.x, this.bell.y);
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    this.ring(0.95);
    this.ctx.advanceChain(run, this.bell.x, this.bell.y);
    const lanterns = (this.placement.links ?? [])
      .map((id) => this.ctx.byId(id))
      .filter((o): o is EnvObject => !!o);
    lanterns.forEach((l, i) => this.ctx.schedule(350 + i * 320, () => l.onTrigger(run)));
    this.ctx.schedule(350 + lanterns.length * 320 + 250, () => {
      this.ctx.advanceChain(run, this.bell.x, this.bell.y - 120);
      this.ctx.addMultiplier(1.5, 10, this.bell.x, this.bell.y - 160);
      this.ctx.schedule(700, () => {
        this.ctx.advanceChain(run, this.bell.x, this.bell.y - 200);
        this.ctx.spawn(
          { type: 'schwarmvogel', count: 6, interval: 0, delay: 0, variant: 1, formation: true },
          `${this.id}:goldswarm`,
          { x: this.worldX(this.bell.x), y: 260 },
        );
        this.ctx.audio.play('goldSpawn');
      });
    });
  }

  override update(dt: number): void {
    super.update(dt);
    this.swingVel *= 1 - dt * 1.8;
    this.bell.rotation = Math.sin(this.time * 7) * this.swingVel * 0.08;
  }
}

export class ScarecrowObject extends EnvObject {
  private body!: Phaser.GameObjects.Image;
  private hat!: Phaser.GameObjects.Image;
  private hits = 0;
  private resetTimer = 0;

  build(): void {
    this.body = this.image('scarecrow');
    const hatPos = this.anchor('scarecrow', 'hat');
    this.hat = this.image('scarecrowHat', 0, 0, hatPos.x, hatPos.y, 1);
  }

  hitTest(lx: number, ly: number): boolean {
    return (
      this.hits < 3 &&
      (this.inBounds(this.body, lx, ly, -20) || (this.hat.visible && this.inBounds(this.hat, lx, ly)))
    );
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 0.35;
    this.hits++;
    this.sfx('scarecrowRustle');
    const cx = this.body.x;
    const cy = this.body.y - 170 * this.scale;
    this.ctx.effects.burst('straw', cx, cy, 10, 0xe2c26a);
    this.ctx.targets.scareNear(cx, cy, 2.5, this.ctx.roundTime());
    if (this.hits === 1) {
      const dir = Math.random() < 0.5 ? -1 : 1;
      this.ctx.scene.tweens.add({
        targets: this.hat,
        x: this.hat.x + dir * 160,
        y: this.ctx.world.groundY(this.hat.x + dir * 160) - 10,
        angle: dir * 200,
        duration: 700,
        ease: 'Quad.In',
      });
      this.ctx.award(15, cx, cy - 60);
    } else if (this.hits === 2) {
      this.wobble(this.body, 12, 120, 4);
      this.ctx.award(20, cx, cy - 60);
    } else {
      this.setFrame(this.body, 'scarecrow', 1);
      this.punch(this.body, 0.2, 140);
      this.ctx.effects.burst('straw', cx, cy, 24, 0xe2c26a);
      this.ctx.effects.burst('feathers', cx, cy - 40, 10, 0x3a3030);
      this.ctx.spawn(
        { type: 'schwarmvogel', count: 3, interval: 0, delay: 0, formation: true },
        `${this.id}:crows`,
        {
          x: cx,
          y: cy - 60,
        },
      );
      this.ctx.audio.voice('swarm', 'panic');
      this.ctx.award(60, cx, cy - 60);
      this.resetTimer = 25;
    }
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.resetTimer > 0) {
      this.resetTimer -= dt;
      if (this.resetTimer <= 0) {
        this.hits = 0;
        this.setFrame(this.body, 'scarecrow', 0);
        const hatPos = this.anchor('scarecrow', 'hat');
        this.hat.setPosition(hatPos.x, hatPos.y).setAngle(0);
        this.punch(this.body, 0.1);
      }
    }
    this.body.rotation = Math.sin(this.time * 1.3) * 0.015 + this.ctx.world.wind / 12000;
  }
}

export class PumpkinObject extends EnvObject {
  private pumpkin!: Phaser.GameObjects.Image;
  private smashed = false;
  private glow: Phaser.GameObjects.Image | null = null;

  build(): void {
    const variant = this.placement.variant ?? 0;
    this.pumpkin = this.image('pumpkin', 0, variant);
    if (variant === 1) {
      this.glow = this.ctx.scene.add
        .image(this.x, this.y - 45 * this.scale, texKey.particle('glow'))
        .setScrollFactor(this.sf, 1)
        .setDepth(this.baseDepth + 1)
        .setTint(0xffa040)
        .setScale(2.2)
        .setAlpha(0.6)
        .setBlendMode(Phaser.BlendModes.ADD);
      this.parts.push(this.glow);
    }
  }

  hitTest(lx: number, ly: number): boolean {
    return !this.smashed && this.inBounds(this.pumpkin, lx, ly, 4);
  }

  onShot(): boolean {
    if (this.smashed) return false;
    this.smashed = true;
    this.setFrame(this.pumpkin, 'pumpkin', 1, this.placement.variant ?? 0);
    this.glow?.setAlpha(0);
    this.sfx('pumpkinSplat');
    const cy = this.y - 40 * this.scale;
    this.ctx.effects.burst('pumpkin', this.x, cy, 22, this.placement.variant === 1 ? 0xffb347 : 0xf08a24);
    this.ctx.effects.shockwave(this.x, cy, 0xffa040, 0.8);
    if (this.ctx.scoring()) {
      for (const t of this.ctx.targets.inRadius(this.x, cy - 60, 150, scratch)) this.ctx.trickshot(t);
    }
    this.ctx.award(30, this.x, cy - 40);
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.glow && !this.smashed) this.glow.setAlpha(0.5 + Math.sin(this.time * 6 + this.x) * 0.12);
  }
}

export class MushroomObject extends EnvObject {
  private shroom!: Phaser.GameObjects.Image;
  private deflated = false;
  private regrow = 0;
  private cloud = 0;

  build(): void {
    this.shroom = this.image('mushroom', 0, this.placement.variant ?? 0);
  }

  hitTest(lx: number, ly: number): boolean {
    return !this.deflated && this.inBounds(this.shroom, lx, ly, 4);
  }

  onShot(): boolean {
    if (this.deflated) return false;
    this.deflated = true;
    this.regrow = 14;
    this.cloud = 4.5;
    this.setFrame(this.shroom, 'mushroom', 1, this.placement.variant ?? 0);
    this.sfx('sporePuff');
    this.ctx.award(20, this.x, this.y - 90);
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    const glowing = this.placement.variant === 1;
    if (this.cloud > 0) {
      this.cloud -= dt;
      const cx = this.x;
      const cy = this.y - 110;
      this.ctx.effects.trail(
        'spores',
        cx + (Math.random() - 0.5) * 220,
        cy + (Math.random() - 0.5) * 140,
        40,
        dt,
        glowing ? 0x7fffe0 : 0xd8e070,
      );
      for (const t of this.ctx.targets.inRadius(cx, cy - 60, 200, scratch)) {
        t.applySlow(0.45, 1.2);
        if (glowing) t.reveal(1.2);
      }
    }
    if (this.deflated) {
      this.regrow -= dt;
      if (this.regrow <= 0) {
        this.deflated = false;
        this.setFrame(this.shroom, 'mushroom', 0, this.placement.variant ?? 0);
        this.punch(this.shroom, 0.3, 160);
      }
    }
  }
}

export class ReedsObject extends EnvObject {
  private reeds!: Phaser.GameObjects.Image;
  private flattened = false;

  build(): void {
    this.reeds = this.image('reeds', 0, 0, this.x, this.y, -1);
  }

  hitTest(lx: number, ly: number): boolean {
    return !this.flattened && this.inBounds(this.reeds, lx, ly, -20) && ly > this.y - 200 * this.scale;
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 5;
    this.wobble(this.reeds, 5, 90, 2);
    this.ctx.effects.burst('leaves', this.x, this.y - 120, 8, 0x7a9a3a);
    this.ctx.audio.play('scarecrowRustle', { pitch: 1.3, pan: this.pan() });
    this.ctx.award(10, this.x, this.y - 180);
    if (this.ctx.scoring() && Math.random() < 0.4) {
      const type = this.ctx.map.id === 'mondbruch' ? 'nebelfluesterer' : 'schilfhuepfer';
      this.ctx.spawn({ type, count: 1, interval: 0, delay: 0 }, `${this.id}:${this.time.toFixed(2)}`, {
        x: this.x,
        y: this.y - 20,
      });
    }
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    if (this.flattened) return;
    this.flattened = true;
    this.setFrame(this.reeds, 'reeds', 1);
    this.ctx.effects.burst('leaves', this.x, this.y - 80, 20, 0x7a9a3a);
    this.ctx.advanceChain(run, this.x, this.y - 150);
    this.ctx.schedule(300, () => {
      if (this.ctx.startEvent('reedRush')) this.ctx.advanceChain(run, this.x, this.y - 220);
    });
  }

  override update(dt: number): void {
    super.update(dt);
    if (!this.flattened)
      this.reeds.rotation = Math.sin(this.time * 1.2 + this.x) * 0.02 + this.ctx.world.wind / 9000;
  }
}

export class PondObject extends EnvObject {
  private splashes: number[] = [];
  private readonly frogs: Phaser.GameObjects.Image[] = [];

  build(): void {
    this.hitPriority = 50;
    if (this.ctx.map.id === 'nebelmoor') {
      const w = this.placement.zone?.w ?? 400;
      for (let i = 0; i < 4; i++) {
        const fx = this.x - w * 0.36 + (i * w * 0.72) / 3;
        const frog = this.image('frog', 0, 0, fx, this.y - 26, 2).setVisible(false);
        this.frogs.push(frog);
      }
    }
  }

  hitTest(lx: number, ly: number): boolean {
    const z = this.placement.zone ?? { w: 400, h: 80 };
    return Math.abs(lx - this.x) <= z.w / 2 && Math.abs(ly - this.y) <= z.h / 2;
  }

  private splash(x: number, big = false): void {
    this.sfx('splash', { volume: big ? 1 : 0.7, pitch: big ? 0.8 : 1 });
    this.ctx.effects.burst(
      'droplets',
      x,
      this.y - 20,
      big ? 26 : 12,
      this.ctx.map.id === 'mondbruch' ? 0x9fb8ff : 0xb8dce8,
    );
    this.ctx.effects.shockwave(x, this.y - 10, 0xd8f0ff, big ? 1.2 : 0.6);
  }

  onShot(lx: number): boolean {
    this.splash(lx);
    const now = this.time;
    this.splashes = this.splashes.filter((t) => now - t < 4);
    this.splashes.push(now);
    if (this.splashes.length >= 3) {
      this.splashes.length = 0;
      if (this.ctx.map.id === 'nebelmoor') this.ctx.startEvent('frogConcert');
      else if (this.ctx.map.id === 'mondbruch') this.ctx.startEvent('fullMoon');
      else this.ctx.effects.burst('bubbles', lx, this.y - 20, 12);
    }
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    this.splash(this.x, true);
    this.ctx.advanceChain(run, this.x, this.y - 80);
    this.ctx.schedule(700, () => {
      for (const f of this.frogs) {
        f.setVisible(true);
        this.punch(f, 0.4, 160);
      }
      this.ctx.audio.play('frogCroak', { pan: this.pan() });
      this.ctx.advanceChain(run, this.x, this.y - 140);
      this.ctx.startEvent('frogConcert');
      if (run?.def.secret) this.ctx.secret(run.def.id, this.x, this.y - 200);
    });
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.frogs.length === 0) return;
    const concert = this.ctx.eventActive('frogConcert');
    this.frogs.forEach((f, i) => {
      if (concert && !f.visible) {
        f.setVisible(true);
        this.punch(f, 0.4, 160);
      } else if (!concert && f.visible && this.time > 1) {
        f.setVisible(false);
      }
      if (f.visible) {
        const beat = Math.floor(this.time * 2.2 + i * 0.5) % 4;
        f.setFrame(`0_${beat === 0 ? 1 : beat === 2 && i % 2 === 0 ? 2 : 0}`);
        f.y = this.y - 26 - (beat === 2 && i % 2 === 0 ? 16 : 0);
      }
    });
  }
}

export class DeadTreeObject extends EnvObject {
  private tree!: Phaser.GameObjects.Image;
  private used = 0;

  build(): void {
    this.tree = this.image('deadTree', 0, this.placement.variant ?? 0, this.x, this.y, -2);
  }

  private hollow(): { x: number; y: number } {
    return this.anchor('deadTree', 'hollow');
  }

  hitTest(lx: number, ly: number): boolean {
    const h = this.hollow();
    return this.inCircle(h.x, h.y, 44 * this.scale, lx, ly);
  }

  private burst(count: number): void {
    const h = this.hollow();
    const night = this.ctx.map.id === 'mondbruch';
    this.ctx.effects.burst('woodChips', h.x, h.y, 8);
    this.ctx.effects.burst(night ? 'glow' : 'featherSmall', h.x, h.y, 10, night ? 0x8fe3d0 : 0x9b6a3c);
    for (let i = 0; i < count; i++) {
      const gold = !night && Math.random() < 0.3;
      this.ctx.spawn(
        {
          type: night ? 'irrlichteule' : gold ? 'goldschnabel' : 'moorflatterer',
          count: 1,
          interval: 0,
          delay: i * 0.4,
        },
        `${this.id}:hollow:${this.used}:${i}`,
        { x: h.x, y: h.y },
      );
    }
  }

  onShot(): boolean {
    if (this.cooldown > 0) {
      this.sfx('woodCrack', { volume: 0.5, pitch: 1.4 });
      return true;
    }
    this.cooldown = 20;
    this.used++;
    this.sfx('woodCrack');
    this.wobble(this.tree, 1.2, 80, 2);
    if (this.ctx.scoring()) this.burst(1);
    const h = this.hollow();
    this.ctx.award(30, h.x, h.y - 40);
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    this.used++;
    this.burst(2);
    this.ctx.audio.voice('owl', 'call', { pan: this.pan() });
    const h = this.hollow();
    this.ctx.advanceChain(run, h.x, h.y - 60);
    const next = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    if (next) this.ctx.schedule(900, () => next.onTrigger(run));
  }
}

export class CartObject extends EnvObject {
  private cart!: Phaser.GameObjects.Image;
  private wheels: Phaser.GameObjects.Image[] = [];
  private rolled = false;
  private rolling = false;

  build(): void {
    this.cart = this.image('cart');
    for (const name of ['wheelL', 'wheelR']) {
      const p = this.anchor('cart', name);
      this.wheels.push(this.image('cartWheel', 0, 0, p.x, p.y, 1));
    }
  }

  hitTest(lx: number, ly: number): boolean {
    return (
      !this.rolled &&
      (this.inBounds(this.cart, lx, ly, -10) || this.wheels.some((w) => this.inBounds(w, lx, ly)))
    );
  }

  onShot(): boolean {
    if (this.rolled) return false;
    this.rolled = true;
    this.rolling = true;
    const run = this.ctx.startChain('cartChain');
    this.ctx.advanceChain(run, this.x, this.y - 140);
    this.sfx('woodCrack', { pitch: 0.7 });
    this.sfx('cartRoll');
    const fence = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    const endX = fence ? fence.x - 160 : this.x + 300;
    const holder = { x: this.x };
    this.ctx.scene.tweens.add({
      targets: holder,
      x: endX,
      duration: 1300,
      ease: 'Quad.In',
      onUpdate: () => {
        const dx = holder.x - this.cart.x;
        this.cart.x = holder.x;
        this.cart.y = this.ctx.world.groundY(holder.x);
        this.cart.rotation = Math.atan2(
          this.ctx.world.groundY(holder.x + 40) - this.ctx.world.groundY(holder.x - 40),
          80,
        );
        ['wheelL', 'wheelR'].forEach((name, i) => {
          const p = this.anchor('cart', name, this.cart.x, this.cart.y);
          const w = this.wheels[i]!;
          w.setPosition(p.x, p.y);
          w.rotation += dx / 40;
        });
        if (Math.random() < 0.3)
          this.ctx.effects.burst('dust', this.cart.x - 90, this.cart.y - 5, 1, 0xb89a70);
      },
      onComplete: () => {
        this.rolling = false;
        this.setFrame(this.cart, 'cart', 1);
        this.sfx('crash');
        this.ctx.effects.shake(0.007, 260);
        this.ctx.effects.burst('woodChips', this.cart.x + 100, this.cart.y - 60, 16);
        this.wheels.forEach((w, i) =>
          this.ctx.scene.tweens.add({
            targets: w,
            x: w.x + (i === 0 ? -140 : 200),
            y: this.ctx.world.groundY(w.x) - 40,
            angle: 720,
            duration: 800,
            ease: 'Bounce.Out',
          }),
        );
        fence?.onTrigger(run);
      },
    });
    return true;
  }

  get isRolling(): boolean {
    return this.rolling;
  }
}

export class BottleObject extends EnvObject {
  private bottle!: Phaser.GameObjects.Image;
  private broken = false;
  private glint = 2 + Math.random() * 3;

  build(): void {
    this.hitPriority = 1;
    this.bottle = this.image('bottle', 0, this.placement.variant ?? 0, this.x, this.y, -3);
  }

  hitTest(lx: number, ly: number): boolean {
    return !this.broken && this.inBounds(this.bottle, lx, ly, 6);
  }

  onShot(): boolean {
    if (this.broken) return false;
    this.broken = true;
    this.bottle.setVisible(false);
    this.sfx('glassBreak');
    const cy = this.y - 30 * this.scale;
    this.ctx.effects.burst('shards', this.x, cy, 14, this.placement.variant === 2 ? 0xc79bff : 0x9fe0a0);
    this.ctx.effects.burst('glow', this.x, cy, 10, 0xfff0b0);
    this.ctx.hidden(this.id, this.x, cy);
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.broken) return;
    this.glint -= dt;
    if (this.glint <= 0) {
      this.glint = 3 + Math.random() * 4;
      this.ctx.effects.burst('glow', this.x + 4, this.y - 50 * this.scale, 1, 0xffffff);
    }
  }
}
