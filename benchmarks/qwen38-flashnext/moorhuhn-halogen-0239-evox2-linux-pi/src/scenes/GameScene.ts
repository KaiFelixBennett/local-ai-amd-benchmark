/**
 * GameScene — the core gameplay loop. Consumes the pure logic layer for all
 * decisions (spawn schedule, scoring, combo, difficulty, weapon) and renders
 * feedback: particles, shake, hitstop, popups, audio.
 */

import Phaser from 'phaser';
import { bus } from '../core/bus';
import type { BusEvents, HudState, DebugStats, RoundEndData } from '../core/bus';
import type { AudioEngine } from '../core/audio';
import type { ComboEvent } from '../logic/combo';
import { STATE, pendingRound, persistSave, recordHighscore } from '../core/state';
import { BALANCE, COMBO_BALANCE, AMMO_BALANCE } from '../config/balance';
import { TARGETS, type TargetConfig } from '../config/targets';
import { MODES } from '../config/modes';
import { MAPS, type InteractiveObjectConfig, type MapConfig } from '../config/maps';
import { EVENTS, MAP_EVENT_POOL } from '../config/events';
import { CHALLENGES } from '../config/challenges';
import { Rng, dailySeed } from '../logic/rng';
import { generateSchedule, type SpawnPlan, type TargetSpawnConfig } from '../logic/spawn';
import { pathPoint } from '../logic/paths';
import { computeShotScore, isPerfectHit } from '../logic/scoring';
import { ComboMachine, type ComboConfig } from '../logic/combo';
import { DifficultyDirector } from '../logic/difficulty';
import { WeaponModel } from '../logic/ammo';
import { StatsTracker } from '../logic/stats';
import { buildRoundSummary, levelFromXp } from '../logic/rank';
import { evaluateCondition, type EvalSnapshot } from '../logic/achievements';
import type { ModeConfig, PathSpec, SpawnEvent, TargetTypeId, RoundStats } from '../logic/types';
import { TargetEntity } from '../entities/TargetEntity';

interface ActiveTarget {
  ent: TargetEntity;
  spec: PathSpec;
}

interface EnvObj {
  cfg: InteractiveObjectConfig;
  sprite: Phaser.GameObjects.Image;
  cooldownUntil: number;
  discovered: boolean;
  lit: boolean;
  chainRunning: boolean;
}

interface TutorialStep {
  at: number;
  key: string;
  spawn?: TargetTypeId;
  require?: 'shoot' | 'reload' | 'combo3' | 'chain' | 'perfect';
  done: boolean;
}

const W = 1280;
const H = 720;
const FIELD = { x: 0, y: 0, w: W, h: H };

export class GameScene extends Phaser.Scene {
  private mode!: ModeConfig;
  private map!: MapConfig;
  private rng!: Rng;
  private seedLabel = '';
  private schedule: SpawnEvent[] = [];
  private nextSpawnIdx = 0;
  private director!: DifficultyDirector;
  private weapon!: WeaponModel;
  private comboCfg: ComboConfig = COMBO_BALANCE;
  private combo!: ComboMachine;
  private statsTracker!: StatsTracker;
  private activeTargets: ActiveTarget[] = [];
  private pools = new Map<string, TargetEntity[]>();
  private envObjs: EnvObj[] = [];
  private crosshair!: Phaser.GameObjects.Image;
  private muzzle!: Phaser.GameObjects.Image;
  private hitmarker!: Phaser.GameObjects.Image;
  private clock = 0; // game seconds (affected by slowmo)
  private roundDuration = 120;
  private phaseIndex = -1;
  private currentEvent: string | null = null;
  private eventUntil = 0;
  private eventMultiplier = 1;
  private timeScaleTarget = 1;
  private timeScaleCurrent = 1;
  private hudAccum = 0;
  private lastShotAt = -10;
  private reactions: number[] = [];
  private tutorialSteps: TutorialStep[] = [];
  private tutorialActive = false;
  private comboTimes: number[] = [];
  private swarmGroupKills = new Map<number, number>();
  private running = false;
  private paused = false;
  private envLayer!: Phaser.GameObjects.Layer;
  private uiLayer!: Phaser.GameObjects.Layer;
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgMid!: Phaser.GameObjects.TileSprite;
  private bgFg!: Phaser.GameObjects.TileSprite;
  private weatherTint!: Phaser.GameObjects.Rectangle;
  private weatherGroup!: Phaser.GameObjects.Group;
  private weatherLayersOn = true;
  private ambientIds: string[] = [];
  private debugOn = false;
  private debugAccum = 0;
  private frames = 0;
  private fps = 60;
  private particlesActive = 0;
  private lastPhaseKey = '';
  private musicIntensity = 0;
  private chainCountThisRound = 0;
  private hitsNoMissStreak = 0;
  private audio: AudioEngine | null = null;
  private cleanupFns: (() => void)[] = [];
  private lastPointer = new Phaser.Math.Vector2(W / 2, H / 2);
  private bossEntity: ActiveTarget | null = null;
  private shootButtons: { primary: number; secondary: number } = { primary: 0, secondary: 2 };

  constructor() {
    super('Game');
  }

  create(data: { mode?: string; map?: string; seed?: string | null }): void {
    this.mode = MODES[data?.mode ?? pendingRound.mode] ?? MODES['classic']!;
    this.map = MAPS[data?.map ?? pendingRound.map] ?? MAPS['nebelfenn']!;
    this.seedLabel =
      this.mode.seedOverride === 'daily'
        ? dailySeed(new Date())
        : (data?.seed ?? pendingRound.seed ?? `r${Math.floor(Math.random() * 1e9)}`);
    this.rng = new Rng(this.seedLabel + '#' + this.mode.id);
    this.running = true;
    this.paused = false;
    this.clock = 0;
    this.phaseIndex = -1;
    this.currentEvent = null;
    this.eventMultiplier = 1;
    this.timeScaleTarget = 1;
    this.timeScaleCurrent = 1;
    this.lastPhaseKey = '';
    this.musicIntensity = 0;
    this.chainCountThisRound = 0;
    this.hitsNoMissStreak = 0;
    this.activeTargets = [];
    this.pools = new Map();
    this.envObjs = [];
    this.reactions = [];
    this.comboTimes = [];
    this.swarmGroupKills = new Map();
    this.bossEntity = null;

    this.comboCfg = {
      ...COMBO_BALANCE,
      windowSec: this.mode.comboWindowSec,
      shrinkPerHitSec: this.mode.comboWindowShrink,
      missPenaltyFactor: this.mode.comboBreakFactor,
    };
    this.combo = new ComboMachine(this.comboCfg);
    this.statsTracker = new StatsTracker(this.combo);
    this.director = new DifficultyDirector(
      { ...BALANCE.difficulty, min: this.mode.difficultyMin, max: this.mode.difficultyMax },
      this.mode.id === 'daily' || this.mode.id === 'tutorial' ? 1 : undefined,
    );
    this.weapon = new WeaponModel({
      ...AMMO_BALANCE,
      magazineSize: this.mode.magazineSize,
      autoReloadOnEmpty: this.mode.autoReload,
      totalReserve: this.mode.totalAmmo,
    });

    this.roundDuration = this.mode.endless ? 99999 : this.mode.durationSec;

    // ---- visual layers (parallax background) ----
    this.add.image(W / 2, H / 2, `bg_${this.map.id}_sky`).setDepth(0);
    this.bgFar = this.add
      .tileSprite(W / 2, H / 2, W, H, `bg_${this.map.id}_far`)
      .setDepth(1)
      .setAlpha(0.9);
    this.bgMid = this.add.tileSprite(W / 2, H / 2, W, H, `bg_${this.map.id}_mid`).setDepth(2);
    this.bgFg = this.add.tileSprite(W / 2, H / 2, W, H, `bg_${this.map.id}_fg`).setDepth(40);
    this.weatherTint = this.add.rectangle(W / 2, H / 2, W, H, 0xffffff, 0).setDepth(41);
    this.weatherGroup = this.add.group().setName('weather');
    this.weatherGroup.setDepth(42);
    this.envLayer = this.add.layer().setDepth(35);
    this.add.layer().setDepth(38);
    this.uiLayer = this.add.layer().setDepth(50);

    this.setupWeather(this.map.weather);
    this.ambientIds = [...this.map.ambientIds];
    this.audio?.setAmbient(this.ambientIds);

    this.spawnEnvironment();
    this.crosshair = this.add.image(W / 2, H / 2, 'crosshair_classic').setDepth(60);
    this.muzzle = this.add
      .image(W / 2, H / 2, 'muzzle_flash')
      .setDepth(59)
      .setAlpha(0)
      .setScale(0.6);
    this.hitmarker = this.add
      .image(W / 2, H / 2, 'hitmarker')
      .setDepth(59)
      .setAlpha(0);
    this.applyCrosshairSettings();

    this.input.setDefaultCursor('none');

    // ---- input ----
    this.input.addPointer(1);
    const primary = STATE.save.settings.keys.swapMouseButton ? 2 : 0;
    const secondary = STATE.save.settings.keys.swapMouseButton ? 0 : 2;
    this.shootButtons = { primary, secondary };
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      if (!this.running || this.paused) return;
      if (p.button === this.shootButtons.secondary) {
        this.doReload();
      } else if (p.button === this.shootButtons.primary) {
        this.shoot(p);
      }
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.lastPointer.set(p.x, p.y);
    });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      if (e.code === STATE.save.settings.keys.reload) this.doReload();
      else if (e.code === STATE.save.settings.keys.pause || e.code === 'KeyP') this.togglePause();
      else if (e.code === 'F3') this.debugOn = !this.debugOn;
    });
    this.input.keyboard?.on('keydown-F3', () => {
      this.debugOn = !this.debugOn;
    });
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.teardown());

    // ---- build spawn schedule ----
    this.buildSchedule();
    this.tutorialActive = this.mode.id === 'tutorial';
    this.challengesAtRoundStart = STATE.save.progress.completedChallenges.length;
    if (this.tutorialActive) this.setupTutorial();

    // audio engine (initialized by main, shared via scene registry)
    this.audio = this.registry.get('audio') as unknown as AudioEngine | null;

    this.busOn('game.pause', (d) => this.setPaused(d.paused));

    this.audio?.setMusicMood(this.mode.musicMood);

    this.pushHud();
    this.time.delayedCall(600, () =>
      this.banner(this.t('hud.roundStart'), this.t('mode.' + this.mode.id), 'event'),
    );

    // round clock
    this.time.addEvent({
      delay: 250,
      loop: true,
      callback: () => {
        if (!this.running || this.paused) return;
        this.tickRound(0.25);
      },
    });
    // 10 Hz HUD update (DOM)
    this.time.addEvent({
      delay: 100,
      loop: true,
      callback: () => {
        this.hudAccum += 0.1;
        if (this.hudAccum >= 0.15) {
          this.hudAccum = 0;
          this.pushHud();
        }
      },
    });
  }

  // =========================================================================
  // Main update
  // =========================================================================

  override update(_time: number, delta: number): void {
    if (!this.running || this.paused) return;
    const dtBase = Math.min(delta, 50) / 1000;
    // hitstop / slowmo
    this.timeScaleCurrent = Phaser.Math.Linear(this.timeScaleCurrent, this.timeScaleTarget, 0.08);
    const dt = dtBase * this.timeScaleCurrent;
    this.clock += dt;

    // crosshair follow with recoil spring
    const ch = this.crosshair;
    ch.x = Phaser.Math.Linear(ch.x, this.lastPointer.x, Math.min(1, dtBase * 30));
    ch.y = Phaser.Math.Linear(ch.y, this.lastPointer.y, Math.min(1, dtBase * 30));
    ch.scale = Phaser.Math.Linear(
      ch.scale,
      STATE.save.settings.crosshairSize,
      Math.min(1, dtBase * 12),
    );
    this.muzzle.x = ch.x;
    this.muzzle.y = ch.y;

    // parallax drift + mouse offset
    const px = (this.lastPointer.x / W - 0.5) * 24;
    const py = (this.lastPointer.y / H - 0.5) * 14;
    const windX = this.eventWind().x;
    this.bgFar.tilePositionX = this.clock * 3 + px * 0.5 + windX * 40;
    this.bgMid.tilePositionX = this.clock * 7 + px + windX * 90;
    this.bgFg.tilePositionX = -this.clock * 4 - px * 2 + windX * 180;
    this.bgFar.tilePositionY = py * 0.4;
    this.bgMid.tilePositionY = py * 0.8;
    this.bgFg.tilePositionY = py * 1.4;

    // weapon reload ticking
    const wev = this.weapon.tick(dt, this.clock);
    if (wev.reloadFinish) this.sfx('reloadIn');
    if (wev.reloadCancel) this.sfx('ui_back');

    // combo window decay
    for (const e of this.combo.tick(dt)) this.handleComboEvent(e);

    // difficulty director
    const snap = this.statsTracker.snapshot();
    const factor = this.director.tick(dt, {
      hitRate: snap.accuracy > 0 ? snap.accuracy : BALANCE.difficulty.baselineHitRate,
      comboLevel: this.combo.snapshot.combo >= 15 ? 4 : Math.floor(this.combo.snapshot.combo / 6),
      avgReactionMs: this.reactions.length > 1 ? avg(this.reactions) : 0,
      timeLeftFrac:
        this.roundDuration > 0
          ? Math.max(0, Math.min(1, (this.roundDuration - this.clock) / this.roundDuration))
          : 0.5,
      misses: snap.misses,
      score: snap.score,
      baseline: BALANCE.difficulty.baselineScore,
    });
    void factor;

    // spawn director
    this.tickSpawns(dt, factor);

    // move targets
    for (const at of [...this.activeTargets]) {
      const keep = at.ent.update(dt, this.clock);
      if (keep) {
        const p = pathPoint(at.spec, Math.min(1, at.ent.t));
        at.ent.sprite.setPosition(p.x * W, p.y * H);
        at.ent.animate(dt);
        this.updateDepth(at.ent);
      } else {
        this.activeTargets.splice(this.activeTargets.indexOf(at), 1);
        if (this.bossEntity === at) this.bossEntity = null;
      }
    }

    // environment idle animations
    this.envObjs.forEach((o) => this.tickEnvObj(o, dt));

    // weather
    this.updateWeather(dt);

    // fps
    this.frames++;
    this.debugAccum += delta;
    if (this.debugAccum >= 500) {
      this.fps = Math.round((this.frames * 1000) / this.debugAccum);
      this.frames = 0;
      this.debugAccum = 0;
      this.countParticles();
      if (this.debugOn) this.pushDebug();
    }

    this.pollGamepad(dtBase);

    if (this.debugOn) this.pushDebug();
    void FIELD;
    void this.uiLayer;
  }

  // =========================================================================
  // Shooting
  // =========================================================================

  private shoot(p: { x: number; y: number }): void {
    if (p === undefined) return;
    const ev = this.weapon.fire(this.clock, 0);
    if (ev.dryFire) {
      this.sfx('dryFire');
      this.crosshairPulse(0.85);
      return;
    }
    if (!ev.fired) return;
    if (this.tutorialActive) this.tutorialFlag('shoot');
    this.sfx('shot');
    this.statsTracker.shotFired();
    this.lastShotAt = this.clock;
    void this.lastShotAt;

    // recoil + muzzle + smoke
    this.crosshairPulse(1.3);
    this.muzzle.alpha = 0.9;
    this.muzzle.setScale(0.6 + Math.random() * 0.25);
    this.time.delayedCall(70, () => this.muzzle.setAlpha(0));
    const shakeAmt =
      STATE.save.settings.shakeIntensity * (STATE.save.settings.reducedMotion ? 0.3 : 1);
    this.cameras.main.shake(90, 0.0025 * shakeAmt);

    // hit test: nearest-first by depth
    const sorted = [...this.activeTargets].sort((a, b) => b.ent.position().z - a.ent.position().z);
    let hit: ActiveTarget | null = null;
    let hitDistNorm = 1;
    for (const at of sorted) {
      const pos = at.ent.position();
      const sx = pos.x * W;
      const sy = pos.y * H;
      // occlusion: skip targets behind opaque env objects (approximate)
      const d = Math.hypot(p.x - sx, p.y - sy);
      const r = at.ent.currentHitRadius();
      if (d <= r) {
        if (this.occluded(at, p.x, p.y)) continue;
        hit = at;
        hitDistNorm = d / r;
        break;
      }
      // near-miss flee for fast types
      if (d < r * 1.9) at.ent.flee();
    }

    // environment object hit
    const envHit = this.envObjs.find((o) => {
      const d = Math.hypot(p.x - o.sprite.x, p.y - o.sprite.y);
      return d < 44 * o.sprite.scale && this.clock >= o.cooldownUntil;
    });

    if (hit) {
      const reactionMs = (this.clock - hit.ent.visibleTime) * 1000;
      this.resolveHit(hit, hitDistNorm, reactionMs);
    } else if (envHit) {
      this.triggerEnvObj(envHit);
    } else {
      this.resolveMiss();
    }

    // visual: spent shell + smoke at crosshair
    this.spawnSmoke(p.x, p.y);
    if (this.weapon.ammo === 0 && this.weapon.state !== 'reloading' && !this.mode.autoReload) {
      this.sfx('dryFire');
    }
  }

  private doReload(): void {
    const ev = this.weapon.reload();
    if (ev.reloadStart) this.sfx('reloadOut');
    if (ev.reloadCancel) this.sfx('ui_back');
    if (this.tutorialActive) this.tutorialFlag('reload');
    if (this.weapon.state === 'reloading' && !ev.reloadStart) this.sfx('reloadOut');
  }

  private resolveHit(at: ActiveTarget, distNorm: number, reactionMs: number): void {
    const cfg = at.ent.cfg;
    const perfect = isPerfectHit(distNorm);
    const killed = at.ent.damage();
    if (killed) {
      // reaction time: from visible to hit
      this.reactions.push(reactionMs);
      at.ent.despawn();
      this.activeTargets.splice(this.activeTargets.indexOf(at), 1);
      this.sfx(cfg.id === 'goldschnabel' ? 'gold' : cfg.silhouette === 'large' ? 'bosshit' : 'hit');
      if (perfect) this.sfx('perfect');
      // combo machine first so multiplier applies to this shot
      const comboEvents = this.combo.hit({ perfect }, this.clock);
      comboEvents.forEach((e) => this.handleComboEvent(e));
      if (this.tutorialActive) this.tutorialFlag('shoot');
      if (this.combo.snapshot.combo >= 3) this.tutorialFlag('combo3');
      if (cfg.countsAsKill) {
        this.hitsNoMissStreak++;
        if (this.hitsNoMissStreak > this.statsTracker.snapshot().bestCombo) void 0;
      }
      // swarm group bonus
      let swarmBonus = false;
      if (at.ent.groupId >= 0) {
        const n = (this.swarmGroupKills.get(at.ent.groupId) ?? 0) + 1;
        this.swarmGroupKills.set(at.ent.groupId, n);
        const groupSize =
          this.activeTargets.filter((a) => a.ent.groupId === at.ent.groupId).length + n;
        if (n >= 5 && groupSize === 0) swarmBonus = true;
      }
      const multikill = this.comboTimes.filter((t) => this.clock - t <= 0.8).length;
      const breakdown = computeShotScore({
        base: cfg.baseScore,
        speedNorm: normSpeed(cfg),
        depth: at.ent.position().z,
        sizeNorm: normSize(cfg),
        precisionNorm: distNorm,
        isPerfect: perfect,
        comboMultiplier: this.combo.snapshot.multiplier,
        eventMultiplier: this.eventMultiplier,
        timeLeftFrac:
          this.roundDuration > 0
            ? Math.max(0, Math.min(1, (this.roundDuration - this.clock) / this.roundDuration))
            : 0.5,
        bonuses: {
          longshot: at.ent.position().z <= BALANCE.longshotDepthThreshold,
          trickshot: false,
          swarm: swarmBonus,
          multikill,
          streakBonus: 0,
        },
      });
      this.addScore(breakdown.total, perfect ? 'perfect' : 'score');
      this.statsTracker.shotHit(cfg.id, breakdown.total, perfect, reactionMs);
      if (swarmBonus) this.addScore(BALANCE.swarmBonus, 'bonus');
      if (multikill >= BALANCE.multikillWindow.minKills) this.statsTracker.multikill();
      if (perfect && this.tutorialActive) this.tutorialFlag('perfect');
      this.showHitmarker(perfect);
      this.popupScore(breakdown.total, perfect ? 'perfect' : 'score');
      this.spawnFeathers(this.crosshair.x, this.crosshair.y, cfg.color, perfect ? 10 : 6);
      if (perfect) {
        this.flash(0xfff2c0, 0.12);
      }
      // hitstop
      if (!STATE.save.settings.reducedMotion) {
        this.timeScaleTarget = 0.15;
        this.time.delayedCall(40, () => (this.timeScaleTarget = this.eventTimeScale()));
      }
      this.crosshairPulse(1.5);
      if (cfg.id === 'goldschnabel') this.challengeEvent('gold', null);
      if (cfg.silhouette === 'large') this.bossPhase(at.ent);
    } else {
      // armor hit (no kill): partial feedback, no combo hit
      this.sfx('bosshit');
      this.spawnSparks(this.crosshair.x, this.crosshair.y);
      this.showHitmarker(false);
      this.crosshairPulse(1.2);
    }
    this.comboTimes.push(this.clock);
  }

  private resolveMiss(): void {
    this.statsTracker.shotMiss();
    this.hitsNoMissStreak = 0;
    const evs = this.combo.miss();
    evs.forEach((e) => this.handleComboEvent(e));
    this.crosshairPulse(1.15);
    if (this.mode.strikeLimit) {
      this.strikes++;
      if (this.strikes >= this.mode.strikeLimit) {
        this.endRound();
      }
    }
  }

  private strikes = 0;

  // =========================================================================
  // Combo / score plumbing
  // =========================================================================

  private addScore(points: number, kind: 'score' | 'bonus' | 'perfect'): void {
    this.statsTracker.snapshot(); // ensure tracker exists
    // The tracker's score lives in stats; add via a direct bump helper:
    (this.statsTracker as unknown as { stats: { score: number } }).stats.score += points;
    if (kind === 'bonus') this.statsTracker.eventBonus(0);
  }

  private handleComboEvent(e: ComboEvent): void {
    switch (e.type) {
      case 'milestone': {
        const map: Record<number, string> = { 10: 'combo10', 25: 'combo25', 50: 'combo50' };
        this.sfx(map[e.combo] ?? 'combo10');
        this.banner(`COMBO ×${this.combo.snapshot.multiplier}`, `${e.combo} hits`, 'event');
        break;
      }
      case 'streak':
      case 'perfectStreak': {
        this.addScore(e.bonus, 'bonus');
        this.popupScore(e.bonus, 'bonus');
        this.sfx('chain');
        this.banner(
          e.type === 'perfectStreak' ? 'PERFECT STREAK' : `STREAK ×${e.at}`,
          `+${e.bonus}`,
          'event',
        );
        break;
      }
      case 'multikill': {
        this.addScore(e.bonus, 'bonus');
        this.popupScore(e.bonus, 'bonus');
        break;
      }
      case 'broken':
        if (e.to === 0 && e.from >= 3) this.sfx('poof');
        break;
    }
  }

  // =========================================================================
  // Spawn director
  // =========================================================================

  private buildSchedule(): void {
    if (this.tutorialActive) {
      this.schedule = [];
      return;
    }
    const targets: TargetSpawnConfig[] = Object.values(TARGETS)
      .filter((t) => t.weight > 0)
      .filter((t) => !t.maps || t.maps.includes(this.map.id))
      .filter((t) => (!t.phases || t.phases.length > 0 ? true : true))
      .map((t) => ({
        id: t.id,
        weight: t.weight,
        paths: t.paths,
        speedMin: t.speedMin,
        speedMax: t.speedMax,
        cooldownSec: t.cooldownSec,
        groupSize: t.groupSize,
        phases: t.phases,
      }));
    // exclusive map targets only spawn on their maps
    for (const t of targets) {
      if (this.map.exclusiveTargets.includes(t.id)) t.weight *= 2.2;
    }
    const plan: SpawnPlan = {
      seed: this.seedLabel,
      durationSec: this.mode.endless ? 300 : this.mode.durationSec,
      baseIntervalSec: this.mode.baseSpawnInterval,
      phases: this.mode.phases,
      targets,
      scripted: [],
    };
    this.schedule = generateSchedule(plan, this.rng);
    this.nextSpawnIdx = 0;
  }

  private schedulePhaseIntensity = 1;

  private tickSpawns(dt: number, factor: number): void {
    // Determine current phase
    const frac = this.roundDuration > 0 ? this.clock / this.roundDuration : 0;
    let idx = 0;
    for (let i = 0; i < this.mode.phases.length; i++) if (frac >= this.mode.phases[i]!.at) idx = i;
    if (idx !== this.phaseIndex) {
      this.phaseIndex = idx;
      const phase = this.mode.phases[idx]!;
      this.schedulePhaseIntensity = phase.intensity;
      if (phase.eventId && phase.eventId !== 'auto') {
        this.startEvent(phase.eventId);
      } else if (phase.eventId === 'auto') {
        const pool = MAP_EVENT_POOL[this.map.id] ?? [];
        if (pool.length) this.startEvent(this.rng.pick(pool));
      }
      if (this.lastPhaseKey !== phase.phase) {
        this.lastPhaseKey = phase.phase;
        const mood = this.currentEvent ? (EVENTS[this.currentEvent]?.musicMood ?? null) : null;
        this.audio?.setMusicMood(mood ?? this.mode.musicMood);
      }
    }

    // endless difficulty ramp
    const endlessRamp = this.mode.endless ? 1 + this.clock / 120 : 1;
    const spawnRate = factor * this.schedulePhaseIntensity * endlessRamp * this.mode.multiplierRamp;
    this.spawnAccum += dt;
    const interval = Math.max(0.4, this.mode.baseSpawnInterval / spawnRate);
    if (this.spawnAccum >= interval && this.schedule.length === 0) {
      // fallback: procedural endless spawn
      this.spawnAccum = 0;
      this.spawnProcedural();
    }

    while (
      this.nextSpawnIdx < this.schedule.length &&
      this.schedule[this.nextSpawnIdx]!.t <= this.clock
    ) {
      const ev = this.schedule[this.nextSpawnIdx++]!;
      this.spawnEvent(ev, spawnRate);
    }
  }

  private spawnAccum = 0;

  private spawnEvent(ev: SpawnEvent, spawnRate: number): void {
    const cfg = TARGETS[ev.typeId];
    if (!cfg) return;
    const ent = this.getFromPool(cfg);
    const spec = { ...ev.path, duration: ev.path.duration / spawnRate };
    this.spawnEntity(ent, spec, -1);
  }

  private spawnProcedural(): void {
    const types = Object.values(TARGETS).filter((t) => t.weight > 0);
    const cfg = this.rng.weighted(
      types,
      types.map((t) => t.weight),
    );
    const spec = this.makePath(cfg.paths[0] ?? 'line', cfg);
    this.spawnEntity(this.getFromPool(cfg), spec, -1);
  }

  private spawnEntity(ent: TargetEntity, spec: PathSpec, _groupId: number): void {
    ent.bindScene(this);
    ent.spec = spec;
    ent.windX = 0;
    ent.windY = 0;
    ent.spawn(spec, this.clock);
    ent.sprite.setDepth(10 + Math.round(spec.from.z * 20));
    this.activeTargets.push({ ent, spec });
    // entrance pop
    ent.sprite.setScale(0.4);
    this.tweens.add({
      targets: ent.sprite,
      scale: ent.depthScale(spec.from.z) * ent.cfg.size,
      duration: 220,
      ease: 'Back.Out',
    });
  }

  private makePath(kind: PathSpec['kind'], _cfg: TargetConfig): PathSpec {
    const rng = this.rng;
    const edges = [0, 1, 2, 3];
    const e1 = rng.pick(edges);
    const e2 = rng.pick(edges);
    const p = (edge: number) =>
      edge === 0
        ? { x: rng.range(0, 1), y: -0.08, z: rng.range(0.2, 0.9) }
        : edge === 1
          ? { x: rng.range(0, 1), y: 1.08, z: rng.range(0.2, 0.9) }
          : edge === 2
            ? { x: -0.1, y: rng.range(0.1, 0.8), z: rng.range(0.2, 0.9) }
            : { x: 1.1, y: rng.range(0.1, 0.8), z: rng.range(0.2, 0.9) };
    const from = p(e1);
    const to = p(e2 === e1 ? (e1 + 2) % 4 : e2);
    return {
      kind,
      params:
        kind === 'bezier'
          ? [rng.range(0.1, 0.9), rng.range(0.05, 0.9), rng.range(0.1, 0.9), rng.range(0.05, 0.9)]
          : kind === 'sine'
            ? [rng.range(0.04, 0.12), rng.range(1, 3), rng.range(0, 6.28)]
            : kind === 'spiral'
              ? [rng.range(1.2, 2.2), rng.range(0.06, 0.14)]
              : kind === 'dive'
                ? [rng.range(0.3, 0.55), rng.range(0.25, 0.5)]
                : kind === 'zigzag'
                  ? [rng.int(3, 5), rng.range(0.05, 0.12)]
                  : kind === 'hoverstop'
                    ? [rng.range(0.3, 0.55), rng.range(0.15, 0.3)]
                    : kind === 'depth'
                      ? [rng.range(1, 2.2)]
                      : [rng.range(-0.15, 0.15)],
      from,
      to,
      duration: 5 / Math.max(0.5, this.director.factor),
    };
  }

  private getFromPool(cfg: TargetConfig): TargetEntity {
    const key = cfg.textureKey;
    let pool = this.pools.get(key);
    if (!pool) {
      pool = [];
      this.pools.set(key, pool);
    }
    const existing = pool.find((p) => !p.active);
    if (existing) return existing;
    const ent = new TargetEntity(this, cfg, {
      onSpawn: () => void 0,
      onDespawn: () => void 0,
      onArmorBreak: (t, remaining) => {
        if (this.tutorialActive) return;
        void remaining;
        this.spawnSparks(t.sprite.x, t.sprite.y);
      },
      onKill: () => void 0,
      onFlee: (t) => void t,
    });
    ent.bindScene(this);
    pool.push(ent);
    return ent;
  }

  // =========================================================================
  // Environment & chains
  // =========================================================================

  private spawnEnvironment(): void {
    for (const cfg of this.map.objects) {
      const texKey = `prop_${cfg.kind}`;
      if (!this.textures.exists(texKey)) continue;
      const sprite = this.envLayer.add(
        this.add.image(cfg.x * W, cfg.y * H, texKey),
      ) as Phaser.GameObjects.Image;
      sprite.setAlpha(cfg.layer === 'back' ? 0.65 : cfg.layer === 'mid' ? 0.92 : 1);
      sprite.setData('env', cfg.id);
      this.envObjs.push({
        cfg,
        sprite,
        cooldownUntil: 0,
        discovered: false,
        lit: false,
        chainRunning: false,
      });
    }
  }

  private tickEnvObj(o: EnvObj, _dt: number): void {
    // idle animation: gentle bob for hidden ones, spinning windmill
    if (o.cfg.kind === 'windmill') {
      // blades as child would be simpler; approximate with slow rotation
      o.sprite.rotation += 0.002 * (o.lit ? 4 : 1);
    }
  }

  private triggerEnvObj(o: EnvObj): void {
    o.cooldownUntil = this.clock + o.cfg.cooldownSec;
    if (!o.discovered && o.cfg.hidden) {
      o.discovered = true;
      const found = (STATE.save.progress.hiddenObjectsFound[this.map.id] ??= []);
      if (!found.includes(o.cfg.id)) {
        found.push(o.cfg.id);
        this.banner(this.t(o.cfg.nameKey), '', 'event');
      }
    }
    this.sfx('thump');
    this.statsTracker.envHit(o.cfg.points);
    this.popupScore(o.cfg.points, 'bonus');
    this.spawnSparks(o.sprite.x, o.sprite.y);
    this.showHitmarker(false);
    // Chain steps
    if (o.cfg.chain && o.cfg.chain.length > 0) {
      this.chainCountThisRound++;
      this.statsTracker.chainCompleted();
      o.chainRunning = true;
      this.bannerChain();
      let total = 0;
      o.cfg.chain.forEach((step) => {
        total += step.delayMs;
        this.time.delayedCall(total, () => this.applyChainEffect(step.effect, o));
      });
      this.time.delayedCall(total + 500, () => (o.chainRunning = false));
    }
  }

  private applyChainEffect(effect: { kind: string; [k: string]: unknown }, o: EnvObj): void {
    switch (effect['kind']) {
      case 'spawnFlock':
      case 'spawnRare': {
        const typeId = effect['typeId'] as string;
        const cfg = TARGETS[typeId as TargetTypeId];
        if (!cfg) break;
        const count = (effect['count'] as number) ?? 1;
        for (let i = 0; i < count; i++) {
          this.time.delayedCall(i * 180, () => {
            const ent = this.getFromPool(cfg);
            const spec = this.makePath(this.rng.pick(cfg.paths), cfg);
            this.spawnEntity(ent, spec, count > 1 ? this.chainGroup++ : -1);
          });
        }
        if ((effect['boss'] as boolean) ?? false) {
          this.startEvent('miniboss');
        }
        break;
      }
      case 'ring':
        this.sfx('bell');
        this.ringFX(o.sprite.x, o.sprite.y);
        break;
      case 'fall':
        this.tweens.add({
          targets: o.sprite,
          angle: 24,
          y: o.sprite.y + 18,
          duration: 350,
          ease: 'Bounce.Out',
        });
        this.time.delayedCall(6000, () =>
          this.tweens.add({ targets: o.sprite, angle: 0, y: o.sprite.y - 18, duration: 400 }),
        );
        break;
      case 'sporeCloud':
        this.puff(o.sprite.x, o.sprite.y, 'puff_spore');
        this.sfx('poof');
        break;
      case 'splash':
        this.splash(o.sprite.x, o.sprite.y);
        break;
      case 'lightUp': {
        o.lit = true;
        const litKey = `prop_${o.cfg.kind}_lit`;
        if (this.textures.exists(litKey)) o.sprite.setTexture(litKey);
        else {
          o.sprite.setTint(0xffe9a8);
        }
        break;
      }
      case 'slowmo': {
        this.timeScaleTarget = 0.4;
        this.addScore(0, 'bonus');
        this.time.delayedCall(
          effect['durationMs'] as number,
          () => (this.timeScaleTarget = this.eventTimeScale()),
        );
        this.banner(this.t('hud.event'), this.t('event.timeRift'), 'event');
        break;
      }
      case 'bonusTime': {
        this.roundDuration += effect['seconds'] as number;
        this.banner(this.t('hud.event'), `+${effect['seconds']}s`, 'event');
        this.sfx('unlock');
        break;
      }
      case 'multiplierBurst': {
        const prev = this.eventMultiplier;
        this.eventMultiplier = effect['mult'] as number;
        this.banner(this.t('hud.event'), `×${effect['mult']}`, 'event');
        this.time.delayedCall(effect['durationMs'] as number, () => (this.eventMultiplier = prev));
        break;
      }
      case 'scare': {
        const r = (effect['radius'] as number) * W;
        this.activeTargets.forEach((at) => {
          const p = at.ent.position();
          if (Math.hypot(p.x * W - o.sprite.x, p.y * H - o.sprite.y) < r) at.ent.flee();
        });
        this.spawnFeathers(o.sprite.x, o.sprite.y, 0xd8d2c4, 8);
        break;
      }
      case 'confetti':
        this.spawnFeathers(o.sprite.x, o.sprite.y, 0xffcc55, 10);
        this.sfx('chain');
        break;
    }
  }

  private chainGroup = 5000;

  // =========================================================================
  // Events
  // =========================================================================

  private eventWindVec = { x: 0, y: 0 };

  private startEvent(id: string): void {
    const ev = EVENTS[id];
    if (!ev) return;
    this.currentEvent = id;
    this.eventUntil = this.clock + ev.announceSec + ev.durationSec;
    this.banner(this.t('event.' + id), undefined, 'event');
    this.sfx(ev.soundId);
    if (ev.weather) this.setupWeather(ev.weather);
    this.eventMultiplier = ev.multiplier > 1 ? ev.multiplier : this.eventMultiplier;
    this.eventWindVec = { x: ev.windX, y: ev.windY };
    if (ev.timeScale < 1) {
      this.timeScaleTarget = ev.timeScale;
      this.time.delayedCall(ev.durationSec * 1000, () => {
        this.timeScaleTarget = 1;
      });
    }
    if (ev.tint !== null && !STATE.save.settings.reducedFlashes) {
      this.tweenWeatherTint(ev.tint, ev.tintAlpha);
    }
    if (ev.burst) {
      this.time.delayedCall(ev.announceSec * 1000, () => {
        const cfg = TARGETS[ev.burst!.typeId as TargetTypeId];
        if (!cfg) return;
        for (let i = 0; i < ev.burst!.count; i++) {
          this.time.delayedCall(i * 220, () => {
            const ent = this.getFromPool(cfg);
            this.spawnEntity(
              ent,
              this.makePath(this.rng.pick(cfg.paths), cfg),
              ev.burst!.count > 1 ? this.chainGroup : -1,
            );
          });
        }
        if (ev.burst!.typeId === 'balloon') {
          for (let i = 0; i < ev.burst!.count; i++) {
            this.spawnBalloon();
          }
        }
      });
    }
    const mood = ev.musicMood;
    if (mood) this.audio?.setMusicMood(mood);
    this.endEventAfter(ev.durationSec + ev.announceSec);
    if (id === 'miniboss') {
      const bosses: TargetTypeId[] =
        this.map.id === 'mondbbruch'
          ? ['bossNight']
          : this.map.id === 'sturmklippen'
            ? ['bossAcrobat']
            : ['bossPatriarch'];
      this.time.delayedCall(2500, () => this.spawnBoss(this.rng.pick(bosses)));
    }
  }

  private endEventAfter(sec: number): void {
    this.time.delayedCall(sec * 1000, () => {
      this.currentEvent = null;
      this.eventMultiplier = 1;
      this.eventWindVec = { x: 0, y: 0 };
      this.setupWeather(this.map.weather);
      this.tweenWeatherTint(0xffffff, 0);
      this.audio?.setMusicMood(this.mode.musicMood);
    });
  }

  private spawnBoss(typeId: TargetTypeId): void {
    const cfg = TARGETS[typeId];
    if (!cfg) return;
    this.banner(this.t('event.miniboss'), this.t('target.' + typeId), 'boss');
    this.sfx('bossroar');
    const spec = this.makePath('hoverstop', cfg);
    spec.duration = 18;
    const ent = this.getFromPool(cfg);
    this.spawnEntity(ent, spec, -1);
    this.bossEntity = this.activeTargets[this.activeTargets.length - 1] ?? null;
  }

  private bossPhase(ent: TargetEntity): void {
    // Simple phase feedback: speed up each hit, final hit = death burst.
    ent.speedScale *= 1.4;
    if (ent.hp > 0) this.banner(this.t('target.bossPatriarch'), `HP ${ent.hp}`, 'boss');
    else {
      this.sfx('bossdie');
      this.flash(0xffffff, 0.35);
      this.cameras.main.shake(300, 0.006 * STATE.save.settings.shakeIntensity);
      this.spawnFeathers(ent.sprite.x, ent.sprite.y, 0xffe9a8, 24);
      this.statsTracker.bossDefeated();
      this.challengeEvent('boss', null);
      this.banner(this.t('target.' + ent.cfg.id), `+${ent.cfg.baseScore}`, 'boss');
    }
  }

  private spawnBalloon(): void {
    const cfg = TARGETS['swarm']; // placeholder cfg; balloon is a visual variant
    const ent = this.getFromPool(cfg);
    const spec = this.makePath('climb', cfg);
    spec.from = { x: this.rng.range(0.2, 0.8), y: 1.1, z: 0.6 };
    spec.to = { x: spec.from.x + this.rng.range(-0.2, 0.2), y: -0.15, z: 0.6 };
    this.spawnEntity(ent, spec, -1);
  }

  // =========================================================================
  // Weather & feedback
  // =========================================================================

  private setupWeather(kind: string): void {
    this.weatherGroup.clear(true, true);
    if (kind === 'none' || !this.weatherLayersOn) return;
    const density = STATE.save.settings.particleDensity;
    if (STATE.save.settings.quality === 'low') return;
    if (kind === 'rain' || kind === 'storm') {
      const count = Math.round(140 * density);
      for (let i = 0; i < count; i++) {
        const s = this.add
          .rectangle(this.rng.range(0, W), this.rng.range(0, H), 1.5, 14, 0xbfd4e8, 0.35)
          .setDepth(42);
        (s as Phaser.GameObjects.Rectangle).setData('vy', 900 + this.rng.range(0, 300));
        this.weatherGroup.add(s);
      }
    }
    if (kind === 'fog' || kind === 'moon' || kind === 'storm') {
      const count = Math.round(10 * density);
      for (let i = 0; i < count; i++) {
        const s = this.add
          .image(this.rng.range(-100, W + 100), this.rng.range(H * 0.3, H), 'puff')
          .setDepth(42)
          .setScale(8 + this.rng.range(0, 6))
          .setAlpha(0.16);
        (s as Phaser.GameObjects.Image).setData('vx', 8 + this.rng.range(0, 10));
        this.weatherGroup.add(s);
      }
    }
    if (kind === 'fireflies') {
      const count = Math.round(26 * density);
      for (let i = 0; i < count; i++) {
        const s = this.add
          .image(this.rng.range(0, W), this.rng.range(H * 0.35, H * 0.95), 'glow_orb_warm')
          .setDepth(42)
          .setScale(0.5)
          .setAlpha(0.9);
        (s as Phaser.GameObjects.Image).setData('wander', this.rng.next() * 1000);
        this.weatherGroup.add(s);
      }
    }
    if (kind === 'feathers') {
      const count = Math.round(40 * density);
      for (let i = 0; i < count; i++) {
        const s = this.add
          .image(this.rng.range(0, W), this.rng.range(0, H), 'feather')
          .setDepth(42)
          .setAlpha(0.8);
        (s as Phaser.GameObjects.Image).setData('vy', 60 + this.rng.range(0, 60));
        (s as Phaser.GameObjects.Image).setData('vx', 60 + this.rng.range(0, 120));
        this.weatherGroup.add(s);
      }
    }
  }

  private updateWeather(dt: number): void {
    this.weatherGroup.getChildren().forEach((g) => {
      const s = g as Phaser.GameObjects.Image & {
        setData: (k: string, v: number) => void;
        getData: (k: string) => number;
      };
      const vx = s.getData('vx') ?? 0;
      const vy = s.getData('vy') ?? 0;
      s.x += (vx + this.eventWind().x * 300) * dt;
      s.y += (vy + this.eventWind().y * 300) * dt;
      if (vy > 0) {
        if (s.y > H + 20) s.y = -20;
      } else if (vx > 0) {
        if (s.x > W + 120) s.x = -120;
        if (s.y > H + 120) s.y = -60;
      }
      const wander = s.getData('wander');
      if (wander) {
        s.x += Math.sin(this.clock * 2 + wander) * 12 * dt;
        s.y += Math.cos(this.clock * 1.7 + wander * 1.3) * 8 * dt;
      }
    });
  }

  private tweenWeatherTint(color: number, alpha: number): void {
    this.tweens.add({ targets: this.weatherTint, fillAlpha: alpha, duration: 1200 });
    this.weatherTint.fillColor = color;
    void this.weatherTint.fillAlpha;
  }

  private eventWind(): { x: number; y: number } {
    return this.eventWindVec;
  }

  private eventTimeScale(): number {
    const ev = this.currentEvent ? EVENTS[this.currentEvent] : null;
    return ev && ev.timeScale < 1 ? ev.timeScale : 1;
  }

  // =========================================================================
  // Feedback helpers
  // =========================================================================

  private crosshairPulse(scale: number): void {
    const base = STATE.save.settings.crosshairSize;
    this.crosshair.setScale(base * scale);
    this.tweens.add({ targets: this.crosshair, scale: base, duration: 160, ease: 'Back.Out' });
  }

  private showHitmarker(perfect: boolean): void {
    this.hitmarker.setPosition(this.crosshair.x, this.crosshair.y);
    this.hitmarker.setAlpha(1);
    this.hitmarker.setTint(
      STATE.save.settings.highContrastHits ? 0x00e5ff : perfect ? 0xffd34e : 0xffffff,
    );
    this.hitmarker.setScale(perfect ? 1.3 : 1);
    this.tweens.add({
      targets: this.hitmarker,
      alpha: 0,
      scale: this.hitmarker.scale * 1.4,
      duration: 260,
    });
    bus.emit('hud.hitmarker', { perfect });
  }

  private popupScore(points: number, kind: 'score' | 'bonus' | 'perfect' | 'chain'): void {
    // map canvas coords to page coords for the DOM popup layer
    const canvas = this.game.canvas as HTMLCanvasElement;
    const rect = canvas.getBoundingClientRect();
    const sx = rect.left + (this.crosshair.x / W) * rect.width;
    const sy = rect.top + (this.crosshair.y / H) * rect.height;
    bus.emit('hud.popup', { text: `+${points}`, kind, sx, sy });
  }

  private banner(
    text: string,
    sub: string | undefined,
    kind: 'event' | 'boss' | 'tutorial' | 'record',
  ): void {
    bus.emit('hud.banner', { text, sub, kind });
  }

  private bannerChain(): void {
    this.banner(this.t('hud.chain'), '', 'event');
  }

  private flash(color: number, alpha: number): void {
    if (STATE.save.settings.reducedFlashes) alpha *= 0.4;
    bus.emit('hud.flash', { color, alpha });
  }

  private spawnFeathers(x: number, y: number, color: number, count: number): void {
    const n = Math.max(2, Math.round(count * STATE.save.settings.particleDensity));
    for (let i = 0; i < n; i++) {
      const p = this.add
        .image(x, y, 'feather')
        .setDepth(39)
        .setTint(STATE.save.settings.colorblindMode ? 0x9ad0ff : color)
        .setScale(0.5 + Math.random() * 0.5);
      this.particlesActive++;
      const ang = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 160;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * spd,
        y: y + Math.sin(ang) * spd + 80,
        angle: Math.random() * 360,
        alpha: 0,
        duration: 700 + Math.random() * 500,
        onComplete: () => {
          p.destroy();
          this.particlesActive--;
        },
      });
    }
  }

  private spawnSparks(x: number, y: number): void {
    const n = Math.max(2, Math.round(6 * STATE.save.settings.particleDensity));
    for (let i = 0; i < n; i++) {
      const p = this.add.circle(x, y, 2.5, 0xffe9a8).setDepth(39);
      this.particlesActive++;
      const ang = Math.random() * Math.PI * 2;
      this.tweens.add({
        targets: p,
        x: x + Math.cos(ang) * 40,
        y: y + Math.sin(ang) * 40,
        alpha: 0,
        duration: 260,
        onComplete: () => {
          p.destroy();
          this.particlesActive--;
        },
      });
    }
  }

  private puff(x: number, y: number, key: string): void {
    const p = this.add.image(x, y, key).setDepth(39).setScale(0.3);
    this.particlesActive++;
    this.tweens.add({
      targets: p,
      scale: 2.4,
      alpha: 0,
      duration: 900,
      onComplete: () => {
        p.destroy();
        this.particlesActive--;
      },
    });
  }

  private splash(x: number, y: number): void {
    const p = this.add.image(x, y, 'splash').setDepth(39).setScale(0.4).setAlpha(0.9);
    this.particlesActive++;
    this.sfx('splash');
    this.tweens.add({
      targets: p,
      scale: 1.6,
      alpha: 0,
      duration: 600,
      onComplete: () => {
        p.destroy();
        this.particlesActive--;
      },
    });
  }

  private spawnSmoke(x: number, y: number): void {
    if (STATE.save.settings.quality === 'low') return;
    if (Math.random() > STATE.save.settings.particleDensity) return;
    this.puff(x, y, 'puff');
  }

  private ringFX(x: number, y: number): void {
    const c = this.add.circle(x, y, 8, 0xffffff, 0).setStrokeStyle(2, 0xffffff, 0.8).setDepth(39);
    this.particlesActive++;
    this.tweens.add({
      targets: c,
      radius: 60,
      alpha: 0,
      duration: 700,
      onComplete: () => {
        c.destroy();
        this.particlesActive--;
      },
    });
  }

  private sfx(id: string): void {
    if (id === 'shot') this.sfxShotVariation();
    this.audio?.sfx(id);
    bus.emit('audio.sfx', { id });
  }

  private shotVariants = 0;
  private sfxShotVariation(): void {
    this.shotVariants++;
    // subtle pitch variation handled in audio engine; nothing else here
  }

  // =========================================================================
  // Round clock / phases
  // =========================================================================

  private tickRound(_dt: number): void {
    const snap = this.statsTracker.snapshot();
    this.musicIntensity = Math.min(
      1,
      this.combo.snapshot.combo / 15 +
        (this.currentEvent ? 0.5 : 0) +
        (this.roundDuration > 0 ? (this.clock / this.roundDuration) * 0.3 : 0.2),
    );
    this.audio?.setMusicIntensity(this.musicIntensity);
    if (this.roundDuration > 0 && this.clock >= this.roundDuration) {
      this.endRound();
    }
    if (
      this.mode.totalAmmo !== null &&
      this.weapon.ammo === 0 &&
      (this.weapon.reserve ?? 1) === 0
    ) {
      // precision: out of ammo ends round
      this.endRound();
    }
    void snap;
  }

  private endRound(): void {
    if (!this.running) return;
    this.running = false;
    const stats = this.statsTracker.snapshot();
    const prevBest = this.getPersonalBest();
    const isBest = stats.score > prevBest;
    if (isBest && stats.score > 0) {
      this.setPersonalBest(stats.score);
    }
    const summary = buildRoundSummary(stats, {
      personalBest: isBest && stats.score > 0,
      previousBest: prevBest,
    });
    // global totals
    const totals = STATE.save.progress.totals;
    totals.rounds++;
    totals.score += stats.score;
    totals.kills += stats.hits;
    totals.perfectHits += stats.perfectHits;
    totals.bestCombo = Math.max(totals.bestCombo, stats.bestCombo);
    totals.accuracySum += stats.accuracy;
    totals.accuracyRounds++;
    totals.chainsCompleted += stats.chainsCompleted;
    totals.bossesDefeated += stats.bossesDefeated;
    STATE.save.progress.xp += summary.xpGained;
    STATE.save.progress.feathers += summary.feathersGained;
    this.checkChallenges(stats);
    if (this.mode.id === 'daily') {
      const dk = dailySeed(new Date());
      totals.dailyBest[dk] = Math.max(totals.dailyBest[dk] ?? 0, stats.score);
    }
    recordHighscore({
      score: stats.score,
      date: new Date().toISOString(),
      mode: this.mode.id,
      map: this.map.id,
      rank: summary.rank,
      accuracy: stats.accuracy,
    });
    persistSave(STATE.save);
    if (summary.rank === 'S' || summary.rank === 'SS' || summary.rank === 'SSS') this.sfx('record');
    const data: RoundEndData = {
      summary,
      seedLabel: this.mode.id === 'daily' ? this.seedLabel : undefined,
    };
    bus.emit('game.roundEnd', data);
    this.input.setDefaultCursor('default');
  }

  private getPersonalBest(): number {
    const p = STATE.save.progress.totals.dailyBest;
    if (this.mode.id === 'daily') return p[dailySeed(new Date())] ?? 0;
    const list = STATE.save.highscores[this.mode.id + ':' + this.map.id] ?? [];
    return list[0]?.score ?? 0;
  }

  private setPersonalBest(score: number): void {
    const key = this.mode.id + ':' + this.map.id;
    const list = (STATE.save.highscores[key] ??= []);
    list.push({
      score,
      date: new Date().toISOString(),
      mode: this.mode.id,
      map: this.map.id,
      rank: '?',
      accuracy: 0,
    });
  }

  private checkChallenges(stats: RoundStats): void {
    const snap: EvalSnapshot = {
      stats,
      challengeProgress: {
        ...STATE.save.progress.challengeProgress,
        bestStreakThisRound: this.hitsNoMissStreak,
      },
      hiddenObjectsFoundOnMap: (STATE.save.progress.hiddenObjectsFound[this.map.id] ?? []).length,
      hiddenObjectsTotalOnMap: this.map.objects.filter((o) => o.hidden).length,
      chainsCompletedTotal: this.chainCountThisRound,
      bossesDefeatedTotal: stats.bossesDefeated,
      totalScore: STATE.save.progress.totals.score,
      totalKills: STATE.save.progress.totals.kills,
      eventActiveDuringGold: this.goldHitDuring ? this.goldHitDuring : null,
    };
    for (const ch of CHALLENGES) {
      if (STATE.save.progress.completedChallenges.includes(ch.id)) continue;
      if (evaluateCondition(ch.condition, snap)) {
        STATE.save.progress.completedChallenges.push(ch.id);
        if (ch.badge) STATE.save.progress.badges.push(ch.badge);
        STATE.save.progress.xp += ch.xp;
        STATE.save.progress.feathers += ch.feathers;
      }
    }
    void levelFromXp;
  }

  private goldHitDuring: string | null = null;

  private challengeEvent(kind: 'gold' | 'boss', _arg: string | null): void {
    if (kind === 'gold' && this.currentEvent === 'thunderstorm')
      this.goldHitDuring = 'thunderstorm';
    if (kind === 'gold' && this.currentEvent === 'goldenSwarm') this.goldHitDuring = 'goldenSwarm';
  }

  // =========================================================================
  // Pause & HUD
  // =========================================================================

  togglePause(): void {
    if (!this.running) return;
    this.setPaused(!this.paused);
    bus.emit('game.pause', { paused: this.paused });
  }

  private setPaused(p: boolean): void {
    if (this.paused === p) return;
    this.paused = p;
    if (p) {
      this.physicsPause();
      this.audio?.setMusicPaused(true);
    } else {
      this.physicsPause();
      this.audio?.setMusicPaused(false);
    }
  }

  private updateDepth(ent: TargetEntity): void {
    ent.sprite.setDepth(10 + Math.round(ent.position().z * 24));
  }

  /** Approximate occlusion check: env objects on the front layer block shots. */
  private occluded(at: ActiveTarget, x: number, y: number): boolean {
    for (const o of this.envObjs) {
      if (o.cfg.layer !== 'front') continue;
      const d = Math.hypot(o.sprite.x - x, o.sprite.y - y);
      if (d < 50) {
        const tz = at.ent.position().z;
        if (tz < 0.5) return true;
        void d;
      }
    }
    return false;
  }

  private physicsPause(): void {
    // Tweens keep running during pause (DOM pause overlay on top); physics is
    // gated by the update() early-return, so no explicit pause needed.
  }

  private pushHud(): void {
    const snap = this.statsTracker.snapshot();
    const comboSnap = this.combo.snapshot;
    const state: HudState = {
      timeLeft: this.roundDuration > 0 ? Math.max(0, this.roundDuration - this.clock) : 0,
      duration: this.roundDuration > 0 ? this.roundDuration : 0,
      score: snap.score,
      combo: comboSnap.combo,
      comboMult: comboSnap.multiplier,
      comboWindowFrac: comboSnap.windowFrac,
      ammo: this.weapon.ammo,
      magSize: this.mode.magazineSize,
      reserve: this.weapon.reserve,
      reloadFrac: this.weapon.state === 'reloading' ? this.weapon.reloadProgress : 0,
      eventLabel: this.currentEvent ? this.t('event.' + this.currentEvent) : '',
      eventTimeLeft: Math.max(0, this.eventUntil - this.clock),
      bossLabel: this.bossEntity ? this.t('target.' + this.bossEntity.ent.cfg.id) : null,
      bossFrac: this.bossEntity ? this.bossEntity.ent.hp / this.bossEntity.ent.cfg.hp : 0,
      strikes: this.strikes,
      strikesMax: this.mode.strikeLimit ?? 0,
      seedLabel: this.mode.id === 'daily' ? this.seedLabel : null,
      challengeLabel: this.currentChallengeLabel(),
      phaseLabel: this.lastPhaseKey || 'calm',
    };
    bus.emit('hud', state);
  }

  private currentChallengeLabel(): string | null {
    if (!this.tutorialActive) {
      const done = STATE.save.progress.completedChallenges;
      if (done.length > this.challengesAtRoundStart) {
        return this.t('achievements.title') + ' \u2714';
      }
    }
    return null;
  }

  private challengesAtRoundStart = 0;

  private pushDebug(): void {
    const d: DebugStats = {
      fps: this.fps,
      activeTargets: this.activeTargets.filter((t) => t.ent.active).length,
      pooledSprites: [...this.pools.values()].reduce((a, p) => a + p.length, 0),
      particles: this.particlesActive,
      phase: this.lastPhaseKey,
      difficulty: this.director.factor,
      seed: this.seedLabel,
      event: this.currentEvent ?? '-',
    };
    bus.emit('debug.stats', d);
  }

  private padA = false;
  private padRT = false;
  private padStart = false;

  private pollGamepad(dt: number): void {
    const pad = this.input.gamepad?.getPad(0) ?? null;
    if (!pad) return;
    const ax = (pad as unknown as { axis: (i: number) => number }).axis(0) ?? 0;
    const ay = (pad as unknown as { axis: (i: number) => number }).axis(1) ?? 0;
    if (Math.abs(ax) > 0.08 || Math.abs(ay) > 0.08) {
      this.lastPointer.x = Phaser.Math.Clamp(this.lastPointer.x + ax * 900 * dt, 0, W);
      this.lastPointer.y = Phaser.Math.Clamp(this.lastPointer.y + ay * 900 * dt, 0, H);
    }
    const a = pad.buttons[0]?.value === 1 || (pad.buttons[0]?.pressed ?? false);
    if (a && !this.padA) this.shoot({ x: this.crosshair.x, y: this.crosshair.y });
    this.padA = a;
    const rt = (pad.buttons[7]?.value ?? 0) > 0.5 || (pad.buttons[7]?.pressed ?? false);
    if (rt && !this.padRT) this.doReload();
    this.padRT = rt;
    const start = pad.buttons[9]?.pressed ?? false;
    if (start && !this.padStart) this.togglePause();
    this.padStart = start;
  }

  private applyCrosshairSettings(): void {
    this.crosshair.setTexture(`crosshair_${STATE.save.settings.crosshairStyle}`);
    this.crosshair.setTint(parseInt(STATE.save.settings.crosshairColor.slice(1), 16));
    this.crosshair.setScale(STATE.save.settings.crosshairSize);
  }

  private setupTutorial(): void {
    this.tutorialSteps = [
      { at: 2, key: 'tutorial.shoot', spawn: 'moorflatterer', require: 'shoot', done: false },
      { at: 14, key: 'tutorial.perfect', spawn: 'moorflatterer', require: 'perfect', done: false },
      { at: 26, key: 'tutorial.reload', require: 'reload', done: false },
      { at: 38, key: 'tutorial.combo', require: 'combo3', done: false },
      { at: 50, key: 'tutorial.chain', require: 'chain', done: false },
      { at: 68, key: 'tutorial.done', done: false },
    ];
    for (const step of this.tutorialSteps) {
      this.time.delayedCall(step.at * 1000, () => {
        this.banner(this.t(step.key), undefined, 'tutorial');
        if (step.spawn) {
          const cfg = TARGETS[step.spawn];
          const spec = this.makePath('hoverstop', cfg);
          spec.duration = 6;
          spec.from = { x: 0.35, y: 0.42, z: 0.75 };
          spec.to = { x: 0.65, y: 0.42, z: 0.75 };
          this.spawnEntity(this.getFromPool(cfg), spec, -1);
        }
        if (!step.require) this.sfx('unlock');
      });
    }
  }

  private tutorialFlag(flag: string): void {
    if (!this.tutorialActive) return;
    for (const step of this.tutorialSteps) {
      if (!step.done && step.require === flag) {
        step.done = true;
        this.sfx('unlock');
        this.banner(this.t('tutorial.done'), '', 'tutorial');
        this.flash(0xfff2c0, 0.15);
      }
    }
  }

  private t(key: string, params?: Record<string, string | number>): string {
    return STATE.t(key, params);
  }

  private busOn<K extends keyof BusEvents>(ev: K, fn: BusEvents[K]): void {
    const off = bus.on(ev, fn);
    this.cleanupFns.push(off);
  }

  private teardown(): void {
    this.cleanupFns.forEach((f) => f());
    this.cleanupFns = [];
    this.audio?.setAmbient([]);
    this.audio?.setMusicPaused(false);
  }

  private countParticles(): void {
    this.particlesActive = this.children.list.filter(
      (c) =>
        c instanceof Phaser.GameObjects.Image &&
        c.active &&
        (c as Phaser.GameObjects.Image).active &&
        c.depth === 39,
    ).length;
  }
}

function avg(a: number[]): number {
  return a.reduce((x, y) => x + y, 0) / a.length;
}

function normSpeed(cfg: { speedMin: number; speedMax: number }): number {
  return Math.min(1, (cfg.speedMin + cfg.speedMax) / 2 / 0.6);
}
function normSize(cfg: TargetConfig): number {
  return Math.min(1, cfg.size);
}
