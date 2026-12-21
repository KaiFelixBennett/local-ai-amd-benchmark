/**
 * Mini-boss presentation and movement: dramatic intro, phase patterns, illusion
 * clones, afterimages, hit reactions, defeat spectacle and escape.
 */
import Phaser from 'phaser';
import type { AudioEngine } from '../../audio/AudioEngine';
import { BOSSES } from '../config/bosses';
import { DEPTH, VIEW_W, WORLD_W } from '../config/world';
import { clamp, damp, ellipseDistance, lerp } from '../core/math';
import { Rng } from '../core/rng';
import type { Effects } from '../render/Effects';
import { animKey, frameName, texKey } from '../render/TextureFactory';
import type { WorldView } from '../render/WorldView';
import { BossState, type BossHitResult } from '../systems/bossState';
import type { BossId } from '../types';

export interface BossHudInfo {
  id: BossId;
  hpFraction: number;
  phase: number;
  phases: number;
  timeLeft: number;
  status: BossState['status'];
}

export interface BossShotTest {
  real: boolean;
  cloneIndex: number;
  perfect: boolean;
  precision: number;
}

export class BossController {
  private readonly scene: Phaser.Scene;
  private readonly effects: Effects;
  private readonly audio: AudioEngine;
  private readonly world: WorldView;
  state: BossState | null = null;
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private clones: Phaser.GameObjects.Sprite[] = [];
  private cloneHidden: number[] = [];
  private afterimages: Phaser.GameObjects.Image[] = [];
  private readonly trail: { x: number; y: number }[] = [];
  private age = 0;
  private homeX = WORLD_W / 2;
  private x = 0;
  private y = 0;
  private prevX = 0;
  private rng = new Rng(1);
  private dashFrom = { x: 0, y: 0 };
  private dashTo = { x: 0, y: 0 };
  private dashCycle = -1;
  private realSlot = 0;
  private shuffleTimer = 0;
  private leaving = false;
  onResolved: ((id: BossId, defeated: boolean, x: number, y: number) => void) | null = null;

  constructor(scene: Phaser.Scene, effects: Effects, audio: AudioEngine, world: WorldView) {
    this.scene = scene;
    this.effects = effects;
    this.audio = audio;
    this.world = world;
  }

  get active(): boolean {
    return this.state !== null;
  }

  get info(): BossHudInfo | null {
    const s = this.state;
    if (!s) return null;
    return {
      id: s.config.id,
      hpFraction: s.hpFraction,
      phase: s.phaseIndex,
      phases: s.config.phases.length,
      timeLeft: s.timeLeft,
      status: s.status,
    };
  }

  get position(): { x: number; y: number } {
    return { x: this.x, y: this.y };
  }

  spawn(id: BossId, seed: number): void {
    this.clear();
    const cfg = BOSSES[id];
    this.state = new BossState(id);
    this.rng = new Rng(seed);
    this.age = 0;
    this.leaving = false;
    const cam = this.scene.cameras.main;
    this.homeX = clamp(cam.scrollX + VIEW_W / 2, 700, WORLD_W - 700);
    this.x = this.homeX;
    this.y = -260;
    this.prevX = this.x;
    const key = texKey.boss(id);
    this.sprite = this.scene.add
      .sprite(this.x, this.y, key, frameName('fly', 0, 0))
      .setDepth(DEPTH.boss)
      .setScale(cfg.scale * 0.6);
    this.sprite.play(animKey(key, 'fly', 0));
    for (let i = 0; i < 3; i++) {
      const clone = this.scene.add
        .sprite(this.x, this.y, key, frameName('fly', 0, 0))
        .setDepth(DEPTH.boss - 1)
        .setAlpha(0)
        .setVisible(false)
        .setTint(0xb8a8ff);
      clone.play(animKey(key, 'fly', 0));
      this.clones.push(clone);
      this.cloneHidden.push(0);
    }
    for (let i = 0; i < 4; i++) {
      this.afterimages.push(
        this.scene.add
          .image(this.x, this.y, key, frameName('fly', 0, 0))
          .setDepth(DEPTH.boss - 2)
          .setAlpha(0)
          .setTint(0xff9a6a)
          .setBlendMode(Phaser.BlendModes.ADD),
      );
    }
    this.scene.tweens.add({ targets: this.sprite, scale: cfg.scale, duration: 1600, ease: 'Back.Out' });
    this.world.panTo(this.homeX, 900);
    this.audio.voice(cfg.voice, 'taunt');
    this.effects.shake(0.006, 500);
  }

  private patternPosition(t: number, out: { x: number; y: number }): void {
    const s = this.state!;
    const phase = s.phase;
    const k = phase.speedMultiplier;
    const h = this.homeX;
    switch (phase.pattern) {
      case 'heavySweep':
        out.x = h + Math.sin(t * 0.45 * k) * 620;
        out.y = 370 + Math.sin(t * 0.9 * k) * 70;
        break;
      case 'hoverSlam': {
        const cycleLen = 3.2 / k;
        const c = Math.floor(t / cycleLen);
        const local = (t - c * cycleLen) / cycleLen;
        const px = h + Math.sin(c * 2.3) * 520;
        const hoverY = 320 + Math.sin(t * 5) * 10;
        out.x = px;
        if (local < 0.62) out.y = hoverY;
        else if (local < 0.8)
          out.y = lerp(hoverY, 640, Phaser.Math.Easing.Quadratic.In((local - 0.62) / 0.18));
        else out.y = lerp(640, hoverY, Phaser.Math.Easing.Sine.Out((local - 0.8) / 0.2));
        break;
      }
      case 'enragedCharge': {
        const cycleLen = 2.6 / k;
        const c = Math.floor(t / cycleLen);
        const local = (t - c * cycleLen) / cycleLen;
        const dir = c % 2 === 0 ? 1 : -1;
        const move = clamp(local / 0.55, 0, 1);
        out.x = h + dir * lerp(-780, 780, Phaser.Math.Easing.Sine.InOut(move));
        out.y = 300 + (c % 3) * 110 + Math.sin(t * 8) * 8;
        break;
      }
      case 'loopDash':
        out.x = h + Math.sin(t * 0.35) * 650 + Math.cos(t * 3 * k) * 180;
        out.y = 380 + Math.sin(t * 3 * k) * 140;
        break;
      case 'poseDash': {
        const cycleLen = 2.2 / k;
        const c = Math.floor(t / cycleLen);
        if (c !== this.dashCycle) {
          this.dashCycle = c;
          this.dashFrom = { x: this.x, y: this.y };
          this.dashTo = { x: h + this.rng.range(-760, 760), y: this.rng.range(220, 560) };
        }
        const local = (t - c * cycleLen) / cycleLen;
        const m = Phaser.Math.Easing.Cubic.Out(clamp(local / 0.22, 0, 1));
        out.x = lerp(this.dashFrom.x, this.dashTo.x, m);
        out.y = lerp(this.dashFrom.y, this.dashTo.y, m) + (local > 0.22 ? Math.sin(t * 4) * 12 : 0);
        break;
      }
      case 'afterimageSpin':
        out.x = h + Math.sin(t * 1.5 * k) * 700;
        out.y = 390 + Math.sin(t * 3 * k) * 190;
        break;
      case 'drift':
        out.x = h + Math.sin(t * 0.3) * 560;
        out.y = 320 + Math.sin(t * 0.7) * 90;
        break;
      case 'illusionSplit':
      case 'moonDance': {
        const slots = phase.clones + 1;
        const speed = phase.pattern === 'moonDance' ? 1.3 : 0.8;
        const a = t * speed * k + (this.realSlot * Math.PI * 2) / slots;
        out.x = h + Math.cos(a) * 500;
        out.y = 370 + Math.sin(a) * 160;
        break;
      }
    }
    out.x = clamp(out.x, 160, WORLD_W - 160);
  }

  private readonly tmp = { x: 0, y: 0 };

  update(dt: number): void {
    const s = this.state;
    const sprite = this.sprite;
    if (!s || !sprite) return;
    this.age += dt;
    const cam = this.scene.cameras.main;
    this.homeX = damp(this.homeX, clamp(cam.scrollX + VIEW_W / 2, 700, WORLD_W - 700), 0.6, dt);

    if (this.leaving) return;
    const escaped = s.update(dt, this.age);
    if (escaped) {
      this.escape();
      return;
    }

    this.prevX = this.x;
    if (s.status === 'intro') {
      const p = clamp(this.age / s.introSec, 0, 1);
      this.patternPosition(0, this.tmp);
      this.x = lerp(this.homeX, this.tmp.x, p);
      this.y = lerp(-260, this.tmp.y, Phaser.Math.Easing.Back.Out(p));
    } else {
      this.patternPosition(s.fightTime, this.tmp);
      this.x = damp(this.x, this.tmp.x, 14, dt);
      this.y = damp(this.y, this.tmp.y, 14, dt);
    }
    sprite.setPosition(this.x, this.y);
    const dx = this.x - this.prevX;
    if (Math.abs(dx) > 0.5) sprite.setFlipX(dx < 0);
    sprite.rotation = clamp(dx / 60, -0.25, 0.25);

    // Afterimages for the acrobat's final phase.
    const showTrail = s.phase.pattern === 'afterimageSpin' || s.phase.pattern === 'enragedCharge';
    this.trail.unshift({ x: this.x, y: this.y });
    if (this.trail.length > 24) this.trail.length = 24;
    this.afterimages.forEach((img, i) => {
      const p = this.trail[(i + 1) * 5];
      if (!showTrail || !p) {
        img.setAlpha(0);
        return;
      }
      img
        .setPosition(p.x, p.y)
        .setFrame(sprite.frame.name)
        .setFlipX(sprite.flipX)
        .setAlpha(0.28 - i * 0.06)
        .setScale(sprite.scale);
    });

    // Illusion clones.
    const clones = s.phase.clones;
    if (clones > 0) {
      this.shuffleTimer -= dt;
      if (this.shuffleTimer <= 0) {
        this.shuffleTimer = s.phase.pattern === 'moonDance' ? 3 : 4.2;
        this.realSlot = this.rng.int(0, clones);
        this.effects.burst('smoke', this.x, this.y, 10, 0xb8a8ff);
        this.audio.play('whoosh', { volume: 0.6 });
      }
      const slots = clones + 1;
      for (let i = 0; i < this.clones.length; i++) {
        const clone = this.clones[i]!;
        if (i >= clones) {
          clone.setVisible(false);
          continue;
        }
        if (this.cloneHidden[i]! > 0) {
          this.cloneHidden[i]! -= dt;
          clone.setVisible(false);
          continue;
        }
        const speed = s.phase.pattern === 'moonDance' ? 1.3 : 0.8;
        const a =
          s.fightTime * speed * s.phase.speedMultiplier + ((this.realSlot + i + 1) * Math.PI * 2) / slots;
        const cx = clamp(this.homeX + Math.cos(a) * 500, 160, WORLD_W - 160);
        const cy = 370 + Math.sin(a) * 160;
        clone
          .setVisible(true)
          .setPosition(cx, cy)
          .setScale(sprite.scale)
          .setFlipX(sprite.flipX)
          .setAlpha(0.55 + Math.sin(this.age * 9 + i) * 0.12);
      }
    } else {
      for (const c of this.clones) c.setVisible(false);
    }
    this.effects.trail('glow', this.x, this.y + 40, s.config.id === 'mondmaske' ? 10 : 0, dt, 0xb8a8ff);
  }

  hitTest(wx: number, wy: number, shotRadius: number): BossShotTest | null {
    const s = this.state;
    const sprite = this.sprite;
    if (!s || !sprite || this.leaving || s.status === 'defeated') return null;
    const hb = s.config.hitbox;
    const sc = sprite.scale;
    const test = (x: number, y: number, flip: boolean): { d: number; raw: number } => {
      const cx = x + hb.offsetX * sc * (flip ? -1 : 1);
      const cy = y + hb.offsetY * sc;
      return {
        d: ellipseDistance(wx, wy, cx, cy, hb.rx * sc + shotRadius, hb.ry * sc + shotRadius),
        raw: ellipseDistance(wx, wy, cx, cy, hb.rx * sc, hb.ry * sc),
      };
    };
    const real = test(this.x, this.y, sprite.flipX);
    if (real.d <= 1)
      return {
        real: true,
        cloneIndex: -1,
        perfect: real.raw <= hb.perfectRatio,
        precision: clamp(real.raw, 0, 1),
      };
    for (let i = 0; i < this.clones.length; i++) {
      const clone = this.clones[i]!;
      if (!clone.visible) continue;
      const r = test(clone.x, clone.y, clone.flipX);
      if (r.d <= 1) return { real: false, cloneIndex: i, perfect: false, precision: 1 };
    }
    return null;
  }

  popClone(index: number): void {
    const clone = this.clones[index];
    if (!clone) return;
    this.cloneHidden[index] = 1.6;
    this.effects.burst('smoke', clone.x, clone.y, 16, 0xb8a8ff);
    this.effects.burst('glow', clone.x, clone.y, 10, 0xd8ccff);
    this.audio.play('wispPop', { pitch: 0.7 });
    this.audio.voice('bossOwl', 'taunt', { volume: 0.5 });
  }

  applyHit(perfect: boolean): BossHitResult | null {
    const s = this.state;
    const sprite = this.sprite;
    if (!s || !sprite) return null;
    if (!s.vulnerable) {
      this.effects.burst('sparks', this.x, this.y, 6, 0xffffff);
      this.audio.play('hitArmor', { volume: 0.5 });
      return null;
    }
    const prevVariant = s.phase.variant;
    const res = s.hit(perfect);
    sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(60, () => sprite.clearTint());
    const key = texKey.boss(s.config.id);
    sprite.play(animKey(key, 'hurt', res.phase.variant));
    sprite.chain(animKey(key, 'fly', res.phase.variant));
    this.audio.play(s.config.id === 'eisenbart' ? 'hitArmor' : 'bossHit', {
      pitch: 0.9 + Math.random() * 0.2,
    });
    if (s.config.id === 'eisenbart') this.effects.burst('shards', this.x, this.y, 8, 0x9aa2ae);
    else this.effects.burst('feathers', this.x, this.y, 8, s.config.tint);
    this.effects.burst('stars', this.x, this.y - 60, perfect ? 5 : 2);

    if (res.defeated) {
      this.defeat();
    } else if (res.phaseChanged) {
      this.audio.play('bossPhase');
      this.audio.voice(s.config.voice, 'taunt');
      this.effects.flash(0xffffff, 0.35, 220);
      this.effects.shake(0.01, 380);
      this.effects.burst(
        s.config.id === 'eisenbart' ? 'shards' : 'feathers',
        this.x,
        this.y,
        26,
        s.config.tint,
      );
      this.effects.shockwave(this.x, this.y, 0xffe0a0, 2);
      if (res.phase.variant !== prevVariant) sprite.play(animKey(key, 'fly', res.phase.variant));
      this.shuffleTimer = 0;
    }
    return res;
  }

  private defeat(): void {
    const s = this.state!;
    const sprite = this.sprite!;
    this.leaving = true;
    this.audio.play('bossDefeat');
    this.audio.voice(s.config.voice, 'hit');
    this.effects.slowMotion(0.3, 700);
    this.effects.flash(0xfff4d0, 0.6, 400);
    this.effects.shake(0.016, 650);
    this.effects.burst('feathers', this.x, this.y, 50, s.config.tint);
    this.effects.burst('stars', this.x, this.y, 16);
    this.effects.burst('confetti', this.x, this.y, 50);
    this.effects.burst('coins', this.x, this.y, 20);
    this.effects.shockwave(this.x, this.y, 0xffd24d, 3);
    for (const c of this.clones) {
      if (c.visible) this.effects.burst('smoke', c.x, c.y, 12, 0xb8a8ff);
      c.setVisible(false);
    }
    for (const a of this.afterimages) a.setAlpha(0);
    const x = this.x;
    const y = this.y;
    this.scene.tweens.add({
      targets: sprite,
      y: 1400,
      angle: 720,
      duration: 1600,
      ease: 'Quad.In',
      onComplete: () => this.clear(),
    });
    this.onResolved?.(s.config.id, true, x, y);
  }

  private escape(): void {
    const s = this.state!;
    const sprite = this.sprite!;
    this.leaving = true;
    this.audio.play('bossEscape');
    this.audio.voice(s.config.voice, 'taunt');
    for (const c of this.clones) c.setVisible(false);
    for (const a of this.afterimages) a.setAlpha(0);
    const x = this.x;
    const y = this.y;
    this.scene.tweens.add({
      targets: sprite,
      y: -400,
      x: sprite.x + 300,
      duration: 1300,
      ease: 'Cubic.In',
      onComplete: () => this.clear(),
    });
    this.onResolved?.(s.config.id, false, x, y);
  }

  clear(): void {
    if (this.sprite) {
      this.scene.tweens.killTweensOf(this.sprite);
      this.sprite.destroy();
    }
    for (const c of this.clones) c.destroy();
    for (const a of this.afterimages) a.destroy();
    this.sprite = null;
    this.clones = [];
    this.cloneHidden = [];
    this.afterimages = [];
    this.trail.length = 0;
    this.state = null;
    this.leaving = false;
  }
}
