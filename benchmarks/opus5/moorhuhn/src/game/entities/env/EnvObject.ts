/**
 * Base class for interactive environment objects (windmill, bell, cans …).
 * Subclasses implement hit testing, shot reactions and chain triggers.
 */
import type Phaser from 'phaser';
import type { AudioEngine } from '../../../audio/AudioEngine';
import type { PlayOptions, SfxId } from '../../../audio/ids';
import type { Settings } from '../../../save/schema';
import { ENV_ART, type EnvArtKind } from '../../config/envArt';
import type { ScriptedSpawn } from '../../config/events';
import { groundYAt, type ChainDef, type EnvObjectPlacement, type MapConfig } from '../../config/maps';
import { DEPTH, LAYER_SCROLL } from '../../config/world';
import type { Effects } from '../../render/Effects';
import { texKey } from '../../render/TextureFactory';
import type { WorldView } from '../../render/WorldView';
import type { BossId, EventId } from '../../types';
import type { Target } from '../Target';
import type { TargetManager } from '../TargetManager';

export interface ChainRun {
  def: ChainDef;
  stations: number;
  finished: boolean;
}

export interface EnvContext {
  scene: Phaser.Scene;
  audio: AudioEngine;
  effects: Effects;
  world: WorldView;
  targets: TargetManager;
  map: MapConfig;
  settings: () => Settings;
  /** True while a scored round is running (false in the menu backdrop). */
  scoring: () => boolean;
  roundTime: () => number;
  byId(id: string): EnvObject | undefined;
  /** Schedule a callback on the environment clock (pauses with the game). */
  schedule(ms: number, fn: () => void): void;
  startChain(chainId: string): ChainRun | null;
  advanceChain(run: ChainRun | null, x: number, y: number): void;
  trickshot(target: Target): void;
  spawn(spawn: ScriptedSpawn, label: string, origin: { x: number; y: number }): void;
  startEvent(id: EventId, bossId?: BossId): boolean;
  eventActive(id: EventId): boolean;
  award(points: number, x: number, y: number): void;
  secret(id: string, x: number, y: number): void;
  hidden(id: string, x: number, y: number): void;
  addMultiplier(multiplier: number, seconds: number, x: number, y: number): void;
  shared: Map<string, unknown>;
}

export abstract class EnvObject {
  readonly id: string;
  readonly placement: EnvObjectPlacement;
  protected readonly ctx: EnvContext;
  readonly sf: number;
  readonly scale: number;
  readonly flip: number;
  x: number;
  y: number;
  /** Lower values are tested first. */
  hitPriority = 10;
  protected readonly parts: Phaser.GameObjects.GameObject[] = [];
  protected cooldown = 0;
  protected time = 0;

  constructor(ctx: EnvContext, placement: EnvObjectPlacement) {
    this.ctx = ctx;
    this.placement = placement;
    this.id = placement.id;
    this.sf = LAYER_SCROLL[placement.layer];
    this.scale = placement.scale ?? 1;
    this.flip = placement.flipX ? -1 : 1;
    this.x = placement.x;
    const profile = placement.layer === 'mid' ? ctx.map.midGroundProfile : ctx.map.groundProfile;
    this.y = placement.y ?? groundYAt(profile, placement.x);
  }

  abstract build(): void;

  /** Point in this object's layer coordinates. */
  abstract hitTest(lx: number, ly: number): boolean;

  /** Handle a shot. Return true when the shot was absorbed (not a miss). */
  abstract onShot(lx: number, ly: number): boolean;

  /** Triggered by a linked object during a chain reaction. */
  onTrigger(_run: ChainRun | null): void {}

  update(dt: number): void {
    this.time += dt;
    if (this.cooldown > 0) this.cooldown -= dt;
  }

  get baseDepth(): number {
    return this.placement.layer === 'mid' ? DEPTH.midObjects : DEPTH.nearObjects;
  }

  protected image(
    kind: EnvArtKind,
    state = 0,
    frame = 0,
    x = this.x,
    y = this.y,
    depthOffset = 0,
  ): Phaser.GameObjects.Image {
    const spec = ENV_ART[kind];
    const img = this.ctx.scene.add
      .image(x, y, texKey.env(kind), `${state}_${frame}`)
      .setOrigin(spec.originX, spec.originY)
      .setScrollFactor(this.sf, 1)
      .setDepth(this.baseDepth + depthOffset)
      .setScale(this.scale * this.flip, this.scale);
    this.parts.push(img);
    return img;
  }

  protected setFrame(img: Phaser.GameObjects.Image, kind: EnvArtKind, state: number, frame = 0): void {
    img.setTexture(texKey.env(kind), `${state}_${frame}`);
  }

  /** World (layer) position of a named anchor of an art kind placed at (ax, ay). */
  protected anchor(kind: EnvArtKind, name: string, ax = this.x, ay = this.y): { x: number; y: number } {
    const a = (ENV_ART[kind] as { anchors?: Record<string, { x: number; y: number }> }).anchors?.[name] ?? {
      x: 0,
      y: 0,
    };
    return { x: ax + a.x * this.scale * this.flip, y: ay + a.y * this.scale };
  }

  protected inBounds(img: Phaser.GameObjects.Image, lx: number, ly: number, pad = 0): boolean {
    if (!img.visible) return false;
    const w = Math.abs(img.displayWidth);
    const h = Math.abs(img.displayHeight);
    const left = img.x - w * img.originX;
    const top = img.y - h * img.originY;
    return lx >= left - pad && lx <= left + w + pad && ly >= top - pad && ly <= top + h + pad;
  }

  protected inCircle(cx: number, cy: number, r: number, lx: number, ly: number): boolean {
    const dx = lx - cx;
    const dy = ly - cy;
    return dx * dx + dy * dy <= r * r;
  }

  /** Screen-space x for audio panning. */
  protected pan(): number {
    const cam = this.ctx.scene.cameras.main;
    const sx = this.x - cam.scrollX * this.sf;
    return Math.max(-1, Math.min(1, (sx / 1920) * 2 - 1));
  }

  protected sfx(id: SfxId, opts: PlayOptions = {}): void {
    this.ctx.audio.play(id, { pan: this.pan(), ...opts });
  }

  /** World x (near plane) corresponding to this object's layer x, for spawning birds. */
  protected worldX(lx = this.x): number {
    const cam = this.ctx.scene.cameras.main;
    return lx - cam.scrollX * this.sf + cam.scrollX;
  }

  protected punch(target: Phaser.GameObjects.Image, amount = 0.12, duration = 90): void {
    const sx = target.scaleX;
    const sy = target.scaleY;
    this.ctx.scene.tweens.add({
      targets: target,
      scaleX: sx * (1 + amount),
      scaleY: sy * (1 - amount * 0.6),
      duration,
      yoyo: true,
      ease: 'Quad.Out',
      onComplete: () => target.setScale(sx, sy),
    });
  }

  protected wobble(target: Phaser.GameObjects.Image, angle = 8, duration = 110, repeat = 3): void {
    const base = target.angle;
    this.ctx.scene.tweens.add({
      targets: target,
      angle: base + angle,
      duration,
      yoyo: true,
      repeat,
      ease: 'Sine.InOut',
      onComplete: () => target.setAngle(base),
    });
  }

  destroy(): void {
    for (const p of this.parts) {
      this.ctx.scene.tweens.killTweensOf(p);
      p.destroy();
    }
    this.parts.length = 0;
  }
}
