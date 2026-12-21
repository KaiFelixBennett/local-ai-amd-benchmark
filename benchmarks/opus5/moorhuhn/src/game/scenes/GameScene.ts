/**
 * GameScene hosts the hunting ground for both the menu backdrop (attract mode)
 * and actual rounds. It owns the render systems and forwards input.
 */
import Phaser from 'phaser';
import type { CrosshairStyle } from '../../progression/cosmetics';
import { MAPS } from '../config/maps';
import { VIEW_H, VIEW_W } from '../config/world';
import { clamp } from '../core/math';
import { BossController } from '../entities/BossController';
import { EnvObjectManager } from '../entities/env/EnvObjectManager';
import { TargetManager } from '../entities/TargetManager';
import type { Target } from '../entities/Target';
import { Crosshair } from '../render/Crosshair';
import { Effects } from '../render/Effects';
import type { GunSkinId } from '../render/art/contracts';
import { TextureFactory } from '../render/TextureFactory';
import { WeaponView } from '../render/WeaponView';
import { WorldView } from '../render/WorldView';
import { RoundController, type RoundStartOptions } from '../RoundController';
import type { GameServices } from '../services';
import { neutralEffects } from '../systems/eventDirector';
import type { RoundSummary } from '../systems/summary';
import type { MapId } from '../types';
import { AttractDirector } from './AttractDirector';

export interface DebugSnapshot {
  fps: number;
  targets: number;
  pool: number;
  particles: number;
  phase: string;
  difficulty: number;
  seed: number | null;
  events: string;
  env: number;
  audioVoices: number;
  breakdown: string;
}

export class GameScene extends Phaser.Scene {
  services!: GameServices;
  factory!: TextureFactory;
  world!: WorldView;
  effects!: Effects;
  targets!: TargetManager;
  env!: EnvObjectManager;
  boss!: BossController;
  crosshair!: Crosshair;
  weapon!: WeaponView;
  round: RoundController | null = null;
  private attract: AttractDirector | null = null;
  private currentMap: MapId | null = null;
  private readonly aim = { x: VIEW_W / 2, y: VIEW_H / 2 };
  private pointerActive = false;
  private paused = false;
  private readonly neutral = neutralEffects();
  private offAction: (() => void) | null = null;
  private padFireWasDown = false;
  private padReloadWasDown = false;
  private padStartWasDown = false;
  private usingPad = false;
  private debugGraphics: Phaser.GameObjects.Graphics | null = null;
  showHitboxes = false;
  private readonly firesThisFrame: { x: number; y: number }[] = [];

  constructor() {
    super('game');
  }

  create(): void {
    this.services = this.registry.get('services') as GameServices;
    const settings = this.services.settings;
    this.factory = new TextureFactory(this, settings().quality);
    this.effects = new Effects(this, settings);
    this.effects.create();
    this.world = new WorldView(this, settings);
    this.targets = new TargetManager(this, this.effects, this.services.audio);
    this.boss = new BossController(this, this.effects, this.services.audio, this.world);
    this.env = new EnvObjectManager(this, {
      scene: this,
      audio: this.services.audio,
      effects: this.effects,
      world: this.world,
      targets: this.targets,
      settings,
      scoring: () => this.round !== null && this.round.session.state === 'running',
      roundTime: () => this.round?.session.elapsed ?? 0,
      trickshot: (target: Target) => this.handleTrickshot(target),
      spawn: (spawn, label, origin) => {
        if (this.round && this.round.session.state === 'running')
          this.round.session.spawnScripted(spawn, label, origin);
      },
      startEvent: (id, bossId) =>
        this.round && this.round.session.state === 'running'
          ? this.round.session.startEvent(id, 'chain', bossId)
          : false,
      eventActive: (id) => this.round?.session.activeEventIds.has(id) ?? false,
      advanceChain: (run, x, y) => {
        if (!run || run.finished) return;
        run.stations += 1;
        if (run.stations >= run.def.stations) run.finished = true;
        if (this.round && run.stations >= 2)
          this.round.session.registerChain(run.def.id, run.stations, run.def.secret, x, y);
        else this.services.audio.play('chainStation', { pitch: 1 + run.stations * 0.12, volume: 0.6 });
      },
      award: (points, x, y) => {
        if (this.round && this.round.session.state === 'running')
          this.round.session.awardEnvironment(points, x, y);
      },
      secret: (id, x, y) => this.round?.session.registerSecret(id, x, y),
      hidden: (id, x, y) => this.round?.session.registerHidden(id, x, y),
      addMultiplier: (m, sec, x, y) => this.round?.session.addTimedMultiplier(m, sec, x, y),
    });
    this.crosshair = new Crosshair(this, settings);
    this.crosshair.create(this.services.profile().equipped.crosshair as CrosshairStyle);
    this.weapon = new WeaponView(this, this.effects, settings);
    this.weapon.create(this.services.profile().equipped.skin as GunSkinId);

    this.world.onLightning = () => {
      this.effects.flash(0xdfe8ff, 0.35, 180);
      this.time.delayedCall(250 + Math.random() * 500, () =>
        this.services.audio.play('thunder', { volume: 0.9 }),
      );
    };

    this.input.mouse?.disableContextMenu();
    this.input.on(Phaser.Input.Events.POINTER_MOVE, this.onPointerMove, this);
    this.input.on(Phaser.Input.Events.POINTER_DOWN, this.onPointerDown, this);
    this.input.on(Phaser.Input.Events.GAME_OUT, () => (this.pointerActive = false));
    this.input.on(Phaser.Input.Events.GAME_OVER, () => (this.pointerActive = true));

    this.offAction = this.services.input.onAction((action) => {
      if (action === 'reload' && this.round && !this.paused) this.round.reload();
      else if (action === 'fire' && this.round && !this.paused)
        this.firesThisFrame.push({ x: this.aim.x, y: this.aim.y });
      else if (action === 'pause' && this.round && this.round.session.state === 'running' && !this.paused) {
        this.services.ui.emit('pauseRequested', {});
      } else if (action === 'debug' && import.meta.env.DEV) {
        this.services.ui.emit('debugToggle', {});
      }
    });

    this.game.events.on(Phaser.Core.Events.HIDDEN, this.onHidden, this);
    this.game.events.on(Phaser.Core.Events.VISIBLE, this.onVisible, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());

    const startMap = this.registry.get('startMap') as MapId | undefined;
    void this.showMap(startMap ?? 'nebelmoor', (p) =>
      this.services.ui.emit('loadingProgress', { fraction: 0.62 + p * 0.38, label: 'loading.world' }),
    ).then(() => {
      this.services.ui.emit('bootComplete', {});
    });
  }

  // ------------------------------------------------------------------ maps & rounds

  get mapId(): MapId | null {
    return this.currentMap;
  }

  async showMap(map: MapId, onProgress: (p: number) => void = () => undefined): Promise<void> {
    const quality = this.services.settings().quality;
    if (this.factory.quality !== quality) {
      if (this.currentMap) this.factory.releaseMap(this.currentMap);
      this.factory.quality = quality;
      this.currentMap = null;
    }
    if (this.currentMap !== map) {
      const previous = this.currentMap;
      this.targets.clear();
      this.boss.clear();
      await this.factory.buildMap(map, onProgress);
      this.world.build(map, this.factory.layerScale);
      if (previous && previous !== map) this.factory.releaseMap(previous);
      this.currentMap = map;
    }
    onProgress(1);
    this.env.build(MAPS[map]);
    if (!this.round) this.enterAttract();
    this.services.ui.emit('mapReady', { map });
  }

  private enterAttract(): void {
    if (!this.currentMap) return;
    this.attract ??= new AttractDirector(this.currentMap);
    this.attract.setMap(this.currentMap);
    this.world.attractPan = true;
    this.crosshair.setVisible(false);
    this.weapon.setVisible(false);
    this.services.audio.setAmbience(this.currentMap);
  }

  async startRound(options: RoundStartOptions, onProgress?: (p: number) => void): Promise<void> {
    this.disposeRound();
    await this.showMap(options.map, onProgress);
    this.targets.clear();
    this.boss.clear();
    this.effects.resetTransient();
    this.attract = null;
    this.world.attractPan = false;
    this.cameras.main.scrollX = (this.cameras.main.getBounds().width - VIEW_W) / 2;
    const profile = this.services.profile();
    this.crosshair.setStyle(profile.equipped.crosshair as CrosshairStyle);
    this.weapon.setSkin(profile.equipped.skin as GunSkinId);
    this.round = new RoundController(
      {
        scene: this,
        services: this.services,
        world: this.world,
        effects: this.effects,
        targets: this.targets,
        env: this.env,
        boss: this.boss,
        crosshair: this.crosshair,
        weapon: this.weapon,
        onEnded: (summary, tutorial) => this.onRoundEnded(summary, tutorial),
      },
      options,
    );
    this.crosshair.setVisible(true);
    this.weapon.setVisible(true);
    this.paused = false;
    this.round.start();
    this.services.ui.emit('roundStarted', {
      mode: options.mode,
      map: options.map,
      tutorial: options.tutorial,
    });
  }

  private onRoundEnded(summary: RoundSummary, tutorial: boolean): void {
    this.crosshair.setVisible(false);
    this.weapon.setVisible(false);
    this.services.ui.emit('roundEnded', { summary, tutorial });
  }

  /** Leave the round and return to the backdrop. */
  endToMenu(): void {
    this.resumeRound();
    this.disposeRound();
    this.targets.clear();
    this.boss.clear();
    this.effects.resetTransient();
    this.env.reset();
    this.services.audio.setMusic('menu', 1.2);
    this.enterAttract();
  }

  private disposeRound(): void {
    if (!this.round) return;
    this.round.dispose();
    this.round = null;
  }

  pauseRound(): void {
    if (!this.round || this.paused) return;
    this.paused = true;
    this.services.audio.setMuffle(0.85);
    this.scene.pause();
  }

  resumeRound(): void {
    if (!this.paused) return;
    this.paused = false;
    this.services.audio.setMuffle(0);
    this.scene.resume();
  }

  quitRound(): void {
    this.resumeRound();
    this.round?.quit();
  }

  get isPaused(): boolean {
    return this.paused;
  }

  applySettings(): void {
    const profile = this.services.profile();
    this.crosshair.setStyle(profile.equipped.crosshair as CrosshairStyle);
    this.weapon.setSkin(profile.equipped.skin as GunSkinId);
    if (this.round && this.round.session.state === 'running') this.weapon.setVisible(true);
  }

  // ------------------------------------------------------------------ input

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    this.usingPad = false;
    this.pointerActive = true;
    this.aim.x = clamp(pointer.x, 0, VIEW_W);
    this.aim.y = clamp(pointer.y, 0, VIEW_H);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    this.usingPad = false;
    this.aim.x = clamp(pointer.x, 0, VIEW_W);
    this.aim.y = clamp(pointer.y, 0, VIEW_H);
    if (!this.round || this.paused) return;
    if (pointer.wasTouch) {
      this.services.ui.emit('touchDetected', {});
      const touches = this.input.manager.pointers.filter((p) => p.isDown).length;
      if (touches >= 2) {
        this.round.reload();
        return;
      }
      this.firesThisFrame.push({ x: this.aim.x, y: this.aim.y });
      return;
    }
    if (pointer.rightButtonDown()) {
      this.round.reload();
      return;
    }
    if (pointer.leftButtonDown()) this.firesThisFrame.push({ x: this.aim.x, y: this.aim.y });
  }

  private pollGamepad(dt: number): number {
    const pad = this.input.gamepad?.total ? this.input.gamepad.getPad(0) : null;
    if (!pad) return 0;
    const sens = this.services.settings().gamepadSensitivity;
    const lx = Math.abs(pad.leftStick.x) > 0.15 ? pad.leftStick.x : 0;
    const ly = Math.abs(pad.leftStick.y) > 0.15 ? pad.leftStick.y : 0;
    if (lx !== 0 || ly !== 0) {
      this.usingPad = true;
      this.aim.x = clamp(this.aim.x + lx * Math.abs(lx) * 1500 * sens * dt, 0, VIEW_W);
      this.aim.y = clamp(this.aim.y + ly * Math.abs(ly) * 1500 * sens * dt, 0, VIEW_H);
    }
    const fireDown = pad.A || pad.R2 > 0.5;
    const reloadDown = pad.X || pad.L1 > 0.5;
    const startDown = pad.buttons[9]?.pressed ?? false;
    if (this.round && !this.paused) {
      if (fireDown && !this.padFireWasDown) this.firesThisFrame.push({ x: this.aim.x, y: this.aim.y });
      if (reloadDown && !this.padReloadWasDown) this.round.reload();
      if (startDown && !this.padStartWasDown && this.round.session.state === 'running')
        this.services.ui.emit('pauseRequested', {});
    }
    this.padFireWasDown = fireDown;
    this.padReloadWasDown = reloadDown;
    this.padStartWasDown = startDown;
    return Math.abs(pad.rightStick.x) > 0.2 ? pad.rightStick.x : 0;
  }

  private handleTrickshot(target: Target): void {
    if (this.round) this.round.trickshot(target);
  }

  private onHidden(): void {
    this.services.audio.suspend();
    if (
      this.round &&
      this.round.session.state === 'running' &&
      !this.paused &&
      this.services.settings().autoPause
    ) {
      this.services.ui.emit('pauseRequested', {});
    }
  }

  private onVisible(): void {
    this.services.audio.resume();
  }

  // ------------------------------------------------------------------ frame

  override update(_time: number, delta: number): void {
    const realDtMs = Math.min(delta, 50);
    const realDt = realDtMs / 1000;
    const stick = this.pollGamepad(realDt);
    const fx = this.round ? this.round.session.effects : this.neutral;
    const worldScale = this.effects.update(realDtMs) * fx.timeScale;
    const worldDt = realDt * worldScale;

    this.world.updateCamera(realDt, {
      pointerX: this.aim.x,
      pointerActive: !!this.round && (this.pointerActive || this.usingPad),
      left: this.services.input.isActionDown('panLeft'),
      right: this.services.input.isActionDown('panRight'),
      stick,
    });
    this.world.update(worldDt, fx);
    this.env.update(worldDt);
    this.targets.viewLeft = this.cameras.main.scrollX;
    this.targets.update(worldDt, this.world.wind, this.round?.session.elapsed ?? 0);
    this.boss.update(worldDt);

    if (this.round) {
      for (const shot of this.firesThisFrame) this.round.fire(shot.x, shot.y);
      this.round.update(realDtMs, this.aim);
      const w = this.round.session.weapon;
      this.crosshair.update(
        realDtMs,
        this.aim.x,
        this.aim.y,
        this.round.reloadFraction,
        w.ammo / w.config.magazineSize,
        w.ammo === 0,
      );
      this.weapon.update(realDtMs, this.aim.x, this.aim.y, w.reloading);
      this.services.audio.setTimeScale(Math.max(0.2, Math.min(1, worldScale)));
    } else {
      this.attract?.update(worldDt, this.targets);
    }
    this.firesThisFrame.length = 0;
    if (this.showHitboxes) this.drawHitboxes();
    else if (this.debugGraphics) this.debugGraphics.clear();
  }

  private drawHitboxes(): void {
    if (!this.debugGraphics) this.debugGraphics = this.add.graphics().setDepth(200);
    const g = this.debugGraphics;
    g.clear();
    for (const t of this.targets.active) {
      if (!t.alive) continue;
      const hb = t.cfg.hitbox;
      g.lineStyle(2, 0x00ff88, 0.9);
      g.strokeEllipse(t.centerX, t.centerY, hb.rx * 2 * t.scale, hb.ry * 2 * t.scale);
      g.lineStyle(1, 0xffff00, 0.9);
      g.strokeEllipse(
        t.centerX,
        t.centerY,
        hb.rx * 2 * t.scale * hb.perfectRatio,
        hb.ry * 2 * t.scale * hb.perfectRatio,
      );
    }
    const info = this.boss.state;
    if (info) {
      const pos = this.boss.position;
      const hb = info.config.hitbox;
      g.lineStyle(2, 0xff4488, 0.9);
      g.strokeEllipse(pos.x + hb.offsetX, pos.y + hb.offsetY, hb.rx * 2, hb.ry * 2);
    }
  }

  debugSnapshot(): DebugSnapshot {
    const s = this.round?.session;
    const b = s?.difficulty.breakdown;
    return {
      fps: this.game.loop.actualFps,
      targets: this.targets.activeCount,
      pool: this.targets.poolSize,
      particles: this.effects.activeParticles,
      phase: s ? `${s.phase.phase.id} (c${s.phase.cycle})` : 'attract',
      difficulty: s?.difficulty.factor ?? 1,
      seed: s?.seed ?? null,
      events: s ? [...s.activeEventIds].join(', ') || '—' : '—',
      env: this.env.count,
      audioVoices: this.services.audio.activeVoices,
      breakdown: b
        ? `acc ${b.accuracy.toFixed(2)} combo ${b.combo.toFixed(2)} react ${b.reaction.toFixed(2)} miss ${b.misses.toFixed(2)} pace ${b.scorePace.toFixed(2)} time ${b.time.toFixed(2)} → ${b.target.toFixed(2)}`
        : '',
    };
  }

  private cleanup(): void {
    this.offAction?.();
    this.game.events.off(Phaser.Core.Events.HIDDEN, this.onHidden, this);
    this.game.events.off(Phaser.Core.Events.VISIBLE, this.onVisible, this);
    this.disposeRound();
    this.env.clear();
    this.targets.destroy();
    this.boss.clear();
    this.effects.destroy();
    this.world.destroy();
    this.crosshair.destroy();
    this.weapon.destroy();
  }
}
