/**
 * Sturmklippen interactive objects: lighthouse, weathervane, buoy bell, crane
 * trap, crates, flag and the grumpy crab.
 */
import Phaser from 'phaser';
import { EnvObject, type ChainRun } from './EnvObject';
import { texKey } from '../../render/TextureFactory';
import type { Target } from '../Target';

const scratch: Target[] = [];

export class LighthouseObject extends EnvObject {
  private tower!: Phaser.GameObjects.Image;
  private glow!: Phaser.GameObjects.Image;
  private beam!: Phaser.GameObjects.Graphics;
  private beamAngle = -Math.PI / 2;
  on = false;

  build(): void {
    this.tower = this.image('lighthouse', 0, 0, this.x, this.y, -2);
    const lamp = this.anchor('lighthouse', 'lamp');
    this.glow = this.ctx.scene.add
      .image(lamp.x, lamp.y, texKey.particle('glow'))
      .setScrollFactor(this.sf, 1)
      .setDepth(this.baseDepth + 1)
      .setTint(0xfff1a8)
      .setScale(4)
      .setAlpha(0)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.beam = this.ctx.scene.add
      .graphics()
      .setScrollFactor(this.sf, 1)
      .setDepth(this.baseDepth + 30)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.parts.push(this.glow, this.beam);
  }

  get lamp(): { x: number; y: number } {
    return this.anchor('lighthouse', 'lamp');
  }

  hitTest(lx: number, ly: number): boolean {
    const l = this.lamp;
    return this.inCircle(l.x, l.y, 52 * this.scale, lx, ly);
  }

  private switchOn(): boolean {
    this.setFrame(this.tower, 'lighthouse', 1);
    this.glow.setAlpha(1);
    this.sfx('lighthouseOn');
    const l = this.lamp;
    this.ctx.effects.burst('sparks', l.x, l.y, 12, 0xfff1a8);
    this.on = true;
    return this.ctx.startEvent('spotlight');
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 25;
    if (this.switchOn()) this.ctx.award(40, this.lamp.x, this.lamp.y - 60);
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    this.cooldown = 25;
    this.switchOn();
    this.ctx.advanceChain(run, this.lamp.x, this.lamp.y - 60);
    this.ctx.schedule(2600, () => {
      if (this.ctx.startEvent('thunderstorm')) this.ctx.advanceChain(run, this.lamp.x, this.lamp.y - 120);
      if (run?.def.secret) this.ctx.secret(run.def.id, this.lamp.x, this.lamp.y - 180);
    });
  }

  /** Whether a world point lies inside the sweeping beam. */
  inBeam(x: number, y: number): boolean {
    if (!this.ctx.eventActive('spotlight')) return false;
    const l = this.lamp;
    const a = Math.atan2(y - l.y, x - l.x);
    let d = a - this.beamAngle;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return Math.abs(d) < 0.16;
  }

  override update(dt: number): void {
    super.update(dt);
    const active = this.ctx.eventActive('spotlight');
    this.beam.clear();
    if (!active) {
      if (this.on && this.cooldown < 20) {
        this.on = false;
        this.setFrame(this.tower, 'lighthouse', 0);
        this.glow.setAlpha(0);
      }
      return;
    }
    this.beamAngle = -Math.PI / 2 + Math.sin(this.time * 0.7) * 1.25;
    const l = this.lamp;
    const len = 2600;
    const spread = 0.16;
    this.beam.fillStyle(0xfff4c0, 0.16);
    this.beam.beginPath();
    this.beam.moveTo(l.x, l.y);
    this.beam.lineTo(
      l.x + Math.cos(this.beamAngle - spread) * len,
      l.y + Math.sin(this.beamAngle - spread) * len,
    );
    this.beam.lineTo(
      l.x + Math.cos(this.beamAngle + spread) * len,
      l.y + Math.sin(this.beamAngle + spread) * len,
    );
    this.beam.closePath();
    this.beam.fillPath();
    this.beam.fillStyle(0xffffff, 0.12);
    this.beam.beginPath();
    this.beam.moveTo(l.x, l.y);
    this.beam.lineTo(
      l.x + Math.cos(this.beamAngle - spread * 0.4) * len,
      l.y + Math.sin(this.beamAngle - spread * 0.4) * len,
    );
    this.beam.lineTo(
      l.x + Math.cos(this.beamAngle + spread * 0.4) * len,
      l.y + Math.sin(this.beamAngle + spread * 0.4) * len,
    );
    this.beam.closePath();
    this.beam.fillPath();
    this.glow.setAlpha(0.85 + Math.sin(this.time * 12) * 0.1);
  }
}

export class WeathervaneObject extends EnvObject {
  private arrow!: Phaser.GameObjects.Image;
  private spinVel = 0;

  build(): void {
    this.image('weathervane');
    const p = this.anchor('weathervane', 'pivot');
    this.arrow = this.image('vaneArrow', 0, 0, p.x, p.y, 1);
  }

  hitTest(lx: number, ly: number): boolean {
    return this.inBounds(this.arrow, lx, ly, 12);
  }

  private spin(): void {
    this.spinVel = 24;
    this.sfx('weathervaneSpin');
    this.ctx.effects.burst('sparks', this.arrow.x, this.arrow.y, 6, 0xd0d8e0);
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 2;
    this.spin();
    const dir = this.ctx.world.wind >= 0 ? -1 : 1;
    this.ctx.world.addGust(dir * 380, 3);
    this.ctx.award(20, this.arrow.x, this.arrow.y - 50);
    return true;
  }

  override onTrigger(run: ChainRun | null): void {
    this.spin();
    this.ctx.advanceChain(run, this.arrow.x, this.arrow.y - 60);
    const lighthouse = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    if (lighthouse) {
      this.ctx.schedule(1300, () => {
        this.spinVel = 0;
        this.arrow.setScale(
          Math.abs(this.arrow.scaleX) * (lighthouse.x > this.x ? 1 : -1),
          this.arrow.scaleY,
        );
        this.ctx.effects.burst('sparks', this.arrow.x, this.arrow.y, 10, 0xfff1a8);
        lighthouse.onTrigger(run);
      });
    }
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.spinVel > 0.5) {
      this.spinVel *= 1 - dt * 1.2;
      // Spinning around the vertical axis reads as a horizontal squash.
      this.arrow.scaleX = Math.cos(this.time * this.spinVel) * this.scale;
    } else {
      const target = (this.ctx.world.wind >= 0 ? 1 : -1) * this.scale;
      this.arrow.scaleX += (target - this.arrow.scaleX) * Math.min(1, dt * 3);
      this.arrow.rotation = Math.sin(this.time * 2.3) * 0.04;
    }
  }
}

export class BuoyBellObject extends EnvObject {
  private buoy!: Phaser.GameObjects.Image;

  build(): void {
    this.buoy = this.image('buoyBell', 0, 0, this.x, this.y, -1);
  }

  hitTest(lx: number, ly: number): boolean {
    return this.inBounds(this.buoy, lx, ly, 6);
  }

  onShot(): boolean {
    this.sfx('buoyBell');
    this.wobble(this.buoy, 10, 120, 2);
    if (this.cooldown > 0) return true;
    this.cooldown = 18;
    const run = this.ctx.startChain('buoyChain');
    this.ctx.advanceChain(run, this.x, this.y - 150);
    this.ctx.award(25, this.x, this.y - 170);
    this.ctx.schedule(700, () => {
      this.ctx.audio.voice('gull', 'call', { pan: this.pan() });
      this.ctx.spawn(
        { type: 'klippenmoewe', count: 4, interval: 0.35, delay: 0 },
        `${this.id}:gulls:${this.time.toFixed(1)}`,
        {
          x: this.x,
          y: 200,
        },
      );
      this.ctx.advanceChain(run, this.x, this.y - 230);
    });
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    this.buoy.y = this.y + Math.sin(this.time * 1.6) * 7;
    this.buoy.rotation = Math.sin(this.time * 1.1) * 0.08;
  }
}

export class RopeTrapObject extends EnvObject {
  private rope!: Phaser.GameObjects.Image;
  private trap!: Phaser.GameObjects.Image;
  private fish!: Phaser.GameObjects.Image;
  private snapped = false;
  private ropeTop = { x: 0, y: 0 };

  build(): void {
    this.hitPriority = 5;
    this.image('crane', 0, 0, this.x, this.y, -1);
    this.ropeTop = this.anchor('crane', 'armTip');
    this.rope = this.image('rope', 0, 0, this.ropeTop.x, this.ropeTop.y, 1);
    this.trap = this.image('trap', 0, 0, this.ropeTop.x, this.ropeTop.y + 132, 2);
    this.fish = this.image('fish', 0, 0, this.ropeTop.x, this.y + 40, 4).setVisible(false);
  }

  hitTest(lx: number, ly: number): boolean {
    if (this.snapped) return false;
    return (
      (Math.abs(lx - this.ropeTop.x) < 22 && ly > this.ropeTop.y && ly < this.ropeTop.y + 130) ||
      this.inBounds(this.trap, lx, ly, 4)
    );
  }

  onShot(lx: number, ly: number): boolean {
    if (this.snapped) return false;
    if (this.inBounds(this.trap, lx, ly, 4) && ly > this.ropeTop.y + 125) {
      this.sfx('clank', { pitch: 0.6 });
      this.wobble(this.trap, 10, 100, 2);
      this.ctx.award(10, this.trap.x, this.trap.y);
      return true;
    }
    this.snapped = true;
    this.setFrame(this.rope, 'rope', 1);
    this.sfx('ropeSnap');
    const run = this.ctx.startChain('trapChain');
    this.ctx.advanceChain(run, this.ropeTop.x, this.ropeTop.y + 40);
    const water = this.ctx.map.water[0]?.y ?? 925;
    this.ctx.scene.tweens.add({
      targets: this.trap,
      y: water - 10,
      rotation: 0.3,
      duration: 520,
      ease: 'Quad.In',
      onComplete: () => this.splashDown(run, water),
    });
    this.ctx.award(25, this.ropeTop.x, this.ropeTop.y + 60);
    return true;
  }

  private splashDown(run: ChainRun | null, water: number): void {
    const x = this.trap.x;
    this.setFrame(this.trap, 'trap', 1);
    this.sfx('splash', { volume: 1, pitch: 0.8 });
    this.ctx.effects.burst('droplets', x, water - 10, 26, 0xc8ecf8);
    this.ctx.effects.shockwave(x, water, 0xd8f4ff, 1.2);
    this.ctx.advanceChain(run, x, water - 80);
    this.ctx.scene.tweens.add({ targets: this.trap, y: water + 30, alpha: 0.6, duration: 900 });
    // The fish escapes …
    this.ctx.schedule(450, () => {
      this.fish.setVisible(true).setPosition(x, water).setRotation(-1.2);
      this.ctx.advanceChain(run, x, water - 150);
      this.ctx.scene.tweens.add({
        targets: this.fish,
        y: water - 330,
        rotation: 1.2,
        duration: 700,
        yoyo: true,
        ease: 'Sine.Out',
        onYoyo: () => {
          this.ctx.audio.voice('gull', 'call', { pan: this.pan() });
          this.ctx.spawn({ type: 'klippenmoewe', count: 3, interval: 0.25, delay: 0 }, `${this.id}:gulls`, {
            x,
            y: 200,
          });
          this.ctx.advanceChain(run, x, water - 360);
        },
        onComplete: () => {
          this.fish.setVisible(false);
          this.sfx('splash', { volume: 1, pitch: 0.7 });
          this.ctx.effects.burst('droplets', x, water - 10, 36, 0xe0f6ff);
          this.ctx.effects.shockwave(x, water - 60, 0xffffff, 1.8);
          if (this.ctx.scoring()) {
            for (const t of this.ctx.targets.inRadius(x, water - 200, 190, scratch)) this.ctx.trickshot(t);
          }
          this.ctx.advanceChain(run, x, water - 240);
        },
      });
    });
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.snapped) return;
    const angle = Math.sin(this.time * 1.3) * 0.08 + this.ctx.world.wind / 3000;
    this.rope.rotation = angle;
    this.trap.x = this.ropeTop.x - Math.sin(angle) * 130;
    this.trap.y = this.ropeTop.y + Math.cos(angle) * 130;
    this.trap.rotation = angle;
  }
}

export class CrateObject extends EnvObject {
  private crate!: Phaser.GameObjects.Image;
  private broken = false;

  build(): void {
    this.crate = this.image('crate');
  }

  hitTest(lx: number, ly: number): boolean {
    return !this.broken && this.inBounds(this.crate, lx, ly, 2);
  }

  onShot(): boolean {
    if (this.broken) return false;
    this.broken = true;
    this.setFrame(this.crate, 'crate', 1);
    this.sfx('crateBreak');
    this.ctx.effects.burst('woodChips', this.x, this.y - 50, 16);
    this.ctx.award(20, this.x, this.y - 90);
    if (this.id.endsWith('B')) {
      const fish = this.image('fish', 0, 0, this.x, this.y - 40, 3);
      this.ctx.scene.tweens.add({
        targets: fish,
        x: this.x - 220,
        y: this.y + 60,
        angle: -540,
        duration: 900,
        ease: 'Quad.In',
        onComplete: () => {
          fish.setVisible(false);
          this.sfx('splash', { volume: 0.5, pitch: 1.3 });
        },
      });
    }
    return true;
  }
}

export class FlagObject extends EnvObject {
  private flag!: Phaser.GameObjects.Image;
  private gone = false;
  private frameTimer = 0;
  private frame = 0;

  build(): void {
    this.image('flagPole');
    const a = this.anchor('flagPole', 'flag');
    this.flag = this.image('flag', 0, 0, a.x, a.y, 1);
  }

  hitTest(lx: number, ly: number): boolean {
    return !this.gone && this.inBounds(this.flag, lx, ly, 6);
  }

  onShot(): boolean {
    if (this.gone) return false;
    this.gone = true;
    this.sfx('flagFlap');
    const run = this.ctx.startChain('stormChain');
    this.ctx.advanceChain(run, this.flag.x, this.flag.y);
    const dir = this.ctx.world.wind >= 0 ? 1 : -1;
    this.ctx.scene.tweens.add({
      targets: this.flag,
      x: this.flag.x + dir * 900,
      y: this.flag.y - 380,
      angle: dir * 540,
      alpha: 0,
      duration: 2200,
      ease: 'Sine.In',
    });
    this.ctx.world.addGust(dir * 420, 3);
    this.ctx.award(25, this.flag.x, this.flag.y - 40);
    const vane = this.placement.links?.[0] ? this.ctx.byId(this.placement.links[0]) : undefined;
    this.ctx.schedule(500, () => {
      this.ctx.advanceChain(run, this.flag.x + dir * 200, this.flag.y - 120);
      this.ctx.audio.play('whoosh', { pan: this.pan() });
    });
    if (vane) this.ctx.schedule(1200, () => vane.onTrigger(run));
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.gone) return;
    this.frameTimer += dt * (6 + Math.abs(this.ctx.world.wind) / 30);
    const f = Math.floor(this.frameTimer) % 4;
    if (f !== this.frame) {
      this.frame = f;
      this.setFrame(this.flag, 'flag', 0, f);
    }
    this.flag.setScale((this.ctx.world.wind >= 0 ? 1 : -1) * this.scale, this.scale);
  }
}

export class CrabObject extends EnvObject {
  private crab!: Phaser.GameObjects.Image;
  private hits = 0;
  private angry = 0;
  private baseX = 0;

  build(): void {
    this.crab = this.image('crab', 0, 0, this.x, this.y, 2);
    this.baseX = this.x;
  }

  hitTest(lx: number, ly: number): boolean {
    return this.crab.visible && this.inBounds(this.crab, lx, ly, 10);
  }

  onShot(): boolean {
    if (this.cooldown > 0) return true;
    this.cooldown = 0.6;
    this.hits++;
    this.angry = 2.5;
    this.sfx('crabPinch');
    this.ctx.effects.burst('stars', this.crab.x, this.crab.y - 40, 4, 0xffffff);
    const dir = this.hits % 2 === 0 ? 1 : -1;
    this.ctx.scene.tweens.add({
      targets: this.crab,
      x: this.baseX + dir * 90,
      y: this.y - 30,
      duration: 180,
      yoyo: true,
      onYoyo: () => undefined,
      onComplete: () => this.crab.setY(this.y),
    });
    this.ctx.award(15, this.crab.x, this.crab.y - 60);
    if (this.hits === 5) this.ctx.secret('crabRage', this.crab.x, this.crab.y - 120);
    return true;
  }

  override update(dt: number): void {
    super.update(dt);
    if (this.angry > 0) this.angry -= dt;
    const state = this.angry > 0 ? 1 : 0;
    const frame = Math.floor(this.time * (state ? 8 : 2)) % 2;
    this.setFrame(this.crab, 'crab', state, frame);
    if (this.angry <= 0) this.crab.x = this.baseX + Math.sin(this.time * 0.5) * 30;
  }
}
