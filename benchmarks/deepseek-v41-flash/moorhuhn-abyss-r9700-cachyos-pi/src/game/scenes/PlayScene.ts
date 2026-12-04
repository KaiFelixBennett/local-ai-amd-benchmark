import Phaser from 'phaser';
import { DESIGN, EVENT_TIMING, FX, MAPS, MODES, WEAPON, type MapId, type ModeId } from '../../core/config';
import { Rng, dateStamp, dailySeed } from '../../core/rng';
import { Weapon } from '../../core/weapon';
import { computeHitScore, flatLongshotBonus, flatMultikillBonus, flatSwarmBonus, flatTrickshotBonus } from '../../core/scoring';
import type { GameBridge, HudState } from '../bridge';
import { FxSystem, type FxSettings } from '../systems/fx';
import { RoundState } from '../systems/round';
import { TargetManager, type TargetRuntime } from '../systems/targetManager';
import { PropManager } from '../systems/propManager';
import { BossManager } from '../systems/bossManager';
import { bossSchedule, buildSpawnPlan, maxTargetsFor, spawnIntervalMs, type SpawnContext } from '../systems/spawnDirector';
import { TARGETS, BOSSES, type BossKind } from '../data/targets';
import { EVENTS } from '../data/events';
import { CHALLENGES } from '../../core/achievements';
import { GUN_MUZZLE, GUN_TEXTURE } from '../art/fx';

export interface RoundStartOptions {
  modeId: ModeId;
  mapId: MapId;
  seed?: number;
  tutorial?: boolean;
}

interface RecentKill {
  time: number;
  kind: string;
  formationId: number | null;
}

interface RainDrop {
  x: number;
  y: number;
  speed: number;
  length: number;
}

const AREA = { width: DESIGN.width, height: DESIGN.height, margin: 90 };
const TUTORIAL_STEPS = 5;

const GUN_DISPLAY = { width: 560, height: 400 } as const;
const GUN_POS = { x: 1730, y: 975 } as const;
const GUN_MUZZLE_OFFSET = {
  x: GUN_MUZZLE.x * (GUN_DISPLAY.width / GUN_TEXTURE.width),
  y: GUN_MUZZLE.y * (GUN_DISPLAY.height / GUN_TEXTURE.height),
} as const;
const GUN_MUZZLE_WORLD = {
  x: GUN_POS.x + GUN_MUZZLE_OFFSET.x,
  y: GUN_POS.y + GUN_MUZZLE_OFFSET.y,
} as const;

export class PlayScene extends Phaser.Scene {
  private bridge!: GameBridge;
  private round: RoundState | null = null;
  private modeId: ModeId = 'classic';
  private mapId: MapId = 'nebelfog';
  private seed = 1;
  private rng = new Rng(1);
  private attractRng = new Rng(777);
  private attract = true;
  private paused = false;
  private ended = false;

  private scenery: Phaser.GameObjects.Image[] = [];
  private fogSprites: Phaser.GameObjects.Image[] = [];
  private eventTint!: Phaser.GameObjects.Rectangle;
  private rainGfx!: Phaser.GameObjects.Graphics;
  private rainDrops: RainDrop[] = [];
  private gunContainer!: Phaser.GameObjects.Container;
  private muzzleFlash!: Phaser.GameObjects.Image;
  private weapon!: Weapon;
  private prevWeaponState: 'ready' | 'empty' | 'reloading' = 'ready';

  private fx!: FxSystem;
  private targets!: TargetManager;
  private props!: PropManager;
  private boss!: BossManager;

  private spawnCooldown = 900;
  private attractTimer = 800;
  private hudTimer = 0;
  private hitstopMs = 0;
  private hitstopScale = 0.1;
  private slowmoMs = 0;
  private slowmoScale = 0.45;
  private thunderTimer = 0;
  private bossSpawned = false;
  private bossCooldown = 0;
  private eventFlags: Record<string, boolean> = {};
  private recentKills: RecentKill[] = [];
  private lastPropHitAt = -10000;
  private lastMultikillAt = -10000;
  private swarmWindows = new Map<number, number[]>();
  private tutorialActive = false;
  private tutorialStep = -1;
  private tutorialTimer = 0;
  private tutorialArmor: TargetRuntime | null = null;
  private debugVisible = false;
  private debugHitboxes = false;
  private debugText?: Phaser.GameObjects.Text;
  private debugGfx?: Phaser.GameObjects.Graphics;
  private lastComboAnnounced = 0;

  constructor() {
    super('play');
  }

  create(): void {
    this.bridge = this.registry.get('bridge') as GameBridge;
    this.cameras.main.setBackgroundColor('#0d0f0a');
    this.fx = new FxSystem(this, this.fxSettings());
    this.targets = new TargetManager(this, this.fx, this.bridge.audio, AREA);
    this.buildScenery(this.mapId);
    this.buildWeaponLayer();
    this.buildWeatherLayer();
    this.buildProps(this.mapId);
    this.boss = new BossManager(this, this.fx, this.bridge.audio, {
      onIntro: (kind) => this.onBossIntro(kind),
      onPhase: (kind, phase) => this.onBossPhase(kind, phase),
      onDefeat: (kind, reward) => this.onBossDefeat(kind, reward),
    });
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.keyboard?.on('keydown-R', () => this.manualReload());
    this.input.keyboard?.on('keydown-ESC', () => this.bridge.audio.play('click', { gain: 0.4 }));
    if (import.meta.env.DEV) {
      this.input.keyboard?.on('keydown-F3', () => this.toggleDebug());
      this.input.keyboard?.on('keydown-F4', () => {
        this.debugHitboxes = !this.debugHitboxes;
      });
    }
    this.events.once('shutdown', () => this.cleanup());
    this.setAttractMap(this.mapId);
    this.bridge.onSceneReady(this);
  }

  // ------------------------------------------------------------------ scenery

  private buildScenery(mapId: MapId): void {
    for (const image of this.scenery) image.destroy();
    this.scenery = [];
    const layers = ['far', 'mid', 'near'] as const;
    layers.forEach((layer, index) => {
      const key = `scenery-${mapId}-${layer}`;
      if (!this.textures.exists(key)) return;
      const image = this.add
        .image(-40, -24, key)
        .setOrigin(0, 0)
        .setDisplaySize(DESIGN.width + 120, DESIGN.height + 70)
        .setDepth(-30 + index * 5)
        .setScrollFactor(1);
      this.scenery.push(image);
    });
  }

  private buildWeatherLayer(): void {
    this.eventTint = this.add
      .rectangle(0, 0, DESIGN.width, DESIGN.height, 0xffffff, 0)
      .setOrigin(0, 0)
      .setDepth(66)
      .setBlendMode(Phaser.BlendModes.ADD);
    this.rainGfx = this.add.graphics().setDepth(75);
    this.rainDrops = [];
    for (let i = 0; i < 110; i++) {
      this.rainDrops.push({
        x: this.attractRng.float(0, DESIGN.width),
        y: this.attractRng.float(-DESIGN.height, DESIGN.height),
        speed: this.attractRng.float(700, 1300),
        length: this.attractRng.float(16, 40),
      });
    }
    for (let i = 0; i < 6; i++) {
      const fog = this.add
        .image(this.attractRng.float(0, DESIGN.width), this.attractRng.float(DESIGN.height * 0.35, DESIGN.height * 0.8), 'fx-smoke')
        .setDisplaySize(this.attractRng.float(700, 1200), this.attractRng.float(220, 420))
        .setDepth(70)
        .setAlpha(0)
        .setTint(0xd8d4c8);
      this.fogSprites.push(fog);
    }
  }

  private buildWeaponLayer(): void {
    const skin = this.bridge.settings.weaponSkin;
    const key = `gun-${skin}`;
    const textureKey = this.textures.exists(key) ? key : 'gun-hickory';
    const gun = this.add.image(0, 0, textureKey).setOrigin(0.5, 0.5).setDisplaySize(GUN_DISPLAY.width, GUN_DISPLAY.height);
    this.muzzleFlash = this.add
      .image(GUN_MUZZLE_OFFSET.x, GUN_MUZZLE_OFFSET.y, 'fx-muzzle')
      .setOrigin(0.5)
      .setDisplaySize(180, 180)
      .setAlpha(0)
      .setDepth(5);
    this.gunContainer = this.add.container(GUN_POS.x, GUN_POS.y, [gun, this.muzzleFlash]).setDepth(90);
    this.gunContainer.setVisible(false);
  }

  private buildProps(mapId: MapId): void {
    this.props?.destroy();
    const map = MAPS.find((entry) => entry.id === mapId) ?? MAPS[0]!;
    this.props = new PropManager(this, this.fx, this.bridge.audio, {
      onPoints: (points, x, y, label) => {
        if (this.round) {
          if (label === 'chain') {
            this.round.score += points;
            this.round.addEventBonus(points);
          } else {
            this.round.registerPropHit(points);
          }
          this.lastPropHitAt = this.time.now;
        }
        this.fx.floatText(x, y - 40, `+${points}`, '#f4ead2', 24);
      },
      onSpawn: (kind, count, origin) => this.spawnBurst(kind, count, origin),
      onEvent: (eventId) => this.triggerEvent(eventId),
      onChain: (chain) => {
        if (this.round) this.round.registerChain(chain.stations);
        this.bridge.onBanner(this.bridge.i18n.t('hint.chain'), this.bridge.i18n.t(chain.nameKey), 'chain');
        this.bridge.audio.play('chain', { gain: 0.8 });
      },
      onFlash: () => {
        this.flashCamera(140, 255, 230, 170);
      },
      onShake: (strength) => this.shake(strength),
    }, map);
    if (this.round) {
      this.round.hiddenTotal = this.props.hiddenTotal;
    }
  }

  // ------------------------------------------------------------------ public API

  setAttractMap(mapId: MapId): void {
    this.mapId = mapId;
    this.attract = true;
    this.round = null;
    this.paused = false;
    this.ended = false;
    this.targets.clear();
    this.boss?.clear();
    this.fx.clear();
    this.buildScenery(mapId);
    this.buildProps(mapId);
    this.gunContainer?.setVisible(false);
    this.tutorialActive = false;
    const map = MAPS.find((entry) => entry.id === mapId) ?? MAPS[0]!;
    this.bridge.audio.startAmbient(map.ambient);
    this.bridge.audio.startMusic(map.musicRoot, 0.2);
    this.bridge.onAttractMap(mapId);
    this.attractTimer = 600;
  }

  startRound(options: RoundStartOptions): void {
    const mode = MODES[options.modeId];
    const map = MAPS.find((entry) => entry.id === options.mapId) ?? MAPS[0]!;
    this.modeId = options.modeId;
    this.mapId = map.id;
    this.attract = false;
    this.paused = false;
    this.ended = false;
    this.hitstopMs = 0;
    this.slowmoMs = 0;
    this.recentKills = [];
    this.lastMultikillAt = -10000;
    this.lastPropHitAt = -10000;
    this.swarmWindows.clear();
    this.eventFlags = {};
    this.bossSpawned = false;
    this.bossCooldown = 0;
    this.spawnCooldown = 800;
    this.thunderTimer = 0;
    this.lastComboAnnounced = 0;

    const date = dateStamp();
    this.seed = options.seed ?? (options.modeId === 'daily' ? dailySeed(date, 'daily') : new Rng(Date.now()).int(1, 999999));
    this.rng = new Rng(this.seed);
    this.round = new RoundState({
      mode,
      map,
      duration: mode.duration > 0 ? mode.duration : 0,
      seed: this.seed,
      date,
    });
    this.weapon = new Weapon({
      magSize: mode.magSize,
      reloadTime: mode.reloadTime,
      cooldownMs: WEAPON.shotCooldownMs,
      autoReload: mode.autoReload,
      ammoLimited: mode.ammoLimited,
    });
    this.prevWeaponState = this.weapon.state;
    this.fx.setSettings(this.fxSettings());
    this.fx.clear();
    this.targets.clear();
    this.boss.clear();
    this.buildScenery(this.mapId);
    this.buildProps(this.mapId);
    this.round.hiddenTotal = this.props.hiddenTotal;
    this.gunContainer.setVisible(true);
    this.gunContainer.setPosition(GUN_POS.x, GUN_POS.y);
    this.gunContainer.setRotation(0);
    this.bridge.audio.startAmbient(map.ambient);
    this.bridge.audio.startMusic(map.musicRoot, 0.28);
    this.bridge.onBanner(this.bridge.i18n.t(mode.nameKey), this.bridge.i18n.t(map.nameKey), 'info');
    this.bridge.onTutorial(-1, TUTORIAL_STEPS);
    this.tutorialActive = false;
    if (options.tutorial !== false && options.modeId === 'classic' && !this.bridge.isTutorialDone()) {
      this.startTutorial();
    }
  }

  pauseRound(): void {
    if (this.attract || this.paused) return;
    this.paused = true;
    if (this.tutorialActive) this.bridge.onTutorial(-1, TUTORIAL_STEPS);
    this.bridge.audio.suspend();
  }

  resumeRound(): void {
    if (!this.paused) return;
    this.paused = false;
    if (this.tutorialActive) this.bridge.onTutorial(this.tutorialStep, TUTORIAL_STEPS);
    this.bridge.audio.resume();
  }

  isPaused(): boolean {
    return this.paused;
  }

  isPlaying(): boolean {
    return !this.attract && this.round !== null && !this.ended;
  }

  quitToAttract(): void {
    this.attract = true;
    this.paused = false;
    this.ended = false;
    this.round = null;
    this.tutorialActive = false;
    this.bridge.onTutorial(-1, TUTORIAL_STEPS);
    this.targets.clear();
    this.boss.clear();
    this.fx.clear();
    this.gunContainer.setVisible(false);
    this.bridge.audio.setMusicIntensity(0.2);
  }

  refreshSettings(): void {
    if (!this.fx) return;
    this.fx.setSettings(this.fxSettings());
    const skin = this.bridge.settings.weaponSkin;
    const textureKey = this.textures.exists(`gun-${skin}`) ? `gun-${skin}` : 'gun-hickory';
    const gun = this.gunContainer?.list[0] as Phaser.GameObjects.Image | undefined;
    gun?.setTexture(textureKey);
  }

  // ------------------------------------------------------------------ update

  override update(_time: number, deltaMs: number): void {
    const dt = Math.min(deltaMs, 60) / 1000;
    if (!this.bridge) return;
    if (this.paused) {
      this.syncHud(dt, true);
      return;
    }
    if (this.attract) {
      this.updateAttract(dt);
    } else if (this.round && !this.ended) {
      this.updateRound(dt);
    }
    this.props?.update(dt);
    this.updateWeather(dt);
    this.fx.update(dt);
    this.syncHud(dt);
    this.updateDebug();
  }

  private updateAttract(dt: number): void {
    const t = this.time.now / 1000;
    this.scenery[0]?.setX(-40 + Math.sin(t * 0.05) * 8);
    this.scenery[1]?.setX(-40 + Math.sin(t * 0.11) * 18);
    this.targets.update(dt, Math.sin(t * 0.3) * 20);
    this.attractTimer -= dt * 1000;
    if (this.attractTimer <= 0 && this.targets.count < 10) {
      const kind = this.attractRng.chance(0.65) ? 'flatterer' : this.attractRng.chance(0.5) ? 'swift' : 'corkscrew';
      this.targets.spawn(kind, this.attractRng, { area: AREA, difficulty: 0.2 });
      this.attractTimer = this.attractRng.float(2200, 4200);
    }
    for (const fog of this.fogSprites) {
      fog.alpha = 0.06 + Math.sin(t * 0.2 + fog.x) * 0.02;
      fog.x += Math.sin(t * 0.1) * 2;
    }
    this.eventTint.alpha = 0;
  }

  private updateRound(dt: number): void {
    const round = this.round!;
    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dt * 1000);
    }
    if (this.slowmoMs > 0) {
      this.slowmoMs = Math.max(0, this.slowmoMs - dt * 1000);
    }
    let scale = 1;
    if (this.hitstopMs > 0) scale = this.hitstopScale;
    else if (this.slowmoMs > 0) scale = this.slowmoScale;
    else if (round.slowmo < 1) scale = round.slowmo;
    const gameDt = dt * scale;

    round.tick(gameDt, {
      accuracy: round.accuracy,
      reactionMs: round.averageReactionMs,
      score: round.score,
    });
    this.targets.update(gameDt, round.wind);
    this.boss.update(gameDt);

    this.weapon.autoUpdate(dt * 1000);
    this.detectWeaponStateChange();

    if (this.tutorialActive) {
      this.updateTutorial(dt);
    } else {
      this.spawnCooldown -= dt * 1000;
      if (this.spawnCooldown <= 0) this.trySpawn();
    }

    this.checkEvents(round.progress);
    this.updateComboFeedback();

    if (round.thunder > 0) {
      this.thunderTimer -= dt;
      if (this.thunderTimer <= 0) {
        this.thunderTimer = this.attractRng.float(2.5, 6);
        this.flashCamera(160, 220, 230, 255);
        this.bridge.audio.play('thunder', { gain: 0.55 });
      }
    }

    this.bridge.audio.setMusicIntensity(Math.min(1, 0.25 + round.progress * 0.5 + Math.min(0.25, round.combo / 60)));

    if (!round.mode.endless && round.timeLeft <= 0 && !this.ended) {
      this.endRound();
    }
    if (round.mode.endless && round.elapsed >= 600 && !this.ended) {
      this.endRound();
    }
  }

  private trySpawn(): void {
    const round = this.round!;
    const ctx: SpawnContext = {
      map: round.map,
      mode: round.mode,
      difficulty: round.difficulty,
      activeEvent: round.eventId,
      timeLeft: round.timeLeft,
      duration: round.setup.duration || 120,
      targetsAlive: this.targets.count,
      score: round.score,
      rng: this.rng,
    };
    const maxTargets = maxTargetsFor(round.difficulty, this.bridge.settings.quality);
    if (this.targets.count >= maxTargets) {
      this.spawnCooldown = 240;
      return;
    }
    const plan = buildSpawnPlan(ctx);
    this.targets.spawn(plan.kind, this.rng, {
      area: AREA,
      difficulty: round.difficulty,
      wind: round.wind,
      formation: plan.formation,
    });
    this.spawnCooldown = plan.delayMs;
    if (round.mode.endless) {
      this.spawnCooldown = Math.min(this.spawnCooldown, spawnIntervalMs(ctx));
    }
  }

  private spawnBurst(kind: string, count: number, origin?: { x: number; y: number }): void {
    if (!this.round) return;
    const spec = TARGETS[kind as keyof typeof TARGETS];
    if (!spec) return;
    if (spec.maps && !spec.maps.includes(this.round.map.id)) return;
    for (let i = 0; i < count; i++) {
      this.targets.spawn(spec.kind, this.rng, { area: AREA, difficulty: this.round.difficulty });
    }
    void origin;
  }

  private checkEvents(progress: number): void {
    const round = this.round!;
    if (!this.eventFlags['primary'] && progress >= 0.42) {
      this.eventFlags['primary'] = true;
      const candidates = round.map.events.filter((id) => id !== 'featherstorm' && id !== 'miniboss');
      const id = this.rng.pick(candidates);
      this.triggerEvent(id);
    }
    if (!this.eventFlags['finale'] && progress >= 0.9) {
      this.eventFlags['finale'] = true;
      const id = round.map.events.includes('featherstorm') ? 'featherstorm' : this.rng.pick(round.map.events);
      this.triggerEvent(id);
    }
    const schedule = bossSchedule(round.map.id, round.setup.duration || 120);
    if (schedule && !this.bossSpawned && !this.boss.isActive && progress >= schedule.atProgress) {
      this.bossSpawned = true;
      this.triggerBoss(schedule.kind);
    }
    if (round.mode.endless) {
      if (!this.bossSpawned && round.elapsed > 60) {
        this.bossSpawned = true;
        this.triggerBoss(this.rng.pick<BossKind>(['ironbeak', 'whirlwing', 'nightveil']));
      }
    }
  }

  private triggerEvent(id: string): void {
    const def = EVENTS[id];
    if (!def) return;
    const round = this.round;
    if (!round) return;
    round.startEvent(def);
    this.bridge.onBanner(this.bridge.i18n.t(def.nameKey), this.bridge.i18n.t(def.descKey), 'event');
    this.bridge.audio.play(id === 'thunder' ? 'thunder' : 'rare', { gain: 0.7 });
    this.eventTint.setFillStyle(Phaser.Display.Color.HexStringToColor(def.modifiers.tint ?? '#ffffff').color, 1);
    this.eventTint.setAlpha(0);
    if (def.modifiers.spawnKinds) {
      const count = def.modifiers.spawnCount ?? 2;
      for (const kind of def.modifiers.spawnKinds) {
        if (TARGETS[kind as keyof typeof TARGETS]) this.spawnBurst(kind, Math.max(1, Math.floor(count / def.modifiers.spawnKinds.length)));
      }
    }
    this.shake(0.5);
    this.fx.confetti(DESIGN.width * 0.5, 140, 12);
    void EVENT_TIMING;
  }

  private triggerBoss(kind: BossKind): void {
    if (!this.round) return;
    this.bridge.onBanner(this.bridge.i18n.t('event.miniboss'), this.bridge.i18n.t(BOSSES[kind].nameKey), 'boss');
    this.boss.spawn(kind);
  }

  private onBossIntro(kind: BossKind): void {
    this.bridge.audio.play('boss', { gain: 0.8 });
    this.bridge.onBanner(this.bridge.i18n.t(BOSSES[kind].nameKey), this.bridge.i18n.t(BOSSES[kind].descKey), 'boss');
  }

  private onBossPhase(kind: BossKind, phase: number): void {
    this.bridge.onBanner(`${this.bridge.i18n.t(BOSSES[kind].nameKey)} — Phase ${phase}`, this.bridge.i18n.t('hint.boss'), 'boss');
    this.bridge.audio.play('boss', { gain: 0.6 });
    this.shake(0.9);
    this.fx.confetti(this.boss.kindValue === 'nightveil' ? 1200 : 960, 320, 24);
  }

  private onBossDefeat(kind: BossKind, reward: number): void {
    if (!this.round) return;
    this.round.registerBossDefeat(this.boss.bossFlawless);
    this.round.score += reward;
    this.round.addEventBonus(reward);
    this.fx.floatText(DESIGN.width / 2, 360, `+${reward}`, '#ffe9a0', 54);
    this.bridge.onBanner(this.bridge.i18n.t('boss.' + kind), `+${reward.toLocaleString()}`, 'boss');
    if (this.boss.bossFlawless) {
      this.bridge.onToast(this.bridge.i18n.t('challenge.bossFlawless'), 'good');
    }
    this.bridge.audio.play('achievement', { gain: 0.7 });
    this.bossSpawned = false;
  }

  private updateWeather(dt: number): void {
    const round = this.round;
    const fog = round && !this.attract ? round.fog : 0;
    for (const sprite of this.fogSprites) {
      sprite.alpha = Math.max(0, fog * 0.32);
      sprite.x += Math.sin(this.time.now / 2400 + sprite.y) * 12 * dt;
      sprite.x = Phaser.Math.Wrap(sprite.x, -200, DESIGN.width + 200);
    }
    this.rainGfx.clear();
    const rain = round && !this.attract ? round.rain : 0;
    if (rain > 0.05) {
      this.rainGfx.lineStyle(2, 0xd8e4e8, 0.45);
      for (const drop of this.rainDrops) {
        drop.y += drop.speed * dt;
        drop.x += 220 * dt;
        if (drop.y > DESIGN.height) {
          drop.y = -20;
          drop.x = this.attractRng.float(0, DESIGN.width);
        }
        if (drop.x > DESIGN.width + 40) drop.x = -40;
        this.rainGfx.beginPath();
        this.rainGfx.moveTo(drop.x, drop.y);
        this.rainGfx.lineTo(drop.x - 10, drop.y + drop.length);
        this.rainGfx.strokePath();
      }
    }
    const tintTarget = round && !this.attract && round.eventId ? 0.12 : 0;
    this.eventTint.setAlpha(Phaser.Math.Linear(this.eventTint.alpha, tintTarget, dt * 2));
  }

  // ------------------------------------------------------------------ input

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.attract || this.paused || this.ended) return;
    if (pointer.rightButtonDown()) {
      this.manualReload();
      return;
    }
    this.shoot(pointer.worldX, pointer.worldY);
  }

  private manualReload(): void {
    if (!this.round || this.paused || this.attract) return;
    if (this.weapon.state === 'reloading') {
      if (this.weapon.cancelReload()) {
        this.bridge.onReload('end');
        this.bridge.audio.play('click', { gain: 0.4 });
      }
      return;
    }
    if (this.weapon.startReload()) {
      this.bridge.audio.play('reloadStart', { gain: 0.7 });
      this.bridge.onReload('start');
      if (this.tutorialActive && this.tutorialStep === 1) this.advanceTutorial(2);
    } else if (this.weapon.reserve === 0) {
      this.bridge.onToast(this.bridge.i18n.t('hint.ammoEmpty'), 'warn');
      this.bridge.audio.play('empty', { gain: 0.6 });
    }
  }

  private shoot(x: number, y: number): void {
    if (!this.round) return;
    if (!this.weapon.canFire) {
      if (this.weapon.state === 'empty') {
        this.bridge.audio.play('empty', { gain: 0.7 });
        this.bridge.onToast(this.bridge.i18n.t('hint.reload'), 'warn');
      }
      return;
    }
    this.weapon.fire();
    this.round.registerShot();
    this.bridge.onShot();
    const variation = this.rng.chance(0.5) ? 'shot' : 'shotAlt';
    this.bridge.audio.play(variation, { gain: 0.9, pitch: this.rng.float(0.92, 1.08) });

    const muzzle = this.muzzleWorldPoint();
    const angle = Math.atan2(y - muzzle.y, x - muzzle.x);
    this.muzzleFlash.setPosition(this.muzzleFlash.x, this.muzzleFlash.y);
    this.muzzleFlash.setAlpha(1).setRotation(angle);
    this.tweens.killTweensOf(this.muzzleFlash);
    this.tweens.add({ targets: this.muzzleFlash, alpha: 0, duration: WEAPON.muzzleFlashMs, ease: 'Cubic.Out' });
    this.recoilGun(angle);
    this.shake(0.7);
    this.fx.muzzle(muzzle.x + Math.cos(angle) * 40, muzzle.y + Math.sin(angle) * 40, angle);

    const prop = this.props.hitTest(x, y);
    const target = this.targets.hitTest(x, y);
    const propDepth = prop && prop.def.kind !== 'water' ? prop.sprite.depth : -Infinity;
    const targetDepth = target ? target.runtime.sprite.depth : -Infinity;
    if (prop && propDepth > targetDepth) {
      this.props.hit(x, y);
      return;
    }
    if (target) {
      this.hitTarget(target.runtime, x, y);
      return;
    }
    if (prop) {
      this.props.hit(x, y);
      return;
    }
    const bossHit = this.boss.hitTest(x, y);
    if (bossHit) {
      this.hitBoss(x, y, bossHit);
      return;
    }
    this.miss(x, y);
  }

  private recoilGun(angle: number): void {
    const gun = this.gunContainer;
    this.tweens.killTweensOf(gun);
    const targetX = GUN_POS.x + Math.cos(angle) * 18;
    const targetY = GUN_POS.y + Math.sin(angle) * 18;
    this.tweens.add({
      targets: gun,
      x: targetX,
      y: targetY,
      rotation: Math.sin(angle) * 0.08,
      duration: 90,
      yoyo: true,
      ease: 'Quad.Out',
      onComplete: () => {
        gun.setPosition(GUN_POS.x, GUN_POS.y);
        gun.setRotation(0);
      },
    });
  }

  /** Soft camera flash that stays readable and respects the reduced-flash setting. */
  private flashCamera(duration: number, red: number, green: number, blue: number, alpha = 0.28): void {
    if (this.bridge.settings.reduceFlashes) return;
    const camera = this.cameras.main;
    camera.flashEffect.alpha = alpha;
    camera.flash(duration, red, green, blue, false);
  }

  private muzzleWorldPoint(): { x: number; y: number } {
    return { x: GUN_MUZZLE_WORLD.x, y: GUN_MUZZLE_WORLD.y };
  }

  private hitTarget(runtime: TargetRuntime, x: number, y: number): void {
    const round = this.round!;
    const geometry = this.targets.geometry(runtime, x, y);
    const spec = runtime.spec;
    if (runtime.kind === 'deceiver') {
      this.targets.kill(runtime, 4);
      round.registerHit('deceiver', 0, false);
      round.combo = 0;
      round.score = Math.max(0, round.score - 150);
      this.fx.chalk(runtime.sprite.x, runtime.sprite.y);
      this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 60, 'KREIDE!', '#f0e8d0', 34);
      this.bridge.audio.play('miss', { gain: 0.7, pitch: 1.3 });
      this.shake(0.6);
      this.bridge.onToast(this.bridge.i18n.t('hint.miss'), 'warn');
      return;
    }
    const distanceFromMuzzle = Math.hypot(x - this.muzzleWorldPoint().x, y - this.muzzleWorldPoint().y);
    const longshot = distanceFromMuzzle >= 620;
    const trickshot = this.time.now - this.lastPropHitAt < 420;
    let flatBonus = 0;
    if (longshot) flatBonus += flatLongshotBonus();
    if (trickshot) flatBonus += flatTrickshotBonus();

    const breakdown = computeHitScore({
      basePoints: runtime.basePoints,
      speed: runtime.speed,
      speedRange: [spec.speedMin, spec.speedMax],
      depth: runtime.depth,
      size: runtime.size,
      sizeRange: [spec.sizeMin, spec.sizeMax],
      distanceFromCenter: geometry.distanceFromCenter,
      innerRadius: geometry.innerRadius,
      combo: round.combo,
      timeRemaining: round.timeLeft,
      timeTotal: round.setup.duration || 120,
      eventMultiplier: round.eventMultiplier,
      flatBonus,
    });
    const damage = this.targets.damage(runtime);
    const killed = damage.hpLeft <= 0;
    let points = breakdown.total;
    if (!killed && runtime.kind === 'armor') points = Math.round(points * 0.5);
    round.registerHit(runtime.kind, points, breakdown.perfect, {
      inMoon: round.map.id === 'mondbruch' && round.eventId === 'fullmoon',
      inThunder: round.eventId === 'thunder',
    });
    round.registerReaction(runtime.spawnElapsed * 1000);
    this.fx.hitBurst(runtime.sprite.x, runtime.sprite.y, breakdown.perfect ? 0xfff0b0 : 0xffd86a);
    this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 30, `+${points.toLocaleString()}`, breakdown.perfect ? '#fff6c8' : '#f4ead2', breakdown.perfect ? 36 : 28);
    if (breakdown.perfect || runtime.kind === 'golden' || flatBonus > 0) {
      const breakdownText = this.bridge.i18n.t('hud.breakdown', {
        base: breakdown.base,
        speed: breakdown.speedFactor.toFixed(2),
        depth: breakdown.depthFactor.toFixed(2),
        size: breakdown.sizeFactor.toFixed(2),
        precision: breakdown.precisionFactor.toFixed(2),
        combo: breakdown.comboFactor.toFixed(2),
        event: breakdown.eventFactor.toFixed(2),
        time: breakdown.timeFactor.toFixed(2),
        bonus: Math.round(breakdown.flatBonus),
      });
      // A DOM toast keeps the long factor list readable and out of the flight path.
      this.bridge.onToast(breakdownText.split(String.fromCharCode(10)).join(' · '), 'info');
    }
    this.bridge.audio.play(spec.hitSound, { gain: 0.7, pitch: this.rng.float(0.94, 1.06) });
    if (breakdown.perfect) {
      this.hitstopMs = FX.hitstopMs;
      this.slowmoMs = FX.perfectSlowmoMs;
      this.bridge.audio.play('perfect', { gain: 0.7 });
      this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 80, 'PERFECT', '#ffe9a0', 34);
      this.bridge.onToast(this.bridge.i18n.t('hint.perfect'), 'good');
    }
    if (runtime.kind === 'golden') {
      this.bridge.audio.play('hitGolden', { gain: 0.8 });
      this.flashCamera(110, 255, 230, 160, 0.22);
      this.fx.confetti(runtime.sprite.x, runtime.sprite.y, 26);
      this.slowmoMs = Math.max(this.slowmoMs, 120);
    }
    if (damage.brokeArmor) {
      this.fx.spark(runtime.sprite.x, runtime.sprite.y, 18, 0xc8d8e0, 320);
      this.fx.feathers(runtime.sprite.x, runtime.sprite.y, 6);
      this.bridge.audio.play('hitArmor', { gain: 0.7 });
    }
    if (killed) {
      this.handleKill(runtime, x, y);
    } else {
      this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 120, `${this.bridge.i18n.t('hud.armor')} ${damage.hpLeft}`, '#c8d8e0', 22);
    }
    if (this.tutorialActive) this.tutorialOnHit(runtime.kind, breakdown.perfect, killed);
  }

  private handleKill(runtime: TargetRuntime, _x: number, _y: number): void {
    const round = this.round!;
    this.targets.kill(runtime, runtime.kind === 'swarm' ? 5 : 10);
    this.recentKills.push({ time: this.time.now, kind: runtime.kind, formationId: runtime.formationId });
    this.recentKills = this.recentKills.filter((kill) => this.time.now - kill.time < 4000);
    const windowKills = this.recentKills.filter((kill) => this.time.now - kill.time < 1400);
    if (windowKills.length >= 2 && this.time.now - this.lastMultikillAt > 1200) {
      this.lastMultikillAt = this.time.now;
      const bonus = flatMultikillBonus(windowKills.length);
      round.score += bonus;
      round.addEventBonus(bonus);
      this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 100, `MULTIKILL +${bonus}`, '#ff9a5e', 32);
    }
    if (runtime.kind === 'swarm' && runtime.formationId !== null) {
      const times = this.swarmWindows.get(runtime.formationId) ?? [];
      times.push(this.time.now);
      this.swarmWindows.set(runtime.formationId, times);
      const groupSize = TARGETS.swarm.groupSize ?? 5;
      const within = times.filter((time) => this.time.now - time < 3000);
      if (within.length >= groupSize && !round.swarmComplete) {
        round.swarmComplete = true;
        const bonus = flatSwarmBonus();
        round.score += bonus;
        round.addEventBonus(bonus);
        this.fx.floatText(runtime.sprite.x, runtime.sprite.y - 140, `SCHWARMBONUS +${bonus}`, '#ffe9a0', 40);
        this.bridge.audio.play('rare', { gain: 0.8 });
        this.fx.confetti(runtime.sprite.x, runtime.sprite.y, 30);
      }
    }
    if (this.tutorialActive && runtime.kind === 'armor' && this.tutorialStep === 2) {
      this.advanceTutorial(3);
    }
  }

  private hitBoss(x: number, y: number, info: { distance: number; inner: number }): void {
    const round = this.round!;
    const kind = this.boss.kindValue;
    if (!kind) return;
    const perfect = info.distance <= info.inner;
    const spec = BOSSES[kind];
    const points = Math.round(spec.basePoints * (perfect ? 2 : 1) * (0.8 + round.eventMultiplier * 0.3));
    round.score += points;
    round.bestHit = Math.max(round.bestHit, points);
    round.hitsByKind[kind] = (round.hitsByKind[kind] ?? 0) + 1;
    this.fx.hitBurst(x, y, perfect ? 0xfff0b0 : 0xffd86a);
    this.fx.floatText(x, y - 40, `+${points}`, '#ffe9a0', perfect ? 40 : 32);
    this.boss.damage(perfect);
    if (perfect) {
      this.hitstopMs = FX.hitstopMs;
      this.slowmoMs = FX.perfectSlowmoMs;
      this.fx.floatText(x, y - 100, 'PERFECT', '#ffe9a0', 34);
      this.bridge.audio.play('perfect', { gain: 0.7 });
    }
  }

  private miss(x: number, y: number): void {
    const round = this.round!;
    const comboBefore = round.combo;
    round.registerMiss();
    this.boss.registerMiss();
    this.targets.scareNearby(x, y);
    this.fx.spark(x, y, 4, 0xc8b8a0, 120);
    this.fx.floatText(x, y - 20, 'MISS', '#c8b8a0', 24);
    this.bridge.audio.play('miss', { gain: 0.5 });
    if (comboBefore >= 5) {
      this.fx.floatText(x, y - 60, `Combo −${Math.max(1, comboBefore - round.combo)}`, '#ff9a7e', 24);
    }
    if (this.tutorialActive && this.tutorialStep === 3) {
      this.bridge.onToast(this.bridge.i18n.t('hint.perfect'), 'info');
    }
  }

  private shake(strength: number): void {
    const settings = this.bridge.settings;
    if (settings.reduceMotion) return;
    this.cameras.main.shake(WEAPON.shakeDuration, WEAPON.shakeIntensity * strength * settings.shake);
  }

  private updateComboFeedback(): void {
    const round = this.round!;
    if (round.combo >= 5 && round.combo >= this.lastComboAnnounced + 5) {
      this.lastComboAnnounced = round.combo;
      this.bridge.audio.play('combo', { gain: 0.5, pitch: Math.min(1.8, 1 + round.combo / 40) });
      this.fx.floatText(AREA.width / 2, AREA.height * 0.24, `COMBO x${round.comboMultiplier.toFixed(1)}`, '#ffe9a0', 34);
    }
  }

  private detectWeaponStateChange(): void {
    const state = this.weapon.state;
    if (state === this.prevWeaponState) return;
    if (state === 'reloading') {
      this.bridge.audio.play('reloadStart', { gain: 0.6 });
      this.bridge.onReload('start');
      if (this.tutorialActive && this.tutorialStep === 1) this.advanceTutorial(2);
    } else if (this.prevWeaponState === 'reloading') {
      this.bridge.audio.play('reloadEnd', { gain: 0.6 });
      this.bridge.onReload('end');
    }
    this.prevWeaponState = state;
    this.pushHud();
  }

  // ------------------------------------------------------------------ tutorial

  private startTutorial(): void {
    this.tutorialActive = true;
    this.tutorialStep = 0;
    this.tutorialTimer = 900;
    this.bridge.onTutorial(0, TUTORIAL_STEPS);
    this.bridge.onBanner(this.bridge.i18n.t('help.tutorial'), this.bridge.i18n.t('tutorial.step1'), 'info');
  }

  private updateTutorial(dt: number): void {
    if (!this.round) return;
    this.tutorialTimer -= dt * 1000;
    if (this.tutorialTimer > 0) return;
    switch (this.tutorialStep) {
      case 0: {
        const runtime = this.targets.spawn('flatterer', this.rng, { area: AREA, difficulty: 0.1 })[0];
        if (runtime) runtime.duration *= 1.7;
        this.tutorialTimer = 1500;
        break;
      }
      case 2: {
        if (!this.tutorialArmor || !this.tutorialArmor.alive) {
          const runtime = this.targets.spawn('armor', this.rng, { area: AREA, difficulty: 0.1 })[0];
          if (runtime) {
            runtime.duration *= 1.5;
            this.tutorialArmor = runtime;
          }
        }
        this.tutorialTimer = 1200;
        break;
      }
      case 3: {
        const runtime = this.targets.spawn('flatterer', this.rng, { area: AREA, difficulty: 0.1 })[0];
        if (runtime) runtime.duration *= 1.9;
        this.tutorialTimer = 1600;
        break;
      }
      default:
        break;
    }
  }

  private tutorialOnHit(kind: string, perfect: boolean, killed: boolean): void {
    if (this.tutorialStep === 0) {
      this.advanceTutorial(1);
      this.weapon.setAmmo(1);
      this.time.delayedCall(450, () => this.weapon.setAmmo(0));
    } else if (this.tutorialStep === 3 && perfect) {
      this.advanceTutorial(4);
      this.bridge.onTutorialDone();
      this.bridge.markTutorialDone();
      this.tutorialActive = false;
      this.bridge.onBanner(this.bridge.i18n.t('help.tutorial'), this.bridge.i18n.t('tutorial.step5'), 'info');
    }
    void kind;
    void killed;
  }

  private advanceTutorial(step: number): void {
    if (!this.tutorialActive || step <= this.tutorialStep) return;
    this.tutorialStep = step;
    this.bridge.onTutorial(step, TUTORIAL_STEPS);
    if (step === 4) this.tutorialActive = false;
  }

  // ------------------------------------------------------------------ hud

  private syncHud(dt: number, force = false): void {
    this.hudTimer -= dt * 1000;
    if (this.hudTimer > 0 && !force) return;
    this.hudTimer = 90;
    this.pushHud();
  }

  private pushHud(): void {
    if (!this.bridge) return;
    const round = this.round;
    const mode = MODES[this.modeId];
    const weapon = this.weapon;
    const state: HudState = {
      playing: this.isPlaying(),
      paused: this.paused,
      modeId: this.modeId,
      mapId: this.mapId,
      timeLeft: round ? (mode.endless ? round.elapsed : round.timeLeft) : 0,
      duration: round ? round.setup.duration : mode.duration,
      score: round?.score ?? 0,
      combo: round?.combo ?? 0,
      multiplier: round?.comboMultiplier ?? 1,
      comboSeconds: round?.comboSecondsLeft ?? 0,
      comboProgress: round?.comboStepProgress ?? 0,
      ammo: weapon?.ammo ?? mode.magSize,
      magSize: mode.magSize,
      reserve: weapon?.reserve ?? null,
      weaponState: weapon?.state ?? 'ready',
      reloadProgress: weapon?.reloadProgress ?? 0,
      phaseKey: round?.phase.labelKey ?? 'phase.intro',
      eventId: round?.eventActive ? round.eventId : null,
      boss: this.boss.isActive
        ? { kind: this.boss.kindValue ?? 'ironbeak', hp: this.boss.hpValue, maxHp: this.boss.maxHpValue, phase: this.boss.phaseValue }
        : null,
      seed: this.seed,
      tutorialStep: this.tutorialActive ? this.tutorialStep : -1,
      challengeProgress: {
        flawless20: round?.flawlessStreak ?? 0,
        perfect5: round?.perfectStreak ?? 0,
        chain5: round?.chainMax ?? 0,
        hiddenObjects: this.props?.hiddenFound ?? 0,
        combo25: round?.bestCombo ?? 0,
        accuracy80: Math.round((round?.accuracy ?? 0) * 100),
      },
    };
    void CHALLENGES;
    this.bridge.onHud(state);
  }

  // ------------------------------------------------------------------ debug

  private toggleDebug(): void {
    this.debugVisible = !this.debugVisible;
    if (this.debugVisible && !this.debugText) {
      this.debugText = this.add
        .text(24, 104, '', {
          fontFamily: 'monospace',
          fontSize: '18px',
          color: '#a8ffb0',
          backgroundColor: 'rgba(10,14,10,0.72)',
          padding: { x: 12, y: 10 },
        })
        .setDepth(1000)
        .setScrollFactor(0);
    }
    this.debugGfx?.clear();
    if (!this.debugVisible) {
      this.debugText?.setVisible(false);
      this.debugGfx?.setVisible(false);
      return;
    }
    this.debugText?.setVisible(true);
    if (!this.debugGfx) this.debugGfx = this.add.graphics().setDepth(999);
    this.debugGfx.setVisible(true);
  }

  private updateDebug(): void {
    if (!this.debugVisible || !this.debugText) return;
    const round = this.round;
    const fps = this.game.loop.actualFps;
    this.debugText.setText(
      [
        `FPS ${fps.toFixed(1)}`,
        `targets ${this.targets.count}  particles ${this.fx.activeCount}/${this.fx.poolSize}`,
        `phase ${round?.phase.id ?? '-'}  difficulty ${round?.difficulty.toFixed(2) ?? '-'}`,
        `seed ${this.seed}  combo ${round?.combo ?? 0}  score ${round?.score ?? 0}`,
        `event ${round?.eventId ?? '-'}  boss ${this.boss.isActive ? this.boss.hpValue : '-'}`,
        `weapon ${this.weapon?.state ?? '-'} ammo ${this.weapon?.ammo ?? '-'}`,
      ].join('\n'),
    );
    this.debugGfx?.clear();
    if (this.debugHitboxes && round) {
      this.debugGfx?.lineStyle(1.5, 0x9fff9f, 0.9);
      for (const runtime of this.targets.active) {
        this.debugGfx?.strokeCircle(runtime.sprite.x, runtime.sprite.y, runtime.hitRadius);
        this.debugGfx?.lineStyle(1.5, 0xffdf7a, 0.9);
        this.debugGfx?.strokeCircle(runtime.sprite.x, runtime.sprite.y, runtime.innerRadius);
      }
    }
  }

  // ------------------------------------------------------------------ round end

  private endRound(): void {
    if (!this.round || this.ended) return;
    this.ended = true;
    this.bridge.onTutorial(-1, TUTORIAL_STEPS);
    this.tutorialActive = false;
    const metrics = this.round.finish();
    this.targets.clear();
    this.boss.clear();
    this.gunContainer.setVisible(false);
    this.bridge.onRoundFinished({
      metrics,
      modeId: this.modeId,
      mapId: this.mapId,
      seed: this.seed,
      date: metrics.date,
    });
    this.attract = true;
    this.round = null;
    this.bridge.audio.setMusicIntensity(0.2);
    this.fx.clear();
    this.spawnCooldown = 900;
  }

  private fxSettings(): FxSettings {
    const settings = this.bridge.settings;
    return {
      quality: settings.quality,
      particleScale: settings.particles,
      shakeScale: settings.shake,
      reduceMotion: settings.reduceMotion,
      reduceFlashes: settings.reduceFlashes,
    };
  }

  private cleanup(): void {
    this.input.removeAllListeners();
    this.targets?.clear();
    this.props?.destroy();
    this.boss?.clear();
    this.fx?.destroy();
    this.bridge?.audio.stopMusic();
    this.bridge?.audio.stopAmbient();
  }
}
