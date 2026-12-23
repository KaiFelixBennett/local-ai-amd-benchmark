import Phaser from 'phaser';
import { Backdrop } from './backdrop';
import { AudioManager } from './audio';
import { CrosshairView, GunView } from './weaponView';
import { Weather } from './weather';
import { ParticleSystem } from './particles';
import { Prop } from './props';
import { PROP_LAYOUTS } from './propLayouts';
import { DebugOverlay } from './debugOverlay';
import { Target } from './target';
import type { GameBridge } from './bridge';
import {
  DEFAULT_SETTINGS,
  EVENTS,
  FIXED_STEP,
  GAME_HEIGHT,
  GAME_WIDTH,
  MODES,
  TARGETS,
} from '../core/config';
import { ComboSystem } from '../core/combo';
import { DifficultyDirector } from '../core/difficulty';
import { EventDirector } from '../core/events';
import type { ActiveEvent } from '../core/events';
import { dailyKey, dailySeed, SeededRandom } from '../core/rng';
import { calculateScore, accuracy, emptyStats } from '../core/scoring';
import { createRoundResult } from '../core/roundResult';
import { SpawnDirector } from '../core/spawn';
import type { SpawnContext } from '../core/spawn';
import { Weapon } from '../core/weapon';
import { CHAIN_RECIPES, chainTarget } from './chains';
import type { ChainTask, FlockTracker } from './interactionTypes';
import type {
  EventKind,
  HudState,
  LocationId,
  RoundConfig,
  ScoreBreakdown,
  RoundStats,
  Settings,
  SpawnSpec,
  TargetKind,
} from '../core/types';
import { translate } from '../core/i18n';

type GameState = 'attract' | 'playing' | 'paused' | 'ended';

export class MainScene extends Phaser.Scene {
  private readonly bridge: GameBridge;
  private readonly audio = new AudioManager();
  private settings: Settings = { ...DEFAULT_SETTINGS };
  private state: GameState = 'attract';
  private config: RoundConfig = { mode: 'classic', location: 'fen', seed: 1 };
  private backdrop: Backdrop | null = null;
  private weather: Weather | null = null;
  private particleGraphics: Phaser.GameObjects.Graphics | null = null;
  private readonly particles = new ParticleSystem(360);
  private gun: GunView | null = null;
  private crosshair: CrosshairView | null = null;
  private debugOverlay: DebugOverlay | null = null;
  private debugRequested = false;
  private targets: Target[] = [];
  private readonly targetPools = new Map<TargetKind, Target[]>();
  private props: Prop[] = [];
  private attractTargets: Target[] = [];
  private targetSequence = 0;
  private pointer = { x: GAME_WIDTH / 2, y: GAME_HEIGHT / 2 };
  private elapsed = 0;
  private remaining = 120;
  private accumulator = 0;
  private hudClock = 0;
  private difficultyClock = 0;
  private attractClock = 0;
  private stats: RoundStats = emptyStats();
  private combo = new ComboSystem(MODES.classic.comboWindow);
  private weapon: Weapon | null = null;
  private spawnDirector: SpawnDirector | null = null;
  private eventDirector: EventDirector | null = null;
  private readonly difficulty = new DifficultyDirector();
  private currentEvent: ActiveEvent | null = null;
  private chainQueue: ChainTask[] = [];
  private recentHits: number[] = [];
  private readonly flockTrackers = new Map<number, FlockTracker>();
  private reactionTotal = 0;
  private bestBreakdown: ScoreBreakdown | null = null;
  private slowUntil = 0;
  private propMultiplierUntil = 0;
  private lastChainAt = -10000;
  private hitstopUntil = 0;
  private windDirection = 1;
  private tutorialStep = 0;
  private tutorialTargetSpawned = false;
  private tutorialPropSpawned = false;
  private random = new SeededRandom(1);
  private readonly bossPhases = new Map<number, number>();

  constructor(bridge: GameBridge) {
    super('MainScene');
    this.bridge = bridge;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#101c26');
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.keyboard?.on('keydown', this.onKeyDown, this);
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.createAttract();
  }

  private onVisibilityChange = (): void => {
    if (document.hidden && this.state === 'playing') {
      this.pause();
      this.bridge.emit('autoPause');
    }
  };

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    this.pointer.x = pointer.x;
    this.pointer.y = pointer.y;
    this.crosshair?.move(this.pointer.x, this.pointer.y);
  }

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.state !== 'playing') return;
    this.pointer.x = pointer.x;
    this.pointer.y = pointer.y;
    this.crosshair?.move(this.pointer.x, this.pointer.y);
    if (pointer.button === 2) this.reload();
    else if (pointer.button === 0) this.shoot();
  }

  private onKeyDown(event: KeyboardEvent): void {
    const target = event.target;
    if (
      target instanceof HTMLInputElement ||
      target instanceof HTMLSelectElement ||
      target instanceof HTMLTextAreaElement
    )
      return;
    if (event.key === 'F3' && import.meta.env.DEV) {
      event.preventDefault();
      this.debugRequested = !this.debugRequested;
      this.debugOverlay?.setVisible(this.debugRequested);
      return;
    }
    if (event.key === 'Escape' || event.key.toLowerCase() === 'p') {
      event.preventDefault();
      this.bridge.emit(this.state === 'paused' ? 'resumeRequest' : 'pauseRequest');
      return;
    }
    if (this.state === 'playing' && event.key.toLowerCase() === this.settings.reloadKey)
      this.reload();
  }

  startRound(config: RoundConfig): void {
    this.clearWorld();
    this.config = { ...config };
    if (config.mode === 'daily' && !config.tutorial) this.config.seed = dailySeed();
    this.settings = { ...this.bridge.save.get().settings };
    this.settings.crosshairColor = this.bridge.save.get()
      .selectedCrosshair as Settings['crosshairColor'];
    const mode = MODES[this.config.mode];
    this.stats = emptyStats();
    this.combo = new ComboSystem(mode.comboWindow);
    this.weapon = new Weapon({
      magazine: mode.magazine,
      reserve: config.tutorial ? Infinity : mode.reserve,
      reloadTime: mode.reloadTime,
      autoReload: config.tutorial ? false : mode.autoReload,
    });
    this.spawnDirector = new SpawnDirector(
      this.config.seed,
      this.config.mode,
      this.config.location,
    );
    this.eventDirector = new EventDirector(
      this.config.seed,
      this.config.mode,
      this.config.location,
    );
    this.difficulty.factor = 1;
    this.elapsed = 0;
    this.remaining = config.tutorial ? 45 : mode.duration;
    this.accumulator = 0;
    this.hudClock = 0;
    this.difficultyClock = 0;
    this.currentEvent = null;
    this.chainQueue = [];
    this.recentHits = [];
    this.flockTrackers.clear();
    this.bossPhases.clear();
    this.reactionTotal = 0;
    this.bestBreakdown = null;
    this.slowUntil = 0;
    this.propMultiplierUntil = 0;
    this.lastChainAt = -10000;
    this.hitstopUntil = 0;
    this.tutorialStep = 0;
    this.tutorialTargetSpawned = false;
    this.tutorialPropSpawned = false;
    this.random = new SeededRandom(this.config.seed ^ 0x51f15e);
    this.windDirection = this.random.next() > 0.5 ? 1 : -1;
    this.state = 'playing';
    this.createWorld(this.config.location);
    this.createGunAndCrosshair();
    this.audio.unlock();
    this.audio.setVolumes(this.settings);
    this.audio.startAmbience(this.config.location);
    this.audio.startMusic();
    this.audio.setIntensity(this.config.mode === 'blitz' ? 0.8 : 0.35);
    this.bridge.emit('roundStart', this.config);
    this.emitHud();
    this.createDebug();
  }

  pause(): void {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    this.audio.setIntensity(0.08);
    this.emitHud();
  }

  resume(): void {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.accumulator = 0;
    this.audio.setIntensity(this.config.mode === 'blitz' ? 0.8 : 0.45);
    this.emitHud();
  }

  restart(): void {
    this.startRound(this.config);
  }

  finishRound(): void {
    if (this.state === 'paused') this.state = 'playing';
    this.endRound();
  }

  quit(): void {
    this.audio.stopRound();
    this.createAttract(this.config.location);
    this.bridge.emitHud({ ...this.emptyHud(), visible: false });
  }

  showAttract(location?: LocationId): void {
    this.audio.stopRound();
    this.createAttract(location ?? this.config.location);
    this.bridge.emitHud({ ...this.emptyHud(), visible: false });
  }

  setSettings(settings: Settings): void {
    this.settings = { ...settings };
    this.audio.setVolumes(settings);
    this.crosshair?.setSettings(settings);
    this.gun?.setFlashesEnabled(!settings.reducedFlashes);
    this.weather?.setSettings(settings);
    if (this.gun) {
      const skin = this.bridge.save.get().selectedSkin;
      this.gun.setSkin(skin === 'brass' ? '#d6a84f' : skin === 'moon' ? '#8f83c9' : '#9a6748');
    }
  }

  playUi(): void {
    this.audio.play('ui');
  }

  unlockAudio(): void {
    this.audio.unlock();
    this.audio.setVolumes(this.settings);
    if (this.state === 'playing') {
      this.audio.startAmbience(this.config.location);
      this.audio.startMusic();
    } else if (this.state === 'attract') {
      this.audio.startAmbience(this.config.location);
      this.audio.startMusic();
      this.audio.setIntensity(0.16);
    }
  }

  private createAttract(location: LocationId = 'fen'): void {
    this.clearWorld();
    this.state = 'attract';
    this.config.location = location;
    this.createWorld(location);
    this.attractClock = 0;
    for (let index = 0; index < 4; index += 1) {
      const kind: TargetKind = (['moor', 'swift', 'corkscrew', 'glider'] as const)[index] ?? 'moor';
      const target = this.acquireTarget(this.makeAttractSpec(kind, index));
      this.attractTargets.push(target);
    }
    this.audio.setIntensity(0.16);
    this.createDebug();
  }

  private createWorld(location: LocationId): void {
    this.backdrop = new Backdrop(this, location);
    this.backdrop.far.setDepth(0);
    this.backdrop.mid.setDepth(1);
    this.backdrop.foreground.setDepth(10);
    this.createProps(location);
    this.weather = new Weather(this, location, this.settings);
    this.particleGraphics = this.add.graphics().setDepth(30);
  }

  private createGunAndCrosshair(): void {
    this.gun = new GunView(this);
    const skin = this.bridge.save.get().selectedSkin;
    this.gun.setSkin(skin === 'brass' ? '#d6a84f' : skin === 'moon' ? '#8f83c9' : '#9a6748');
    this.gun.setFlashesEnabled(!this.settings.reducedFlashes);
    this.crosshair = new CrosshairView(this, this.settings);
    this.crosshair.move(this.pointer.x, this.pointer.y);
  }

  private createProps(location: LocationId): void {
    for (const [kind, x, y, scale] of PROP_LAYOUTS[location]) {
      this.props.push(new Prop(this, kind, this.props.length, x, y, scale));
    }
  }

  private makeAttractSpec(kind: TargetKind, index: number): SpawnSpec {
    const direction = index % 2 === 0 ? 1 : -1;
    const x = direction > 0 ? -100 : 1380;
    const targetX = direction > 0 ? 1380 : -100;
    return {
      kind,
      path: kind === 'corkscrew' ? 'spiral' : kind === 'glider' ? 'depth' : 'sine',
      x,
      y: 180 + index * 95,
      targetX,
      targetY: 260 + index * 70,
      controlX: 640,
      controlY: 100 + index * 110,
      speed: 100 + index * 20,
      scale: TARGETS[kind].size,
      depth: 0.4 + index * 0.1,
      duration: 24000 + index * 3000,
      groupId: 0,
      phase: index * 1.7,
      eventBoost: false,
    };
  }

  private acquireTarget(spec: SpawnSpec): Target {
    let pool = this.targetPools.get(spec.kind);
    if (!pool) {
      pool = [];
      this.targetPools.set(spec.kind, pool);
    }
    let target = pool.pop();
    if (!target) {
      target = new Target(this, spec.kind, this.targetSequence);
      this.targetSequence += 1;
      this.add.existing(target);
    }
    target.reset(spec);
    if (spec.kind.startsWith('boss')) this.bossPhases.delete(target.id);
    target.setVariant(this.config.location);
    target.setDepth(5);
    this.targets.push(target);
    return target;
  }

  private releaseTarget(target: Target): void {
    const index = this.targets.indexOf(target);
    if (index >= 0) this.targets.splice(index, 1);
    const attractIndex = this.attractTargets.indexOf(target);
    if (attractIndex >= 0) this.attractTargets.splice(attractIndex, 1);
    target.release();
    const pool = this.targetPools.get(target.kind) ?? [];
    pool.push(target);
    this.targetPools.set(target.kind, pool);
  }

  private spawnSpecs(specs: SpawnSpec[]): void {
    for (const spec of specs) {
      const target = this.acquireTarget(spec);
      if (spec.kind.startsWith('boss')) this.announceBoss(target);
    }
  }

  private spawnContext(): SpawnContext {
    const mode = MODES[this.config.mode];
    const phase = Number.isFinite(mode.duration)
      ? Math.max(0, Math.min(1, 1 - this.remaining / mode.duration))
      : Math.min(1, this.elapsed / 120000);
    let active = 0;
    for (const target of this.targets) if (target.hittable) active += 1;
    return {
      elapsed: this.elapsed,
      delta: FIXED_STEP,
      activeCount: active,
      difficulty: this.difficulty.factor,
      event: this.currentEvent?.kind ?? null,
      phase,
    };
  }

  update(_time: number, delta: number): void {
    const safeDelta = Math.min(250, this.game.loop.rawDelta || delta);
    if (this.state === 'attract') {
      this.updateAttract(safeDelta);
      this.renderWorld(safeDelta);
      return;
    }
    if (this.state !== 'playing') {
      this.renderWorld(safeDelta);
      return;
    }
    this.accumulator += safeDelta;
    let steps = 0;
    while (this.accumulator >= FIXED_STEP && steps < 12 && this.state === 'playing') {
      this.fixedUpdate(FIXED_STEP);
      this.accumulator -= FIXED_STEP;
      steps += 1;
    }
    this.hudClock += safeDelta;
    if (this.hudClock >= 80) {
      this.hudClock = 0;
      this.emitHud();
    }
    this.renderWorld(safeDelta);
  }

  private updateAttract(delta: number): void {
    this.attractClock += delta;
    for (let index = this.targets.length - 1; index >= 0; index -= 1) {
      const target = this.targets[index];
      if (!target) continue;
      target.update(delta);
      if (target.escaped) this.releaseTarget(target);
    }
    for (const prop of this.props) prop.update(delta);
    if (this.attractClock > 1700 && this.targets.length < 6) {
      this.attractClock = 0;
      const kind = this.random.pick(['moor', 'swift', 'corkscrew', 'glider', 'gold'] as const);
      const target = this.acquireTarget(this.makeAttractSpec(kind, this.targets.length));
      this.attractTargets.push(target);
    }
    this.weather?.update(delta);
    this.particles.update(delta);
  }

  private fixedUpdate(delta: number): void {
    if (!this.weapon || !this.spawnDirector || !this.eventDirector) return;
    this.elapsed += delta;
    const mode = MODES[this.config.mode];
    if (Number.isFinite(mode.duration) && !this.config.tutorial) {
      this.remaining = Math.max(0, this.remaining - delta / 1000);
    } else if (!this.config.tutorial) {
      this.remaining = this.elapsed / 1000;
    }
    this.combo.update(this.elapsed);
    const wasReloading = this.weapon.state === 'reloading';
    const reloaded = this.weapon.update(this.elapsed);
    if (reloaded && wasReloading) {
      this.audio.play('reload');
      if (this.tutorialStep === 1) this.advanceTutorialReload();
    }

    const previousEvent = this.currentEvent;
    this.currentEvent = this.config.tutorial ? null : this.eventDirector.update(this.elapsed);
    if (this.currentEvent && this.currentEvent !== previousEvent)
      this.announceEvent(this.currentEvent);
    if (!this.currentEvent) this.weather?.setEvent(null);
    else this.weather?.setEvent(this.currentEvent.kind);

    const timeScale =
      this.currentEvent?.kind === 'timeRift' || this.slowUntil > this.elapsed ? 0.48 : 1;
    const wind =
      this.currentEvent?.kind === 'wind' || this.currentEvent?.kind === 'storm'
        ? 32 * this.windDirection
        : this.config.location === 'cliffs'
          ? 8 * this.windDirection
          : 0;
    const specs = this.config.tutorial
      ? []
      : this.spawnDirector.update({
          ...this.spawnContext(),
          delta,
        });
    this.spawnSpecs(specs);

    const frozen = this.elapsed < this.hitstopUntil;
    for (let index = this.targets.length - 1; index >= 0; index -= 1) {
      const target = this.targets[index];
      if (!target) continue;
      target.setFog(this.currentEvent?.kind === 'fog' ? 0.75 : 0);
      if (!frozen) target.update(delta, wind, timeScale);
      if (target.escaped || (!target.hittable && target.alpha <= 0.01)) this.releaseTarget(target);
    }
    for (const prop of this.props) prop.update(delta);
    this.updateChains();
    this.particles.update(delta);
    this.weather?.update(delta);

    this.difficultyClock += delta;
    if (this.difficultyClock >= 5000) {
      this.difficultyClock = 0;
      const hitRate = accuracy(this.stats);
      this.difficulty.update({
        accuracy: hitRate,
        averageReaction: this.stats.hits > 0 ? this.reactionTotal / this.stats.hits : 0,
        combo: this.combo.combo,
        misses: this.stats.misses,
        shots: this.stats.shots,
        remainingRatio: Number.isFinite(mode.duration) ? this.remaining / mode.duration : 0.5,
        score: this.stats.score,
      });
    }
    const phaseProgress = Number.isFinite(mode.duration)
      ? 1 - Math.max(0, this.remaining) / mode.duration
      : Math.min(1, this.elapsed / 300000);
    const intensity = Math.min(
      1,
      0.25 +
        phaseProgress * 0.15 +
        this.combo.combo / 35 +
        (this.currentEvent ? 0.25 : 0) +
        (this.config.mode === 'blitz' ? 0.2 : 0),
    );
    this.audio.setIntensity(intensity);

    if (this.config.tutorial) this.updateTutorial();
    if (
      this.config.mode === 'precision' &&
      !this.config.tutorial &&
      this.weapon.ammo === 0 &&
      this.weapon.reserve === 0 &&
      this.weapon.state === 'empty'
    ) {
      this.endRound();
      return;
    }
    if (this.remaining <= 0 && Number.isFinite(mode.duration) && !this.config.tutorial)
      this.endRound();
  }

  private renderWorld(delta: number): void {
    this.backdrop?.update(delta, this.pointer.x, this.pointer.y);
    this.weather?.render();
    if (this.particleGraphics) {
      this.particleGraphics.clear();
      this.particles.render(this.particleGraphics);
    }
    this.crosshair?.update(delta);
    if (this.weapon && this.gun)
      this.gun.update(delta, this.weapon.state === 'reloading', this.weapon.reloadProgress);
    this.updateDebug();
  }

  private shoot(): void {
    if (!this.weapon || this.state !== 'playing') return;
    const wasReloading = this.weapon.state === 'reloading';
    const result = this.weapon.fire(this.elapsed);
    if (result === 'reloading') return;
    if (result === 'empty') {
      this.audio.play('empty');
      if (!wasReloading && this.weapon.state === 'reloading') this.audio.play('reload');
      this.emitHud();
      return;
    }
    this.stats.shots += 1;
    this.audio.play('shot', this.stats.shots % 4);
    this.gun?.shoot();
    this.crosshair?.shoot();
    this.shake(2.2);
    const density = this.settings.particleDensity;
    this.particles.burst(
      this.pointer.x,
      this.pointer.y,
      [0xffd27a, 0xf4a261, 0xd9e2cf],
      Math.max(2, Math.round(5 * density)),
      110,
      'spark',
    );
    this.particles.spawn(
      this.pointer.x,
      this.pointer.y,
      -25,
      -45,
      650,
      10,
      0xb8c4b5,
      'circle',
      -10,
    );

    const target = this.findTargetAt(this.pointer.x, this.pointer.y);
    if (target) {
      const hit = target.hitTest(this.pointer.x, this.pointer.y);
      if (hit) {
        this.handleTargetHit(target, hit.perfect, hit.precision);
        return;
      }
    }
    const prop = this.findPropAt(this.pointer.x, this.pointer.y);
    if (prop) {
      this.handlePropHit(prop);
      return;
    }
    this.handleMiss();
  }

  private reload(): void {
    if (!this.weapon || this.state !== 'playing') return;
    if (this.weapon.state === 'reloading') {
      if (this.weapon.cancelReload()) this.audio.play('ui');
      return;
    }
    if (this.weapon.reload(this.elapsed)) this.audio.play('reload');
    else this.audio.play('empty');
    this.emitHud();
  }

  private findTargetAt(x: number, y: number): Target | null {
    const sorted = [...this.targets].sort((a, b) => b.depthValue - a.depthValue);
    for (const target of sorted) if (target.hitTest(x, y)) return target;
    return null;
  }

  private findPropAt(x: number, y: number): Prop | null {
    for (let index = this.props.length - 1; index >= 0; index -= 1) {
      const prop = this.props[index];
      if (prop?.hitTest(x, y)) return prop;
    }
    return null;
  }

  private handleTargetHit(target: Target, perfect: boolean, precision: number): void {
    const config = TARGETS[target.kind];
    const registered = target.registerHit(perfect, precision);
    this.reactionTotal += target.age;
    this.stats.hits += 1;
    if (!this.stats.hitTypes.includes(target.kind)) this.stats.hitTypes.push(target.kind);
    const comboResult = this.combo.hit(this.elapsed, perfect);
    this.stats.highestCombo = this.combo.highest;
    this.crosshair?.hit();
    this.audio.playTarget(target.kind, perfect);
    this.shake(target.kind.startsWith('boss') ? 5 : perfect ? 3.2 : 2);
    const density = this.settings.particleDensity;
    const color = Phaser.Display.Color.HexStringToColor(config.color).color;
    this.particles.burst(
      target.x,
      target.y,
      [color, 0xfff0c2, 0x26363a],
      Math.max(3, Math.round((perfect ? 14 : 9) * density)),
      190,
      'feather',
    );

    if (target.kind === 'decoy') {
      this.stats.score = Math.max(0, this.stats.score - 200);
      if (!this.config.tutorial && Number.isFinite(MODES[this.config.mode].duration))
        this.remaining = Math.max(0, this.remaining - 3);
      this.combo.reset();
      this.audio.play('decoy');
      this.popup(target.x, target.y, this.text('feedback.decoy'), '#ff9bb0', true);
      this.particles.burst(target.x, target.y, [0xef8fa5, 0x8ed6c4, 0xfff0c2], 18, 240, 'feather');
      return;
    }

    if (perfect) {
      this.stats.perfectHits += 1;
      this.hitstopUntil = this.elapsed + 35;
      if (!this.settings.reducedFlashes)
        this.particles.burst(target.x, target.y, [0xffffff, 0xffd76a], 5, 100, 'spark');
    }
    this.recentHits.push(this.elapsed);
    this.recentHits = this.recentHits.filter((time) => this.elapsed - time <= 320);
    let flatBonus = perfect ? 60 : 0;
    const longshot = target.depthValue > 0.72 || Math.hypot(target.x - 640, target.y - 360) > 430;
    const trick = this.currentEvent !== null || this.elapsed - this.lastChainAt < 2500;
    if (longshot) flatBonus += 100;
    if (trick) flatBonus += 150;
    if (this.recentHits.length >= 2) {
      flatBonus += (this.recentHits.length - 1) * 180;
      if (this.recentHits.length === 3)
        this.popup(640, 145, `${this.text('feedback.multikill')} +360`, '#ffd76a', true);
    }
    if ((target.kind === 'flock' || target.kind === 'gold') && target.spec.groupId > 0) {
      const tracker = this.flockTrackers.get(target.spec.groupId) ?? {
        ids: new Set<number>(),
        startedAt: this.elapsed,
        awarded: false,
      };
      tracker.ids.add(target.id);
      if (this.elapsed - tracker.startedAt > 3000) {
        tracker.ids.clear();
        tracker.startedAt = this.elapsed;
      }
      tracker.ids.add(target.id);
      this.flockTrackers.set(target.spec.groupId, tracker);
      if (!tracker.awarded && tracker.ids.size >= 3) {
        tracker.awarded = true;
        flatBonus += 500;
        this.popup(target.x, target.y - 45, `${this.text('feedback.flock')} +500`, '#9fffd8', true);
        this.audio.play('combo');
      }
    }
    if (target.kind === 'gold' && this.currentEvent?.kind === 'storm') this.stats.goldInStorm += 1;

    const base = registered.destroyed
      ? config.base
      : Math.max(35, Math.round(config.base * (target.kind.startsWith('boss') ? 0.12 : 0.18)));
    let eventMultiplier = this.currentEvent?.multiplier ?? 1;
    if (this.propMultiplierUntil > this.elapsed) eventMultiplier *= 1.5;
    const breakdown = calculateScore({
      base,
      speed: target.spec.speed,
      depth: target.depthValue,
      size: target.scaleX,
      referenceSize: config.size,
      precision,
      perfect,
      combo: this.combo.combo,
      remainingRatio: Number.isFinite(MODES[this.config.mode].duration)
        ? this.remaining / MODES[this.config.mode].duration
        : 0.5,
      eventMultiplier,
      flatBonus: flatBonus * MODES[this.config.mode].scoreFactor,
    });
    this.stats.score += breakdown.total;
    this.stats.eventBonuses += Math.max(0, breakdown.event);
    if (breakdown.total > this.stats.bestHit) {
      this.stats.bestHit = breakdown.total;
      this.bestBreakdown = breakdown;
    }
    const label = registered.armorHit
      ? `${this.text('feedback.armor')} ${registered.health}/${registered.maxHealth}`
      : `+${breakdown.total}`;
    this.popup(target.x, target.y, label, perfect ? '#fff0a6' : '#e9fff1', perfect);
    if (perfect)
      this.popup(target.x, target.y - 34, this.text('feedback.perfect'), '#9fffd8', false);
    if (comboResult.milestone) {
      this.popup(
        640,
        175,
        `${this.text('feedback.combo')} ×${comboResult.combo}!`,
        '#ffd76a',
        true,
      );
      this.audio.play('combo');
    }

    if (target.kind.startsWith('boss'))
      this.handleBossHit(target, registered.health, registered.maxHealth, registered.bossDefeated);
    if (this.config.tutorial && this.tutorialStep === 0) {
      this.tutorialStep = 1;
      this.bridge.emit('tutorialStep', 1);
    }
    this.emitHud();
  }

  private handleBossHit(
    target: Target,
    health: number,
    maxHealth: number,
    defeated: boolean,
  ): void {
    const ratio = health / Math.max(1, maxHealth);
    const phase = ratio <= 0.33 ? 3 : ratio <= 0.66 ? 2 : 1;
    const previous = this.bossPhases.get(target.id) ?? 1;
    if (phase > previous && !defeated) {
      this.bossPhases.set(target.id, phase);
      target.spec.duration *= 0.88;
      this.spawnSpecs(
        this.spawnDirector?.spawnNow(
          target.kind === 'bossAcrobat' ? 'swift' : 'moor',
          this.spawnContext(),
          2,
          true,
        ) ?? [],
      );
      this.popup(640, 150, `${this.text('feedback.phase')} ${phase}!`, '#ffd76a', true);
      this.audio.play('event');
    }
    if (defeated) {
      this.stats.bossesDefeated += 1;
      this.stats.score += 1500;
      this.addTimeBonus(4);
      this.popup(
        target.x,
        target.y - 60,
        `${this.text('feedback.bossDefeated')} +1500`,
        '#ffd76a',
        true,
      );
      this.particles.burst(target.x, target.y, [0xffd76a, 0x9fffd8, 0xffffff], 35, 300, 'feather');
      this.audio.play('rare');
      this.shake(8);
    }
  }

  private addTimeBonus(seconds: number): void {
    if (this.config.tutorial) return;
    if (Number.isFinite(MODES[this.config.mode].duration)) this.remaining += seconds;
    else this.stats.score += Math.round(seconds * 100);
  }

  private handleMiss(): void {
    this.stats.misses += 1;
    this.combo.miss();
    for (const target of this.targets) {
      if (target.hittable && Math.hypot(target.x - this.pointer.x, target.y - this.pointer.y) < 170)
        target.fleeFrom(this.pointer.x, this.pointer.y);
    }
    this.particles.burst(this.pointer.x, this.pointer.y, [0x899b91, 0xc1c9b4], 4, 70, 'circle');
  }

  private handlePropHit(prop: Prop): void {
    if (!prop.trigger()) return;
    this.stats.hits += 1;
    this.combo.hit(this.elapsed, false);
    this.stats.highestCombo = this.combo.highest;
    this.crosshair?.hit();
    const base =
      prop.kind === 'water'
        ? 60
        : prop.kind === 'lighthouse' || prop.kind === 'moonwell'
          ? 250
          : 110;
    const breakdown = calculateScore({
      base,
      speed: 80,
      depth: 0.5,
      size: 1,
      referenceSize: 1,
      precision: 0.5,
      perfect: false,
      combo: this.combo.combo,
      remainingRatio: 0.5,
      eventMultiplier: this.currentEvent?.multiplier ?? 1,
      flatBonus: 0,
    });
    this.stats.score += breakdown.total;
    this.popup(prop.x, prop.y - 35, `+${breakdown.total}`, '#ffe08a', false);
    this.audio.play(prop.kind === 'water' ? 'splash' : 'chain');
    this.particles.burst(
      prop.x,
      prop.y,
      [0xffd76a, 0x9fffd8, 0xffffff],
      10,
      150,
      prop.kind === 'water' ? 'circle' : 'spark',
    );
    this.applyPropEffect(prop);
    this.emitHud();
  }

  private applyPropEffect(prop: Prop): void {
    const context = this.spawnContext();
    switch (prop.kind) {
      case 'windmill':
        this.startChain(prop);
        this.spawnSpecs(this.spawnDirector?.spawnNow('flock', context, 3) ?? []);
        break;
      case 'lantern':
        this.slowUntil = this.elapsed + 4000;
        this.startChain(prop);
        break;
      case 'cans':
        this.startChain(prop);
        break;
      case 'sign':
        this.spawnSpecs(
          this.spawnDirector?.spawnNow(this.random.pick(['gold', 'fog'] as const), context, 1) ??
            [],
        );
        break;
      case 'bell':
        this.addTimeBonus(2);
        this.startChain(prop);
        break;
      case 'scarecrow':
        for (const target of this.targets)
          if (Math.hypot(target.x - prop.x, target.y - prop.y) < 420)
            target.fleeFrom(prop.x, prop.y);
        this.spawnSpecs(this.spawnDirector?.spawnNow('flock', context, 4) ?? []);
        break;
      case 'pumpkin':
        if (this.config.tutorial && this.tutorialStep === 2) {
          this.completeTutorial();
          return;
        }
        this.addTimeBonus(3);
        break;
      case 'mushroom':
        this.slowUntil = this.elapsed + 3500;
        this.spawnSpecs(this.spawnDirector?.spawnNow('fog', context, 2) ?? []);
        break;
      case 'water':
        this.spawnSpecs(this.spawnDirector?.spawnNow('glider', context, 2) ?? []);
        break;
      case 'bucket':
        this.startChain(prop);
        break;
      case 'treeHole':
        this.startChain(prop);
        break;
      case 'reeds':
        this.spawnSpecs(this.spawnDirector?.spawnNow('flock', context, 6) ?? []);
        break;
      case 'wagon':
        this.spawnSpecs(this.spawnDirector?.spawnNow('gold', context, 2) ?? []);
        break;
      case 'weatherVane':
        this.forceEvent(this.random.pick(['wind', 'storm'] as const));
        this.startChain(prop);
        break;
      case 'bottle':
        this.propMultiplierUntil = this.elapsed + 8000;
        this.popup(prop.x, prop.y - 60, this.text('feedback.propBonus'), '#ffd76a', true);
        break;
      case 'firefly':
        this.forceEvent('fireflies');
        break;
      case 'ghostLight':
        this.slowUntil = this.elapsed + 3000;
        this.spawnSpecs(this.spawnDirector?.spawnNow('fog', context, 2) ?? []);
        break;
      case 'lighthouse':
        this.forceEvent('storm');
        this.spawnSpecs(this.spawnDirector?.spawnNow('gold', context, 3) ?? []);
        break;
      case 'moonwell':
        this.forceEvent('moon');
        this.spawnSpecs(this.spawnDirector?.spawnNow('gold', context, 2) ?? []);
        break;
      case 'driftwood':
        this.spawnSpecs(this.spawnDirector?.spawnNow('flock', context, 2) ?? []);
        break;
    }
  }

  private startChain(prop: Prop): void {
    const recipe = CHAIN_RECIPES[prop.kind];
    if (!recipe || recipe.length === 0) return;
    const total = recipe.length + 1;
    recipe.forEach((station, index) => {
      this.chainQueue.push({
        at: this.elapsed + 260 * (index + 1),
        station,
        x: prop.x,
        y: prop.y,
        step: index + 2,
        total,
      });
    });
    this.lastChainAt = this.elapsed;
    this.bridge.emitToast('toast.chain', 'success');
  }

  private updateChains(): void {
    if (this.chainQueue.length === 0) return;
    const due = this.chainQueue.filter((task) => task.at <= this.elapsed);
    this.chainQueue = this.chainQueue.filter((task) => task.at > this.elapsed);
    for (const task of due) this.applyChainStation(task);
  }

  private applyChainStation(task: ChainTask): void {
    const bonus = 150 * task.step;
    this.stats.score += bonus;
    this.stats.chainBonus += bonus;
    this.lastChainAt = this.elapsed;
    this.popup(
      task.x,
      task.y - 45,
      `${this.text('feedback.chain')} ${task.step}/${task.total}  +${bonus}`,
      '#9fffd8',
      true,
    );
    this.audio.play('chain');
    const prop = this.props.find((item) => item.kind === task.station);
    if (prop) {
      prop.trigger();
      this.particles.burst(prop.x, prop.y, [0xffd76a, 0x9fffd8], 8, 130, 'spark');
    }
    const targetKind = chainTarget(task.station);
    if (targetKind)
      this.spawnSpecs(
        this.spawnDirector?.spawnNow(
          targetKind,
          this.spawnContext(),
          targetKind === 'flock' ? 5 : 3,
        ) ?? [],
      );
    if (task.station === 'bonus') {
      this.addTimeBonus(2);
      this.propMultiplierUntil = this.elapsed + 6000;
    }
    if (task.step === task.total) {
      this.stats.chainsTriggered += 1;
      this.stats.longestChain = Math.max(this.stats.longestChain, task.total);
      this.bridge.emitToast('toast.chain', 'success');
    }
  }

  private forceEvent(kind: EventKind): void {
    if (!this.eventDirector) return;
    this.currentEvent = this.eventDirector.force(kind, this.elapsed);
    this.weather?.setEvent(kind);
    this.announceEvent(this.currentEvent);
  }

  private announceEvent(event: ActiveEvent): void {
    this.audio.play('event');
    this.bridge.emit('eventBanner', EVENTS[event.kind].announcementKey, event.kind);
    this.popup(
      640,
      115,
      translate(this.settings.language, EVENTS[event.kind].announcementKey),
      '#ffd76a',
      true,
    );
  }

  private announceBoss(target: Target): void {
    this.audio.play('boss');
    this.bridge.emitToast('toast.boss', 'warn');
    this.popup(
      640,
      150,
      translate(this.settings.language, TARGETS[target.kind].nameKey),
      '#ffd76a',
      true,
    );
  }

  private text(key: string): string {
    return translate(this.settings.language, key);
  }

  private popup(x: number, y: number, text: string, color: string, big: boolean): void {
    if (this.settings.reducedMotion && big) return;
    const label = this.add
      .text(x, y, text, {
        fontFamily: 'Trebuchet MS, Arial, sans-serif',
        fontSize: big ? '22px' : '18px',
        fontStyle: 'bold',
        color,
        stroke: '#17262b',
        strokeThickness: 4,
      })
      .setOrigin(0.5)
      .setDepth(60);
    this.tweens.add({
      targets: label,
      y: y - 58,
      alpha: 0,
      scaleX: big ? 1.15 : 1,
      scaleY: big ? 1.15 : 1,
      duration: big ? 850 : 650,
      ease: 'Cubic.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  private shake(amount: number): void {
    if (this.settings.reducedMotion || this.settings.screenShake <= 0) return;
    this.cameras.main.shake(90, amount * this.settings.screenShake);
  }

  private updateTutorial(): void {
    if (this.tutorialStep === 0 && !this.tutorialTargetSpawned && this.elapsed > 500) {
      this.tutorialTargetSpawned = true;
      this.spawnSpecs([
        {
          kind: 'moor',
          path: 'stop',
          x: 640,
          y: 330,
          targetX: 640,
          targetY: 330,
          controlX: 640,
          controlY: 330,
          speed: 0,
          scale: 1.25,
          depth: 0.6,
          duration: 60000,
          groupId: 0,
          phase: 0,
          eventBoost: false,
        },
      ]);
      this.bridge.emit('tutorialStep', 0);
    }
    if (this.tutorialStep === 2 && !this.tutorialPropSpawned) {
      this.tutorialPropSpawned = true;
      const pumpkin = this.props.find((prop) => prop.kind === 'pumpkin');
      if (pumpkin) pumpkin.cooldown = 0;
      pumpkin?.setHighlight(true);
      this.bridge.emit('tutorialStep', 2);
    }
  }

  private advanceTutorialReload(): void {
    if (!this.weapon || this.weapon.ammo < this.weapon.magazine) return;
    this.tutorialStep = 2;
    this.bridge.emit('tutorialStep', 2);
  }

  private completeTutorial(): void {
    this.tutorialStep = 3;
    this.bridge.emit('tutorialStep', 3);
    this.bridge.emit('tutorialComplete');
  }

  private endRound(): void {
    if (this.state !== 'playing') return;
    this.state = 'ended';
    const finalStats: RoundStats = {
      ...this.stats,
      hitTypes: [...this.stats.hitTypes],
      reactionTime: this.stats.hits > 0 ? this.reactionTotal / this.stats.hits : 0,
    };
    const key = this.scoreKey();
    const previousBest = this.bridge.save.best(key);
    const result = createRoundResult({
      stats: finalStats,
      mode: this.config.mode,
      location: this.config.location,
      seed: this.config.seed,
      elapsed: this.elapsed,
      previousBest,
      level: this.bridge.save.get().level,
      bestHitBreakdown: this.bestBreakdown,
    });
    const rank = result.rank;
    this.audio.stopRound();
    if (['S', 'SS', 'SSS'].includes(rank)) {
      this.particles.burst(640, 180, [0xffd76a, 0x9fffd8, 0xef8fa5, 0xffffff], 45, 300, 'feather');
    }
    this.emitHud(true);
    this.bridge.emitRoundEnd(result);
    if (this.config.mode === 'endless' || this.config.mode === 'zen')
      this.remaining = this.elapsed / 1000;
  }

  private scoreKey(): string {
    if (this.config.mode === 'daily') return `daily:${dailyKey()}:${this.config.location}`;
    return `${this.config.mode}:${this.config.location}`;
  }

  private emptyHud(): HudState {
    return {
      visible: false,
      score: 0,
      time: 0,
      combo: 0,
      multiplier: 1,
      comboProgress: 0,
      ammo: 0,
      magazine: 6,
      reserve: 0,
      reloading: false,
      reloadProgress: 0,
      eventName: '',
      eventTime: 0,
      eventMultiplier: 1,
      bossName: '',
      bossHealth: 0,
      bossMaxHealth: 0,
      challengeText: '',
      challengeProgress: 0,
      tutorialStep: 0,
      mode: this.config.mode,
      location: this.config.location,
    };
  }

  private emitHud(forceHide = false): void {
    if (!this.weapon) {
      this.bridge.emitHud(this.emptyHud());
      return;
    }
    const mode = MODES[this.config.mode];
    const boss = this.targets.find((target) => target.kind.startsWith('boss') && target.hittable);
    const challenge = this.currentChallenge();
    const eventName = this.currentEvent?.kind ?? '';
    const state: HudState = {
      visible: !forceHide && (this.state === 'playing' || this.state === 'paused'),
      score: this.stats.score,
      time:
        Number.isFinite(mode.duration) && !this.config.tutorial
          ? this.remaining
          : this.elapsed / 1000,
      combo: this.combo.combo,
      multiplier: this.combo.multiplier,
      comboProgress: this.combo.progress,
      ammo: this.weapon.ammo,
      magazine: this.weapon.magazine,
      reserve: this.weapon.reserve,
      reloading: this.weapon.state === 'reloading',
      reloadProgress: this.weapon.reloadProgress,
      eventName,
      eventTime: this.currentEvent
        ? Math.max(0, (this.currentEvent.endsAt - this.elapsed) / 1000)
        : 0,
      eventMultiplier:
        (this.currentEvent?.multiplier ?? 1) * (this.propMultiplierUntil > this.elapsed ? 1.5 : 1),
      bossName: boss ? TARGETS[boss.kind].nameKey : '',
      bossHealth: boss?.health ?? 0,
      bossMaxHealth: boss?.maxHealth ?? 0,
      challengeText: challenge.key,
      challengeProgress: challenge.progress,
      tutorialStep: this.tutorialStep,
      mode: this.config.mode,
      location: this.config.location,
    };
    this.bridge.emitHud(state);
    this.crosshair?.setReload(
      this.weapon.reloadProgress,
      this.weapon.state === 'reloading',
      this.weapon.state === 'empty',
    );
  }

  private currentChallenge(): { key: string; progress: number } {
    if (this.stats.hits < 20 && this.stats.misses === 0)
      return { key: 'challenge.clean20', progress: Math.min(1, this.stats.hits / 20) };
    if (this.stats.perfectHits < 5)
      return { key: 'challenge.perfect5', progress: Math.min(1, this.stats.perfectHits / 5) };
    return { key: 'challenge.accuracy80', progress: Math.min(1, accuracy(this.stats) / 80) };
  }

  private createDebug(): void {
    if (!import.meta.env.DEV) return;
    this.debugOverlay = new DebugOverlay(this);
    this.debugOverlay.setVisible(this.debugRequested);
  }

  private updateDebug(): void {
    let pooled = 0;
    for (const pool of this.targetPools.values()) pooled += pool.length;
    this.debugOverlay?.update({
      fps: this.game.loop.actualFps,
      state: this.state,
      mode: this.config.mode,
      remaining: this.remaining,
      targets: this.targets,
      particles: this.particles.count,
      pooled,
      difficulty: this.difficulty.factor,
      seed: this.config.seed,
      event: this.currentEvent?.kind ?? '',
      ammo: this.weapon?.ammo ?? null,
      combo: this.combo.combo,
    });
  }

  private clearWorld(): void {
    this.time.removeAllEvents();
    this.tweens.killAll();
    this.children.removeAll(true);
    this.backdrop = null;
    this.weather = null;
    this.particleGraphics = null;
    this.gun = null;
    this.crosshair = null;
    this.debugOverlay?.destroy();
    this.debugOverlay = null;
    this.targets = [];
    this.attractTargets = [];
    this.props = [];
    this.targetPools.clear();
    this.chainQueue = [];
    this.currentEvent = null;
    this.particles.clear();
  }

  private shutdown(): void {
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.audio.stopRound();
  }
}
