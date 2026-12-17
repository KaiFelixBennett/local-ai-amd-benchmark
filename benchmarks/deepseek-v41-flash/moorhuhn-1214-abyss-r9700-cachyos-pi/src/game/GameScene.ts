import Phaser from 'phaser';
import { COMBO, ROUND_PHASES, SCORE, WORLD } from '../config/balance';
import { EVENTS, RANDOM_EVENT_POOL } from '../config/events';
import { MAPS } from '../config/maps';
import { MODES } from '../config/modes';
import { CHALLENGES } from '../config/progression';
import { BOSSES, TARGETS } from '../config/targets';
import type {
  BossConfig,
  ChainConfig,
  ChainStep,
  EventConfig,
  EventId,
  HitContext,
  MapConfig,
  ModeConfig,
  PropConfig,
  ScoreBreakdown,
  Settings,
  TargetConfig,
  TargetKind,
} from '../config/types';
import { createRng, seedToHex, type Rng } from '../core/rng';
import { ComboSystem } from '../core/combo';
import {
  DifficultyDirector,
  difficultySpeedMul,
  expectedScoreAt,
  scaledSpawnInterval,
  updateReactionAverage,
} from '../core/difficulty';
import {
  calculateHitScore,
  calculateRank,
  multikillBonus,
  swarmBonus,
  trickshotBonus,
} from '../core/scoring';
import { formationSize, spawnCandidates, isBossDue, eventAllowedOnMap } from '../core/spawn';
import { Weapon } from '../core/weapon';
import type {
  BannerEvent,
  BossHud,
  ChallengeHud,
  DebugSnapshot,
  HudSnapshot,
  RoundDraft,
  TutorialEvent,
} from '../core/events';
import { createCoreTextures, targetTextureKey } from './artCore';
import {
  createFlightPlan,
  createFormationPlans,
  evaluateFlight,
  isFlightFinished,
  type FlightPlan,
} from './flight';
import { createMapTextures, removeMapTextures } from './mapArt';
import { MapStage, type MapStageHooks } from './mapStage';
import { ParticleManager } from './particles';
import { GAME_SCENE_KEY, type GameServices, type GameStartData } from './sceneData';

interface TargetRuntime {
  id: number;
  kind: TargetKind;
  cfg: TargetConfig;
  bossCfg: BossConfig | null;
  isBoss: boolean;
  hp: number;
  maxHp: number;
  armorStage: number;
  phase: number;
  speedMul: number;
  plan: FlightPlan;
  elapsed: number;
  spawnTime: number;
  sprite: Phaser.GameObjects.Image;
  groupId: number;
  groupTotal: number;
  groupIndex: number;
  decorative: boolean;
  tutorial: boolean;
  x: number;
  y: number;
  hitRadius: number;
  perfectRadius: number;
  depth: number;
  fxTimer: number;
  introTimer: number;
  illusionTimer: number;
  wingPhase: number;
  tutorialRole?: 'basic' | 'perfect' | 'combo';
}

interface PopupRuntime {
  text: Phaser.GameObjects.Text;
  active: boolean;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  scale: number;
}

interface EventSlot {
  time: number;
  eventId: EventId;
  triggered: boolean;
}

interface SwarmRuntime {
  total: number;
  killed: number;
  startTime: number;
  failed: boolean;
  bonusGiven: boolean;
  groupId: number;
}

interface IllusionRuntime {
  sprite: Phaser.GameObjects.Image;
  life: number;
  maxLife: number;
  vx: number;
  vy: number;
  phase: number;
}

export const TUTORIAL_STEPS = 5;

export class GameScene extends Phaser.Scene {
  private startData!: GameStartData;
  private services!: GameServices;
  private mode!: ModeConfig;
  private map!: MapConfig;
  private state: 'attract' | 'playing' | 'ended' = 'attract';
  private paused = false;

  private stage: MapStage | null = null;
  private particles: ParticleManager | null = null;
  private hooks!: MapStageHooks;

  private crosshair!: Phaser.GameObjects.Image;
  private gun!: Phaser.GameObjects.Image;
  private muzzleFlash!: Phaser.GameObjects.Image;
  private tutorialHighlight!: Phaser.GameObjects.Image;
  private debugText!: Phaser.GameObjects.Text;
  private debugGfx!: Phaser.GameObjects.Graphics;
  private debugEnabled = false;

  private targetPool: Phaser.GameObjects.Image[] = [];
  private activeTargets: TargetRuntime[] = [];
  private targetIdSeq = 0;
  private bossActive: TargetRuntime | null = null;
  private bossIllusions: IllusionRuntime[] = [];
  private popups: PopupRuntime[] = [];

  private weapon!: Weapon;
  private combo!: ComboSystem;
  private director!: DifficultyDirector;
  private spawnRng!: Rng;
  private eventRng!: Rng;
  private rewardRng!: Rng;
  private bossRng!: Rng;

  private score = 0;
  private breakdown!: ScoreBreakdown;
  private shots = 0;
  private hits = 0;
  private misses = 0;
  private perfectHits = 0;
  private bestHit = 0;
  private bestHitKind: TargetKind | null = null;
  private reactionAvg = 0;
  private targetKindsHit = new Set<TargetKind>();
  private eventBonusScore = 0;
  private eventNames = new Set<EventId>();
  private bossesKilled = 0;
  private bossNoMissKills = 0;
  private bossMissAtSpawn = 0;
  private chainsCompleted = 0;
  private maxChainStations = 0;
  private swarmsCleared = 0;
  private maxMultikill = 0;
  private goldInStorm = false;
  private hiddenObjectsFound = 0;
  private perfectStreak = 0;
  private maxPerfectStreakRound = 0;
  private hitsWithoutMiss = 0;
  private maxHitsWithoutMissRound = 0;
  private bossDefeated = false;
  private bossesSpawned = 0;

  private roundTime = 0;
  private timeRemaining = 0;
  private duration = 0;
  private phaseKey = 'phase.intro';
  private spawnTimer = 0;
  private nextSpawnInterval = 1;
  private kindCooldown: Partial<Record<TargetKind, number>> = {};
  private nextGroupId = 1;
  private swarmRuntimes = new Map<number, SwarmRuntime>();
  private recentKillTimes: number[] = [];
  private recentShotResults: boolean[] = [];
  private eventSlots: EventSlot[] = [];
  private activeEvent: EventConfig | null = null;
  private eventRemaining = 0;
  private eventTimeScale = 1;
  private nextEndlessEventAt = 0;
  private dailySpawnTimes: number[] = [];
  private dailySpawnIndex = 0;

  private lastPropTag: string | null = null;
  private lastPropTime = -99;
  private tempScoreMul = 1;
  private tempScoreTimer = 0;
  private slowmoTimer = 0;
  private hitSlowmoTimer = 0;
  private hitstopTimer = 0;
  private crosshairKick = 0;
  private gunKick = 0;
  private aimX: number = WORLD.centerX;
  private aimY: number = WORLD.centerY;
  private audioStarted = false;
  private lastHudEmit = 0;
  private lastDebugEmit = 0;
  private musicTimer = 0;
  private fpsSmooth = 60;

  private tutorialStep = 0;
  private tutorialTargets: TargetRuntime[] = [];
  private tutorialComboHits = 0;
  private tutorialWait = 0;
  private tutorialCompleted = false;

  private attractSpawnTimer = 0;
  private decorativeSeq = 0;

  constructor() {
    super({ key: GAME_SCENE_KEY });
  }

  init(data: GameStartData): void {
    this.startData = data;
    this.services = data.services;
    this.mode = MODES[data.modeId];
    this.map = MAPS[data.mapId];
  }

  create(): void {
    this.debugEnabled =
      import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug');
    createCoreTextures(this);
    createMapTextures(this, this.map.id);

    this.hooks = this.createHooks();
    this.stage = new MapStage(
      this,
      this.map,
      this.services.audio,
      this.getParticleProxy(),
      this.hooks,
      () => this.settings()
    );
    this.particles = new ParticleManager(this, this.particleCapacity());
    // MapStage emits prop particles through the manager created after stage; proxy forwards.
    this.attachParticleProxy();

    this.createVisualActors();
    this.createPopups();
    this.createTargetPool();
    this.createDebugOverlay();

    this.bindInput();

    if (this.startData.isAttract) {
      this.startAttract();
    } else {
      this.startRound();
    }
  }

  shutdown(): void {
    this.input.off('pointerdown', this.onPointerDown);
    this.input.keyboard?.off('keydown', this.onKeyDown);
    this.tweens.killAll();
    this.time.removeAllEvents();
    this.stage?.destroy();
    this.stage = null;
    this.particles?.destroy();
    this.particles = null;
    this.activeTargets = [];
    this.targetPool = [];
    this.popups = [];
    this.bossIllusions = [];
    this.tutorialTargets = [];
    this.services.audio.stopMusic();
    this.services.audio.stopAmbient();
    this.services.audio.setWeather(false, 0);
    this.services.audio.setPaused(false);
    if (this.textures.exists(`map_${this.map.id}_sky`)) removeMapTextures(this, this.map.id);
  }

  private settings(): Settings {
    return this.services.settings();
  }

  private t(key: string, vars?: Record<string, string | number>): string {
    return this.services.translate(key, vars);
  }

  private particleCapacity(): number {
    const q = this.settings().quality;
    return q === 'low' ? 120 : q === 'medium' ? 190 : 280;
  }

  private particleDensity(): number {
    const q = this.settings().quality;
    const base = q === 'low' ? 0.55 : q === 'medium' ? 0.8 : 1;
    return base * Math.max(0.15, this.settings().particleDensity);
  }

  private pCount(n: number): number {
    return Math.max(1, Math.round(n * this.particleDensity()));
  }

  /** MapStage is constructed before the particle manager; lazy proxy resolves the live instance. */
  private particleProxy: ParticleManager | null = null;
  private getParticleProxy(): ParticleManager {
    if (this.particleProxy) return this.particleProxy;
    this.particleProxy = new Proxy({} as ParticleManager, {
      get: (_target, prop) => {
        const manager = this.particles;
        if (!manager) return () => null;
        const value = Reflect.get(manager, prop, manager) as unknown;
        return typeof value === 'function'
          ? (value as (...a: unknown[]) => unknown).bind(manager)
          : value;
      },
    });
    return this.particleProxy;
  }

  private attachParticleProxy(): void {
    // Proxy already delegates dynamically; nothing further required.
  }

  private createVisualActors(): void {
    const profile = this.services.profile();
    const crosshairKey = this.textures.exists(`crosshair_${profile.selectedCrosshair}`)
      ? `crosshair_${profile.selectedCrosshair}`
      : 'crosshair_classic';
    this.crosshair = this.add.image(WORLD.centerX, WORLD.centerY, crosshairKey).setDepth(30);
    this.crosshair.setBlendMode(Phaser.BlendModes.ADD);
    const hexColor = this.settings().crosshairColor.replace('#', '');
    this.crosshair.setTint(parseInt(hexColor, 16) || 0xffd166);
    this.crosshair.setVisible(false);

    const gunKey = this.textures.exists(`gun_${profile.selectedWeapon}`)
      ? `gun_${profile.selectedWeapon}`
      : 'gun_oak';
    this.gun = this.add
      .image(WORLD.gunX, WORLD.gunY - 26, gunKey)
      .setOrigin(0.5, 0.96)
      .setDepth(18);
    this.gun.setScale(0.82).setVisible(false);

    this.muzzleFlash = this.add.image(WORLD.centerX, WORLD.centerY, 'fx_muzzle').setDepth(19);
    this.muzzleFlash.setBlendMode(Phaser.BlendModes.ADD).setVisible(false);

    this.tutorialHighlight = this.add.image(0, 0, 'fx_ring').setDepth(29);
    this.tutorialHighlight.setBlendMode(Phaser.BlendModes.ADD).setTint(0xffe066).setVisible(false);
  }

  private createPopups(): void {
    this.popups = [];
    for (let i = 0; i < 22; i++) {
      const text = this.add.text(0, 0, '', {
        fontFamily: 'Georgia, "Trebuchet MS", serif',
        fontSize: '22px',
        color: '#fff6d8',
        stroke: '#24170e',
        strokeThickness: 4,
        fontStyle: 'bold',
        align: 'center',
      });
      text.setOrigin(0.5, 0.5).setDepth(28).setVisible(false);
      this.popups.push({ text, active: false, life: 0, maxLife: 1, vx: 0, vy: -46, scale: 1 });
    }
  }

  private createTargetPool(): void {
    this.targetPool = [];
    for (let i = 0; i < 64; i++) {
      const img = this.add.image(0, 0, 't_moorflatterer_0');
      img.setVisible(false).setActive(false).setDepth(5);
      this.targetPool.push(img);
    }
  }

  private createDebugOverlay(): void {
    this.debugText = this.add.text(12, 250, '', {
      fontFamily: 'Consolas, monospace',
      fontSize: '11px',
      color: '#d7ffe0',
      backgroundColor: 'rgba(8, 18, 12, 0.72)',
      padding: { x: 6, y: 4 },
    });
    this.debugText.setDepth(60).setVisible(this.debugEnabled);
    this.debugGfx = this.add.graphics().setDepth(55).setVisible(this.debugEnabled);
  }

  private bindInput(): void {
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', this.onPointerDown);
    this.input.keyboard?.on('keydown', this.onKeyDown);
  }

  private onPointerDown = (pointer: Phaser.Input.Pointer): void => {
    this.services.audio.unlock();
    this.onAudioUnlocked();
    if (this.state !== 'playing' || this.paused) return;
    this.aimX = pointer.x;
    this.aimY = pointer.y;
    if (pointer.button === 2 || pointer.rightButtonDown()) {
      this.handleManualReload();
      return;
    }
    if (pointer.button === 0 || pointer.leftButtonDown()) {
      this.shoot(this.aimX, this.aimY);
    }
  };

  private onKeyDown = (event: KeyboardEvent): void => {
    const key = event.key.toLowerCase();
    if (key === 'f3' && import.meta.env.DEV) {
      this.debugEnabled = !this.debugEnabled;
      this.debugText.setVisible(this.debugEnabled);
      this.debugGfx.setVisible(this.debugEnabled);
      event.preventDefault();
      return;
    }
    if (key === 'escape') event.preventDefault();
    if (this.state === 'attract') return;
    if (key === this.settings().keyPause.toLowerCase() && this.state === 'playing') {
      this.services.onPauseRequest();
      return;
    }
    if (key === this.settings().keyFullscreen.toLowerCase()) {
      this.services.onFullscreenRequest();
      return;
    }
    if (this.state !== 'playing' || this.paused) return;
    if (key === this.settings().keyReload.toLowerCase()) {
      this.handleManualReload();
    }
  };

  onAudioUnlocked(): void {
    const audio = this.services.audio;
    if (this.audioStarted || !audio.isReady) return;
    this.audioStarted = true;
    audio.applySettings(this.settings());
    audio.startMusic(this.map.musicRoot);
    audio.startAmbient(this.map.ambient);
    audio.updateMusic(0.35, 0, this.mode.zen, this.mode.featherstorm, 0);
    if (this.activeEvent) audio.setWeather(this.activeEvent.rain, this.activeEvent.windX / 180);
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.services.audio.setPaused(paused);
    if (this.state === 'playing') this.emitHud(true);
  }

  /** Ends the current round immediately (pause menu "end round") with normal scoring. */
  endRoundNow(): void {
    this.finishRound('quit');
  }

  private startAttract(): void {
    this.state = 'attract';
    this.paused = false;
    this.activeEvent = null;
    this.crosshair.setVisible(false);
    this.gun.setVisible(false);
    this.muzzleFlash.setVisible(false);
    this.tutorialHighlight.setVisible(false);
    this.attractSpawnTimer = 0.4;
    this.decorativeSeq = 0;
    const attractSeed = (Date.now() ^ 0x51ed270b) >>> 0 || 1;
    this.spawnRng = createRng(attractSeed);
    this.rewardRng = this.spawnRng;
    this.bossRng = this.spawnRng;
    this.eventRng = this.spawnRng;
    if (this.audioStarted || this.services.audio.isReady) {
      this.audioStarted = false;
      this.onAudioUnlocked();
    }
    this.stage?.setEvent(null);
    this.updateMusicState();
  }

  private resetRoundFields(): void {
    this.score = 0;
    this.breakdown = {
      base: 0,
      speed: 0,
      depth: 0,
      size: 0,
      precision: 0,
      combo: 0,
      streak: 0,
      event: 0,
      trick: 0,
      time: 0,
      mode: 0,
      total: 0,
    };
    this.shots = 0;
    this.hits = 0;
    this.misses = 0;
    this.perfectHits = 0;
    this.bestHit = 0;
    this.bestHitKind = null;
    this.reactionAvg = 0;
    this.targetKindsHit = new Set<TargetKind>();
    this.eventBonusScore = 0;
    this.eventNames = new Set<EventId>();
    this.bossesKilled = 0;
    this.bossNoMissKills = 0;
    this.chainsCompleted = 0;
    this.maxChainStations = 0;
    this.swarmsCleared = 0;
    this.maxMultikill = 0;
    this.goldInStorm = false;
    this.hiddenObjectsFound = 0;
    this.perfectStreak = 0;
    this.maxPerfectStreakRound = 0;
    this.hitsWithoutMiss = 0;
    this.maxHitsWithoutMissRound = 0;
    this.bossDefeated = false;
    this.bossesSpawned = 0;
    this.bossActive = null;
    this.roundTime = 0;
    this.timeRemaining = this.mode.duration;
    this.duration = this.mode.duration;
    this.phaseKey = 'phase.intro';
    this.spawnTimer = 0;
    this.nextSpawnInterval = this.mode.spawnInterval;
    this.kindCooldown = {};
    this.nextGroupId = 1;
    this.swarmRuntimes.clear();
    this.recentKillTimes = [];
    this.recentShotResults = [];
    this.activeEvent = null;
    this.eventRemaining = 0;
    this.eventTimeScale = 1;
    this.eventSlots = [];
    this.nextEndlessEventAt = 22;
    this.dailySpawnTimes = [];
    this.dailySpawnIndex = 0;
    this.lastPropTag = null;
    this.lastPropTime = -99;
    this.tempScoreMul = 1;
    this.tempScoreTimer = 0;
    this.slowmoTimer = 0;
    this.hitSlowmoTimer = 0;
    this.hitstopTimer = 0;
    this.crosshairKick = 0;
    this.gunKick = 0;
    this.tutorialStep = 0;
    this.tutorialTargets = [];
    this.tutorialComboHits = 0;
    this.tutorialWait = 0;
    this.tutorialCompleted = false;
    for (const img of this.targetPool) {
      img.setVisible(false).setActive(false);
      img.clearTint();
    }
    this.activeTargets = [];
    for (const p of this.popups) {
      p.active = false;
      p.text.setVisible(false);
    }
    this.bossIllusions = [];
  }

  private startRound(): void {
    this.resetRoundFields();
    this.state = 'playing';
    this.paused = false;
    this.weapon = new Weapon({
      magSize: this.mode.magSize,
      reloadTime: this.mode.reloadTime,
      autoReload: this.mode.autoReload,
      reserveAmmo: this.mode.reserveAmmo,
    });
    this.combo = new ComboSystem({
      window: this.mode.comboWindow,
      missComboLoss: this.mode.comboMissComboLoss,
      missWindowLoss: this.mode.comboMissWindowLoss,
      zen: this.mode.zen,
    });
    this.director = new DifficultyDirector(this.mode.difficulty);
    this.spawnRng = createRng(this.startData.seed);
    this.eventRng = createRng((this.startData.seed ^ 0x9e3779b9) >>> 0);
    this.rewardRng = createRng((this.startData.seed ^ 0x51ed270b) >>> 0);
    this.bossRng = createRng((this.startData.seed ^ 0x7f4a7c15) >>> 0);
    this.crosshair.setVisible(true);
    this.gun.setVisible(true);
    this.tutorialHighlight.setVisible(false);

    this.buildEventSchedule();
    if (this.mode.deterministic) this.buildDailySpawnSchedule();

    this.stage?.setEvent(null);
    this.services.audio.setWeather(false, 0);
    if (this.audioStarted || this.services.audio.isReady) {
      this.audioStarted = false;
      this.onAudioUnlocked();
    }

    if (this.startData.isTutorial) {
      this.duration = 0;
      this.timeRemaining = 0;
      this.startTutorialStep(0);
    } else {
      this.duration = this.mode.duration;
      this.timeRemaining = this.mode.duration;
      this.services.audio.playUI('confirm');
      this.emitBanner({
        textKey: `mode.${this.mode.id}.name`,
        descKey: `map.${this.map.id}.tagline`,
        tone: this.mode.accent,
        icon: this.mode.icon,
        durationMs: 2200,
      });
      this.emitHud(true);
    }
  }

  private createHooks(): MapStageHooks {
    return {
      onPropPoints: (points, x, y, labelKey, color) =>
        this.addFlatBonus(points, x, y, this.t(labelKey), color ?? this.map.palette.accent),
      onTimeBonus: (seconds, x, y) => this.addTimeBonus(seconds, x, y),
      onMultiplier: (mult, duration, x, y) => this.applyTempMultiplier(mult, duration, x, y),
      onSlow: (duration) => this.applySlow(duration),
      onSpawnKind: (kind, count, x, y) => this.spawnReward(kind, count, x, y),
      onSpawnRandom: (x, y, sourceType) => this.spawnFromProp(x, y, sourceType),
      onEvent: (eventId, _x, _y) => this.triggerEvent(eventId, true),
      onChainTriggered: (chain, x, y) => this.onChainTriggered(chain, x, y),
      onChainStep: (chain, step, x, y) => this.onChainStep(chain, step, x, y),
      onChainComplete: (chain) => this.onChainComplete(chain),
      onHiddenFound: (prop) => this.onHiddenFound(prop),
      onPropHit: (prop) => {
        this.lastPropTag = prop.type;
        this.lastPropTime = this.roundTime;
      },
      onBanner: (textKey, tone) =>
        this.emitBanner({ textKey, tone: tone ?? '#ffd166', durationMs: 1600 }),
      onLightning: () => this.onLightningStrike(),
      onPropQuip: (prop) => {
        if (prop.quipKey)
          this.showPopup(prop.x, prop.y - 40, this.t(prop.quipKey), '#ffd166', 17, 1.1);
      },
    };
  }

  private emitHud(force = false): void {
    if (this.startData.isAttract || this.state === 'ended') return;
    const now = this.time.now;
    if (!force && now - this.lastHudEmit < 90) return;
    this.lastHudEmit = now;
    const event = this.activeEvent;
    const boss = this.bossActive;
    const bossHud: BossHud | null = boss?.bossCfg
      ? {
          nameKey: boss.bossCfg.nameKey,
          hp: Math.max(0, boss.hp),
          maxHp: boss.maxHp,
          phase: boss.phase,
          phases: boss.bossCfg.phases,
          intro: boss.introTimer > 0,
        }
      : null;
    const snap: HudSnapshot = {
      modeId: this.mode.id,
      mapId: this.map.id,
      score: this.score,
      timeRemaining: Math.max(0, this.timeRemaining),
      duration: this.duration,
      elapsed: this.roundTime,
      comboCount: this.combo.count,
      comboMult: this.combo.multiplier,
      comboProgress: this.combo.windowProgress,
      ammo: this.weapon.ammo,
      magSize: this.weapon.magSize,
      weaponState: this.weapon.state,
      reloadProgress: this.weapon.reloadProgress,
      reserveAmmo: this.weapon.reserveAmmo,
      phaseKey: this.phaseKey,
      eventId: event?.id ?? null,
      eventNameKey: event?.nameKey ?? null,
      eventDescKey: event?.descKey ?? null,
      eventIcon: event?.bannerIcon ?? null,
      eventRemaining: Math.max(0, this.eventRemaining),
      eventColor: event?.color ?? null,
      boostMult: this.tempScoreMul,
      boostRemaining: Math.max(0, this.tempScoreTimer),
      boss: bossHud,
      bossDefeated: this.bossDefeated,
      chainActive: this.stage?.isChainRunning() ?? false,
      perfectStreak: this.perfectStreak,
      hitsWithoutMiss: this.hitsWithoutMiss,
      challenge: this.challengeHud(),
      seedHex: seedToHex(this.startData.seed),
      isTutorial: this.startData.isTutorial,
      tutorialStep: this.tutorialStep,
      tutorialTotal: TUTORIAL_STEPS,
      isDaily: this.startData.isDaily,
      dailyKey: this.startData.dailyKey,
      bestScore: Math.max(this.services.bestScoreFor(this.mode.id, this.map.id), this.score),
      slowmo: this.slowmoTimer > 0 || this.eventTimeScale < 1 || this.hitSlowmoTimer > 0,
      paused: this.paused,
    };
    this.services.bus.emit('hud', snap);
  }

  private challengeHud(): ChallengeHud | null {
    if (this.startData.isTutorial) return null;
    const saved = this.services.challenges();
    for (const def of CHALLENGES) {
      const st = saved[def.id];
      if (st?.completed) continue;
      let progress = st?.progress ?? 0;
      let target = def.target;
      const live = this.liveChallengeMetric(def.id);
      if (live !== null) {
        progress = live.metric === 'max' ? Math.max(progress, live.value) : progress + live.value;
        target = def.target;
      }
      return { id: def.id, nameKey: def.nameKey, progress: Math.min(target, progress), target };
    }
    return null;
  }

  private liveChallengeMetric(id: string): { metric: 'max' | 'add'; value: number } | null {
    switch (id) {
      case 'perfect_streak_5':
        return { metric: 'max', value: this.perfectStreak };
      case 'hits_no_miss_20':
        return { metric: 'max', value: this.hitsWithoutMiss };
      case 'accuracy_80':
        return { metric: 'max', value: this.shots >= 10 && this.hits / this.shots >= 0.8 ? 1 : 0 };
      case 'chain_5_stations':
        return { metric: 'max', value: this.maxChainStations };
      case 'swarm_3s':
        return { metric: 'add', value: this.swarmsCleared };
      case 'boss_no_miss':
        return { metric: 'add', value: this.bossNoMissKills };
      case 'hidden_objects':
        return { metric: 'add', value: this.hiddenObjectsFound };
      case 'gold_in_storm':
        return { metric: 'add', value: this.goldInStorm ? 1 : 0 };
      default:
        return null;
    }
  }

  private emitBanner(banner: BannerEvent): void {
    if (this.startData.isAttract || this.state === 'ended') return;
    this.services.bus.emit('banner', banner);
  }

  private updateMusicState(): void {
    const phaseIdx = this.phaseIndex();
    const eventBoost = this.activeEvent?.musicBoost ?? 0;
    const bossBoost = this.bossActive ? 0.18 : 0;
    const intensity = Math.max(
      0.15,
      Math.min(1, 0.3 + phaseIdx * 0.09 + (this.combo?.count ?? 0) / 45 + eventBoost + bossBoost)
    );
    this.services.audio.updateMusic(
      intensity,
      eventBoost,
      this.mode.zen,
      this.mode.featherstorm,
      this.combo?.count ?? 0
    );
  }

  private phaseIndex(): number {
    return Math.max(
      0,
      ROUND_PHASES.findIndex((p) => p.labelKey === this.phaseKey)
    );
  }

  private roundFrac(): number {
    if (this.duration <= 0) return Math.min(0.999, (this.roundTime % 90) / 90);
    return Math.max(0, Math.min(1, this.roundTime / this.duration));
  }

  private currentPhase(): (typeof ROUND_PHASES)[number] {
    const frac = this.roundFrac();
    for (const phase of ROUND_PHASES) {
      if (frac >= phase.startFrac && frac < phase.endFrac) return phase;
    }
    return ROUND_PHASES[ROUND_PHASES.length - 1]!;
  }

  private phaseSpawnFactor(labelKey: string): number {
    switch (labelKey) {
      case 'phase.intro':
        return 1.2;
      case 'phase.build':
        return 0.98;
      case 'phase.feature':
        return 0.86;
      case 'phase.recovery':
        return 1.18;
      case 'phase.surge':
        return 0.72;
      case 'phase.finale':
        return 0.58;
      default:
        return 1;
    }
  }

  private phaseSpeedBonus(labelKey: string): number {
    switch (labelKey) {
      case 'phase.surge':
        return 0.1;
      case 'phase.finale':
        return 0.16;
      default:
        return 0;
    }
  }

  private clamp(value: number, min: number, max: number): number {
    return Math.max(min, Math.min(max, value));
  }

  private difficultyFactor = 1;

  update(time: number, delta: number): void {
    const rawDt = delta / 1000;
    const dt = this.clamp(rawDt, 0, 0.05);
    this.fpsSmooth += ((rawDt > 0 ? 1 / rawDt : 60) - this.fpsSmooth) * 0.08;
    const pointer = this.input.activePointer;
    if (pointer) {
      this.aimX = this.clamp(pointer.x, 0, WORLD.width);
      this.aimY = this.clamp(pointer.y, 0, WORLD.height);
    }
    this.stage?.setAimParallax(this.aimX, this.aimY);
    this.stage?.update(dt, time / 1000);

    if (this.state === 'attract') {
      this.updateAttract(dt);
      this.particles?.update(dt);
      this.updateVisualActors(dt);
      this.emitDebug();
      return;
    }
    if (this.state === 'ended') {
      this.particles?.update(dt * 0.5);
      this.updateVisualActors(dt);
      this.emitDebug();
      return;
    }
    if (this.paused) {
      this.particles?.update(dt * 0.25);
      this.updateVisualActors(dt);
      return;
    }

    const realDt = dt;
    this.roundTime += realDt;
    if (this.duration > 0) {
      this.timeRemaining -= realDt;
      if (this.timeRemaining <= 0) {
        this.timeRemaining = 0;
        this.finishRound('time');
        return;
      }
    } else {
      this.timeRemaining = 0;
    }
    const phase = this.currentPhase();
    if (this.phaseKey !== phase.labelKey) {
      this.phaseKey = phase.labelKey;
      this.emitHud(true);
    }

    this.hitstopTimer = Math.max(0, this.hitstopTimer - realDt);
    this.hitSlowmoTimer = Math.max(0, this.hitSlowmoTimer - realDt);
    this.slowmoTimer = Math.max(0, this.slowmoTimer - realDt);
    const worldScale = Math.min(
      this.eventTimeScale,
      this.slowmoTimer > 0 ? 0.55 : 1,
      this.hitSlowmoTimer > 0 ? 0.35 : 1
    );
    const worldDt = this.hitstopTimer > 0 ? 0 : realDt * worldScale;

    const reloadDone = this.weapon.update(realDt);
    if (reloadDone) {
      this.services.audio.playReloadComplete();
      if (this.startData.isTutorial && this.tutorialStep === 2) this.startTutorialStep(3);
      this.emitHud(true);
    }
    if (this.combo.update(realDt)) {
      this.emitHud(true);
    }
    if (this.tempScoreTimer > 0) {
      this.tempScoreTimer -= realDt;
      if (this.tempScoreTimer <= 0) {
        this.tempScoreTimer = 0;
        this.tempScoreMul = 1;
        this.emitHud(true);
      }
    }
    for (const key of Object.keys(this.kindCooldown) as TargetKind[]) {
      const next = (this.kindCooldown[key] ?? 0) - realDt;
      if (next <= 0) delete this.kindCooldown[key];
      else this.kindCooldown[key] = next;
    }

    this.updateDifficulty(realDt);
    this.updateEvents(realDt);
    this.updateBossSpawn(realDt);
    if (this.startData.isTutorial) this.updateTutorial(realDt);
    else this.updateSpawning(realDt);

    for (let i = this.activeTargets.length - 1; i >= 0; i--) {
      const target = this.activeTargets[i];
      if (!target) continue;
      if (!this.advanceTarget(target, worldDt, realDt)) this.removeTarget(target);
    }
    this.updateIllusions(realDt);
    this.updatePopups(realDt);
    this.particles?.update(worldDt);
    this.updateVisualActors(realDt);

    this.musicTimer -= realDt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.25;
      this.updateMusicState();
    }
    this.emitHud();
    this.emitDebug();
  }

  private updateAttract(dt: number): void {
    this.attractSpawnTimer -= dt;
    if (this.attractSpawnTimer <= 0) {
      this.attractSpawnTimer = 1.3 + Math.random() * 1.8;
      if (this.activeTargets.length < 6) this.spawnDecorative();
    }
    for (let i = this.activeTargets.length - 1; i >= 0; i--) {
      const target = this.activeTargets[i];
      if (!target) continue;
      if (!this.advanceTarget(target, dt, dt)) this.removeTarget(target);
    }
    this.updatePopups(dt);
    this.musicTimer -= dt;
    if (this.musicTimer <= 0) {
      this.musicTimer = 0.5;
      this.updateMusicState();
    }
  }

  private updateDifficulty(realDt: number): void {
    if (this.startData.isTutorial) {
      this.difficultyFactor = 1;
      return;
    }
    if (this.mode.deterministic) {
      this.difficultyFactor = this.deterministicDifficulty(this.roundFrac());
      this.director.factor = this.difficultyFactor;
      return;
    }
    const accuracy = this.shots >= 6 ? this.hits / this.shots : 0.5;
    const expected = expectedScoreAt(this.roundTime, this.duration);
    const scoreProgress = expected > 0 ? this.score / expected : 0;
    const missesRecent = this.recentShotResults.slice(-8).filter((hit) => !hit).length;
    const timeFrac = this.duration > 0 ? this.timeRemaining / this.duration : 0;
    const raw = this.director.update(realDt, {
      accuracy,
      combo: this.combo.count,
      reactionMs: this.reactionAvg,
      timeRemainingFrac: timeFrac,
      recentMisses: missesRecent,
      scoreProgress,
    });
    let factor = raw;
    if (this.mode.duration === 0) factor += Math.min(0.75, (this.roundTime / 150) * 0.55);
    this.difficultyFactor = this.clamp(factor, this.mode.difficultyMin, this.mode.difficultyMax);
  }

  private deterministicDifficulty(frac: number): number {
    const u = this.clamp(frac, 0, 1);
    return (
      this.mode.difficultyMin +
      (this.mode.difficultyMax - this.mode.difficultyMin) * Math.pow(u, 1.08)
    );
  }

  private phaseForFrac(frac: number): (typeof ROUND_PHASES)[number] {
    const clamped = this.clamp(frac, 0, 1);
    for (const phase of ROUND_PHASES) {
      if (clamped >= phase.startFrac && clamped < phase.endFrac) return phase;
    }
    return ROUND_PHASES[ROUND_PHASES.length - 1]!;
  }

  private currentTargetSpeed(): number {
    return (
      this.mode.speedMul *
      difficultySpeedMul(this.difficultyFactor) *
      (1 + this.phaseSpeedBonus(this.phaseKey))
    );
  }

  private computeSpawnInterval(): number {
    const base =
      scaledSpawnInterval(this.mode.spawnInterval, this.difficultyFactor) *
      this.phaseSpawnFactor(this.phaseKey);
    const eventMul = this.activeEvent?.spawnRateMul ?? 1;
    return Math.max(0.26, base / Math.max(0.5, eventMul));
  }

  private activeRegularCount(): number {
    return this.activeTargets.filter((t) => !t.isBoss && !t.decorative && !t.tutorial).length;
  }

  private updateSpawning(realDt: number): void {
    if (this.startData.isTutorial) return;
    if (this.mode.deterministic) {
      while (this.dailySpawnIndex < this.dailySpawnTimes.length) {
        const nextTime = this.dailySpawnTimes[this.dailySpawnIndex];
        if (nextTime === undefined || nextTime > this.roundTime + 0.001) break;
        this.dailySpawnIndex += 1;
        this.spawnScheduledNow();
      }
      return;
    }
    this.spawnTimer += realDt;
    if (this.spawnTimer >= this.nextSpawnInterval) {
      this.spawnTimer = 0;
      this.spawnScheduledNow();
      this.nextSpawnInterval = this.computeSpawnInterval();
    }
  }

  private spawnScheduledNow(): void {
    if (this.activeRegularCount() >= this.mode.maxActive) return;
    const kind = this.chooseSpawnKind();
    if (!kind) return;
    const cfg = TARGETS[kind];
    this.kindCooldown[kind] = cfg.cooldown ?? 0.5;
    this.spawnKind(kind, 1, { rng: this.spawnRng });
  }

  private chooseSpawnKind(): TargetKind | null {
    const ctx = {
      map: this.map.id,
      elapsed: this.roundTime,
      weather: !!this.activeEvent?.weather,
      activeEvent: this.activeEvent?.id ?? null,
      difficulty: this.difficultyFactor,
    };
    const candidates = spawnCandidates(ctx).filter((candidate) => {
      const cfg = TARGETS[candidate.kind];
      if ((this.kindCooldown[candidate.kind] ?? 0) > 0) return false;
      if (candidate.kind === 'schwarm') {
        const groups = this.activeTargets.filter(
          (t) => t.kind === 'schwarm' && t.groupIndex === 0
        ).length;
        return groups < 1;
      }
      const active = this.activeTargets.filter((t) => t.kind === candidate.kind).length;
      const limit =
        cfg.maxActive ??
        (candidate.kind === 'moorflatterer'
          ? 5
          : candidate.kind === 'goldschnabel' || candidate.kind === 'panzerpelz'
            ? 2
            : 4);
      return active < limit;
    });
    if (candidates.length === 0) return null;
    const total = candidates.reduce((sum, c) => sum + c.weight, 0);
    let roll = this.spawnRng.next() * total;
    for (const candidate of candidates) {
      roll -= candidate.weight;
      if (roll <= 0) return candidate.kind;
    }
    return candidates[candidates.length - 1]?.kind ?? null;
  }

  private spawnKind(
    kind: TargetKind,
    count: number,
    opts: { rng?: Rng; hoverX?: number; hoverY?: number; ignoreLimit?: boolean } = {}
  ): number {
    const cfg = TARGETS[kind];
    const rng = opts.rng ?? this.rewardRng;
    let spawned = 0;
    if (kind === 'schwarm') {
      const formations = Math.min(Math.max(1, count), 2);
      for (let f = 0; f < formations; f++) {
        const room =
          Math.min(this.mode.maxActive, this.targetPool.length) - this.activeRegularCount();
        if (room < 3) break;
        const wanted = formationSize(rng, kind);
        const size = Math.min(wanted, room);
        const speed = cfg.speed * this.currentTargetSpeed();
        const plans = createFormationPlans(rng, speed, size);
        const groupId = this.nextGroupId++;
        for (let i = 0; i < size; i++) {
          const plan = plans[i];
          if (!plan) continue;
          const target = this.spawnTarget(kind, plan, { groupId, groupTotal: size, groupIndex: i });
          if (target) spawned += 1;
        }
        this.swarmRuntimes.set(groupId, {
          total: size,
          killed: 0,
          startTime: this.roundTime,
          failed: false,
          bonusGiven: false,
          groupId,
        });
      }
      return spawned;
    }
    const limit = opts.ignoreLimit
      ? Math.min(this.targetPool.length, this.mode.maxActive + 6)
      : this.mode.maxActive;
    for (let i = 0; i < count; i++) {
      if (this.activeRegularCount() >= limit) break;
      const speed = cfg.speed * this.currentTargetSpeed();
      let plan: FlightPlan;
      if (opts.hoverX !== undefined && opts.hoverY !== undefined && kind !== 'sturmvogel') {
        plan = this.createHoverPlan(rng, kind, speed, opts.hoverX, opts.hoverY);
      } else {
        const flight = rng.pick(cfg.flights);
        plan = createFlightPlan(rng, flight, speed, this.activeEvent?.windX ?? 0);
      }
      const target = this.spawnTarget(kind, plan);
      if (target) spawned += 1;
    }
    return spawned;
  }

  private createHoverPlan(
    rng: Rng,
    _kind: TargetKind,
    speed: number,
    x: number,
    y: number
  ): FlightPlan {
    const plan = createFlightPlan(rng, 'hover', speed, this.activeEvent?.windX ?? 0);
    plan.hoverX = this.clamp(x, 170, WORLD.width - 170);
    plan.hoverY = this.clamp(y - 80, 130, 520);
    plan.startX = plan.hoverX + (rng.chance(0.5) ? -170 : 170);
    plan.startY = plan.hoverY - 36;
    plan.endX = plan.hoverX + (rng.chance(0.5) ? -260 : 260);
    plan.endY = this.clamp(plan.hoverY - 60, 100, 520);
    plan.inTime = 0.7;
    plan.hoverTime = 2.7 + rng.range(0, 1.3);
    plan.outTime = 1.0;
    plan.duration = plan.inTime + plan.hoverTime + plan.outTime;
    return plan;
  }

  private spawnTarget(
    kind: TargetKind,
    plan: FlightPlan,
    opts: {
      bossCfg?: BossConfig | null;
      groupId?: number;
      groupTotal?: number;
      groupIndex?: number;
      decorative?: boolean;
      tutorial?: boolean;
      tutorialRole?: TargetRuntime['tutorialRole'];
    } = {}
  ): TargetRuntime | null {
    const img = this.targetPool.find((candidate) => !candidate.active);
    if (!img) return null;
    const cfg = TARGETS[kind];
    const bossCfg = opts.bossCfg ?? null;
    const hp = bossCfg ? bossCfg.hp : cfg.hp;
    const id = ++this.targetIdSeq;
    const sample = evaluateFlight(plan, 0, this.activeEvent?.windX ?? 0);
    img.setActive(true).setVisible(true);
    img.setTexture(targetTextureKey(kind, 0, 0));
    img.setAlpha(1).clearTint();
    img.setBlendMode(Phaser.BlendModes.NORMAL);
    img.setPosition(sample.x, sample.y);
    img.setFlipX(false).setRotation(0);
    img.setScale(cfg.scale * (bossCfg ? 0.82 : 0.92));
    img.setDepth(4 + sample.depth);
    const target: TargetRuntime = {
      id,
      kind,
      cfg,
      bossCfg,
      isBoss: !!bossCfg,
      hp,
      maxHp: hp,
      armorStage: 0,
      phase: 1,
      speedMul: bossCfg ? 0.6 : 1,
      plan,
      elapsed: 0,
      spawnTime: this.roundTime,
      sprite: img,
      groupId: opts.groupId ?? 0,
      groupTotal: opts.groupTotal ?? 1,
      groupIndex: opts.groupIndex ?? 0,
      decorative: !!opts.decorative,
      tutorial: !!opts.tutorial,
      tutorialRole: opts.tutorialRole,
      x: sample.x,
      y: sample.y,
      hitRadius: cfg.hitRadius * (bossCfg ? 1.2 : 1) * sample.depth,
      perfectRadius: cfg.hitRadius * (bossCfg ? 1.2 : 1) * sample.depth * cfg.perfectFactor,
      depth: sample.depth,
      fxTimer: 0.4 + Math.random() * 0.5,
      introTimer: bossCfg ? bossCfg.introSeconds : 0,
      illusionTimer: bossCfg?.id === 'night' ? 2.4 : 0,
      wingPhase: (id * 0.61) % (Math.PI * 2),
    };
    this.activeTargets.push(target);
    if (bossCfg) this.bossActive = target;
    if (opts.tutorial) this.tutorialTargets.push(target);
    return target;
  }

  private spawnDecorative(): void {
    const kinds: TargetKind[] = [
      'moorflatterer',
      'schnellfeder',
      'korkenzieher',
      'kurvensegler',
      'schilfgeist',
      'mondfalter',
    ];
    const kind = kinds[this.decorativeSeq % kinds.length] ?? 'moorflatterer';
    this.decorativeSeq += 1;
    const cfg = TARGETS[kind];
    const flight = cfg.flights[this.decorativeSeq % cfg.flights.length] ?? 'linear';
    const plan = createFlightPlan(this.spawnRng, flight, cfg.speed * 0.72, 0);
    this.spawnTarget(kind, plan, { decorative: true });
  }

  private advanceTarget(target: TargetRuntime, worldDt: number, realDt: number): boolean {
    const img = target.sprite;
    if (target.isBoss && target.bossCfg) {
      if (target.introTimer > 0) {
        target.introTimer -= realDt;
        target.speedMul = 0.6;
      } else {
        target.speedMul = 1 + (target.phase - 1) * this.bossPhaseSpeedInc(target.bossCfg);
      }
      this.syncBossPhase(target);
      target.elapsed += worldDt * target.speedMul;
      if (target.elapsed >= target.plan.duration) {
        const speed = target.bossCfg.speed * this.currentTargetSpeed();
        target.plan = createFlightPlan(
          this.bossRng,
          target.bossCfg.flight,
          speed,
          this.activeEvent?.windX ?? 0
        );
        target.elapsed = 0;
        target.introTimer = Math.min(target.introTimer, 0.55);
        target.speedMul = 0.6;
      }
    } else {
      target.elapsed += worldDt * target.speedMul;
      if (isFlightFinished(target.plan, target.elapsed)) return false;
    }
    const sample = evaluateFlight(target.plan, target.elapsed, this.activeEvent?.windX ?? 0);
    target.x = sample.x;
    target.y = sample.y;
    target.depth = sample.depth;
    target.hitRadius = target.cfg.hitRadius * (target.isBoss ? 1.2 : 1) * sample.depth;
    target.perfectRadius = target.hitRadius * target.cfg.perfectFactor;
    img.setPosition(target.x, target.y);
    const scaleBase = target.cfg.scale * (target.isBoss ? 0.82 : 0.92) * sample.depth;
    img.setScale(scaleBase);
    img.setDepth(4 + sample.depth);
    const flip = sample.vx < 0;
    img.setFlipX(flip);
    const angle = Math.atan2(sample.vy, Math.max(40, Math.abs(sample.vx)));
    img.setRotation(this.clamp(angle, -0.55, 0.55) * (flip ? -1 : 1));
    const wingRate =
      target.kind === 'schnellfeder' || target.kind === 'klippenstuerzer'
        ? 15
        : target.kind === 'schwarm'
          ? 17
          : target.isBoss
            ? 9
            : 8;
    const frame =
      target.kind === 'balloon'
        ? 0
        : Math.floor((this.roundTime * wingRate + target.wingPhase) % 3);
    const stage =
      target.kind === 'panzerpelz'
        ? target.armorStage
        : target.kind === 'boss_armored'
          ? Math.max(0, Math.min(2, target.phase - 1))
          : 0;
    const key = targetTextureKey(target.kind, frame, stage);
    if (img.texture.key !== key) img.setTexture(key);
    let alpha = 1;
    if (target.kind === 'nebelfluesterer') {
      const pulse = Math.pow(0.5 + 0.5 * Math.sin(this.roundTime * 2.4 + target.wingPhase), 2);
      alpha = 0.34 + 0.66 * pulse;
      if (this.activeEvent?.id === 'fog') alpha *= 0.78;
    } else if (target.kind === 'taeuscher') {
      alpha = 0.86 + 0.14 * Math.sin(this.roundTime * 3.1 + target.wingPhase);
    } else if (target.isBoss && target.bossCfg?.id === 'night') {
      alpha = 0.92 + 0.08 * Math.sin(this.roundTime * 2.2);
    }
    if (target.decorative) alpha *= 0.86;
    img.setAlpha(this.clamp(alpha, 0.2, 1));
    if (
      target.elapsed > 0.8 &&
      (target.x < -170 ||
        target.x > WORLD.width + 170 ||
        target.y < -170 ||
        target.y > WORLD.height + 170)
    ) {
      return false;
    }
    target.fxTimer -= realDt;
    if (target.fxTimer <= 0) {
      target.fxTimer = target.isBoss
        ? 0.26
        : target.kind === 'goldschnabel'
          ? 0.36
          : target.kind === 'mondfalter' || target.kind === 'frostfeder'
            ? 0.5
            : 0.85;
      if (
        target.isBoss ||
        target.kind === 'goldschnabel' ||
        target.kind === 'mondfalter' ||
        target.kind === 'frostfeder'
      ) {
        const pal = target.cfg.palette;
        this.particles?.glowBurst(
          target.x + Math.random() * 22 - 11,
          target.y + Math.random() * 22 - 11,
          pal.accent,
          this.pCount(target.isBoss ? 3 : 2),
          0.7
        );
      }
    }
    if (target.isBoss && target.bossCfg?.id === 'night') {
      target.illusionTimer -= realDt;
      if (target.illusionTimer <= 0) {
        target.illusionTimer = 2.6;
        this.spawnBossIllusions(target);
      }
    }
    return true;
  }

  private deactivateTarget(target: TargetRuntime, markSwarmFailed: boolean): void {
    const img = target.sprite;
    img.setVisible(false).setActive(false);
    img.clearTint();
    img.setFlipX(false).setRotation(0).setScale(1).setBlendMode(Phaser.BlendModes.NORMAL);
    const idx = this.activeTargets.indexOf(target);
    if (idx >= 0) this.activeTargets.splice(idx, 1);
    const tIdx = this.tutorialTargets.indexOf(target);
    if (tIdx >= 0) this.tutorialTargets.splice(tIdx, 1);
    if (this.bossActive === target) this.bossActive = null;
    if (markSwarmFailed && target.groupId > 0) {
      const swarm = this.swarmRuntimes.get(target.groupId);
      if (swarm && !swarm.failed) {
        swarm.failed = true;
        this.swarmRuntimes.delete(target.groupId);
      }
    }
  }

  private removeTarget(target: TargetRuntime): void {
    this.deactivateTarget(target, true);
  }

  private updateIllusions(realDt: number): void {
    for (let i = this.bossIllusions.length - 1; i >= 0; i--) {
      const illusion = this.bossIllusions[i];
      if (!illusion) continue;
      illusion.life -= realDt;
      if (illusion.life <= 0) {
        illusion.sprite.destroy();
        this.bossIllusions.splice(i, 1);
        continue;
      }
      const progress = illusion.life / illusion.maxLife;
      illusion.sprite.x += illusion.vx * realDt;
      illusion.sprite.y += illusion.vy * realDt;
      illusion.sprite.setAlpha(
        Math.min(0.5, progress * 0.65) * (0.8 + 0.2 * Math.sin(this.roundTime * 5 + illusion.phase))
      );
      illusion.sprite.setRotation(illusion.sprite.rotation + realDt * 0.9);
      illusion.sprite.setScale(
        1.35 * (0.92 + 0.08 * Math.sin(this.roundTime * 4 + illusion.phase))
      );
    }
  }

  private updatePopups(realDt: number): void {
    for (const popup of this.popups) {
      if (!popup.active) continue;
      popup.life -= realDt;
      if (popup.life <= 0) {
        popup.active = false;
        popup.text.setVisible(false);
        continue;
      }
      const k = popup.life / popup.maxLife;
      popup.text.x += popup.vx * realDt;
      popup.text.y += popup.vy * realDt;
      popup.text.setAlpha(Math.min(1, k * 2.4));
      popup.text.setScale(popup.scale * (1 + (1 - k) * 0.16));
    }
  }

  private updateVisualActors(realDt: number): void {
    this.crosshairKick = Math.max(0, this.crosshairKick - realDt * 7);
    this.gunKick = Math.max(0, this.gunKick - realDt * 9);
    const settings = this.settings();
    if (this.state === 'playing' || this.state === 'ended') {
      const hex = settings.crosshairColor.replace('#', '');
      const tint = parseInt(hex, 16) || 0xffd166;
      this.crosshair.setTint(tint);
      this.crosshair.setPosition(this.aimX, this.aimY);
      const base = settings.crosshairSize * 0.78;
      this.crosshair.setScale(base * (1 + this.crosshairKick * 0.3));
      this.crosshair.setAlpha(settings.highContrast ? 1 : 0.94);
      this.crosshair.setVisible(!this.paused && this.state === 'playing');
    }
    if (this.gun.visible) {
      const gunBaseX = WORLD.gunX;
      const gunBaseY = WORLD.gunY - 26;
      const angle = Math.atan2(this.aimY - gunBaseY, this.aimX - gunBaseX);
      const reloadDip =
        this.weapon.state === 'reloading'
          ? Math.sin(this.weapon.reloadProgress * Math.PI) * 0.32
          : 0;
      const kick = this.gunKick;
      this.gun.setPosition(
        gunBaseX - Math.cos(angle) * kick * 9,
        gunBaseY - Math.sin(angle) * kick * 9
      );
      this.gun.setRotation(angle + Math.PI / 2 - reloadDip - kick * 0.035);
    }
  }

  private updateEvents(realDt: number): void {
    if (this.startData.isTutorial) return;
    if (this.activeEvent) {
      this.eventRemaining -= realDt;
      if (this.eventRemaining <= 0) this.endActiveEvent();
    }
    if (!this.mode.eventsEnabled) return;
    if (this.duration > 0) {
      for (const slot of this.eventSlots) {
        if (!slot.triggered && this.roundTime >= slot.time) {
          slot.triggered = true;
          this.triggerEvent(slot.eventId, false);
        }
      }
    } else if (!this.activeEvent && this.roundTime >= this.nextEndlessEventAt) {
      const eventId = this.pickEvent('random');
      this.triggerEvent(eventId, false);
      this.nextEndlessEventAt =
        this.roundTime + EVENTS[eventId].duration + this.eventRng.range(6, 12);
    }
  }

  private endActiveEvent(silent = false): void {
    if (!this.activeEvent) return;
    this.activeEvent = null;
    this.eventRemaining = 0;
    this.eventTimeScale = 1;
    this.stage?.setEvent(null);
    this.services.audio.setWeather(false, 0);
    if (!silent) this.emitHud(true);
    this.updateMusicState();
  }

  private updateBossSpawn(_realDt: number): void {
    if (this.startData.isTutorial || this.mode.zen) return;
    if (this.bossActive) return;
    if (isBossDue(this.mode.bossAt, this.roundTime, this.bossesSpawned, this.mode.duration === 0)) {
      this.spawnBoss();
    }
  }

  private spawnBoss(): void {
    const bossCfg = BOSSES.find((b) => b.id === this.map.bossId) ?? BOSSES[0];
    if (!bossCfg) return;
    const speed = bossCfg.speed * this.currentTargetSpeed();
    const plan = createFlightPlan(
      this.bossRng,
      bossCfg.flight,
      speed,
      this.activeEvent?.windX ?? 0
    );
    const target = this.spawnTarget(bossCfg.kind, plan, { bossCfg });
    if (!target) return;
    target.introTimer = bossCfg.introSeconds;
    target.speedMul = 0.6;
    this.bossActive = target;
    this.bossesSpawned += 1;
    this.bossMissAtSpawn = this.misses;
    this.bossDefeated = false;
    this.services.audio.playBossIntro();
    this.addCameraShake(0.7, 180);
    this.particles?.glowBurst(target.x, target.y, bossCfg.palette.accent, this.pCount(10), 1.4);
    this.emitBanner({
      textKey: bossCfg.nameKey,
      descKey: bossCfg.descKey,
      tone: '#ff6b4a',
      icon: '👹',
      durationMs: Math.round(bossCfg.introSeconds * 1000),
    });
    this.emitHud(true);
  }

  private bossPhaseSpeedInc(bossCfg: BossConfig): number {
    if (bossCfg.id === 'acrobat') return 0.28;
    if (bossCfg.id === 'night') return 0.22;
    return 0.16;
  }

  private pickEvent(slot: 'special' | 'random' | 'finale'): EventId {
    if (slot === 'special') return this.map.specialEvent;
    if (slot === 'finale') {
      if (this.mode.featherstorm) return 'featherstorm';
      const pool = (
        ['featherstorm', 'golden_swarm', 'storm', 'time_rift', 'balloons'] as EventId[]
      ).filter(
        (id) =>
          eventAllowedOnMap(EVENTS[id].mapExclusive, this.map.id) && id !== this.activeEvent?.id
      );
      return pool.length > 0 ? this.eventRng.pick(pool) : 'featherstorm';
    }
    const base = RANDOM_EVENT_POOL.filter(
      (id) =>
        eventAllowedOnMap(EVENTS[id].mapExclusive, this.map.id) &&
        id !== this.map.specialEvent &&
        id !== this.activeEvent?.id
    );
    const pool =
      base.length > 0
        ? base
        : RANDOM_EVENT_POOL.filter((id) => eventAllowedOnMap(EVENTS[id].mapExclusive, this.map.id));
    return pool.length > 0 ? this.eventRng.pick(pool) : 'fog';
  }

  private eventAtTime(t: number): EventSlot | null {
    let active: EventSlot | null = null;
    for (const slot of this.eventSlots) {
      if (slot.time <= t) {
        if (t <= slot.time + EVENTS[slot.eventId].duration) active = slot;
      }
    }
    return active;
  }

  private emitDebug(): void {
    if (!this.debugEnabled) return;
    this.debugGfx.clear();
    for (const target of this.activeTargets) {
      this.debugGfx.lineStyle(1, this.settings().colorblindMode ? 0x4de3ff : 0x66ff88, 0.85);
      this.debugGfx.strokeCircle(target.x, target.y, target.hitRadius);
      this.debugGfx.lineStyle(1, 0xffd166, 0.9);
      this.debugGfx.strokeCircle(target.x, target.y, target.perfectRadius);
    }
    for (const prop of this.map.props) {
      this.debugGfx.lineStyle(1, 0x7bb8ff, 0.45);
      this.debugGfx.strokeCircle(prop.x, prop.y, prop.radius);
    }
    const used = this.targetPool.filter((img) => img.active).length;
    this.debugText.setText(
      `FPS ${this.fpsSmooth.toFixed(0)} | Phase ${this.phaseKey} | Diff ${this.difficultyFactor.toFixed(2)} | Seed ${seedToHex(this.startData.seed)}\n` +
        `Event ${this.activeEvent?.id ?? '-'} | Boss ${this.bossActive ? 'yes' : 'no'} | Targets ${this.activeTargets.length}\n` +
        `Pool ${used}/${this.targetPool.length} | Particles ${this.particles?.active ?? 0}/${this.particles?.capacity ?? 0} | Textures ${this.textures.getTextureKeys().length}`
    );
    const now = this.time.now;
    if (now - this.lastDebugEmit >= 150) {
      this.lastDebugEmit = now;
      const snapshot: DebugSnapshot = {
        fps: Math.round(this.fpsSmooth),
        activeTargets: this.activeTargets.length,
        activeParticles: this.particles?.active ?? 0,
        particleCapacity: this.particles?.capacity ?? 0,
        targetPoolUsed: used,
        targetPoolSize: this.targetPool.length,
        spawnPhase: this.phaseKey,
        difficulty: this.difficultyFactor,
        seedHex: seedToHex(this.startData.seed),
        activeEvent: this.activeEvent?.id ?? null,
        bossActive: !!this.bossActive,
        poolInfo: `targets ${used}/${this.targetPool.length}, particles ${this.particles?.active ?? 0}/${this.particles?.capacity ?? 0}`,
      };
      this.services.bus.emit('debug', snapshot);
    }
  }

  private addCameraShake(intensity: number, durationMs: number): void {
    const settings = this.settings();
    if (settings.reducedMotion) return;
    const scale = Math.max(0, Math.min(1, settings.screenshake));
    if (scale <= 0) return;
    this.cameras.main.shake(durationMs, 0.006 * intensity * scale);
  }

  private shoot(x: number, y: number): void {
    if (this.state !== 'playing' || this.paused) return;
    this.aimX = x;
    this.aimY = y;
    if (this.weapon.state === 'reloading') {
      this.services.audio.playDry();
      return;
    }
    if (this.weapon.ammo <= 0) {
      const started = this.weapon.notifyDryClick();
      this.services.audio.playDry();
      if (started) this.services.audio.playReloadStart();
      this.emitHud(true);
      return;
    }
    if (!this.weapon.fire()) {
      this.services.audio.playDry();
      return;
    }
    if (!this.startData.isTutorial) this.shots += 1;
    this.services.audio.playShot(Math.floor(Math.random() * 3));
    this.crosshairKick = Math.min(1.8, this.crosshairKick + 0.55);
    this.gunKick = Math.min(1.6, this.gunKick + 0.75);
    this.addCameraShake(0.45, 60);
    this.showMuzzleFlash(x, y);
    const afterFireState: string = this.weapon.state;
    if (afterFireState === 'reloading' && this.weapon.ammo === 0) {
      this.services.audio.playReloadStart();
    }
    const target = this.findTargetAt(x, y);
    if (target) {
      this.handleTargetHit(target, x, y);
      this.recentShotResults.push(true);
    } else {
      const prop = this.stage?.findPropAt(x, y) ?? null;
      if (prop && this.stage && this.stage.hitProp(prop.id, x, y)) {
        if (!this.startData.isTutorial) this.hits += 1;
        this.recentShotResults.push(true);
        if (this.startData.isTutorial && this.tutorialStep === 3 && prop.id === 'bell')
          this.startTutorialStep(4);
      } else {
        this.handleMiss(x, y);
      }
    }
    if (this.recentShotResults.length > 12) this.recentShotResults.shift();
    this.emitHud(true);
  }

  private handleManualReload(): void {
    if (this.state !== 'playing' || this.paused) return;
    if (this.weapon.state === 'reloading') {
      this.weapon.cancelReload();
      this.services.audio.playReloadCancel();
      this.emitHud(true);
      return;
    }
    if (this.weapon.startReload()) {
      this.services.audio.playReloadStart();
      this.emitHud(true);
      return;
    }
    if (this.weapon.ammo <= 0) {
      const started = this.weapon.notifyDryClick();
      this.services.audio.playDry();
      if (started) this.services.audio.playReloadStart();
      this.emitHud(true);
    }
  }

  private formatNumber(value: number): string {
    return Math.round(value).toString();
  }

  private addFlatBonus(
    points: number,
    x: number,
    y: number,
    label: string,
    color: number | string = '#ffd166'
  ): void {
    const pts = Math.max(0, Math.round(points));
    if (pts <= 0) return;
    this.score += pts;
    this.breakdown.trick += pts;
    this.breakdown.total += pts;
    this.showPopup(x, y - 10, `+${this.formatNumber(pts)} ${label}`, color, 17, 1.05);
  }

  private addTimeBonus(seconds: number, x: number, y: number): void {
    if (this.duration > 0) {
      const before = this.timeRemaining;
      this.timeRemaining = Math.min(this.duration, this.timeRemaining + seconds);
      const gained = Math.max(0, this.timeRemaining - before);
      if (gained > 0.05) this.showPopup(x, y - 10, `+${gained.toFixed(1)}s`, '#9be8a0', 18, 1.0);
    } else if (seconds > 0) {
      this.addFlatBonus(Math.round(seconds * 100), x, y, `${seconds.toFixed(1)}s`, '#9be8a0');
    }
  }

  private applyTempMultiplier(mult: number, duration: number, x: number, y: number): void {
    this.tempScoreMul = Math.max(this.tempScoreMul, mult);
    this.tempScoreTimer = Math.max(this.tempScoreTimer, duration);
    this.showPopup(x, y - 10, `×${mult} ${this.t('hud.score')}`, '#ffe066', 19, 1.1);
    this.particles?.glowBurst(x, y, this.map.palette.accent, this.pCount(6), 1.0);
    this.services.audio.playTrick();
    this.emitHud(true);
  }

  private applySlow(duration: number): void {
    this.slowmoTimer = Math.max(this.slowmoTimer, duration);
    this.emitHud(true);
  }

  private spawnReward(kind: TargetKind, count: number, x: number, y: number): void {
    if (kind === 'sturmvogel' && !this.activeEvent?.weather) this.triggerEvent('storm', true);
    this.spawnKind(kind, count, { rng: this.rewardRng, hoverX: x, hoverY: y, ignoreLimit: true });
  }

  private spawnFromProp(x: number, y: number, sourceType: string): void {
    const candidates = spawnCandidates({
      map: this.map.id,
      elapsed: this.roundTime,
      weather: !!this.activeEvent?.weather,
      activeEvent: this.activeEvent?.id ?? null,
      difficulty: this.difficultyFactor,
    });
    let kind: TargetKind | null = null;
    if (sourceType === 'moongate' || sourceType === 'treehollow') kind = this.map.exclusiveTarget;
    else if (sourceType === 'reeds') kind = 'schwarm';
    else if (sourceType === 'lighthouse' && candidates.some((c) => c.kind === 'sturmvogel'))
      kind = 'sturmvogel';
    if (!kind) {
      const pool = candidates.filter(
        (c) => c.kind !== 'sturmvogel' && c.kind !== 'balloon' && c.kind !== 'schwarm'
      );
      if (pool.length === 0) {
        kind = this.map.exclusiveTarget;
      } else {
        const total = pool.reduce((sum, c) => sum + c.weight, 0);
        let roll = this.rewardRng.next() * total;
        kind = pool[pool.length - 1]?.kind ?? this.map.exclusiveTarget;
        for (const candidate of pool) {
          roll -= candidate.weight;
          if (roll <= 0) {
            kind = candidate.kind;
            break;
          }
        }
      }
    }
    this.spawnKind(kind, 1, { rng: this.rewardRng, hoverX: x, hoverY: y, ignoreLimit: true });
  }

  private findTargetAt(x: number, y: number): TargetRuntime | null {
    let best: TargetRuntime | null = null;
    let bestScore = Infinity;
    for (const target of this.activeTargets) {
      if (target.decorative) continue;
      if (target.depth < 0.94 && this.stage?.isOccluded(x, y, target.depth)) continue;
      const dx = x - target.x;
      const dy = y - target.y;
      const dist = Math.hypot(dx, dy);
      if (dist > target.hitRadius) continue;
      let score = dist / Math.max(1, target.hitRadius);
      if (target.isBoss) score *= 0.92;
      if (target.tutorial) score *= 0.8;
      if (score < bestScore) {
        best = target;
        bestScore = score;
      }
    }
    return best;
  }

  private showMuzzleFlash(x: number, y: number): void {
    const gunBaseX = WORLD.gunX;
    const gunBaseY = WORLD.gunY - 26;
    const angle = Math.atan2(y - gunBaseY, x - gunBaseX);
    const kick = this.gunKick;
    const gx = gunBaseX - Math.cos(angle) * kick * 9;
    const gy = gunBaseY - Math.sin(angle) * kick * 9;
    const mx = gx + Math.cos(angle) * 193;
    const my = gy + Math.sin(angle) * 193;
    this.muzzleFlash.setPosition(mx, my);
    this.muzzleFlash.setRotation(angle);
    this.muzzleFlash.setScale(0.55 + Math.random() * 0.28);
    this.muzzleFlash.setAlpha(this.settings().reducedFlashes ? 0.45 : 1);
    this.muzzleFlash.setVisible(true);
    this.tweens.killTweensOf(this.muzzleFlash);
    this.tweens.add({
      targets: this.muzzleFlash,
      alpha: 0,
      scaleX: this.muzzleFlash.scaleX * 1.5,
      scaleY: this.muzzleFlash.scaleY * 1.5,
      duration: 95,
      ease: 'Quad.easeOut',
      onComplete: () => {
        this.muzzleFlash.setVisible(false);
      },
    });
    this.particles?.smoke(mx, my, this.pCount(2), 0xc9c2ae);
  }

  private triggerEvent(eventId: EventId, forced = false): void {
    if (!forced && !this.mode.eventsEnabled) return;
    if (this.startData.isTutorial) return;
    const cfg = EVENTS[eventId];
    if (this.activeEvent) this.endActiveEvent(true);
    this.activeEvent = cfg;
    this.eventRemaining = cfg.duration;
    this.eventTimeScale = cfg.timeScale;
    this.eventNames.add(cfg.id);
    this.stage?.setEvent(cfg);
    this.services.audio.playEventStart();
    this.services.audio.setWeather(cfg.rain, cfg.windX / 180);
    if (cfg.lightning) this.onLightningStrike();
    this.emitBanner({
      textKey: cfg.nameKey,
      descKey: cfg.descKey,
      tone: cfg.color,
      icon: cfg.bannerIcon,
      durationMs: 2200,
    });
    if (cfg.spawnOnStart && cfg.spawnKind && cfg.spawnCount) {
      this.spawnKind(cfg.spawnKind, cfg.spawnCount, { rng: this.rewardRng, ignoreLimit: true });
    }
    this.updateMusicState();
    this.emitHud(true);
  }

  private handleTargetHit(target: TargetRuntime, x: number, y: number): void {
    const dist = Math.hypot(x - target.x, y - target.y);
    const perfect = dist <= target.perfectRadius;
    if (target.tutorial) {
      this.handleTutorialHit(target, perfect, x, y);
      return;
    }
    const comboRes = this.combo.hit();
    this.registerHitCounters(target, perfect, comboRes);
    if (target.isBoss) {
      this.handleBossHit(target, perfect, x, y);
      return;
    }
    if (target.hp > 1) {
      this.handleArmorHit(target, perfect, x, y);
      return;
    }
    this.finishKill(target, perfect, x, y);
  }

  private registerHitCounters(
    target: TargetRuntime,
    perfect: boolean,
    comboRes: ReturnType<ComboSystem['hit']>
  ): void {
    this.hits += 1;
    if (perfect) {
      this.perfectHits += 1;
      this.perfectStreak += 1;
      this.maxPerfectStreakRound = Math.max(this.maxPerfectStreakRound, this.perfectStreak);
    } else {
      this.perfectStreak = 0;
    }
    this.hitsWithoutMiss += 1;
    this.maxHitsWithoutMissRound = Math.max(this.maxHitsWithoutMissRound, this.hitsWithoutMiss);
    if (comboRes.milestone && comboRes.tier > 0) this.handleComboMilestone(target, comboRes);
    if (
      this.perfectStreak >= SCORE.perfectStreakEvery &&
      this.perfectStreak % SCORE.perfectStreakEvery === 0
    ) {
      this.addFlatBonus(
        SCORE.perfectStreakPoints,
        target.x,
        target.y - 52,
        `${this.t('hud.perfectStreak')} ×${this.perfectStreak}`,
        '#ffe066'
      );
    }
    if (
      this.hitsWithoutMiss >= SCORE.noMissStreakEvery &&
      this.hitsWithoutMiss % SCORE.noMissStreakEvery === 0
    ) {
      this.addFlatBonus(
        SCORE.noMissStreakPoints,
        target.x,
        target.y - 78,
        `${this.t('hud.noMissStreak')} ×${this.hitsWithoutMiss}`,
        '#9be8a0'
      );
    }
  }

  private handleComboMilestone(
    target: TargetRuntime,
    comboRes: ReturnType<ComboSystem['hit']>
  ): void {
    this.services.audio.playComboMilestone(comboRes.tier);
    this.showPopup(
      target.x,
      target.y - 70,
      this.t('hud.comboMilestone', { mult: comboRes.multiplier.toFixed(2) }),
      '#ffe066',
      19,
      1.1
    );
    this.particles?.glowBurst(target.x, target.y, target.cfg.palette.accent, this.pCount(6), 1.0);
  }

  private spawnHitMarker(
    x: number,
    y: number,
    perfect: boolean,
    _kind: TargetKind | 'armor' | 'boss'
  ): void {
    const settings = this.settings();
    const tint = settings.highContrast
      ? 0xffffff
      : settings.colorblindMode
        ? perfect
          ? 0x58f0ff
          : 0xffd166
        : perfect
          ? 0xffe066
          : 0xfff6d8;
    this.particles?.spawn({
      key: 'fx_hitmarker',
      x,
      y,
      vx: 0,
      vy: 0,
      life: 0.2,
      scaleStart: 0.55,
      scaleEnd: 1.25,
      alpha: 0.95,
      rotation: Math.random() * Math.PI * 2,
      spin: 1.6,
      tint,
      additive: true,
      depth: 29,
    });
  }

  private flashTarget(target: TargetRuntime): void {
    const img = target.sprite;
    img.setTintFill(0xffffff);
    this.time.delayedCall(70, () => {
      if (img.active) img.clearTint();
    });
  }

  private handleArmorHit(target: TargetRuntime, perfect: boolean, x: number, y: number): void {
    target.hp -= 1;
    target.armorStage = Math.max(0, target.hp - 1);
    const armorPoints = Math.round(target.cfg.basePoints * 0.12);
    this.addFlatBonus(armorPoints, target.x, target.y - 22, this.t('hud.armorChip'), '#cfd6d9');
    this.spawnHitMarker(x, y, perfect, 'armor');
    this.flashTarget(target);
    this.services.audio.playHit(perfect);
    this.particles?.sparks(target.x, target.y, this.pCount(8), 0xd6dfe4, 1.0);
    this.particles?.spawn({
      key: 'fx_armor',
      x: target.x + Math.random() * 20 - 10,
      y: target.y + Math.random() * 10 - 5,
      vx: (Math.random() - 0.5) * 90,
      vy: -60 - Math.random() * 80,
      life: 0.6,
      scaleStart: 0.5,
      scaleEnd: 0.35,
      alpha: 0.95,
      gravity: 260,
      spin: 3,
      rotation: Math.random() * Math.PI * 2,
      tint: 0xffffff,
      depth: 9,
    });
    this.hitstopTimer = Math.max(this.hitstopTimer, perfect ? 0.04 : 0.025);
    this.addCameraShake(perfect ? 0.5 : 0.35, 60);
    this.emitHud(true);
  }

  private computeTrick(target: TargetRuntime): { bonus: number; keys: string[] } {
    const within = this.roundTime - this.lastPropTime <= COMBO.trickWindow;
    const tag = within ? this.lastPropTag : null;
    const candidates: Array<{ key: string; bonus: number }> = [];
    const add = (key: string): void => {
      candidates.push({ key, bonus: trickshotBonus(key) });
    };
    if (target.kind === 'goldschnabel' && tag === 'bell') add('bell_gold');
    const stormEvent = this.activeEvent?.id === 'storm' || this.activeEvent?.id === 'rain_front';
    if (target.kind === 'goldschnabel' && stormEvent) {
      add('storm_gold');
      this.goldInStorm = true;
    }
    if (
      (target.kind === 'mondfalter' ||
        target.kind === 'nebelfluesterer' ||
        target.kind === 'schilfgeist' ||
        target.kind === 'frostfeder') &&
      (tag === 'ghostlight' || tag === 'moongate' || tag === 'treehollow')
    ) {
      add('moon_ghost');
    }
    if (target.kind === 'sturmvogel' && (tag === 'vane' || tag === 'lighthouse')) add('wind_storm');
    if (target.kind === 'schwarm' && (tag === 'reeds' || tag === 'mushroom')) add('frog_swarm');
    if (this.stage?.isChainRunning()) add('chain_finale');
    let best = { key: '', bonus: 0 };
    for (const candidate of candidates) {
      if (candidate.bonus > best.bonus) best = candidate;
    }
    let bonus = best.bonus;
    const keys = best.key ? [best.key] : [];
    const dist = Math.hypot(target.x - WORLD.gunX, target.y - (WORLD.gunY - 26));
    if (dist > SCORE.longshotDistance && target.cfg.speed >= 200) {
      bonus += SCORE.longshotPoints;
      keys.push('longshot');
    }
    return { bonus, keys };
  }

  private scoreKillHit(target: TargetRuntime, perfect: boolean, _x: number, _y: number): void {
    const sample = evaluateFlight(target.plan, target.elapsed, this.activeEvent?.windX ?? 0);
    const actualSpeed = sample.speed * target.speedMul;
    const trick = this.computeTrick(target);
    const size = target.cfg.hitRadius * 2 * target.depth * (target.isBoss ? 1.2 : 1);
    const eventMul = (this.activeEvent?.scoreMul ?? 1) * this.tempScoreMul;
    const ctx: HitContext = {
      basePoints: target.bossCfg ? target.bossCfg.basePoints : target.cfg.basePoints,
      speed: actualSpeed,
      depth: target.depth,
      size,
      precision: perfect ? 'perfect' : 'normal',
      comboCount: this.combo.count,
      streak: this.hitsWithoutMiss,
      eventMul,
      trickBonus: trick.bonus,
      timeLeft: this.duration > 0 ? this.timeRemaining : 0,
      duration: this.duration,
      modeMul: this.mode.scoreMul,
      precisionMode: this.mode.precision,
      bossPhase: target.isBoss ? target.phase : undefined,
    };
    const b = calculateHitScore(ctx);
    this.breakdown.base += b.base;
    this.breakdown.speed += b.speed;
    this.breakdown.depth += b.depth;
    this.breakdown.size += b.size;
    this.breakdown.precision += b.precision;
    this.breakdown.combo += b.combo;
    this.breakdown.streak += b.streak;
    this.breakdown.event += b.event;
    this.breakdown.trick += b.trick;
    this.breakdown.time += b.time;
    this.breakdown.mode += b.mode;
    this.breakdown.total += b.total;
    this.score += b.total;
    this.eventBonusScore += b.event;
    if (b.total > this.bestHit) {
      this.bestHit = b.total;
      this.bestHitKind = target.kind;
    }
    this.targetKindsHit.add(target.kind);
    const mainColor = perfect ? '#ffe066' : target.cfg.deceptive ? '#cbb26a' : '#fff6d8';
    this.showPopup(
      target.x,
      target.y - 30,
      `+${this.formatNumber(b.total)}${perfect ? ' PERFECT' : ''}`,
      mainColor,
      perfect ? 26 : 22,
      perfect ? 1.2 : 1.05
    );
    const parts: string[] = [];
    const pushPart = (key: string, val: number): void => {
      if (val > 0) parts.push(`${this.t(`results.breakdown.${key}`)} +${this.formatNumber(val)}`);
    };
    pushPart('base', b.base);
    pushPart('speed', b.speed);
    pushPart('depth', b.depth);
    pushPart('size', b.size);
    pushPart('precision', b.precision);
    pushPart('combo', b.combo);
    pushPart('streak', b.streak);
    pushPart('event', b.event);
    if (trick.bonus > 0) {
      parts.push(
        `${this.t('results.breakdown.trick')} +${this.formatNumber(trick.bonus)} (${trick.keys.map((key) => this.t(`trick.${key}`)).join(' + ')})`
      );
    }
    pushPart('time', b.time);
    pushPart('mode', b.mode);
    if (
      perfect ||
      trick.bonus > 0 ||
      b.total >= 400 ||
      target.kind === 'goldschnabel' ||
      target.isBoss
    ) {
      this.showPopup(target.x, target.y - 84, parts.slice(0, 5).join('\n'), '#e8e0c0', 13, 0.95);
      if (parts.length > 5)
        this.showPopup(target.x, target.y - 122, parts.slice(5).join('\n'), '#e8e0c0', 13, 0.95);
    }
  }

  private finishKill(target: TargetRuntime, perfect: boolean, x: number, y: number): void {
    this.scoreKillHit(target, perfect, x, y);
    this.reactionAvg = updateReactionAverage(
      this.reactionAvg,
      (this.roundTime - target.spawnTime) * 1000
    );
    const cfg = target.cfg;
    const pal = cfg.palette;
    const isSwarm = target.groupId > 0;
    const tx = target.x;
    const ty = target.y;
    this.deactivateTarget(target, false);
    this.particles?.paletteFeathers(
      tx,
      ty,
      this.pCount(cfg.kind === 'goldschnabel' ? 14 : isSwarm ? 5 : 8),
      pal
    );
    this.particles?.glowBurst(tx, ty, pal.accent, this.pCount(5), 1.0);
    this.particles?.spawn({
      key: 'fx_ring',
      x: tx,
      y: ty,
      vx: 0,
      vy: 0,
      life: 0.3,
      scaleStart: 0.4,
      scaleEnd: 1.6,
      alpha: 0.7,
      tint: pal.accent,
      additive: true,
      depth: 12,
    });
    this.spawnHitMarker(x, y, perfect, cfg.kind);
    if (cfg.kind === 'balloon') {
      this.services.audio.playBalloonPop();
      this.particles?.confetti(this.pCount(10), [pal.body, pal.wing, pal.accent]);
    } else if (cfg.kind === 'goldschnabel') {
      this.services.audio.playRare();
    } else {
      this.services.audio.playHit(perfect);
    }
    this.hitstopTimer = Math.max(this.hitstopTimer, perfect ? 0.045 : 0.03);
    if (cfg.kind === 'goldschnabel' || cfg.boss) {
      this.hitSlowmoTimer = Math.max(
        this.hitSlowmoTimer,
        this.settings().reducedMotion ? 0.08 : 0.16
      );
    }
    this.addCameraShake(perfect ? 0.55 : 0.38, 70);
    if (cfg.deceptive) {
      this.combo.miss();
      this.perfectStreak = 0;
      this.hitsWithoutMiss = 0;
      if (this.duration > 0) this.timeRemaining = Math.max(0, this.timeRemaining - 1);
      this.services.audio.playTrick();
      this.showPopup(tx, ty - 92, this.t(cfg.quipKey), '#cbb26a', 18, 1.05);
      this.particles?.smoke(tx, ty, this.pCount(5), 0xa8b0a0);
    }
    this.handleSwarmKill(target, tx, ty);
    this.recentKillTimes.push(this.roundTime);
    this.recentKillTimes = this.recentKillTimes.filter(
      (t) => this.roundTime - t <= COMBO.multiKillWindow
    );
    if (this.recentKillTimes.length >= 2) {
      const bonus = multikillBonus(this.recentKillTimes.length);
      this.maxMultikill = Math.max(this.maxMultikill, this.recentKillTimes.length);
      this.addFlatBonus(
        bonus,
        tx,
        ty - 18,
        this.t('hud.multikill', { count: this.recentKillTimes.length }),
        '#ff9a4a'
      );
    }
    this.emitHud(true);
  }

  private handleSwarmKill(target: TargetRuntime, x: number, y: number): void {
    if (target.groupId <= 0) return;
    const swarm = this.swarmRuntimes.get(target.groupId);
    if (!swarm) return;
    swarm.killed += 1;
    if (swarm.killed >= swarm.total && !swarm.failed && !swarm.bonusGiven) {
      swarm.bonusGiven = true;
      const elapsed = this.roundTime - swarm.startTime;
      if (elapsed <= 6) {
        const bonus = swarmBonus(swarm.total, elapsed);
        if (bonus > 0) this.addFlatBonus(bonus, x, y - 40, this.t('hud.swarmBonus'), '#9be8a0');
        if (elapsed <= 3.0) this.swarmsCleared += 1;
      }
      this.swarmRuntimes.delete(target.groupId);
    }
  }

  private handleMiss(x: number, y: number): void {
    if (this.startData.isTutorial) {
      this.services.audio.playMiss();
      this.particles?.smoke(x, y, this.pCount(1), 0xb8b0a0);
      return;
    }
    this.misses += 1;
    this.recentShotResults.push(false);
    const res = this.combo.miss();
    this.perfectStreak = 0;
    this.hitsWithoutMiss = 0;
    if (this.duration > 0)
      this.timeRemaining = Math.max(0, this.timeRemaining - this.mode.missTimePenalty);
    this.services.audio.playMiss();
    this.particles?.smoke(x, y, this.pCount(2), 0xb8b0a0);
    this.showPopup(x, y - 12, 'MISS', '#ff9a9a', 15, 0.85);
    if (res.lost > 0)
      this.showPopup(x, y - 40, `-${res.lost} ${this.t('hud.combo')}`, '#ffb3a1', 14, 0.8);
    this.emitHud(true);
  }

  private handleBossHit(target: TargetRuntime, perfect: boolean, x: number, y: number): void {
    target.hp = Math.max(0, target.hp - 1);
    this.spawnHitMarker(x, y, perfect, 'boss');
    if (target.hp > 0) {
      this.syncBossPhase(target);
      this.flashTarget(target);
      this.services.audio.playBossHit(target.phase);
      this.particles?.sparks(
        target.x,
        target.y,
        this.pCount(10),
        target.bossCfg?.palette.accent ?? 0xffd166,
        1.2
      );
      this.particles?.paletteFeathers(target.x, target.y, this.pCount(3), target.cfg.palette);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.03);
      this.addCameraShake(0.5, 70);
      this.emitHud(true);
      return;
    }
    const bossCfg = target.bossCfg;
    if (!bossCfg) return;
    this.bossesKilled += 1;
    if (this.misses === this.bossMissAtSpawn) this.bossNoMissKills += 1;
    this.bossDefeated = true;
    this.recentKillTimes.push(this.roundTime);
    this.recentKillTimes = this.recentKillTimes.filter(
      (t) => this.roundTime - t <= COMBO.multiKillWindow
    );
    if (this.recentKillTimes.length >= 2) {
      const bonus = multikillBonus(this.recentKillTimes.length);
      this.maxMultikill = Math.max(this.maxMultikill, this.recentKillTimes.length);
      this.addFlatBonus(
        bonus,
        target.x,
        target.y - 18,
        this.t('hud.multikill', { count: this.recentKillTimes.length }),
        '#ff9a4a'
      );
    }
    this.scoreKillHit(target, perfect, x, y);
    this.addFlatBonus(
      SCORE.bossKillBonus,
      target.x,
      target.y - 26,
      this.t('hud.bossDefeated'),
      '#ff6b4a'
    );
    this.services.audio.playBossDeath();
    this.addCameraShake(1.2, 420);
    this.hitSlowmoTimer = Math.max(this.hitSlowmoTimer, this.settings().reducedMotion ? 0.12 : 0.3);
    this.particles?.paletteFeathers(target.x, target.y, this.pCount(28), bossCfg.palette);
    this.particles?.confetti(this.pCount(18), [
      bossCfg.palette.body,
      bossCfg.palette.accent,
      bossCfg.palette.belly,
    ]);
    this.particles?.glowBurst(target.x, target.y, bossCfg.palette.accent, this.pCount(12), 1.6);
    this.particles?.spawn({
      key: 'fx_shockwave',
      x: target.x,
      y: target.y,
      vx: 0,
      vy: 0,
      life: 0.45,
      scaleStart: 0.5,
      scaleEnd: 3.2,
      alpha: 0.8,
      tint: bossCfg.palette.accent,
      additive: true,
      depth: 13,
    });
    this.reactionAvg = updateReactionAverage(
      this.reactionAvg,
      (this.roundTime - target.spawnTime) * 1000
    );
    this.deactivateTarget(target, false);
    target.hp = 0;
    this.bossActive = null;
    this.bossDefeated = true;
    this.emitBanner({
      textKey: 'hud.bossDefeated',
      descKey: bossCfg.nameKey,
      tone: '#ff6b4a',
      icon: '🏆',
      durationMs: 2200,
    });
    this.emitHud(true);
  }

  private syncBossPhase(target: TargetRuntime): void {
    const bossCfg = target.bossCfg;
    if (!bossCfg) return;
    const frac = target.hp / target.maxHp;
    const desired = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (desired > target.phase) {
      target.phase = desired;
      this.services.audio.playBossPhase();
      this.addCameraShake(1.0, 260);
      const pal = bossCfg.palette;
      this.particles?.paletteFeathers(target.x, target.y, this.pCount(10), target.cfg.palette);
      this.particles?.glowBurst(target.x, target.y, pal.accent, this.pCount(8), 1.3);
      this.addFlatBonus(
        SCORE.bossPhasePoints,
        target.x,
        target.y - 40,
        this.t('hud.bossPhase', { phase: target.phase, phases: bossCfg.phases }),
        '#ffd166'
      );
      this.emitHud(true);
    }
  }

  private spawnBossIllusions(target: TargetRuntime): void {
    if (!target.bossCfg || target.bossCfg.id !== 'night') return;
    const tex = targetTextureKey(target.kind, 0, 0);
    for (let i = 0; i < 2; i++) {
      const img = this.add.image(
        target.x + (i === 0 ? -140 : 140) + Math.random() * 40 - 20,
        target.y + Math.random() * 120 - 60,
        tex
      );
      img.setDepth(4 + target.depth).setScale(target.cfg.scale * 0.82);
      img.setTint(0x9ce8ff).setAlpha(0.3).setBlendMode(Phaser.BlendModes.ADD);
      this.bossIllusions.push({
        sprite: img,
        life: 1.5,
        maxLife: 1.5,
        vx: i === 0 ? -55 : 55,
        vy: (Math.random() - 0.5) * 40,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  private onChainTriggered(chain: ChainConfig, x: number, y: number): void {
    this.maxChainStations = Math.max(this.maxChainStations, chain.stations);
    this.showPopup(x, y - 18, this.t(chain.nameKey), '#ffe066', 18, 1.05);
    this.emitBanner({
      textKey: chain.nameKey,
      descKey: chain.descKey,
      tone: '#ffd166',
      icon: '🔗',
      durationMs: 1800,
    });
    this.emitHud(true);
  }

  private onChainStep(_chain: ChainConfig, step: ChainStep, x: number, y: number): void {
    if (step.propId) {
      const prop = this.map.props.find((p) => p.id === step.propId);
      if (prop) {
        this.lastPropTag = prop.type;
        this.lastPropTime = this.roundTime;
      }
    }
    if (step.targetKind) this.spawnReward(step.targetKind, step.count ?? 1, x, y);
    if (step.eventId) this.triggerEvent(step.eventId, true);
    if (step.action === 'multiplier') this.applyTempMultiplier(step.value ?? 1.5, 8, x, y);
    if (step.action === 'time') this.addTimeBonus(step.value ?? 1, x, y);
    if (step.action === 'fun') this.showPopup(x, y - 14, this.t(step.textKey), '#ffb347', 17, 1.0);
    if ((step.action === 'anim' || step.action === 'points') && !step.value) {
      this.showPopup(x, y - 34, this.t(step.textKey), '#fff1c9', 15, 0.95);
    }
  }

  private onChainComplete(chain: ChainConfig): void {
    void chain;
    this.chainsCompleted += 1;
    this.services.audio.playRare();
    this.particles?.confetti(this.pCount(12), [
      this.map.palette.accent,
      this.map.palette.fog,
      0xffd166,
    ]);
    this.emitHud(true);
  }

  private onHiddenFound(prop: PropConfig): void {
    this.hiddenObjectsFound += 1;
    this.services.audio.playTrick();
    this.showPopup(prop.x, prop.y - 30, this.t('hud.hiddenFound'), '#ffe066', 18, 1.05);
    this.emitHud(true);
  }

  private onLightningStrike(): void {
    this.services.audio.playThunder();
    if (!this.settings().reducedFlashes) this.cameras.main.flash(170, 210, 225, 255);
    this.addCameraShake(0.6, 130);
  }

  private startTutorialStep(step: number): void {
    this.tutorialStep = step;
    this.tutorialComboHits = 0;
    this.tutorialWait = 0;
    for (const target of [...this.tutorialTargets]) this.deactivateTarget(target, false);
    this.tutorialTargets = [];
    if (step === 0) this.spawnTutorialTarget('moorflatterer', 'basic', 620, 300);
    else if (step === 1) this.spawnTutorialTarget('moorflatterer', 'perfect', 640, 280);
    else if (step === 2) {
      this.weapon.ammo = 1;
      this.weapon.state = 'ready';
      this.weapon.reloadElapsed = 0;
    } else if (step === 4) {
      this.spawnTutorialTarget('moorflatterer', 'combo', 440, 300);
      this.spawnTutorialTarget('moorflatterer', 'combo', 820, 380);
    }
    const s = step + 1;
    const ev: TutorialEvent = {
      step,
      total: TUTORIAL_STEPS,
      titleKey: `tutorial.step${s}.title`,
      descKey: `tutorial.step${s}.desc`,
      instructionKey: `tutorial.step${s}.instruction`,
    };
    this.services.bus.emit('tutorial', ev);
    this.services.audio.playTutorialChime();
    this.emitHud(true);
  }

  private spawnTutorialTarget(
    kind: TargetKind,
    role: NonNullable<TargetRuntime['tutorialRole']>,
    x: number,
    y: number
  ): void {
    const plan = createFlightPlan(this.rewardRng, 'hover', 80, 0);
    plan.startX = x - 160;
    plan.startY = y;
    plan.hoverX = x;
    plan.hoverY = y;
    plan.endX = x + 160;
    plan.endY = y;
    plan.inTime = 0.55;
    plan.hoverTime = 600;
    plan.outTime = 0.5;
    plan.duration = 601.05;
    this.spawnTarget(kind, plan, { tutorial: true, tutorialRole: role });
  }

  private handleTutorialHit(target: TargetRuntime, perfect: boolean, x: number, y: number): void {
    const role = target.tutorialRole;
    const pal = target.cfg.palette;
    if (this.tutorialStep === 0 && role === 'basic') {
      this.spawnHitMarker(x, y, perfect, target.kind);
      this.services.audio.playHit(perfect);
      this.particles?.paletteFeathers(target.x, target.y, this.pCount(8), pal);
      this.deactivateTarget(target, false);
      this.services.audio.playTutorialChime();
      this.startTutorialStep(1);
      return;
    }
    if (this.tutorialStep === 1 && role === 'perfect') {
      this.spawnHitMarker(x, y, perfect, target.kind);
      if (perfect) {
        this.services.audio.playHit(true);
        this.particles?.paletteFeathers(target.x, target.y, this.pCount(10), pal);
        this.deactivateTarget(target, false);
        this.services.audio.playTutorialChime();
        this.startTutorialStep(2);
      } else {
        this.services.audio.playHit(false);
        this.flashTarget(target);
        this.showPopup(x, y - 34, this.t('tutorial.step2.instruction'), '#ffb347', 16, 0.95);
      }
      return;
    }
    if (this.tutorialStep === 4 && role === 'combo') {
      this.spawnHitMarker(x, y, perfect, target.kind);
      this.services.audio.playHit(perfect);
      this.particles?.paletteFeathers(target.x, target.y, this.pCount(8), pal);
      this.combo.hit();
      this.tutorialComboHits += 1;
      this.deactivateTarget(target, false);
      if (this.tutorialComboHits >= 2 && this.combo.count >= 2) {
        this.completeTutorial();
      } else if (this.tutorialComboHits >= 2) {
        this.tutorialWait = 0.65;
      }
    }
  }

  private updateTutorial(realDt: number): void {
    if (this.tutorialStep === 3) {
      const bell = this.map.props.find((p) => p.id === 'bell');
      if (bell) {
        this.tutorialHighlight.setVisible(true);
        this.tutorialHighlight.setPosition(bell.x, bell.y - 10);
        this.tutorialHighlight.setScale(1.25 + 0.22 * Math.sin(this.roundTime * 7));
        this.tutorialHighlight.setAlpha(0.65 + 0.2 * Math.sin(this.roundTime * 7));
      }
    } else {
      this.tutorialHighlight.setVisible(false);
    }
    if (this.tutorialStep === 4 && !this.tutorialCompleted) {
      if (this.tutorialComboHits > 0 && this.combo.count === 0) {
        this.respawnTutorialCombo();
      } else if (this.tutorialTargets.length === 0) {
        this.tutorialWait -= realDt;
        if (this.tutorialWait <= 0) this.respawnTutorialCombo();
      }
    }
  }

  private respawnTutorialCombo(): void {
    for (const target of [...this.tutorialTargets]) this.deactivateTarget(target, false);
    this.tutorialTargets = [];
    this.combo.reset();
    this.tutorialComboHits = 0;
    this.tutorialWait = 0;
    this.spawnTutorialTarget('moorflatterer', 'combo', 440, 300);
    this.spawnTutorialTarget('moorflatterer', 'combo', 820, 380);
  }

  private completeTutorial(): void {
    if (this.tutorialCompleted) return;
    this.tutorialCompleted = true;
    this.tutorialStep = TUTORIAL_STEPS;
    this.paused = false;
    this.tutorialHighlight.setVisible(false);
    this.crosshair.setVisible(false);
    this.gun.setVisible(false);
    this.services.audio.playTutorialChime();
    this.emitBanner({
      textKey: 'tutorial.complete',
      descKey: this.services.profile().tutorialDone ? undefined : 'tutorial.reward',
      tone: '#9be8a0',
      icon: '🎓',
      durationMs: 2600,
    });
    this.services.audio.stopMusic();
    this.services.audio.stopAmbient();
    this.state = 'ended';
    this.services.bus.emit('tutorial', {
      step: TUTORIAL_STEPS,
      total: TUTORIAL_STEPS,
      titleKey: 'tutorial.title',
      descKey: 'tutorial.complete',
      instructionKey: 'tutorial.complete',
      complete: true,
    });
    this.services.bus.emit('tutorialComplete', undefined);
    this.emitHud(true);
  }

  private buildEventSchedule(): void {
    this.eventSlots = [];
    if (this.startData.isTutorial || !this.mode.eventsEnabled || this.duration <= 0) return;
    const planned: Array<{ frac: number; slot: 'special' | 'random' | 'finale' }> = this.mode
      .featherstorm
      ? [
          { frac: 0.12, slot: 'random' },
          { frac: 0.34, slot: 'special' },
          { frac: 0.56, slot: 'random' },
          { frac: 0.72, slot: 'random' },
          { frac: 0.88, slot: 'finale' },
        ]
      : [
          { frac: 0.34, slot: 'special' },
          { frac: 0.66, slot: 'random' },
          { frac: 0.86, slot: 'finale' },
        ];
    const used = new Set<EventId>();
    for (const entry of planned) {
      const time = entry.frac * this.duration;
      if (time >= this.duration - 0.5) continue;
      let eventId = this.pickEvent(entry.slot);
      if (entry.slot === 'random') {
        let tries = 0;
        while (used.has(eventId) && tries < 4) {
          eventId = this.pickEvent(entry.slot);
          tries += 1;
        }
      }
      used.add(eventId);
      this.eventSlots.push({ time, eventId, triggered: false });
    }
    this.eventSlots.sort((a, b) => a.time - b.time);
  }

  private buildDailySpawnSchedule(): void {
    this.dailySpawnTimes = [];
    this.dailySpawnIndex = 0;
    if (!this.mode.deterministic || this.duration <= 0) return;
    let t = 1.25;
    const end = this.duration - 0.65;
    let guard = 0;
    while (t < end && guard < 400) {
      guard += 1;
      const frac = t / this.duration;
      const factor = this.deterministicDifficulty(frac);
      const phase = this.phaseForFrac(frac);
      let interval =
        scaledSpawnInterval(this.mode.spawnInterval, factor) *
        this.phaseSpawnFactor(phase.labelKey);
      const activeSlot = this.eventAtTime(t);
      const rate = activeSlot ? EVENTS[activeSlot.eventId].spawnRateMul : 1;
      interval = Math.max(0.26, interval / Math.max(0.5, rate));
      this.dailySpawnTimes.push(t);
      t += interval;
    }
  }

  private showPopup(
    x: number,
    y: number,
    text: string,
    color: number | string = '#fff6d8',
    size = 22,
    scale = 1
  ): void {
    let popup: PopupRuntime | undefined = this.popups.find((p) => !p.active);
    if (!popup) {
      for (const candidate of this.popups) {
        if (!popup || candidate.life < popup.life) popup = candidate;
      }
    }
    if (!popup) return;
    const col = typeof color === 'number' ? `#${color.toString(16).padStart(6, '0')}` : color;
    const tx = this.clamp(x, 70, WORLD.width - 70);
    const ty = this.clamp(y, 100, WORLD.height - 90);
    popup.active = true;
    popup.life = 0.95;
    popup.maxLife = 0.95;
    popup.vx = Math.random() * 18 - 9;
    popup.vy = -50;
    popup.scale = scale;
    const t = popup.text;
    t.setText(text);
    t.setFontSize(size);
    t.setColor(col);
    t.setStroke('#24170e', 4);
    t.setPosition(tx, ty);
    t.setOrigin(0.5, 0.5);
    t.setAlpha(1);
    t.setScale(scale);
    t.setVisible(true);
    t.setDepth(28);
  }

  private finishRound(_reason: 'time' | 'quit'): void {
    if (this.state !== 'playing') return;
    if (this.startData.isTutorial) {
      this.state = 'ended';
      this.tutorialHighlight.setVisible(false);
      this.crosshair.setVisible(false);
      this.gun.setVisible(false);
      this.services.audio.stopMusic();
      this.services.audio.stopAmbient();
      return;
    }
    this.state = 'ended';
    this.paused = false;
    for (const target of [...this.activeTargets]) this.deactivateTarget(target, false);
    for (const illusion of this.bossIllusions) illusion.sprite.destroy();
    this.bossIllusions = [];
    this.tutorialHighlight.setVisible(false);
    this.crosshair.setVisible(false);
    this.gun.setVisible(false);
    this.muzzleFlash.setVisible(false);
    this.services.audio.stopMusic();
    this.services.audio.stopAmbient();
    this.services.audio.setWeather(false, 0);
    this.services.audio.setPaused(false);
    if (this.activeEvent) {
      this.activeEvent = null;
      this.eventRemaining = 0;
      this.eventTimeScale = 1;
      this.stage?.setEvent(null);
    }
    const accuracy = this.shots > 0 ? this.hits / this.shots : 0;
    const rank = calculateRank(this.score, this.mode.rankScale);
    const draft: RoundDraft = {
      mode: this.mode.id,
      map: this.map.id,
      score: this.score,
      shots: this.shots,
      hits: this.hits,
      misses: this.misses,
      accuracy,
      perfectHits: this.perfectHits,
      maxCombo: this.combo.maxCount,
      bestHit: this.bestHit,
      bestHitKind: this.bestHitKind,
      reactionMs: Math.round(this.reactionAvg),
      targetKindsHit: Array.from(this.targetKindsHit),
      eventBonusScore: Math.round(this.eventBonusScore),
      eventNames: Array.from(this.eventNames),
      bossesKilled: this.bossesKilled,
      bossNoMissKills: this.bossNoMissKills,
      chainsCompleted: this.chainsCompleted,
      maxChainStations: this.maxChainStations,
      swarmsCleared: this.swarmsCleared,
      maxMultikill: this.maxMultikill,
      goldInStorm: this.goldInStorm,
      hiddenObjectsFound: this.hiddenObjectsFound,
      perfectStreak: this.maxPerfectStreakRound,
      hitsWithoutMiss: this.maxHitsWithoutMissRound,
      durationPlayed: Math.round(this.roundTime * 10) / 10,
      seed: this.startData.seed,
      rank,
      breakdown: { ...this.breakdown },
      isDaily: this.startData.isDaily,
      dailyKey: this.startData.dailyKey,
    };
    this.services.audio.playRankFanfare(rank);
    this.services.bus.emit('roundEnd', draft);
  }
}
