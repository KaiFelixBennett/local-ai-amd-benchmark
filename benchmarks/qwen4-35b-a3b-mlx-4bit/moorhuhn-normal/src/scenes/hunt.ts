import Phaser from 'phaser';
import type { BossTargetId, MapId, ModeId, PhaseTag, PropId, TargetId } from '../core/types';
import type { FlightPath } from '../core/paths';
import { FX, SCORING, SPAWN, WEAPON } from '../config/balance';
import { getMode, phaseAt, type ModeDef, type PhasePlanEntry } from '../config/modes';
import { getMap, type MapDef } from '../config/maps';
import { getTarget } from '../config/targets';
import { getProp } from '../config/props';
import { CHALLENGES } from '../config/challenges';
import { createRng, dailySeed, type Rng } from '../core/rng';
import { Bird, buildFlightPath } from '../entities/bird';
import { Boss, type BossHooks } from '../entities/boss';
import { Balloon, BALLOON_POINTS } from '../entities/balloon';
import { Environment, type EnvironmentHooks } from '../game/environment';
import { EventManager, isWeatherKind, type EventHooks } from '../game/eventManager';
import { SpawnDirector, type StaggeredDecision } from '../game/spawnDirector';
import { WeaponController } from '../game/weaponController';
import { ParticleFX, type BurstKind, type WeatherKind } from '../game/particles';
import { CameraFx } from '../game/cameraFx';
import { resolveShot } from '../game/shotResolver';
import { applyAtmosphere, buildWorld, driftWorld, type WorldLayers } from '../game/world';
import { DebugOverlay } from '../game/debug';
import { ComboTracker } from '../systems/combo';
import { Weapon } from '../systems/weapon';
import { computeShotScore, isLongshot, sizeNormFromScale } from '../systems/scoring';
import { computeRoundRank, type RoundSummary } from '../systems/round';
import { applyRound, computeHiddenCompleteMaps } from '../systems/progression';
import type { DirectorStats } from '../systems/director';
import type { GameContext, HudState, WeaponState } from '../game/context';
import type { SfxName } from '../audio/audio';

/** Narrow interface the hunt scene uses to push HUD state (implemented by the UI layer). */
export interface HudSink {
  updateHud(state: HudState): void;
}

/** Ground-flush event spawns these common moor birds. */
const FLUSH_TARGETS: readonly TargetId[] = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'moorflatterer',
  'schnellfeder',
];

/** Balloon tints for the balloon event. */
const BALLOON_TINTS: readonly number[] = [0xff5d5d, 0xffd766, 0x6ec6ff, 0x8ee87f, 0xd78ee8];

const HUD_PUSH_INTERVAL_MS = 100;
const SCORE_POPUP_LINGER_MS = 700;
const TUTORIAL_STEP1_DELAY_MS = 2600;

/**
 * The main gameplay scene. Owns the round lifecycle: world construction,
 * spawning, shooting, scoring, events, environment chains, boss fights,
 * HUD pushes and the final results hand-off. All pure game logic lives in
 * `src/systems` and `src/config`; this scene is the Phaser glue.
 */
export class HuntScene extends Phaser.Scene {
  private ctx!: GameContext;
  private hud: HudSink | null = null;

  private modeIdInput: ModeId = 'classic';
  private mapIdInput: MapId = 'nebelmoor';
  private mode!: ModeDef;
  private map!: MapDef;

  private rng!: Rng;
  private fxRng!: Rng;
  private eventRng!: Rng;
  private seed = 0;
  private dailyKey: string | null = null;

  private world!: WorldLayers;
  private pfx!: ParticleFX;
  private camFx!: CameraFx;
  private environment!: Environment;
  /** Dynamic round events (name kept distinct from Phaser's `events` emitter). */
  private dynEvents!: EventManager;
  private spawns!: SpawnDirector;
  private weaponCtl!: WeaponController;
  private combo!: ComboTracker;
  private envHookSet!: EnvironmentHooks;

  private debug: DebugOverlay | null = null;
  private debugGfx: Phaser.GameObjects.Graphics | null = null;

  private birds: Bird[] = [];
  private birdPool: Bird[] = [];
  private boss: Boss | null = null;
  private phantoms: Phaser.GameObjects.Image[] = [];
  private balloons: Balloon[] = [];

  private startedAtMs = 0;
  private elapsedMs = 0;
  private extraTimeMs = 0;
  private timeLeftMs = 0;
  private roundEnded = false;
  private currentPhaseEntry!: PhasePlanEntry;
  private lastPhase: PhaseTag | null = null;

  // Round statistics (mirrored into RoundSummary at the end).
  private score = 0;
  private shots = 0;
  private hits = 0;
  private misses = 0;
  private perfectHits = 0;
  private reactionTimes: number[] = [];
  private targetsHit: Partial<Record<TargetId, number>> = {};
  private bestShot: { points: number; targetId: TargetId | null } = { points: 0, targetId: null };
  private noMissStreak = 0;
  private maxNoMissStreak = 0;
  private eventBonuses = 0;
  private secretChainIds: string[] = [];
  private hiddenFoundIds: PropId[] = [];
  private bossesDefeated: BossTargetId[] = [];
  private bossNoMissKills = 0;
  private decoyHits = 0;
  private swarmBonuses = 0;
  private swarmFastKills = 0;
  private trickshots = 0;
  private longshots = 0;
  private goldHits = 0;
  private goldStormHits = 0;
  private featherstormSurvived = false;

  // Formation bookkeeping (swarm bonus + V-formation paths).
  private formationStartMs = new Map<number, number>();
  private formationSlots = new Map<number, number>();
  private formationLeaders = new Map<number, FlightPath>();

  // Transient state.
  private tempMultiplier = 1;
  private tempMultiplierUntilMs = 0;
  private patience = 0;
  private rampMul = 1;
  private bossSpawned = false;
  private nextBossAtMs = Infinity;
  private specialEventDone = false;
  private featherstormDone = false;
  private featherstormActive = false;
  private lastGain = 0;
  private lastGainAtMs = -Infinity;
  private hudAccumMs = 0;

  // Tutorial (first round only).
  private tutorialActive = false;
  private tutorialStep = -1;

  private keyHandler: ((e: KeyboardEvent) => void) | null = null;
  private visibilityHandler: (() => void) | null = null;

  constructor() {
    super('hunt');
  }

  init(data: { modeId?: ModeId; mapId?: MapId }): void {
    this.modeIdInput = data.modeId ?? 'classic';
    this.mapIdInput = data.mapId ?? 'nebelmoor';
    // Phaser reuses the scene instance across scene.start() calls, so every
    // per-round field must be reset here — nothing may leak into round N+1.
    this.resetRoundState();
  }

  private resetRoundState(): void {
    this.roundEnded = false;
    this.score = 0;
    this.shots = 0;
    this.hits = 0;
    this.misses = 0;
    this.perfectHits = 0;
    this.reactionTimes.length = 0;
    this.targetsHit = {};
    this.bestShot = { points: 0, targetId: null };
    this.noMissStreak = 0;
    this.maxNoMissStreak = 0;
    this.eventBonuses = 0;
    this.secretChainIds.length = 0;
    this.hiddenFoundIds.length = 0;
    this.bossesDefeated.length = 0;
    this.bossNoMissKills = 0;
    this.decoyHits = 0;
    this.swarmBonuses = 0;
    this.swarmFastKills = 0;
    this.trickshots = 0;
    this.longshots = 0;
    this.goldHits = 0;
    this.goldStormHits = 0;
    this.featherstormSurvived = false;
    this.formationStartMs.clear();
    this.formationSlots.clear();
    this.formationLeaders.clear();
    this.tempMultiplier = 1;
    this.tempMultiplierUntilMs = 0;
    this.rampMul = 1;
    this.bossSpawned = false;
    this.nextBossAtMs = Infinity;
    this.specialEventDone = false;
    this.featherstormDone = false;
    this.featherstormActive = false;
    this.lastGain = 0;
    this.lastGainAtMs = -Infinity;
    this.hudAccumMs = 0;
    this.tutorialStep = -1;
  }

  // ------------------------------------------------------------------ create

  create(): void {
    this.ctx = this.registry.get('ctx') as GameContext;
    this.hud = (this.registry.get('ui') as HudSink | undefined) ?? null;
    this.mode = getMode(this.modeIdInput);
    this.map = getMap(this.mapIdInput);

    // Seed: daily modes are reproducible, everything else is random per round.
    if (this.mode.daily) {
      const daily = dailySeed(new Date());
      this.seed = daily.seed;
      this.dailyKey = daily.key;
    } else {
      this.seed = Math.floor(Math.random() * 0x7fffffff);
      this.dailyKey = null;
    }
    this.rng = createRng(this.seed);
    this.fxRng = this.rng.fork('fx');
    this.eventRng = this.rng.fork('events');

    // World + systems.
    this.world = buildWorld(this, this.map.id);
    const settings = this.ctx.settings();
    this.pfx = new ParticleFX(this, settings.quality, settings.particleDensity);
    this.camFx = new CameraFx(this.cameras.main, () => this.ctx.settings());

    this.envHookSet = this.buildEnvHooks();
    this.environment = new Environment(
      this,
      this.ctx,
      this.map.id,
      this.rng.fork('props'),
      this.envHookSet,
    );
    this.environment.build();

    this.dynEvents = new EventManager(this.map.id, this.eventRng, this.buildEventHooks());
    this.spawns = new SpawnDirector(
      this.map.id,
      this.rng.fork('spawn'),
      this.ctx.data.progress.level,
      this.mode.spawnRateMul,
    );

    this.weaponCtl = new WeaponController(
      this,
      new Weapon({
        magazineSize: this.mode.ammo.magazineSize,
        reserveAmmo: this.mode.ammo.reserveAmmo,
        autoReload: this.mode.ammo.autoReload,
        reloadMs: this.mode.ammo.reloadMs,
        autoReloadDelayMs: WEAPON.autoReloadDelayMs,
      }),
      this.pfx,
      this.camFx,
      (name: SfxName) => this.ctx.playSfx(name),
    );
    this.weaponCtl.applySkin(settings.weaponSkin);
    this.combo = new ComboTracker(this.mode.combo);

    // Dev-only debug overlay (never part of the normal game).
    if (import.meta.env.DEV) {
      const parent = document.getElementById('ui') ?? document.body;
      this.debug = new DebugOverlay(parent);
      this.debugGfx = this.add.graphics().setDepth(99);
    }

    // Input.
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', this.onPointerDown, this);
    this.keyHandler = (e: KeyboardEvent) => this.onKeyDown(e);
    window.addEventListener('keydown', this.keyHandler);
    this.visibilityHandler = () => {
      if (document.hidden && !this.roundEnded && !this.scene.isPaused()) {
        this.ctx.actions.pauseRound();
      }
    };
    document.addEventListener('visibilitychange', this.visibilityHandler);
    this.events.once('shutdown', this.onShutdown, this);

    // Round state.
    this.startedAtMs = this.time.now;
    this.elapsedMs = 0;
    this.extraTimeMs = 0;
    this.timeLeftMs = this.mode.durationMs ?? 0;
    this.currentPhaseEntry = phaseAt(this.mode, 0);
    this.lastPhase = this.currentPhaseEntry.phase;
    this.patience = this.mode.endless?.patienceMax ?? 0;
    if (this.mode.endless) {
      this.nextBossAtMs = this.startedAtMs + this.mode.endless.bossEveryMs;
    }
    this.tutorialActive = !this.ctx.data.tutorialDone;

    // Audio.
    this.ctx.audio.startMusic('round');
    this.ctx.audio.setMusicIntensity(this.map.ambient.musicIntensity);
    this.ctx.audio.setAmbient({
      wind: this.map.ambient.wind,
      water: this.map.ambient.water,
      rain: this.map.ambient.rain,
      creatures: this.map.ambient.creatures,
    });

    this.dynEvents.start(this.time.now);
    this.spawns.start(this.time.now);
    this.camFx.fadeIn(450);

    if (this.tutorialActive) {
      this.emitTutorialStep(0);
      this.time.delayedCall(TUTORIAL_STEP1_DELAY_MS, () => {
        if (this.tutorialActive) this.emitTutorialStep(1);
      });
    }
  }

  // ------------------------------------------------------------------ update

  update(time: number, delta: number): void {
    const realDt = Math.min(delta, 50);
    const nowMs = time;
    this.camFx.update(nowMs);
    driftWorld(this.world, realDt);

    if (!this.roundEnded) {
      this.elapsedMs = nowMs - this.startedAtMs;
      if (this.mode.durationMs !== null) {
        this.timeLeftMs = this.mode.durationMs + this.extraTimeMs - this.elapsedMs;
        if (this.timeLeftMs <= 0) {
          this.timeLeftMs = 0;
          this.endRound();
          return;
        }
      }
      this.updatePhase();
      this.updateEndless(nowMs);
      this.updateEvents(nowMs);
      this.updateSpawns(nowMs);
      const worldDt = realDt * this.camFx.worldScale;
      this.updateBirds(worldDt, nowMs);
      this.updateBalloons(worldDt);
      this.weaponCtl.update(nowMs);
      this.combo.update(nowMs);
      if (this.tempMultiplier > 1 && nowMs >= this.tempMultiplierUntilMs) {
        this.tempMultiplier = 1;
      }
    }

    this.hudAccumMs += realDt;
    if (this.hudAccumMs >= HUD_PUSH_INTERVAL_MS) {
      this.hudAccumMs = 0;
      this.pushHud(nowMs);
    }
    this.updateDebug(nowMs);
  }

  // ------------------------------------------------------------- round flow

  private updatePhase(): void {
    const entry = phaseAt(this.mode, this.elapsedMs);
    this.currentPhaseEntry = entry;
    if (entry.phase !== this.lastPhase) {
      this.lastPhase = entry.phase;
      this.onPhaseStart(entry);
    }
  }

  private onPhaseStart(entry: PhasePlanEntry): void {
    const nowMs = this.time.now;
    if (entry.guaranteedEvent && !this.specialEventDone) {
      this.specialEventDone = true;
      this.dynEvents.forceEvent(this.map.specialEvent, nowMs);
    }
    if (entry.finale && !this.featherstormDone) {
      this.featherstormDone = true;
      this.dynEvents.forceEvent('featherstorm', nowMs);
    }
    if (
      !this.mode.endless &&
      !this.bossSpawned &&
      (entry.phase === 'recovery' || entry.phase === 'intense')
    ) {
      this.bossSpawned = true;
      this.spawnBoss(nowMs);
    }
  }

  private updateEndless(nowMs: number): void {
    const cfg = this.mode.endless;
    if (!cfg) return;
    this.rampMul = 1 + cfg.rampPerMinute * (this.elapsedMs / 60_000);
    if (nowMs >= this.nextBossAtMs && (!this.boss || this.boss.state === 'gone')) {
      this.nextBossAtMs = nowMs + cfg.bossEveryMs;
      this.spawnBoss(nowMs);
    }
  }

  private updateEvents(nowMs: number): void {
    const boost = this.spawns.lastOutput?.eventBoost ?? 0;
    this.dynEvents.update(nowMs, this.currentPhaseEntry.phase, boost);
    applyAtmosphere(this.world, this.dynEvents.fog, this.dynEvents.tint);
    this.camFx.setBaseTimeScale(this.dynEvents.timeScale);

    const particles = this.dynEvents.particles;
    const weather: WeatherKind =
      particles !== null && isWeatherKind(particles) ? (particles as WeatherKind) : null;
    this.pfx.setWeather(weather);

    const musicIntensity = this.dynEvents.musicIntensity;
    if (musicIntensity !== null) this.ctx.audio.setMusicIntensity(musicIntensity);

    if (this.dynEvents.activeId === 'featherstorm') {
      this.featherstormActive = true;
    } else if (this.featherstormActive) {
      this.featherstormActive = false;
      this.featherstormSurvived = true;
    }
  }

  private updateSpawns(nowMs: number): void {
    const stats = this.directorStats(nowMs);
    const eventSpawnMul = this.dynEvents.spawnMul * this.rampMul;
    let decision = this.spawns.update(
      nowMs,
      this.currentPhaseEntry,
      this.dynEvents.activeIds,
      stats,
      eventSpawnMul,
    );
    if (!decision) return;

    // Event target gating (e.g. fog only allows the fog bird).
    const allowed = this.dynEvents.allowTargets;
    if (allowed.length > 0 && !allowed.includes(decision.targetId)) {
      const alt = this.spawns.forceSpawn(
        nowMs,
        this.eventRng.pick([...allowed]),
        this.currentPhaseEntry.phase,
      );
      if (alt) decision = alt;
    }
    this.spawnBirds(decision, nowMs);
  }

  private directorStats(nowMs: number): DirectorStats {
    const snap = this.combo.snapshot(nowMs);
    const rt = this.reactionTimes;
    const avg = rt.length > 0 ? rt.reduce((a, b) => a + b, 0) / rt.length : 0;
    return {
      shots: this.shots,
      hits: this.hits,
      misses: this.misses,
      perfects: this.perfectHits,
      combo: snap.count,
      bestCombo: snap.bestCount,
      score: this.score,
      elapsedMs: this.elapsedMs,
      timeLeftMs: this.mode.durationMs === null ? null : Math.max(0, this.timeLeftMs),
      avgReactionMs: avg,
      playerLevel: this.ctx.data.progress.level,
    };
  }

  /** True once the round has ended (results handed off). */
  get roundOver(): boolean {
    return this.roundEnded;
  }

  /** Called by the composition root when the player quits mid-round. */
  finishRound(): void {
    if (this.roundEnded) return;
    this.endRound();
  }

  private endRound(): void {
    if (this.roundEnded) return;
    this.roundEnded = true;

    if (this.featherstormActive || this.featherstormDone) this.featherstormSurvived = true;

    // Precision mode rewards accuracy with a flat bonus.
    if (this.mode.accuracyBonus && this.shots > 0) {
      this.score += Math.round((this.hits / this.shots) * 2000);
    }

    if (this.tutorialActive) {
      this.emitTutorialStep(5);
      this.tutorialActive = false;
      this.ctx.data.tutorialDone = true;
    }

    const summary: RoundSummary = {
      modeId: this.mode.id,
      mapId: this.map.id,
      seed: this.seed,
      dailyKey: this.dailyKey,
      score: this.score,
      shots: this.shots,
      hits: this.hits,
      misses: this.misses,
      accuracy: this.shots > 0 ? this.hits / this.shots : 0,
      perfectHits: this.perfectHits,
      maxPerfectStreak: this.combo.bestPerfectStreakEver,
      maxCombo: this.combo.best,
      maxNoMissStreak: this.maxNoMissStreak,
      bestShot: { ...this.bestShot },
      avgReactionMs:
        this.reactionTimes.length > 0
          ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
          : 0,
      targetsHit: { ...this.targetsHit },
      eventBonuses: this.eventBonuses,
      chainsTriggered: this.environment.chainsTriggered,
      chainStagesMax: this.environment.chainStagesMax,
      secretChains: [...this.secretChainIds],
      bossesDefeated: [...this.bossesDefeated],
      bossNoMissKills: this.bossNoMissKills,
      durationMs: Math.round(this.elapsedMs),
      timeLeftMs: this.mode.durationMs === null ? null : Math.max(0, Math.round(this.timeLeftMs)),
      rank: 'D', // replaced below by computeRoundRank
      hiddenFound: [...this.hiddenFoundIds],
      hiddenCompleteMaps: computeHiddenCompleteMaps(this.map.id, new Set(this.hiddenFoundIds)),
      decoyHits: this.decoyHits,
      swarmBonuses: this.swarmBonuses,
      swarmFastKills: this.swarmFastKills,
      trickshots: this.trickshots,
      longshots: this.longshots,
      goldHits: this.goldHits,
      goldStormHits: this.goldStormHits,
      featherstormSurvived: this.featherstormSurvived,
      eventActiveAtEnd: this.dynEvents.activeId,
      patienceFrac: this.mode.endless ? this.patience / this.mode.endless.patienceMax : null,
    };
    summary.rank = computeRoundRank(summary);

    const apply = applyRound(this.ctx.data, summary);
    this.ctx.persist();

    // Teardown — no state may leak into the next round.
    this.dynEvents.clear();
    this.spawns.reset();
    this.pfx.setWeather(null);
    this.camFx.setBaseTimeScale(1);
    this.releaseAllBirds();
    this.clearBalloons();
    this.phantoms.length = 0;
    this.formationStartMs.clear();
    this.formationSlots.clear();
    this.formationLeaders.clear();
    this.debugGfx?.clear();

    this.ctx.bus.emit('round:end', { summary, apply });
  }

  // ---------------------------------------------------------------- shooting

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.roundEnded || this.scene.isPaused()) return;
    const nowMs = this.time.now;
    if (pointer.button === 2) {
      this.weaponCtl.requestReload(nowMs);
      return;
    }
    if (pointer.button !== 0) return;
    this.shoot(pointer.worldX, pointer.worldY, nowMs);
  }

  private shoot(x: number, y: number, nowMs: number): void {
    if (!this.weaponCtl.tryFire(nowMs)) return;
    this.shots += 1;
    if (this.weaponCtl.weapon.getAmmoInMag() === 0) this.emitTutorialStep(2);

    const hit = resolveShot(x, y, this.birds, this.environment.props);
    if (hit !== null && hit.kind === 'bird') {
      this.onBirdHit(hit.bird, hit.info, nowMs);
      return;
    }

    const balloon = this.findBalloonAt(x, y);
    if (balloon !== null) {
      this.onBalloonHit(balloon);
      return;
    }

    if (hit !== null && hit.kind === 'prop') {
      if (this.environment.tryHit(hit.prop, nowMs)) {
        this.noteNonMissHit();
        return;
      }
      // Cooldown or hidden prop: the shot still counts as a miss.
    }
    this.onMiss(x, y, nowMs);
  }

  private onBirdHit(
    bird: Bird,
    info: { precision: number; perfect: boolean },
    nowMs: number,
  ): void {
    const result = bird.takeHit();
    const isBoss = bird instanceof Boss;
    this.hits += 1;
    this.noteNonMissHit();
    this.reactionTimes.push(Math.max(0, nowMs - bird.spawnedAtMs));
    if (this.reactionTimes.length > 60) this.reactionTimes.shift();
    if (info.perfect) this.perfectHits += 1;

    const comboRes = this.combo.hit(nowMs, info.perfect);
    if (comboRes.milestone) {
      this.ctx.playSfx('milestone');
      this.popup(
        bird.x,
        bird.y - 44,
        this.ctx.i18n.t('hud.comboMilestone', { count: comboRes.count }),
        '#ffd766',
        22,
      );
    }
    if (comboRes.count >= 6) this.emitTutorialStep(4);
    if (info.perfect) this.emitTutorialStep(3);

    // Swarm: last alive bird of a formation killed.
    let swarm = false;
    if (bird.formationId !== null && result === 'killed') {
      const othersAlive = this.birds.some(
        (b) =>
          b !== bird &&
          b.formationId === bird.formationId &&
          (b.state === 'flying' || b.state === 'fleeing'),
      );
      if (!othersAlive) {
        swarm = true;
        this.swarmBonuses += 1;
        const start = this.formationStartMs.get(bird.formationId);
        if (start !== undefined && nowMs - start < 3000) this.swarmFastKills += 1;
      }
    }

    const sizeNorm = sizeNormFromScale(bird.effScale);
    const longshot = isLongshot(bird.depth, sizeNorm);
    const trickshot =
      info.perfect && (bird.decision.pathKind === 'dive' || bird.decision.pathKind === 'spiral');
    const timeLeftFrac =
      this.mode.durationMs === null
        ? 0.5
        : Math.min(1, Math.max(0, this.timeLeftMs / this.mode.durationMs));
    const streak = this.combo.currentPerfectStreak;
    const streakBonus = streak >= 2 ? Math.min(150, (streak - 1) * 25) : 0;

    const basePoints =
      result === 'armor' ? Math.round(bird.def.basePoints * 0.3) : bird.def.basePoints;
    const breakdown = computeShotScore({
      basePoints,
      speed: bird.decision.speed,
      depth: bird.depth,
      sizeNorm,
      precision: info.precision,
      perfect: info.perfect,
      comboMultiplier: comboRes.multiplier,
      timeLeftFrac,
      eventMultiplier: this.tempMultiplier,
      longshot: longshot && result === 'killed',
      trickshot: trickshot && result === 'killed',
      swarmBonus: swarm,
      streakBonus,
      scoreMul: this.mode.scoreMul,
    });
    let points = breakdown.total;

    if (result === 'killed') {
      this.targetsHit[bird.def.id] = (this.targetsHit[bird.def.id] ?? 0) + 1;
      if (bird.def.special === 'decoy') {
        points = Math.round(points * (1 - SCORING.decoyPenalty));
        this.decoyHits += 1;
      }
      if (bird.def.special === 'golden') {
        this.goldHits += 1;
        if (this.dynEvents.activeId === 'thunderstorm') this.goldStormHits += 1;
      }
      if (longshot) this.longshots += 1;
      if (trickshot) this.trickshots += 1;
      if (points > this.bestShot.points) this.bestShot = { points, targetId: bird.def.id };
    }

    this.addScore(points);
    this.presentHit(bird, result, info.perfect, points, isBoss, swarm, longshot, trickshot);
    if (result === 'killed' && bird instanceof Boss) this.onBossDefeated(bird);
  }

  private presentHit(
    bird: Bird,
    result: 'armor' | 'killed' | 'survived',
    perfect: boolean,
    points: number,
    isBoss: boolean,
    swarm: boolean,
    longshot: boolean,
    trickshot: boolean,
  ): void {
    const i18n = this.ctx.i18n;
    const popupColor = perfect ? '#ffd766' : bird.def.special === 'decoy' ? '#ff8f8f' : '#ffffff';

    if (result === 'killed') {
      this.ctx.playSfx(bird.def.sfx as SfxName);
      this.pfx.burst(bird.x, bird.y, 'feathers', { count: isBoss ? 18 : 8, tint: bird.def.color });
      this.camFx.shake(isBoss ? FX.screenshakeBossHit : FX.screenshakeHit);
      this.camFx.hitstop(isBoss ? FX.hitstopBossMs : FX.hitstopMs);
      this.popup(bird.x, bird.y - 26, `+${points}`, popupColor, isBoss ? 26 : 18);
      if (perfect) this.popup(bird.x, bird.y - 52, i18n.t('hud.perfect'), '#ffd766', 16);
      if (swarm) this.popup(bird.x, bird.y - 72, i18n.t('hud.swarmDown'), '#8ee87f', 16);
      if (longshot) this.popup(bird.x, bird.y - 92, i18n.t('hud.longshot'), '#6ec6ff', 15);
      if (trickshot) this.popup(bird.x, bird.y - 112, i18n.t('hud.trickshot'), '#d78ee8', 15);
      if (bird.def.special === 'decoy') {
        this.popup(bird.x, bird.y + 20, i18n.t('hud.decoy'), '#ff8f8f', 15);
      }
      if (this.noMissStreak > 0 && this.noMissStreak % 10 === 0) {
        this.popup(bird.x, bird.y - 132, i18n.t('hud.noMiss'), '#ffe89a', 16);
      }
      // Humor lines for special kills (boss/gold/decoy/armor/swarm-last) or occasionally.
      const specialKill =
        isBoss ||
        bird.def.special === 'golden' ||
        bird.def.special === 'decoy' ||
        bird.def.special === 'armor' ||
        swarm;
      if (specialKill || this.fxRng.chance(0.2)) {
        this.toast(i18n.t(bird.def.humorKey), '😄');
      }
    } else if (result === 'survived') {
      this.ctx.playSfx('hit_normal');
      this.pfx.burst(bird.x, bird.y, 'feathers', { count: 4, tint: bird.def.color });
      this.popup(bird.x, bird.y - 22, `+${points}`, popupColor, 15);
    } else {
      // Armor absorbed the hit.
      this.ctx.playSfx('hit_armor');
      this.pfx.burst(bird.x, bird.y, 'sparks', { count: 8 });
      this.camFx.shake(FX.screenshakeHit * 0.6);
      this.camFx.hitstop(FX.hitstopMs * 0.5);
      this.popup(bird.x, bird.y - 22, `+${points}`, '#c8c8c8', 15);
    }
  }

  private onBossDefeated(bird: Boss): void {
    this.bossesDefeated.push(bird.getBossId() as BossTargetId);
    if (bird.wasFlawless()) this.bossNoMissKills += 1;
    this.ctx.playSfx('boss_down');
    this.camFx.slowMo(FX.slowMoScale, FX.slowMoMs);
    this.camFx.shake(FX.screenshakeExplosion);
    this.pfx.burst(bird.x, bird.y, 'confetti', { count: 30 });
    this.popup(
      bird.x,
      bird.y - 64,
      this.ctx.i18n.t('hud.bossDefeated', { name: this.ctx.i18n.t(bird.def.nameKey) }),
      '#ffd766',
      26,
    );
    // Phantoms fade out on their own; just stop tracking them.
    this.phantoms.length = 0;
  }

  private onBalloonHit(balloon: Balloon): void {
    balloon.pop();
    this.hits += 1;
    this.noteNonMissHit();
    const points = Math.round(BALLOON_POINTS * this.tempMultiplier);
    this.eventBonuses += BALLOON_POINTS;
    this.addScore(points);
    this.popup(balloon.x, balloon.y - 20, `+${points}`, '#7fe8ff', 18);
    this.pfx.burst(balloon.x, balloon.y, 'confetti', { count: 14 });
    this.ctx.playSfx('pop');
  }

  private onMiss(x: number, y: number, nowMs: number): void {
    this.misses += 1;
    this.noMissStreak = 0;
    this.combo.miss(nowMs);
    this.pfx.burst(x, y, 'dust', { count: 4 });
    this.boss?.noteMiss();
    const cost = this.mode.endless?.patienceMissCost ?? 0;
    if (cost > 0) this.changePatience(-cost);
  }

  private noteNonMissHit(): void {
    this.noMissStreak += 1;
    if (this.noMissStreak > this.maxNoMissStreak) this.maxNoMissStreak = this.noMissStreak;
    const gain = this.mode.endless?.patienceHitGain ?? 0;
    if (gain > 0) this.changePatience(gain);
  }

  private changePatience(delta: number): void {
    const cfg = this.mode.endless;
    if (!cfg) return;
    this.patience = Math.min(cfg.patienceMax, Math.max(0, this.patience + delta));
    if (this.patience <= 0) this.endRound();
  }

  private addScore(points: number): void {
    this.score += points;
    this.lastGain = points;
    this.lastGainAtMs = this.time.now;
  }

  private popup(x: number, y: number, text: string, color: string, fontSize: number): void {
    const highContrast = this.ctx.settings().highContrastHits;
    const label = this.add
      .text(x, y, text, {
        fontFamily: 'Georgia, "Times New Roman", serif',
        fontSize: `${fontSize}px`,
        color,
        stroke: highContrast ? '#000000' : '#00000066',
        strokeThickness: highContrast ? 4 : 3,
      })
      .setOrigin(0.5)
      .setDepth(98);
    this.tweens.add({
      targets: label,
      y: y - 46,
      alpha: 0,
      duration: 750,
      ease: 'Quad.out',
      onComplete: () => label.destroy(),
    });
  }

  private toast(message: string, icon?: string): void {
    this.ctx.bus.emit('toast', icon !== undefined ? { message, icon } : { message });
  }

  // -------------------------------------------------------------- spawning

  private activeBirdCount(): number {
    let n = 0;
    for (const b of this.birds) {
      if (b.state === 'flying' || b.state === 'fleeing') n += 1;
    }
    return n;
  }

  private spawnBirds(decision: StaggeredDecision, nowMs: number): void {
    const def = getTarget(decision.targetId);
    if (!def.isBoss && this.activeBirdCount() >= SPAWN.maxActive) return;

    const bird = this.birdPool.pop() ?? new Bird(this);
    let leader: FlightPath | undefined;
    let slot = 0;
    if (decision.formationId !== null) {
      if (!this.formationStartMs.has(decision.formationId)) {
        this.formationStartMs.set(decision.formationId, nowMs);
        this.formationSlots.set(decision.formationId, 0);
      }
      slot = this.formationSlots.get(decision.formationId) ?? 0;
      this.formationSlots.set(decision.formationId, slot + 1);
      leader = this.formationLeaders.get(decision.formationId);
    }
    const path = buildFlightPath(decision, this.fxRng, undefined, leader, slot);
    if (decision.formationId !== null && leader === undefined) {
      this.formationLeaders.set(decision.formationId, path);
    }
    bird.spawn(decision, def, path, nowMs);
    bird.formationId = decision.formationId;
    this.birds.push(bird);
  }

  private spawnBoss(nowMs: number): void {
    const decision = this.spawns.forceSpawn(nowMs, this.map.homeBoss, this.currentPhaseEntry.phase);
    if (!decision) return;
    this.dynEvents.forceEvent('boss_appearance', nowMs);

    const hooks: BossHooks = {
      onPhaseChange: () => {
        this.ctx.playSfx('boss_roar');
        this.camFx.shake(FX.screenshakeBossHit);
      },
      onPhantomSpawn: (phantom: Phaser.GameObjects.Image) => {
        this.phantoms.push(phantom);
      },
    };
    const boss = new Boss(this, hooks, this.eventRng);
    this.boss = boss;
    boss.spawnBoss(decision, nowMs, this.eventRng);
    this.birds.push(boss);

    this.ctx.playSfx('boss_roar');
    this.camFx.shake(FX.screenshakeExplosion * 0.7);
    this.camFx.flash(200, 255, 240, 220);
    this.popup(
      1280 / 2,
      720 * 0.3,
      this.ctx.i18n.t('hud.bossIncoming', {
        name: this.ctx.i18n.t(getTarget(this.map.homeBoss).nameKey),
      }),
      '#ff8f6b',
      30,
    );
  }

  private updateBirds(worldDt: number, nowMs: number): void {
    const windX = this.dynEvents.windX;
    for (let i = this.birds.length - 1; i >= 0; i--) {
      const bird = this.birds[i];
      if (!bird) continue;
      const alive = bird.update(worldDt, nowMs, windX);
      if (!alive) {
        this.birds.splice(i, 1);
        if (bird instanceof Boss) {
          bird.sprite.destroy();
          if (this.boss === bird) this.boss = null;
        } else {
          bird.despawn();
          this.birdPool.push(bird);
        }
      }
    }
  }

  private findBalloonAt(x: number, y: number): Balloon | null {
    for (const b of this.balloons) {
      if (b.state !== 'rising') continue;
      const r = b.sprite.displayWidth * 0.6;
      if (Math.hypot(x - b.x, y - b.y) <= r) return b;
    }
    return null;
  }

  private updateBalloons(worldDt: number): void {
    for (let i = this.balloons.length - 1; i >= 0; i--) {
      const b = this.balloons[i];
      if (!b) continue;
      if (!b.update(worldDt)) {
        this.balloons.splice(i, 1);
        b.despawn();
      }
    }
  }

  private releaseAllBirds(): void {
    for (const bird of this.birds) {
      if (bird instanceof Boss) bird.sprite.destroy();
      else bird.despawn();
    }
    this.birds = [];
    this.birdPool = [];
    this.boss = null;
  }

  private clearBalloons(): void {
    for (const b of this.balloons) b.despawn();
    this.balloons = [];
  }

  // ----------------------------------------------------------- environment

  private buildEnvHooks(): EnvironmentHooks {
    return {
      onPropPoints: (points: number, x: number, y: number) => {
        const pts = Math.round(points * this.tempMultiplier);
        this.eventBonuses += points;
        this.noteNonMissHit();
        this.addScore(pts);
        this.popup(x, y - 20, `+${pts}`, '#ffe89a', 18);
      },
      onSpawnTarget: (targetId: TargetId, count: number) => {
        const nowMs = this.time.now;
        const d = this.spawns.forceSpawn(nowMs, targetId, this.currentPhaseEntry.phase, { count });
        if (d) this.spawnBirds(d, nowMs);
      },
      onTimeSlow: (ms: number) => {
        this.camFx.slowMo(FX.slowMoScale, ms);
        this.ctx.playSfx('time_rift');
        this.toast(this.ctx.i18n.t('hud.timeSlow'), '⏳');
      },
      onBonusTime: (ms: number) => {
        if (this.mode.durationMs !== null) {
          this.extraTimeMs += ms;
          this.toast(this.ctx.i18n.t('hud.bonusTime', { seconds: Math.round(ms / 1000) }), '⏱');
        }
        this.ctx.playSfx('tick');
      },
      onMultiplier: (value: number, ms: number) => {
        this.tempMultiplier = value;
        this.tempMultiplierUntilMs = this.time.now + ms;
        this.toast(`x${value}`, '✨');
        this.ctx.playSfx('combo_up');
      },
      onStartle: (radiusPx: number, x: number, y: number) => {
        this.pfx.burst(x, y, 'ring', { count: 1 });
        const nowMs = this.time.now;
        for (const bird of this.birds) {
          if (bird.state !== 'flying') continue;
          if (Math.hypot(bird.x - x, bird.y - y) <= radiusPx) {
            bird.flee(nowMs, SPAWN.fleeMs, this.fxRng);
          }
        }
        this.ctx.playSfx('startle');
      },
      onReveal: (propId: PropId) => {
        if (!this.hiddenFoundIds.includes(propId)) this.hiddenFoundIds.push(propId);
        this.toast(this.ctx.i18n.t(getProp(propId).nameKey), '🔍');
        this.ctx.playSfx('chain_shimmer');
      },
      onSecretComplete: (points: number, achievementId: string) => {
        this.eventBonuses += points;
        this.addScore(points);
        this.secretChainIds.push(achievementId);
        this.pfx.burst(1280 / 2, 720 / 2, 'confetti', { count: 30 });
        this.ctx.playSfx('secret');
      },
      onChainStage: (stage: number) => {
        this.ctx.playSfx('chain_bell');
        this.toast(`${this.ctx.i18n.t('results.chains')}: ${stage}`, '🔗');
      },
      onAchievement: (id: string) => {
        this.ctx.playSfx('achievement');
        this.toast(this.ctx.i18n.t(`achievements.${id}.name`), '🏆');
      },
      onParticles: (kind: string, x: number, y: number) => {
        this.pfx.burst(x, y, kind as BurstKind);
      },
      onHumor: (propId: PropId) => {
        const def = getProp(propId);
        if (def.humorKey) this.toast(this.ctx.i18n.t(def.humorKey), '😄');
      },
    };
  }

  private buildEventHooks(): EventHooks {
    return {
      onAnnounce: (nameKey: string, descKey: string) => {
        this.ctx.bus.emit('event:announce', { nameKey, descKey });
        this.ctx.playSfx('fanfare');
      },
      onGroundFlush: (count: number) => {
        this.ctx.playSfx('flush');
        const nowMs = this.time.now;
        for (let i = 0; i < count; i++) {
          const id = this.eventRng.pick([...FLUSH_TARGETS]);
          const d = this.spawns.forceSpawn(nowMs, id, this.currentPhaseEntry.phase);
          if (d) this.spawnBirds(d, nowMs);
        }
      },
      onBalloons: (count: number) => {
        this.ctx.playSfx('balloon');
        for (let i = 0; i < count; i++) {
          const x = 80 + this.eventRng.next() * (1280 - 160);
          const tint = this.eventRng.pick([...BALLOON_TINTS]);
          this.balloons.push(new Balloon(this, x, 720 - 40, tint));
        }
      },
      onLightning: () => {
        this.camFx.flash(130, 210, 225, 255);
        this.camFx.shake(FX.screenshakeExplosion * 0.5);
        this.ctx.playSfx('thunder');
      },
      onStartlePulse: () => {
        const x = 120 + this.eventRng.next() * (1280 - 240);
        this.envHookSet.onStartle(420, x, 660 - 80);
        this.ctx.playSfx('frog');
      },
    };
  }

  // ------------------------------------------------------------------- HUD

  private challengeText(): string | null {
    for (const def of CHALLENGES) {
      const rec = this.ctx.data.challenges[def.id];
      if (rec?.completed) continue;
      const progress = rec?.progress ?? 0;
      return `${this.ctx.i18n.t(def.nameKey)}: ${progress}/${def.goal}`;
    }
    return null;
  }

  private pushHud(nowMs: number): void {
    if (!this.hud) return;
    const snap = this.combo.snapshot(nowMs);
    const scoreDelta = nowMs - this.lastGainAtMs < SCORE_POPUP_LINGER_MS ? this.lastGain : 0;
    const bossActive = this.boss !== null && this.boss.state !== 'gone';
    const state: HudState = {
      modeId: this.mode.id,
      mapId: this.map.id,
      modeName: this.ctx.i18n.t(this.mode.nameKey),
      mapName: this.ctx.i18n.t(this.map.nameKey),
      phase: this.currentPhaseEntry.phase,
      timeLeftMs: this.mode.durationMs === null ? null : Math.max(0, Math.round(this.timeLeftMs)),
      patienceFrac: this.mode.endless ? this.patience / this.mode.endless.patienceMax : null,
      score: this.score,
      scoreDelta,
      comboCount: snap.count,
      comboMultiplier: snap.multiplier,
      comboFrac: snap.count > 0 ? snap.msLeft / this.mode.combo.windowMs : 0,
      ammoInMag: this.weaponCtl.weapon.getAmmoInMag(),
      magazineSize: this.mode.ammo.magazineSize,
      reserveAmmo: this.weaponCtl.weapon.getReserve(),
      weaponState: this.weaponCtl.weapon.getState() as WeaponState,
      reloadFrac: this.weaponCtl.getReloadFrac(nowMs),
      eventName:
        this.dynEvents.active !== null ? this.ctx.i18n.t(this.dynEvents.active.nameKey) : null,
      eventFrac: this.dynEvents.getActiveFrac(nowMs),
      bossName: bossActive && this.boss !== null ? this.ctx.i18n.t(this.boss.def.nameKey) : null,
      bossHpFrac: bossActive && this.boss !== null ? this.boss.getHpFrac() : 0,
      bossArmorFrac: bossActive && this.boss !== null ? this.boss.getArmorFrac() : 0,
      challengeText: this.challengeText(),
      tempMultiplier: this.tempMultiplier,
    };
    this.hud.updateHud(state);
  }

  // ----------------------------------------------------------------- debug

  private updateDebug(nowMs: number): void {
    if (!this.debug) return;
    this.debug.update(nowMs, {
      fps: this.game.loop.actualFps,
      targets: this.birds.length,
      particles: this.pfx.activeCount,
      phase: this.currentPhaseEntry.phase,
      intensity: this.spawns.intensity,
      reason: this.spawns.lastReason,
      seed: String(this.seed),
      pendingFormations: this.spawns.pendingCount,
      worldScale: this.camFx.worldScale,
      event: this.dynEvents.activeId,
      ammo: `${this.weaponCtl.weapon.getAmmoInMag()}/${this.mode.ammo.magazineSize}${
        this.weaponCtl.weapon.getReserve() === null ? '' : `+${this.weaponCtl.weapon.getReserve()}`
      }`,
      timeLeftMs: this.mode.durationMs === null ? null : Math.max(0, this.timeLeftMs),
    });

    const gfx = this.debugGfx;
    if (!gfx) return;
    gfx.clear();
    if (!this.debug.isEnabled) return;
    for (const bird of this.birds) {
      if (bird.state !== 'flying' && bird.state !== 'fleeing') continue;
      const s = bird.effScale;
      gfx.lineStyle(1.5, 0xffffff, 0.8);
      gfx.strokeEllipse(bird.x, bird.y, bird.def.hitbox.rx * 2 * s, bird.def.hitbox.ry * 2 * s);
      gfx.lineStyle(1, 0x7fff8f, 0.9);
      gfx.strokeEllipse(
        bird.x,
        bird.y,
        bird.def.hitbox.perfectRx * 2 * s,
        bird.def.hitbox.perfectRy * 2 * s,
      );
    }
    for (const prop of this.environment.props) {
      if (!prop.revealed) continue;
      gfx.lineStyle(1, 0xffe89a, 0.5);
      gfx.strokeEllipse(
        prop.x,
        prop.y,
        prop.def.hitbox.rx * 2 * prop.sprite.scale,
        prop.def.hitbox.ry * 2 * prop.sprite.scale,
      );
    }
  }

  // ----------------------------------------------------------------- input

  private onKeyDown(e: KeyboardEvent): void {
    const s = this.ctx.settings();
    if (e.code === s.keyPause) {
      e.preventDefault();
      if (this.scene.isPaused()) this.ctx.actions.resumeRound();
      else if (!this.roundEnded) this.ctx.actions.pauseRound();
      return;
    }
    if (this.scene.isPaused() || this.roundEnded) return;
    if (e.code === s.keyReload) {
      this.weaponCtl.requestReload(this.time.now);
      return;
    }
    if (e.code === s.keyFullscreen) {
      this.ctx.actions.toggleFullscreen();
      return;
    }
    if (e.code === s.keyDebug) {
      this.debug?.toggle();
      this.ctx.bus.emit('debug:toggle', undefined);
    }
  }

  // -------------------------------------------------------------- tutorial

  private emitTutorialStep(step: number): void {
    if (step <= this.tutorialStep) return;
    this.tutorialStep = step;
    this.ctx.bus.emit('tutorial:step', { step });
    this.ctx.playSfx('tick');
  }

  // -------------------------------------------------------------- shutdown

  private onShutdown(): void {
    if (this.keyHandler !== null) window.removeEventListener('keydown', this.keyHandler);
    if (this.visibilityHandler !== null) {
      document.removeEventListener('visibilitychange', this.visibilityHandler);
    }
    this.debug?.destroy();
    this.debug = null;
    this.debugGfx?.destroy();
    this.debugGfx = null;
    this.pfx.destroy();
    this.environment.destroy();
    this.clearBalloons();
    this.releaseAllBirds();
    this.phantoms.length = 0;
    this.hud = null;
  }
}
