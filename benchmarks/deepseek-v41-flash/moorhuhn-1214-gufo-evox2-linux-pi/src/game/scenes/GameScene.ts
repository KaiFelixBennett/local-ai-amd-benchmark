import Phaser from 'phaser';
import { audio } from '../../audio';
import { BOSS_CONFIGS, bossForMap, type BossId } from '../../config/bosses';
import { GAME_HEIGHT, GAME_WIDTH, TUTORIAL_HITS_STEP_1, TUTORIAL_HITS_STEP_2 } from '../../config/constants';
import { EVENT_CONFIGS, type EventId, type GameEventConfig } from '../../config/events';
import { MAP_CONFIGS, type EnvObjectConfig, type MapConfig, type MapId } from '../../config/maps';
import { MODE_CONFIGS, type ModeConfig, type ModeId } from '../../config/modes';
import { type TargetTypeId } from '../../config/targets';
import type {
  DifficultyState,
  HudSnapshot,
  RoundPhaseInfo,
  RoundSummary,
  RunFlags,
  ScoreBreakdown,
  Settings,
  TargetHits,
} from '../../core/types';
import { SeededRng } from '../../core/rng';
import { createEmptyRoundSummary } from '../../core/save';
import { createTranslator, type Translator } from '../../i18n';
import { calculateRank } from '../logic/rank';
import { phaseInfoFor } from '../logic/roundPhases';
import { computeDifficulty } from '../logic/difficulty';
import { createAmmoState, isEmpty, reloadFraction, startReload, tickAmmo, tryShoot, type AmmoState } from '../logic/ammo';
import {
  comboMultiplier,
  comboTimeFraction,
  createComboState,
  registerComboHit,
  registerComboMiss,
  streakBonusForMilestone,
  tickCombo,
  type ComboRules,
  type ComboState,
} from '../logic/combo';
import {
  calculateHitScore,
  isPerfectHit,
  type BonusKey,
} from '../logic/scoring';
import { maxActiveTargetsFor } from '../logic/spawnRules';
import { EventDirector, type EventTransition, type TimelineEntry } from '../systems/EventDirector';
import { SpawnDirector, buildBonusTargets, buildSpawnPlan, type SpawnPlan } from '../systems/SpawnDirector';
import { EnvironmentSystem, type EnvTriggerContext } from '../systems/EnvironmentSystem';
import { ParticleSystem } from '../systems/ParticleSystem';
import { BossController, type BossDamageResult } from '../systems/BossController';
import { TargetActor } from '../entities/TargetActor';
import { ensureArtTextures } from '../art/generate';
import { envTextureKey, mapLayerKey, weaponTextureKey, reticleColorValue } from '../art/dimensions';
import type { BackgroundLayerKind } from '../art/backgroundPainter';
import {
  GAME_EVENT_BANNER,
  GAME_EVENT_HUD,
  GAME_EVENT_ROUND_SUMMARY,
  GAME_EVENT_TOAST,
  GAME_EVENT_TUTORIAL_DONE,
  type BannerPayload,
  type ToastPayload,
  type TutorialDonePayload,
} from '../events';

export interface GameSceneData {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  dailyKey?: string;
  settings: Settings;
}

interface BalloonRuntime {
  sprite: Phaser.GameObjects.Image;
  baseX: number;
  x: number;
  y: number;
  startY: number;
  ageMs: number;
  vy: number;
  swayAmp: number;
  swayFreq: number;
  phase: number;
  radius: number;
  scale: number;
  popped: boolean;
}

interface PopupEntry {
  text: Phaser.GameObjects.Text;
  active: boolean;
}

interface SwarmState {
  killed: Set<number>;
  firstHitAtMs: number;
  total: number;
  awarded: boolean;
}

interface BackgroundLayer {
  image: Phaser.GameObjects.Image;
  factor: number;
  driftPhase: number;
}

const POPUP_POOL_LIMIT = 42;
const CHAIN_REWARD_GOLD_COUNT = 4;

export class GameScene extends Phaser.Scene {
  private modeId: ModeId = 'classic';
  private mode!: ModeConfig;
  private mapId: MapId = 'nebelmoor';
  private mapConfig!: MapConfig;
  private seed = 1;
  private dailyKey: string | undefined;
  private settings!: Settings;
  private translate!: Translator;

  private elapsedMs = 0;
  private visualMs = 0;
  private roundOver = false;
  private tutorialComplete = false;
  private debugEnabled = false;
  private reloadKeyHandler: ((event: KeyboardEvent) => void) | null = null;

  private difficulty!: DifficultyState;
  private phase!: RoundPhaseInfo;
  private lastPhaseId: RoundPhaseInfo['id'] = 'calm';
  private eventDirector!: EventDirector;
  private spawnDirector!: SpawnDirector;
  private activeEvent: TimelineEntry | null = null;
  private activeEventCfg: GameEventConfig | null = null;
  private currentEventId: EventId | null = null;

  private envSystem!: EnvironmentSystem;
  private particles!: ParticleSystem;
  private bossController!: BossController;

  private ammo!: AmmoState;
  private combo!: ComboState;
  private comboRules!: ComboRules;
  private flags!: RunFlags;
  private score = 0;
  private shots = 0;
  private hits = 0;
  private misses = 0;
  private perfectHits = 0;
  private targetKills = 0;
  private targetsHit: Partial<TargetHits> = {};
  private bestHit: ScoreBreakdown | null = null;
  private bestHitTargetNameKey: string | null = null;
  private eventBonusEarned = 0;
  private eventMultiplierPeak = 1;

  private multiplierBoostUntilMs = 0;
  private slowmoUntilMs = 0;
  private revealUntilMs = 0;
  private windGustUntilMs = 0;
  private windGustX = 0;
  private bonusTimeMsAccum = 0;
  private nextBalloonAtMs = 0;
  private nextThunderAtMs = 0;

  private tutorialStep = 0;
  private tutorialHits = 0;
  private tutorialReloads = 0;
  private tutorialStepReloadBase = 0;
  private tutorialNextSpawnMs = 0;
  private tutorialRng!: SeededRng;
  private fxRng!: SeededRng;

  private activeTargets: TargetActor[] = [];
  private inactiveTargets: TargetActor[] = [];
  private nextUid = 1;
  private balloons: BalloonRuntime[] = [];
  private swarmTracker = new Map<string, SwarmState>();
  private recentReactionMs: number[] = [];
  private recentMissTimes: number[] = [];

  private backgrounds: BackgroundLayer[] = [];
  private fogImage: Phaser.GameObjects.Image | null = null;
  private weatherOverlay!: Phaser.GameObjects.Rectangle;
  private weatherOverlayAlpha = 0;
  private fogAlpha = 0.38;

  private weaponImage!: Phaser.GameObjects.Image;
  private reticleGraphics!: Phaser.GameObjects.Graphics;
  private aimX = GAME_WIDTH / 2;
  private aimY = GAME_HEIGHT / 2;
  private weaponRecoilMs = 0;
  private weaponBaseX = 806;
  private weaponBaseY = 606;
  private weaponScale = 0.93;
  private lastShotVariant = 0;

  private popupPool: PopupEntry[] = [];
  private activePopups = 0;
  private hudAccumMs = 0;
  private hudDirty = true;
  private debugText: Phaser.GameObjects.Text | null = null;
  private debugAccumMs = 0;
  private shotTracerDepth = 47;

  constructor() {
    super({ key: 'GameScene' });
  }

  init(data: GameSceneData): void {
    this.modeId = data.modeId;
    this.mode = MODE_CONFIGS[data.modeId];
    this.mapId = data.mapId;
    this.mapConfig = MAP_CONFIGS[data.mapId];
    this.seed = data.seed;
    this.dailyKey = data.dailyKey;
    this.settings = data.settings;
    this.translate = createTranslator(this.settings.language);
    this.elapsedMs = 0;
    this.visualMs = 0;
    this.roundOver = false;
    this.tutorialComplete = false;
    this.score = 0;
    this.shots = 0;
    this.hits = 0;
    this.misses = 0;
    this.perfectHits = 0;
    this.targetKills = 0;
    this.targetsHit = {};
    this.bestHit = null;
    this.bestHitTargetNameKey = null;
    this.eventBonusEarned = 0;
    this.eventMultiplierPeak = 1;
    this.flags = createEmptyRoundSummary().flags;
    this.activeTargets = [];
    this.inactiveTargets = [];
    this.nextUid = 1;
    this.balloons = [];
    this.swarmTracker.clear();
    this.recentReactionMs = [];
    this.recentMissTimes = [];
    this.popupPool = [];
    this.activePopups = 0;
    this.hudAccumMs = 0;
    this.hudDirty = true;
    this.debugText = null;
    this.backgrounds = [];
    this.fogImage = null;
    this.bossController = null as unknown as BossController;
    this.envSystem = null as unknown as EnvironmentSystem;
    this.particles = null as unknown as ParticleSystem;
    this.ammo = null as unknown as AmmoState;
    this.combo = null as unknown as ComboState;
    this.difficulty = null as unknown as DifficultyState;
    this.phase = null as unknown as RoundPhaseInfo;
    this.weaponImage = null as unknown as Phaser.GameObjects.Image;
    this.reticleGraphics = null as unknown as Phaser.GameObjects.Graphics;
    this.weatherOverlay = null as unknown as Phaser.GameObjects.Rectangle;
    this.lastShotVariant = 0;
    this.weaponRecoilMs = 0;
    this.multiplierBoostUntilMs = 0;
    this.slowmoUntilMs = 0;
    this.revealUntilMs = 0;
    this.windGustUntilMs = 0;
    this.windGustX = 0;
    this.bonusTimeMsAccum = 0;
    this.nextBalloonAtMs = 0;
    this.nextThunderAtMs = 0;
    this.tutorialStep = 0;
    this.tutorialHits = 0;
    this.tutorialReloads = 0;
    this.tutorialStepReloadBase = 0;
    this.tutorialNextSpawnMs = 700;
    this.tutorialRng = new SeededRng(this.seed ^ 0x7a11c0de);
    this.fxRng = new SeededRng(this.seed ^ 0x6f3a91c5);
    this.activeEvent = null;
    this.activeEventCfg = null;
    this.currentEventId = null;
    this.weatherOverlayAlpha = 0;
    this.debugEnabled = false;
    this.debugAccumMs = 0;
    this.lastPhaseId = 'calm';
    this.reloadKeyHandler = null;
  }

  create(): void {
    ensureArtTextures(this);
    this.comboRules = {
      windowMs: this.mode.comboWindowMs,
      missPenalty: this.mode.missComboPenalty,
      step: this.mode.comboStep,
      maxMultiplier: this.mode.maxMultiplier,
    };
    this.ammo = createAmmoState({
      magazineSize: this.mode.magazineSize,
      reloadMs: this.mode.reloadMs,
      autoReload: this.mode.autoReload,
      initialReserve: this.mode.reserveAmmo,
    });
    this.combo = createComboState(this.mode.comboWindowMs);
    this.phase = phaseInfoFor(0, this.mode.durationMs, this.mode.endless);
    this.lastPhaseId = this.phase.id;
    this.difficulty = computeDifficulty({
      base: this.phase.baseDifficulty,
      accuracy: 0,
      combo: 0,
      reactionMs: 0,
      remainingRatio: 1,
      recentMisses: 0,
      score: 0,
      elapsedSec: 0,
      deterministic: this.mode.deterministic,
    });
    this.eventDirector = new EventDirector(this.mode, this.mapId, this.seed);
    this.spawnDirector = new SpawnDirector(this.mode, this.mapId, this.seed);

    this.buildWorld();
    this.envSystem = new EnvironmentSystem(this, this.mapConfig, (context) => this.handleEnvTrigger(context));
    this.bossController = new BossController(this);
    this.particles = new ParticleSystem(this);
    this.particles.configure(this.settings.quality, this.settings.particleDensity, this.settings.reducedMotion);

    this.createWeaponAndReticle();
    this.setupInput();
    this.setupTutorialState();
    this.debugEnabled = import.meta.env.DEV && new URLSearchParams(window.location.search).has('debug');
    if (this.debugEnabled) this.createDebugOverlay();

    audio.setVolumes(this.settings.volumes);
    audio.setScene('game');
    audio.setMap(this.mapId);
    audio.setWeather(false);
    audio.setPaused(false);
    audio.setGameMusic(0.34, null);
    this.cameras.main.fadeIn(this.settings.reducedMotion ? 90 : 260, 8, 12, 14);

    this.emitBanner({
      titleKey: this.mapConfig.nameKey,
      subtitleKey: this.mode.nameKey,
      accent: this.mapConfig.palette.accent,
      icon: this.mode.icon,
    });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.handleShutdown());
    this.emitHud();
  }

  private buildWorld(): void {
    for (const layer of ['sky', 'mid', 'fore', 'fog'] as BackgroundLayerKind[]) {
      const image = this.add
        .image(GAME_WIDTH / 2, GAME_HEIGHT / 2, mapLayerKey(this.mapId, layer))
        .setDepth(layer === 'fog' ? 19 : layer === 'sky' ? -10 : layer === 'mid' ? -9 : -8);
      if (layer === 'fog') {
        image.setAlpha(this.fogAlpha);
        this.fogImage = image;
      } else {
        const factor = layer === 'sky' ? 24 : layer === 'mid' ? 16 : 10;
        this.backgrounds.push({ image, factor, driftPhase: layer === 'sky' ? 0.15 : layer === 'mid' ? 1.3 : 2.2 });
      }
    }
    this.weatherOverlay = this.add
      .rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2, GAME_WIDTH, GAME_HEIGHT, 0xffffff, 0)
      .setDepth(37)
      .setBlendMode(Phaser.BlendModes.NORMAL);
  }

  private createWeaponAndReticle(): void {
    this.weaponImage = this.add
      .image(this.weaponBaseX, this.weaponBaseY, weaponTextureKey(this.settings.weaponSkin))
      .setOrigin(72 / 420, 122 / 200)
      .setScale(this.weaponScale)
      .setDepth(50)
      .setRotation(-0.035);
    this.reticleGraphics = this.add.graphics().setDepth(90);
    this.updateReticleGraphic();
  }

  private setupInput(): void {
    this.input.mouse?.disableContextMenu();
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.aimX = Phaser.Math.Clamp(pointer.worldX, 0, GAME_WIDTH);
      this.aimY = Phaser.Math.Clamp(pointer.worldY, 0, GAME_HEIGHT);
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.roundOver || this.tutorialComplete) return;
      if (pointer.rightButtonDown() || pointer.button === 2) {
        this.performReload();
        return;
      }
      if (pointer.button !== 0 && !pointer.leftButtonDown()) return;
      if (this.handlePointerAim(pointer.worldX, pointer.worldY)) return;
    });
    this.reloadKeyHandler = (event: KeyboardEvent) => {
      if (this.roundOver || this.tutorialComplete) return;
      if (this.scene.isPaused()) return;
      if (event.repeat) return;
      const pressed = event.key.toLowerCase();
      const bound = this.settings.keyBindings.reload.toLowerCase();
      if (pressed === bound || pressed === 'r') {
        event.preventDefault();
        this.performReload();
      }
    };
    this.input.keyboard?.on('keydown', this.reloadKeyHandler);
  }

  private setupTutorialState(): void {
    if (!this.mode.tutorial) return;
    this.tutorialStep = 0;
    this.tutorialHits = 0;
    this.tutorialReloads = 0;
    this.tutorialStepReloadBase = 0;
    this.tutorialNextSpawnMs = 650;
  }

  private emitBanner(payload: BannerPayload): void {
    this.game.events.emit(GAME_EVENT_BANNER, payload);
  }

  private emitToast(payload: ToastPayload): void {
    this.game.events.emit(GAME_EVENT_TOAST, payload);
  }

  private localize(key: string, vars?: Record<string, string | number>): string {
    return this.translate(key, vars);
  }

  private createDebugOverlay(): void {
    if (!this.debugText) {
      this.debugText = this.add
        .text(12, 84, '', {
          fontFamily: 'monospace',
          fontSize: '12px',
          color: '#d6ffe0',
          backgroundColor: 'rgba(6,12,14,0.72)',
          padding: { x: 8, y: 6 },
          lineSpacing: 3,
        })
        .setDepth(200)
        .setScrollFactor(0);
    }
    this.debugText.setVisible(true);
  }

  private handlePointerAim(rawX: number, rawY: number): boolean {
    if (this.roundOver || this.tutorialComplete) return true;
    const x = Phaser.Math.Clamp(rawX, 0, GAME_WIDTH);
    const y = Phaser.Math.Clamp(rawY, 0, GAME_HEIGHT);
    this.aimX = x;
    this.aimY = y;
    this.updateReticleGraphic();
    const envOutcome = this.envSystem.clickAt(x, y, this.elapsedMs);
    if (envOutcome.object) {
      if (envOutcome.cooldown) audio.playUi('toggle');
      return true;
    }
    this.performShot(x, y);
    return true;
  }

  private performReload(): void {
    if (this.roundOver || this.tutorialComplete) return;
    const result = startReload(this.ammo);
    if (result.started) {
      this.ammo = result.state;
      audio.playReloadStart();
    } else if (this.ammo.magazine <= 0 && this.ammo.reserve !== null && this.ammo.reserve <= 0) {
      audio.playUi('error');
    } else {
      audio.playUi('toggle');
    }
    this.hudDirty = true;
    this.emitHud();
  }

  private muzzlePosition(): { x: number; y: number } {
    const recoil = Math.max(0, this.weaponRecoilMs / 135);
    const rot = -0.035 - recoil * 0.05;
    const px = this.weaponBaseX - recoil * 17;
    const py = this.weaponBaseY + recoil * 6 - this.reloadWeaponDip();
    const dx = (403 - 72) * this.weaponScale;
    const dy = (79 - 122) * this.weaponScale;
    return {
      x: px + dx * Math.cos(rot) - dy * Math.sin(rot),
      y: py + dx * Math.sin(rot) + dy * Math.cos(rot),
    };
  }

  private reloadWeaponDip(): number {
    if (!this.ammo.reloading) return 0;
    return Math.sin(reloadFraction(this.ammo) * Math.PI) * 22;
  }

  private drawTracer(x0: number, y0: number, x1: number, y1: number): void {
    const tracer = this.add.graphics().setDepth(this.shotTracerDepth);
    const highContrast = this.settings.highContrastHits;
    tracer.lineStyle(3.4, highContrast ? 0xffffff : 0xffe7a8, 0.68);
    tracer.beginPath();
    tracer.moveTo(x0, y0);
    tracer.lineTo(x1, y1);
    tracer.strokePath();
    tracer.lineStyle(1.4, 0xffffff, 0.45);
    tracer.beginPath();
    tracer.moveTo(x0, y0);
    tracer.lineTo(x1, y1);
    tracer.strokePath();
    this.tweens.add({
      targets: tracer,
      alpha: 0,
      duration: 85,
      onComplete: () => tracer.destroy(),
    });
  }

  private performShot(x: number, y: number): void {
    const outcome = tryShoot(this.ammo);
    if (!outcome.fired) {
      audio.playEmpty();
      this.hudDirty = true;
      this.emitHud();
      return;
    }
    this.ammo = outcome.state;
    this.shots += 1;
    this.flags.bulletsFired += 1;
    this.lastShotVariant = (this.lastShotVariant + 1) % 4;
    audio.playShot(this.lastShotVariant);
    if (outcome.cancelledReload) audio.playReloadCancel();
    if (outcome.autoReloadStarted) audio.playReloadStart();
    this.weaponRecoilMs = 135;
    const muzzle = this.muzzlePosition();
    this.particles.muzzle(muzzle.x, muzzle.y, 1);
    this.particles.shell(this.weaponBaseX + 128, this.weaponBaseY - 34);
    this.drawTracer(muzzle.x, muzzle.y, x, y);
    if (this.settings.screenShake > 0.02 && !this.settings.reducedMotion) {
      this.cameras.main.shake(55, 0.0007 + this.settings.screenShake * 0.0012);
    }

    interface ShotCandidate {
      kind: 'boss' | 'balloon' | 'target';
      ratio: number;
      distance: number;
      target?: TargetActor;
      balloon?: BalloonRuntime;
    }
    const candidates: ShotCandidate[] = [];
    const bossCheck = this.bossController.precisionAt(x, y);
    if (bossCheck.hit) candidates.push({ kind: 'boss', ratio: bossCheck.ratio, distance: bossCheck.distance });
    for (const balloon of this.balloons) {
      if (balloon.popped) continue;
      const d = Math.hypot(x - balloon.x, y - balloon.y);
      if (d <= balloon.radius) {
        candidates.push({ kind: 'balloon', ratio: Math.min(1, d / Math.max(1, balloon.radius)), distance: d, balloon });
      }
    }
    for (const actor of this.activeTargets) {
      if (!actor.activeInRound) continue;
      const check = actor.precisionAt(x, y);
      if (check.hit) candidates.push({ kind: 'target', ratio: check.ratio, distance: check.distance, target: actor });
    }
    candidates.sort((a, b) => a.ratio - b.ratio);
    const best = candidates[0];
    if (best) {
      if (best.kind === 'boss') {
        this.handleBossHit(best.ratio, best.distance, x, y);
      } else if (best.kind === 'balloon' && best.balloon) {
        this.handleBalloonHit(best.balloon, best.ratio, best.distance);
      } else if (best.target) {
        this.handleTargetHit(best.target, best.ratio, best.distance, x, y);
      }
    } else {
      this.registerMiss(x, y);
    }
    this.hudDirty = true;
    this.emitHud();
  }

  private registerMiss(x: number, y: number): void {
    this.misses += 1;
    if (this.bossController.isActive) this.flags.missesDuringBoss += 1;
    this.recentMissTimes.push(this.elapsedMs);
    while (this.recentMissTimes.length > 0 && this.elapsedMs - (this.recentMissTimes[0] ?? 0) > 12_000) {
      this.recentMissTimes.shift();
    }
    const hadCombo = this.combo.count > 0;
    this.combo = registerComboMiss(this.combo, this.comboRules);
    audio.playMiss();
    if (hadCombo) audio.playComboBreak();
    this.particles.dust(x, y, 0xd8cbb5, 2);
  }

  private effectiveComboCount(): number {
    if (this.multiplierBoostUntilMs > this.elapsedMs) {
      return this.combo.count + Math.ceil(1.5 / Math.max(0.01, this.mode.comboStep));
    }
    return this.combo.count;
  }

  private currentComboMultiplier(): number {
    return comboMultiplier(this.effectiveComboCount(), this.comboRules);
  }

  private activeEventMultiplier(): number {
    return this.activeEventCfg?.multiplier ?? 1;
  }

  private remainingRatioForScore(): number {
    if (this.mode.durationMs === null) {
      return this.mode.tutorial ? 1 : Math.max(0, Math.min(1, 1 - this.phase.progress));
    }
    const remaining = this.mode.durationMs - this.elapsedMs + this.bonusTimeMsAccum;
    return Math.max(0, Math.min(1, remaining / Math.max(1, this.mode.durationMs)));
  }

  private recordReaction(actor: TargetActor): number {
    if (!actor.enteredAtMs) return 0;
    const reaction = Math.max(120, Math.min(5200, this.elapsedMs - actor.enteredAtMs));
    this.flags.reactiveHits += 1;
    this.flags.reactionMsSum += reaction;
    this.flags.minReactionMs = this.flags.minReactionMs === 0 ? reaction : Math.min(this.flags.minReactionMs, reaction);
    this.flags.maxReactionMs = Math.max(this.flags.maxReactionMs, reaction);
    this.recentReactionMs.push(reaction);
    if (this.recentReactionMs.length > 8) this.recentReactionMs.shift();
    return reaction;
  }

  private rollingReactionMs(): number {
    if (this.recentReactionMs.length === 0) return 0;
    const sum = this.recentReactionMs.reduce((acc, value) => acc + value, 0);
    return sum / this.recentReactionMs.length;
  }

  private addStandardHitBonuses(
    bonuses: Partial<Record<BonusKey, number>>,
    perfect: boolean,
    streakMilestone: number,
    wasDisguised: boolean,
    destroyed: boolean,
    targetType: TargetTypeId | 'boss' | 'balloon',
    distance: number,
    groupId: string | null,
    uid: number,
    actorX: number,
    actorY: number,
  ): string[] {
    const popups: string[] = [];
    if (streakMilestone > 0) {
      const value = streakBonusForMilestone(streakMilestone);
      if (value > 0) {
        bonuses.streak = value;
        this.flags.streakBonusPoints += value;
        popups.push(this.localize('popup.streak', { count: streakMilestone }));
      }
    }
    if (perfect && this.combo.perfectStreak >= 3) {
      const value = Math.round(this.combo.perfectStreak * 35);
      bonuses.perfectStreak = value;
      this.flags.perfectBonusPoints += value;
    }
    if (this.combo.hitsSinceMiss > 0 && this.combo.hitsSinceMiss % 10 === 0) {
      const value = Math.round(this.combo.hitsSinceMiss * 10);
      bonuses.flawless = value;
      this.flags.flawlessBonusPoints += value;
      popups.push(`${this.localize('bonus.flawless')} +${value}`);
    }
    if (destroyed) {
      this.recordKillTime();
      const recentKills = this.recentKills();
      if (recentKills >= 3) {
        const value = 150 * (recentKills - 2);
        bonuses.multikill = (bonuses.multikill ?? 0) + value;
        this.flags.multiKills += 1;
        this.flags.multikillBonusPoints += value;
        popups.push(this.localize('popup.multikill', { count: recentKills }));
      }
      if (targetType === 'schwarmvogel' && groupId) {
        const state = this.swarmTracker.get(groupId) ?? {
          killed: new Set<number>(),
          firstHitAtMs: this.elapsedMs,
          total: 5,
          awarded: false,
        };
        if (state.killed.size === 0) state.firstHitAtMs = this.elapsedMs;
        state.killed.add(uid);
        this.swarmTracker.set(groupId, state);
        if (!state.awarded && state.killed.size >= state.total) {
          state.awarded = true;
          const duration = this.elapsedMs - state.firstHitAtMs;
          const quick = duration <= 3000;
          const value = quick ? 800 : 300;
          bonuses.swarm = (bonuses.swarm ?? 0) + value;
          this.flags.swarmsCleared += 1;
          if (quick) {
            this.flags.quickSwarms += 1;
            popups.push(this.localize('popup.swarm'));
          }
          this.flags.swarmBonusPoints += value;
        }
      }
      if (wasDisguised) {
        bonuses.trickshot = (bonuses.trickshot ?? 0) + 180;
        this.flags.trickshots += 1;
        this.flags.trickBonusPoints += 180;
        popups.push(this.localize('popup.trickshot'));
      }
      if (distance >= 705) {
        bonuses.longshot = (bonuses.longshot ?? 0) + 140;
        this.flags.longshots += 1;
        popups.push(this.localize('popup.longshot'));
      }
    }
    void actorX;
    void actorY;
    return popups;
  }

  private killTimes: number[] = [];

  private recordKillTime(): void {
    this.killTimes.push(this.elapsedMs);
    this.trimKillTimes();
  }

  private trimKillTimes(): void {
    while (this.killTimes.length > 0 && this.elapsedMs - (this.killTimes[0] ?? 0) > 850) {
      this.killTimes.shift();
    }
  }

  private recentKills(): number {
    this.trimKillTimes();
    return this.killTimes.length;
  }

  private applyScoreBreakdown(breakdown: ScoreBreakdown, targetNameKey: string): void {
    this.score += breakdown.total;
    const mult = this.activeEventMultiplier();
    if (mult > 1) {
      this.eventBonusEarned += Math.round(breakdown.core * (1 - 1 / mult));
    }
    if (!this.bestHit || breakdown.total > this.bestHit.total) {
      this.bestHit = breakdown;
      this.bestHitTargetNameKey = targetNameKey;
    }
  }

  private handleTargetHit(actor: TargetActor, ratio: number, distance: number, px: number, py: number): void {
    const cfg = actor.config;
    const perfect = isPerfectHit(ratio);
    const destroyed = actor.takeHit();
    const wasDisguised = actor.wasDisguisedWhenHit;
    this.hits += 1;
    if (perfect) this.perfectHits += 1;
    this.targetsHit[cfg.id] = (this.targetsHit[cfg.id] ?? 0) + 1;
    this.recordReaction(actor);
    const comboOutcome = registerComboHit(this.combo, this.comboRules, perfect);
    this.combo = comboOutcome.state;
    this.flags.longestFlawless = Math.max(this.flags.longestFlawless, this.combo.hitsSinceMiss);
    this.flags.bestPerfectStreak = Math.max(this.flags.bestPerfectStreak, this.combo.bestPerfectStreak);

    const bonuses: Partial<Record<BonusKey, number>> = {};
    const popups = this.addStandardHitBonuses(
      bonuses,
      perfect,
      comboOutcome.streakMilestone,
      wasDisguised,
      destroyed,
      cfg.id,
      distance,
      actor.plan?.groupId ?? null,
      actor.uid,
      actor.x,
      actor.y,
    );
    if (cfg.id === 'goldschnabel') {
      this.flags.goldHits += 1;
      if (this.currentEventId === 'thunderstorm') this.flags.goldDuringStorm = true;
    }
    const basePoints = destroyed ? cfg.points : Math.round(cfg.points * 0.3);
    const breakdown = calculateHitScore({
      basePoints,
      speed: actor.speedValue,
      depth: actor.depthValue,
      displayScale: actor.displayScale,
      precisionRatio: ratio,
      comboCount: this.effectiveComboCount(),
      comboStep: this.mode.comboStep,
      maxMultiplier: this.mode.maxMultiplier,
      remainingRatio: this.remainingRatioForScore(),
      eventMultiplier: this.activeEventMultiplier(),
      modeFactor: this.mode.scoreFactor,
      bonuses,
      targetType: cfg.id,
      depthValue: actor.depthValue,
      distance,
      title: this.localize(cfg.nameKey),
    });
    this.applyScoreBreakdown(breakdown, cfg.nameKey);

    const tint = cfg.featherColor;
    const hitX = actor.x;
    const hitY = actor.y;
    if (destroyed) {
      this.targetKills += 1;
      this.particles.targetPuff(hitX, hitY, tint, cfg.id === 'goldschnabel' || cfg.id === 'panzerpelz');
      if (cfg.id === 'goldschnabel') {
        this.particles.sparkle(hitX, hitY, 0xffe07a, 10, 58);
      }
      if (actor.fleeing) this.flags.timeSlowBonusMs += 0;
      audio.playTargetHit(cfg.id, perfect);
      this.releaseTarget(actor);
      this.cameras.main.shake(perfect ? 95 : 70, (perfect ? 0.0026 : 0.0016) + this.settings.screenShake * 0.0016);
    } else {
      this.particles.hitBurst(hitX, hitY, 0xfff0c4, 1.1);
      this.particles.sparks(px, py, 0xffe2a0, 11, 290);
      this.particles.feathers(hitX, hitY, tint, 5, 0.7);
      audio.playTargetHit(cfg.id, perfect);
      this.cameras.main.shake(80, 0.0014 + this.settings.screenShake * 0.0014);
    }
    if (this.settings.highContrastHits) {
      this.particles.hitBurst(px, py, 0xffffff, 1.35);
    }

    this.showWorldPopup(`+${breakdown.total}`, hitX, hitY - 24, perfect ? '#ffe36d' : '#fff5d8', perfect ? 34 : 30);
    let stack = 1;
    if (perfect) {
      this.showWorldPopup(this.localize('popup.perfect'), hitX, hitY - 54, '#ffe36d', 26);
      stack += 1;
    }
    for (const line of popups.slice(0, 3)) {
      this.showWorldPopup(line, hitX, hitY - 30 - stack * 28, '#ffd27a', 23);
      stack += 1;
    }
    const comic = cfg.comicLines[Math.floor(Math.random() * cfg.comicLines.length)] ?? 'QUAK!';
    if (destroyed && Math.random() < 0.55) {
      this.showWorldPopup(comic, hitX + 44, hitY - 8, '#fff1cb', 20, 0.75);
    }
    if (this.mode.tutorial) this.handleTutorialHit();
  }

  private handleBossHit(ratio: number, distance: number, px: number, py: number): void {
    const boss = this.bossController.currentBoss;
    if (!boss) return;
    const perfect = isPerfectHit(ratio);
    this.hits += 1;
    if (perfect) this.perfectHits += 1;
    const comboOutcome = registerComboHit(this.combo, this.comboRules, perfect);
    this.combo = comboOutcome.state;
    this.flags.longestFlawless = Math.max(this.flags.longestFlawless, this.combo.hitsSinceMiss);
    this.flags.bestPerfectStreak = Math.max(this.flags.bestPerfectStreak, this.combo.bestPerfectStreak);
    const damage: BossDamageResult = this.bossController.applyHit();
    const killed = damage.killed;
    if (killed) void this.bossController.consumeKilled;
    const bonuses: Partial<Record<BonusKey, number>> = {};
    const popups: string[] = [];
    if (comboOutcome.streakMilestone > 0) {
      const value = streakBonusForMilestone(comboOutcome.streakMilestone);
      if (value > 0) {
        bonuses.streak = value;
        this.flags.streakBonusPoints += value;
        popups.push(this.localize('popup.streak', { count: comboOutcome.streakMilestone }));
      }
    }
    if (perfect && this.combo.perfectStreak >= 3) {
      const value = Math.round(this.combo.perfectStreak * 35);
      bonuses.perfectStreak = value;
      this.flags.perfectBonusPoints += value;
    }
    if (this.combo.hitsSinceMiss > 0 && this.combo.hitsSinceMiss % 10 === 0) {
      const value = Math.round(this.combo.hitsSinceMiss * 10);
      bonuses.flawless = value;
      this.flags.flawlessBonusPoints += value;
    }
    const breakdown = calculateHitScore({
      basePoints: killed ? boss.rewardPoints + boss.hitPoints : boss.hitPoints,
      speed: 210,
      depth: 1.12,
      displayScale: 1,
      precisionRatio: ratio,
      comboCount: this.effectiveComboCount(),
      comboStep: this.mode.comboStep,
      maxMultiplier: this.mode.maxMultiplier,
      remainingRatio: this.remainingRatioForScore(),
      eventMultiplier: this.activeEventMultiplier(),
      modeFactor: this.mode.scoreFactor,
      bonuses,
      targetType: 'boss',
      depthValue: 1.12,
      distance,
      title: this.localize(boss.nameKey),
    });
    this.applyScoreBreakdown(breakdown, boss.nameKey);
    const bx = this.bossController.xPos;
    const by = this.bossController.yPos;
    this.particles.hitBurst(px, py, 0xfff1c8, 1.45);
    this.particles.sparks(px, py, Phaser.Display.Color.HexStringToColor(boss.accent).color, 14, 330);
    this.particles.feathers(bx, by, boss.featherColor, killed ? 26 : 9, killed ? 1.7 : 1.05);
    audio.playBossHit(damage.newPhase);
    this.cameras.main.shake(killed ? 320 : 110, killed ? 0.012 : 0.004 + this.settings.screenShake * 0.002);
    this.showWorldPopup(`+${breakdown.total}`, bx, by - 44, perfect ? '#ffe36d' : '#fff5d8', 36);
    if (perfect) this.showWorldPopup(this.localize('popup.perfect'), bx, by - 78, '#ffe36d', 26);
    for (const line of popups.slice(0, 2)) this.showWorldPopup(line, bx, by - 104, '#ffd27a', 23);

    if (damage.phaseChanged && !killed) {
      audio.playBossPhase();
      this.showWorldPopup(this.localize('popup.bossPhase', { phase: damage.newPhase }), bx, by - 132, '#ff8f6d', 28);
      this.emitToast({
        textKey: 'boss.phaseToast',
        vars: { boss: this.localize(boss.nameKey), phase: damage.newPhase, max: 3 },
        icon: '♛',
        accent: boss.accent,
      });
    }
    if (killed) {
      this.flags.bossesDefeated += 1;
      this.targetKills += 1;
      if (this.flags.missesDuringBoss === 0) this.flags.bossFlawlessDefeats += 1;
      this.particles.targetPuff(bx, by, boss.featherColor, true);
      this.particles.confetti(GAME_WIDTH, 46);
      this.particles.sparkle(bx, by, 0xffe07a, 18, 120);
      audio.playBossDown();
      this.slowmoUntilMs = Math.max(this.slowmoUntilMs, this.elapsedMs + 1250);
      if (!this.settings.reducedFlashes) this.cameras.main.flash(140, 255, 235, 180);
      this.showWorldPopup(this.localize('popup.bossDown'), bx, by - 96, '#ffe36d', 42);
      this.emitBanner({
        titleKey: 'popup.bossDown',
        subtitleKey: boss.nameKey,
        accent: boss.accent,
        icon: '♛',
      });
      this.bossController.hide();
      this.endActiveEventEarly();
    }
    this.hudDirty = true;
    this.emitHud();
  }

  private handleBalloonHit(balloon: BalloonRuntime, ratio: number, distance: number): void {
    const perfect = isPerfectHit(ratio);
    this.hits += 1;
    if (perfect) this.perfectHits += 1;
    const comboOutcome = registerComboHit(this.combo, this.comboRules, perfect);
    this.combo = comboOutcome.state;
    this.flags.longestFlawless = Math.max(this.flags.longestFlawless, this.combo.hitsSinceMiss);
    this.flags.bestPerfectStreak = Math.max(this.flags.bestPerfectStreak, this.combo.bestPerfectStreak);
    this.flags.balloonsPopped += 1;
    this.recordKillTime();
    this.bonusTimeMsAccum += 1500;
    const bonuses: Partial<Record<BonusKey, number>> = {};
    const popups: string[] = [];
    if (comboOutcome.streakMilestone > 0) {
      const value = streakBonusForMilestone(comboOutcome.streakMilestone);
      if (value > 0) {
        bonuses.streak = value;
        this.flags.streakBonusPoints += value;
        popups.push(this.localize('popup.streak', { count: comboOutcome.streakMilestone }));
      }
    }
    const recentKills = this.recentKills();
    if (recentKills >= 3) {
      const value = 120 * (recentKills - 2);
      bonuses.multikill = value;
      this.flags.multiKills += 1;
      this.flags.multikillBonusPoints += value;
      popups.push(this.localize('popup.multikill', { count: recentKills }));
    }
    const breakdown = calculateHitScore({
      basePoints: 260,
      speed: 165,
      depth: 1.06,
      displayScale: 1,
      precisionRatio: ratio,
      comboCount: this.effectiveComboCount(),
      comboStep: this.mode.comboStep,
      maxMultiplier: this.mode.maxMultiplier,
      remainingRatio: this.remainingRatioForScore(),
      eventMultiplier: this.activeEventMultiplier(),
      modeFactor: this.mode.scoreFactor,
      bonuses,
      targetType: 'balloon',
      depthValue: 1.06,
      distance,
      title: this.localize('object.balloon'),
    });
    this.applyScoreBreakdown(breakdown, 'object.balloon');
    const bx = balloon.x;
    const by = balloon.y;
    this.popBalloon(balloon);
    this.particles.sparks(bx, by, 0xffd1c7, 11, 290);
    this.particles.feathers(bx, by, 0xffc4c0, 6, 0.9);
    this.particles.hitBurst(bx, by, 0xfff0c4, 0.9);
    audio.playEventCue('balloonBonus');
    audio.playBonus(this.combo.perfectStreak);
    this.cameras.main.shake(75, 0.0015 + this.settings.screenShake * 0.0012);
    this.showWorldPopup(`+${breakdown.total} · +1.5s`, bx, by - 28, perfect ? '#ffe36d' : '#fff5d8', 27);
    if (perfect) this.showWorldPopup(this.localize('popup.perfect'), bx, by - 56, '#ffe36d', 23);
    for (const line of popups.slice(0, 2)) this.showWorldPopup(line, bx, by - 84, '#ffd27a', 22);
  }

  private endActiveEventEarly(): void {
    if (this.activeEvent?.eventId === 'boss') {
      this.eventDirector.forceFinishCurrent();
      this.activeEvent = null;
      this.activeEventCfg = null;
      this.currentEventId = null;
    }
    audio.setWeather(false);
  }

  private showWorldPopup(text: string, x: number, y: number, color = '#fff5d8', size = 30, alpha = 1): void {
    if (this.activePopups >= POPUP_POOL_LIMIT) return;
    let entry = this.popupPool.find((candidate) => !candidate.active);
    if (!entry) {
      const textObject = this.add
        .text(x, y, text, {
          fontFamily: 'Trebuchet MS, Segoe UI, Arial, sans-serif',
          fontStyle: 'bold',
          fontSize: `${size}px`,
          color,
          stroke: '#26160e',
          strokeThickness: 6,
          align: 'center',
        })
        .setOrigin(0.5, 0.5)
        .setDepth(80)
        .setShadow(0, 3, 'rgba(0,0,0,0.48)', 3, true, true);
      entry = { text: textObject, active: false };
      this.popupPool.push(entry);
    }
    entry.active = true;
    this.activePopups += 1;
    const obj = entry.text;
    obj
      .setText(text)
      .setPosition(Phaser.Math.Clamp(x, 90, GAME_WIDTH - 90), Phaser.Math.Clamp(y, 96, GAME_HEIGHT - 30))
      .setColor(color)
      .setFontSize(size)
      .setAlpha(alpha)
      .setVisible(true)
      .setActive(true);
    const rise = this.settings.reducedMotion ? 22 : 58;
    this.tweens.add({
      targets: obj,
      y: obj.y - rise,
      alpha: 0,
      duration: this.settings.reducedMotion ? 560 : 880,
      ease: 'Cubic.Out',
      onComplete: () => {
        obj.setVisible(false);
        obj.setActive(false);
        entry!.active = false;
        this.activePopups = Math.max(0, this.activePopups - 1);
      },
    });
  }

  private updateReticleGraphic(): void {
    const g = this.reticleGraphics;
    if (!g) return;
    g.clear();
    if (this.roundOver || this.tutorialComplete) return;
    const hex = reticleColorValue(this.settings.reticleColor, this.settings.colorblindMode);
    const color = Phaser.Display.Color.HexStringToColor(hex).color;
    const size = Math.max(0.55, Math.min(1.7, this.settings.reticleSize));
    const r = 17 * size;
    const x = this.aimX;
    const y = this.aimY;
    const thickness = this.settings.highContrastHits ? 3 : 2.2;
    g.fillStyle(color, 0.96);
    g.fillCircle(x, y, 2.1 * size);
    g.lineStyle(1.2, color, 0.32);
    g.strokeCircle(x, y, r * 1.3);
    g.lineStyle(thickness, color, 0.95);
    switch (this.settings.reticle) {
      case 'cross':
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as Array<[number, number]>) {
          g.beginPath();
          g.moveTo(x + dx * r * 0.46, y + dy * r * 0.46);
          g.lineTo(x + dx * r, y + dy * r);
          g.strokePath();
        }
        break;
      case 'dot':
        g.fillCircle(x, y, 4.3 * size);
        g.lineStyle(1.4, color, 0.55);
        g.strokeCircle(x, y, r * 0.72);
        break;
      case 'ring':
        g.strokeCircle(x, y, r * 0.72);
        g.fillCircle(x, y, 2.6 * size);
        g.lineStyle(1.2, color, 0.45);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * r * 0.92, y + Math.sin(a) * r * 0.92);
          g.lineTo(x + Math.cos(a) * r * 1.08, y + Math.sin(a) * r * 1.08);
          g.strokePath();
        }
        break;
      case 'chevron':
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          const cx = x + Math.cos(a) * r * 0.86;
          const cy = y + Math.sin(a) * r * 0.86;
          const tx = Math.cos(a + Math.PI / 2) * r * 0.3;
          const ty = Math.sin(a + Math.PI / 2) * r * 0.3;
          g.beginPath();
          g.moveTo(cx + tx, cy + ty);
          g.lineTo(cx - Math.cos(a) * r * 0.24, cy - Math.sin(a) * r * 0.24);
          g.lineTo(cx - tx, cy - ty);
          g.strokePath();
        }
        break;
      case 'bloom':
      default:
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35);
          g.lineTo(x + Math.cos(a) * r * 1.02, y + Math.sin(a) * r * 1.02);
          g.strokePath();
        }
        g.lineStyle(1.5, color, 0.7);
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          g.beginPath();
          g.moveTo(x + Math.cos(a) * r * 0.3, y + Math.sin(a) * r * 0.3);
          g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8);
          g.strokePath();
        }
        break;
    }
  }

  private releaseTarget(actor: TargetActor): void {
    const index = this.activeTargets.indexOf(actor);
    if (index >= 0) this.activeTargets.splice(index, 1);
    if (actor.activeInRound) {
      actor.deactivate();
      this.inactiveTargets.push(actor);
    }
  }

  private spawnTargetFromPlan(plan: SpawnPlan): TargetActor {
    const actor = this.inactiveTargets.pop() ?? new TargetActor(this);
    actor.configure(plan, this.nextUid, this.elapsedMs);
    this.nextUid += 1;
    this.activeTargets.push(actor);
    return actor;
  }

  private spawnBonusPlans(type: TargetTypeId, count: number, windX: number): void {
    const plans = buildBonusTargets(type, count, this.spawnDirector.rngRef, this.difficulty, windX);
    for (const plan of plans) this.spawnTargetFromPlan(plan);
  }

  private handleEnvTrigger(context: EnvTriggerContext): void {
    const cfg: EnvObjectConfig = context.object;
    const eventMult = this.activeEventMultiplier();
    const gained = Math.round(cfg.points * eventMult);
    this.score += gained;
    if (eventMult > 1) this.eventBonusEarned += gained - Math.round(gained / eventMult);
    audio.playEnv(cfg.kind);
    this.particles.dust(cfg.x, cfg.y, 0xe5d3ad, 3);
    this.particles.sparkle(cfg.x, cfg.y, Phaser.Display.Color.HexStringToColor(this.mapConfig.palette.accent).color, 5, 26);
    this.showWorldPopup(`+${gained}`, cfg.x, cfg.y - 36, '#ffe36d', 28);

    if (context.newlyDiscovered) {
      this.emitToast({
        textKey: 'toast.discovery',
        vars: { name: this.localize(cfg.labelKey) },
        icon: '🔍',
        accent: this.mapConfig.palette.accent,
      });
      this.particles.sparkle(cfg.x, cfg.y, 0xffffff, 10, 44);
    }

    this.applyEnvEffect(cfg);

    if (context.chainId && context.chain) {
      const chain = context.chain;
      audio.playChainStep(context.chainStep);
      if (!context.chainCompleted) {
        this.emitToast({
          text: `${this.localize('chain.toast.title')} · ${this.localize(cfg.labelKey)}`,
          icon: '⛓',
          accent: this.mapConfig.palette.accent,
        });
      } else {
        this.flags.chainsTriggered += 1;
        this.flags.chainBest = Math.max(this.flags.chainBest, context.chainTotal);
        const reward = chain.reward;
        this.score += reward.points;
        this.flags.chainBonusPoints += reward.points;
        if (reward.slowmoMs) this.slowmoUntilMs = Math.max(this.slowmoUntilMs, this.elapsedMs + reward.slowmoMs);
        if (reward.multiplierMs) this.multiplierBoostUntilMs = Math.max(this.multiplierBoostUntilMs, this.elapsedMs + reward.multiplierMs);
        if (reward.bonusTimeMs) this.bonusTimeMsAccum += reward.bonusTimeMs;
        if (reward.revealHidden) this.revealUntilMs = Math.max(this.revealUntilMs, this.elapsedMs + 9000);
        if (reward.goldenFlock) {
          this.spawnBonusPlans('goldschnabel', CHAIN_REWARD_GOLD_COUNT, this.currentWindX());
          audio.playEventCue('goldenSwarm');
        }
        if (reward.balloons && reward.balloons > 0) {
          for (let i = 0; i < reward.balloons; i++) this.spawnBalloon();
        }
        audio.playChainReward();
        this.particles.confetti(GAME_WIDTH, 26);
        this.particles.sparkle(cfg.x, cfg.y, 0xffe36d, 14, 80);
        this.showWorldPopup(`+${reward.points}`, cfg.x, cfg.y - 72, '#ffe36d', 34);
        this.emitToast({
          text: `${this.localize('chain.toast.title')} +${reward.points} · ${this.localize(chain.labelKey)}`,
          icon: '⛓',
          accent: '#ffcf78',
        });
        if (chain.secret || context.chainTotal >= 5) {
          this.emitBanner({
            titleKey: 'chain.toast.title',
            subtitleKey: chain.labelKey,
            accent: '#ffe36d',
            icon: '⛓',
          });
        }
      }
    }
    this.hudDirty = true;
    this.emitHud();
  }

  private applyEnvEffect(cfg: EnvObjectConfig): void {
    const value = cfg.effectValue ?? 0;
    switch (cfg.effect) {
      case 'slow': {
        this.slowmoUntilMs = Math.max(this.slowmoUntilMs, this.elapsedMs + (value || 2500));
        this.showWorldPopup(this.localize('effect.slow'), cfg.x, cfg.y - 66, '#a9f6ff', 24);
        break;
      }
      case 'time': {
        const ms = value || 3000;
        this.bonusTimeMsAccum += ms;
        this.showWorldPopup(`+${Math.round(ms / 100) / 10}s`, cfg.x, cfg.y - 66, '#b8ffbf', 26);
        audio.playTimeBonus();
        break;
      }
      case 'multiplier': {
        this.multiplierBoostUntilMs = Math.max(this.multiplierBoostUntilMs, this.elapsedMs + (value || 8000));
        this.showWorldPopup(this.localize('effect.multiplier'), cfg.x, cfg.y - 66, '#ffe36d', 24);
        audio.playBonus(this.combo.perfectStreak);
        break;
      }
      case 'reveal': {
        this.revealUntilMs = Math.max(this.revealUntilMs, this.elapsedMs + 9000);
        this.showWorldPopup(this.localize('effect.reveal'), cfg.x, cfg.y - 66, '#a9f6ff', 24);
        audio.playEventCue('fireflyNight');
        break;
      }
      case 'scare': {
        let scared = 0;
        for (const actor of this.activeTargets) {
          if (!actor.config.canFlee || actor.fleeing) continue;
          if (Math.hypot(actor.x - cfg.x, actor.y - cfg.y) > 530) continue;
          actor.startFlee(cfg.x, cfg.y);
          scared += 1;
          this.particles.feathers(actor.x, actor.y, actor.config.featherColor, 3, 0.65);
        }
        if (scared > 0) {
          const bonus = scared * 45;
          this.score += bonus;
          this.showWorldPopup(this.localize('effect.scare', { count: scared }), cfg.x, cfg.y - 66, '#ffd27a', 25);
          audio.playEventCue('crosswind');
        }
        break;
      }
      case 'wind': {
        this.windGustX = cfg.x < GAME_WIDTH / 2 ? -175 : 175;
        this.windGustUntilMs = this.elapsedMs + 3800;
        this.showWorldPopup(this.localize('effect.wind'), cfg.x, cfg.y - 66, '#c9efff', 24);
        audio.playEventCue('crosswind');
        break;
      }
      case 'humor': {
        const lines = ['KNARZ!', 'QUIETSCH!', 'ÄCHZ!', 'HOLPER!'];
        this.showWorldPopup(lines[Math.floor(Math.random() * lines.length)] ?? 'ÄCHZ!', cfg.x + 32, cfg.y - 50, '#fff0c4', 22);
        break;
      }
      case 'points':
      default:
        break;
    }
  }

  private spawnTutorialTarget(): void {
    const diff: DifficultyState = {
      value: 0.86,
      adaptive: 0,
      spawnRateMult: 1,
      speedMult: 1.04,
      specialChance: 0.02,
      maxTargetsBonus: 0,
      reason: ['tutorial'],
    };
    const plan = buildSpawnPlan('moorflatterer', this.tutorialRng, diff, 0, 'wave');
    this.spawnTargetFromPlan(plan);
  }

  private handleTutorialHit(): void {
    if (!this.mode.tutorial) return;
    this.tutorialHits += 1;
    if (this.tutorialStep === 0 && this.tutorialHits >= TUTORIAL_HITS_STEP_1) {
      this.tutorialStep = 1;
      this.tutorialStepReloadBase = this.tutorialReloads;
      this.tutorialNextSpawnMs = Number.POSITIVE_INFINITY;
      this.emitToast({ textKey: 'tutorial.step.reload', icon: '✎', accent: '#ffcf78' });
      audio.playUi('click');
    } else if (this.tutorialStep === 2 && this.tutorialHits >= TUTORIAL_HITS_STEP_2) {
      this.completeTutorialRound();
    }
    this.hudDirty = true;
    this.emitHud();
  }

  private handleTutorialReloadCompleted(): void {
    if (!this.mode.tutorial) return;
    this.tutorialReloads += 1;
    if (this.tutorialStep === 1 && this.tutorialReloads > this.tutorialStepReloadBase) {
      this.tutorialStep = 2;
      this.tutorialNextSpawnMs = this.elapsedMs + 280;
      this.emitToast({ textKey: 'tutorial.step.combo', icon: '✎', accent: '#ffcf78' });
      audio.playUi('click');
      if (this.tutorialHits >= TUTORIAL_HITS_STEP_2) this.completeTutorialRound();
    }
    this.hudDirty = true;
    this.emitHud();
  }

  private completeTutorialRound(): void {
    if (this.tutorialComplete) return;
    this.tutorialStep = 3;
    this.tutorialComplete = true;
    this.roundOver = true;
    this.flags.tutorialCompleted = true;
    this.reticleGraphics.setVisible(false);
    this.particles.confetti(GAME_WIDTH, 40);
    this.particles.sparkle(GAME_WIDTH / 2, GAME_HEIGHT / 2, 0xffe36d, 20, 180);
    audio.playChainReward();
    const payload: TutorialDonePayload = { hits: this.tutorialHits, reloads: this.tutorialReloads };
    this.game.events.emit(GAME_EVENT_TUTORIAL_DONE, payload);
  }

  private currentWindX(): number {
    const base = this.activeEventCfg?.windX ?? 0;
    const gust = this.elapsedMs < this.windGustUntilMs ? this.windGustX : 0;
    return base + gust;
  }

  private spawnBalloon(): BalloonRuntime | null {
    if (this.balloons.length >= 6) return null;
    const baseX = this.fxRng.range(170, GAME_WIDTH - 170);
    const scale = this.fxRng.range(0.74, 0.94);
    const startY = GAME_HEIGHT + this.fxRng.range(28, 64);
    const sprite = this.add
      .image(baseX, startY, envTextureKey(this.mapId, 'balloon', 0))
      .setScale(scale)
      .setDepth(16)
      .setAlpha(0.97);
    const balloon: BalloonRuntime = {
      sprite,
      baseX,
      x: baseX,
      y: startY,
      startY,
      ageMs: 0,
      vy: this.fxRng.range(124, 176),
      swayAmp: this.fxRng.range(16, 36),
      swayFreq: this.fxRng.range(0.8, 1.3),
      phase: this.fxRng.range(0, Math.PI * 2),
      radius: 38 * scale,
      scale,
      popped: false,
    };
    this.balloons.push(balloon);
    this.particles.sparkle(baseX, startY - 30, 0xffd1c7, 6, 30);
    return balloon;
  }

  private removeBalloon(balloon: BalloonRuntime): void {
    if (balloon.popped) return;
    balloon.popped = true;
    const index = this.balloons.indexOf(balloon);
    if (index >= 0) this.balloons.splice(index, 1);
    balloon.sprite.destroy();
  }

  private popBalloon(balloon: BalloonRuntime): void {
    this.removeBalloon(balloon);
  }

  private updateBalloons(dtWorldMs: number): void {
    for (let i = this.balloons.length - 1; i >= 0; i--) {
      const balloon = this.balloons[i];
      if (!balloon || balloon.popped) continue;
      balloon.ageMs += dtWorldMs;
      const t = balloon.ageMs / 1000;
      balloon.y = balloon.startY - balloon.vy * t - 6 * t * t;
      balloon.x = balloon.baseX + Math.sin(t * balloon.swayFreq * 1.65 + balloon.phase) * balloon.swayAmp;
      const frame = Math.floor((balloon.ageMs + balloon.phase * 180) / 360) % 2;
      balloon.sprite.setTexture(envTextureKey(this.mapId, 'balloon', frame));
      balloon.sprite.setPosition(balloon.x, balloon.y);
      balloon.sprite.setRotation(Math.sin(t * balloon.swayFreq * 1.65 + balloon.phase) * 0.08);
      if (balloon.y < -95) {
        this.removeBalloon(balloon);
      }
    }
  }

  private updateBalloonSpawning(): void {
    if (this.currentEventId !== 'balloonBonus') return;
    if (this.elapsedMs >= this.nextBalloonAtMs && this.balloons.length < 5) {
      this.spawnBalloon();
      this.nextBalloonAtMs = this.elapsedMs + 860;
    }
  }

  private eventIcon(eventId: EventId): string {
    switch (eventId) {
      case 'fog':
        return '🌫';
      case 'crosswind':
        return '🌬';
      case 'thunderstorm':
        return '⚡';
      case 'goldenSwarm':
        return '✦';
      case 'fullMoon':
        return '🌕';
      case 'reedRush':
        return '🌾';
      case 'balloonBonus':
        return '🎈';
      case 'rainFront':
        return '🌧';
      case 'frogChoir':
        return '🐸';
      case 'fireflyNight':
        return '✨';
      case 'timeRift':
        return '⏳';
      case 'boss':
        return '♛';
      case 'featherstorm':
      default:
        return '🪶';
    }
  }

  private handleEventStarted(entry: TimelineEntry): void {
    const cfg = EVENT_CONFIGS[entry.eventId];
    if (!this.flags.eventsSeen.includes(entry.eventId)) this.flags.eventsSeen.push(entry.eventId);
    this.eventMultiplierPeak = Math.max(this.eventMultiplierPeak, cfg.multiplier);
    if (entry.eventId === 'boss') {
      const bossId: BossId = entry.bossId ?? bossForMap(this.mapId);
      const bossCfg = BOSS_CONFIGS[bossId];
      this.bossController.start(bossId, this.elapsedMs);
      this.flags.bossFights += 1;
      this.flags.missesDuringBoss = 0;
      audio.playBossIntro(bossId);
      this.emitBanner({
        titleKey: 'event.boss.announce',
        subtitleKey: bossCfg.titleKey,
        accent: bossCfg.accent,
        icon: '♛',
      });
      this.emitToast({
        text: `${this.localize(bossCfg.nameKey)} · ${this.localize('boss.escapedHint')}`,
        icon: '♛',
        accent: bossCfg.accent,
      });
      this.cameras.main.shake(420, 0.006 + this.settings.screenShake * 0.003);
      this.particles.feathers(GAME_WIDTH / 2, 130, bossCfg.featherColor, 14, 1.4);
      return;
    }
    audio.playEventCue(entry.eventId);
    this.emitBanner({
      titleKey: cfg.announceKey,
      subtitleKey: cfg.nameKey,
      accent: cfg.overlayColor,
      icon: this.eventIcon(entry.eventId),
    });
    switch (entry.eventId) {
      case 'goldenSwarm':
        this.spawnBonusPlans('goldschnabel', 3, cfg.windX);
        break;
      case 'balloonBonus':
        this.nextBalloonAtMs = this.elapsedMs + 420;
        break;
      case 'reedRush':
        this.spawnBonusPlans('moorflatterer', 3, cfg.windX);
        break;
      case 'frogChoir':
        this.spawnBonusPlans('korkenzieher', 2, cfg.windX);
        break;
      case 'featherstorm':
        this.spawnBonusPlans('moorflatterer', 2, cfg.windX);
        break;
      case 'thunderstorm':
        this.nextThunderAtMs = this.elapsedMs + 700;
        break;
      case 'fullMoon':
      case 'fireflyNight':
        this.revealUntilMs = Math.max(this.revealUntilMs, this.elapsedMs + 6000);
        break;
      default:
        break;
    }
  }

  private handleEventEnded(entry: TimelineEntry): void {
    if (entry.eventId === 'boss') {
      if (this.bossController.isActive) this.bossController.hide();
    }
    if (entry.eventId === 'balloonBonus') {
      this.nextBalloonAtMs = Number.POSITIVE_INFINITY;
    }
  }

  private updateEvents(): void {
    const transition: EventTransition = this.eventDirector.update(this.elapsedMs);
    if (transition.ended) this.handleEventEnded(transition.ended);
    if (transition.started) this.handleEventStarted(transition.started);
    this.activeEvent = transition.active;
    this.activeEventCfg = transition.active ? EVENT_CONFIGS[transition.active.eventId] : null;
    this.currentEventId = transition.active?.eventId ?? null;
  }

  private updateBoss(dtWorldMs: number): void {
    if (this.bossController.isActive) {
      this.bossController.update(this.elapsedMs, dtWorldMs);
    }
    if (this.bossController.consumeEscaped) {
      this.handleBossEscaped();
    }
  }

  private handleBossEscaped(): void {
    const boss = this.bossController.currentBoss;
    this.bossController.hide();
    audio.playUi('back');
    this.emitBanner({
      titleKey: 'boss.escaped',
      subtitleKey: boss?.nameKey,
      accent: boss?.accent,
      icon: '💨',
    });
    this.endActiveEventEarly();
    this.hudDirty = true;
  }

  private updateWeatherAndParticles(): void {
    const cfg = this.activeEventCfg;
    const rain = cfg?.rain ?? false;
    const wind = this.currentWindX();
    audio.setWeather(rain);
    this.particles.setWeather(rain ? 1 : 0, wind);
    let motes = 0;
    let moteColor = 0xffe9a0;
    if (this.currentEventId === 'fireflyNight') {
      motes = 28;
      moteColor = this.mapId === 'mondbruch' ? 0xbafff0 : 0xffe57a;
    } else if (this.currentEventId === 'fullMoon') {
      motes = 13;
      moteColor = 0xb9b7ff;
    } else if (this.currentEventId === 'fog') {
      motes = 4;
      moteColor = 0xdfeee8;
    }
    this.particles.setMotes(motes, moteColor);
    if (this.currentEventId === 'featherstorm') {
      this.particles.setFeatherRain(18, 0xfff1dc);
    } else {
      this.particles.setFeatherRain(0, 0xffffff);
    }

    const targetFog = 0.34 + (cfg?.fog ?? 0) * 0.56;
    this.fogAlpha += (targetFog - this.fogAlpha) * 0.075;
    this.fogImage?.setAlpha(this.fogAlpha);

    let targetAlpha = 0;
    let targetColor = 0xffffff;
    if (cfg) {
      targetColor = Phaser.Display.Color.HexStringToColor(cfg.overlayColor).color;
      targetAlpha = Math.min(0.3, 0.07 + cfg.fog * 0.2 + (cfg.rain ? 0.08 : 0));
    }
    this.weatherOverlayAlpha += (targetAlpha - this.weatherOverlayAlpha) * 0.08;
    this.weatherOverlay.setFillStyle(targetColor, 1);
    this.weatherOverlay.setAlpha(this.weatherOverlayAlpha);

    if (this.currentEventId === 'thunderstorm' && this.elapsedMs >= this.nextThunderAtMs) {
      audio.playThunder();
      if (!this.settings.reducedFlashes && !this.settings.reducedMotion) {
        this.cameras.main.flash(160, 185, 220, 255);
      }
      this.nextThunderAtMs = this.elapsedMs + this.fxRng.range(1500, 3600);
    }
  }

  private updateAudioIntensity(): void {
    const baseByPhase: Record<RoundPhaseInfo['id'], number> = {
      calm: 0.31,
      build: 0.45,
      event: 0.64,
      breather: 0.37,
      intense: 0.73,
      finale: 0.9,
    };
    let intensity = baseByPhase[this.phase.id];
    intensity += Math.min(0.12, this.combo.count * 0.006);
    if (this.activeEvent) intensity += 0.07;
    if (this.bossController.isActive) intensity += 0.08;
    if (this.mode.tutorial) intensity = 0.3;
    audio.setGameMusic(Math.max(0.2, Math.min(1, intensity)), this.currentEventId);
  }

  private computeCurrentDifficulty(): void {
    const accuracy = this.shots > 0 ? this.hits / this.shots : 0;
    const remainingRatio = this.remainingRatioForScore();
    const recentMisses = this.recentMissTimes.length;
    this.difficulty = computeDifficulty({
      base: this.phase.baseDifficulty,
      accuracy,
      combo: this.combo.count,
      reactionMs: this.rollingReactionMs(),
      remainingRatio,
      recentMisses,
      score: this.score,
      elapsedSec: this.elapsedMs / 1000,
      deterministic: this.mode.deterministic,
    });
  }

  private updateBackgroundParallax(): void {
    const nx = (this.aimX / GAME_WIDTH - 0.5) * 2;
    for (const layer of this.backgrounds) {
      const drift = Math.sin(this.visualMs / 2300 + layer.driftPhase) * 5;
      layer.image.x = GAME_WIDTH / 2 + Phaser.Math.Clamp(nx * layer.factor + drift, -28, 28);
    }
    if (this.fogImage) {
      this.fogImage.x = GAME_WIDTH / 2 - nx * 13 + Math.sin(this.visualMs / 3100) * 6;
    }
  }

  private updateWeapon(dtMs: number): void {
    if (this.weaponRecoilMs > 0) this.weaponRecoilMs = Math.max(0, this.weaponRecoilMs - dtMs);
    const recoil = Math.max(0, this.weaponRecoilMs / 135);
    const dip = this.reloadWeaponDip();
    const reloadTilt = this.ammo.reloading ? Math.sin(reloadFraction(this.ammo) * Math.PI) * 0.085 : 0;
    this.weaponImage.setPosition(this.weaponBaseX - recoil * 17, this.weaponBaseY + recoil * 6 + dip);
    this.weaponImage.setRotation(-0.035 - recoil * 0.05 + reloadTilt);
  }

  private handleTricksterReveal(actor: TargetActor): void {
    const line = actor.config.comicLines[0] ?? 'BLUFF!';
    this.showWorldPopup(line, actor.x, actor.y - 38, '#e0a5ff', 24, 0.92);
    this.particles.sparkle(actor.x, actor.y, 0xd789ff, 8, 34);
    audio.playTrickster();
    actor.justRevealed = false;
  }

  private worldTimeScale(): number {
    if (this.currentEventId === 'timeRift') return 0.56;
    if (this.elapsedMs < this.slowmoUntilMs) return 0.64;
    return 1;
  }

  update(_time: number, delta: number): void {
    const dtReal = Math.min(48, Math.max(0, delta));
    if (this.roundOver || this.tutorialComplete) {
      this.updateAmbientOnly(dtReal);
      if (this.debugEnabled) this.updateDebug(dtReal);
      return;
    }
    this.elapsedMs += dtReal;
    this.visualMs += dtReal;

    this.phase = phaseInfoFor(this.elapsedMs, this.mode.durationMs, this.mode.endless);
    if (this.phase.id !== this.lastPhaseId) {
      this.lastPhaseId = this.phase.id;
      this.emitBanner({
        titleKey: this.phase.labelKey,
        accent: this.mapConfig.palette.accent,
        icon: '◈',
      });
      if (this.phase.id === 'finale' && !this.settings.reducedMotion && this.settings.screenShake > 0.05) {
        this.cameras.main.shake(240, 0.0022 * this.settings.screenShake);
      }
    }
    this.computeCurrentDifficulty();
    this.updateEvents();
    const worldScale = this.worldTimeScale();
    const worldDt = dtReal * worldScale;
    if (worldScale < 0.999) {
      this.flags.timeSlowBonusMs += dtReal;
    }

    const comboBefore = this.combo.count;
    this.combo = tickCombo(this.combo, dtReal, this.mode.comboWindowMs);
    if (comboBefore > 0 && this.combo.count === 0) {
      audio.playComboBreak();
      this.hudDirty = true;
    }
    const ammoOutcome = tickAmmo(this.ammo, dtReal);
    this.ammo = ammoOutcome.state;
    if (ammoOutcome.reloadCompleted) {
      audio.playReloadEnd();
      this.handleTutorialReloadCompleted();
      this.hudDirty = true;
    }

    this.updateBoss(worldDt);

    for (let i = this.activeTargets.length - 1; i >= 0; i--) {
      const actor = this.activeTargets[i];
      if (!actor) continue;
      actor.updateActor(worldDt);
      if (actor.enteredAtMs === 0 && actor.onScreen) actor.enteredAtMs = this.elapsedMs;
      if (actor.justRevealed) this.handleTricksterReveal(actor);
      const out = actor.x < -170 || actor.x > GAME_WIDTH + 170 || actor.y < -185 || actor.y > GAME_HEIGHT + 185;
      if (!actor.activeInRound || out || actor.ageMs > 22_000 || (actor.fleeing && actor.fleeMs > 2600)) {
        this.releaseTarget(actor);
      }
    }

    const revealActive =
      this.elapsedMs < this.revealUntilMs ||
      this.currentEventId === 'fireflyNight' ||
      this.currentEventId === 'fullMoon';
    this.envSystem.setRevealActive(revealActive);
    this.envSystem.update(dtReal, this.elapsedMs);

    this.updateBalloons(worldDt);
    this.updateBalloonSpawning();

    if (this.mode.tutorial) {
      if (this.tutorialStep !== 1 && this.elapsedMs >= this.tutorialNextSpawnMs) {
        const cap = this.tutorialStep === 2 ? 2 : 1;
        const liveCount = this.activeTargets.reduce((sum, actor) => sum + (actor.activeInRound && !actor.fleeing ? 1 : 0), 0);
        if (liveCount < cap) {
          this.spawnTutorialTarget();
          this.tutorialNextSpawnMs = this.elapsedMs + (this.tutorialStep === 0 ? 1320 : 1050);
        } else {
          this.tutorialNextSpawnMs = this.elapsedMs + 220;
        }
      }
    } else {
      const bossEvent = this.bossController.isActive || this.currentEventId === 'boss';
      const baseMax = maxActiveTargetsFor(this.mode, this.difficulty);
      const maxTargets = bossEvent ? Math.max(3, Math.floor(baseMax * 0.55)) : this.currentEventId === 'featherstorm' ? baseMax + 2 : baseMax;
      const activeCount = this.activeTargets.reduce((sum, actor) => sum + (actor.activeInRound && !actor.fleeing ? 1 : 0), 0);
      const plans = this.spawnDirector.update({
        elapsedMs: this.elapsedMs,
        difficulty: this.difficulty,
        phaseRate: this.phase.spawnRate,
        activeEventId: this.currentEventId,
        activeTargetCount: activeCount,
        maxTargets,
        bossActive: bossEvent,
        windX: this.currentWindX(),
        tutorial: false,
      });
      for (const plan of plans) this.spawnTargetFromPlan(plan);
    }

    this.updateWeatherAndParticles();
    this.particles.update(dtReal);
    this.updateBackgroundParallax();
    this.updateWeapon(dtReal);
    this.updateReticleGraphic();
    this.updateAudioIntensity();

    if (this.mode.durationMs !== null && !this.mode.tutorial) {
      const allowed = this.mode.durationMs + this.bonusTimeMsAccum;
      if (this.elapsedMs >= allowed) {
        this.finishRound();
        return;
      }
    }

    this.hudAccumMs += dtReal;
    if (this.hudDirty || this.hudAccumMs >= 50) {
      this.emitHud();
    }
    if (this.debugEnabled) this.updateDebug(dtReal);
  }

  private updateAmbientOnly(dtMs: number): void {
    this.visualMs += dtMs;
    this.updateBackgroundParallax();
    this.particles.update(dtMs);
    this.fogAlpha += (0.34 - this.fogAlpha) * 0.06;
    this.fogImage?.setAlpha(this.fogAlpha);
    this.weatherOverlayAlpha += (0 - this.weatherOverlayAlpha) * 0.06;
    this.weatherOverlay.setAlpha(this.weatherOverlayAlpha);
    this.updateWeapon(dtMs);
  }

  private syncFlags(): RunFlags {
    this.flags.envObjectsHit = this.envSystem.envObjectsHit;
    this.flags.envObjectsTotal = this.envSystem.envObjectsTotal;
    this.flags.hiddenFound = this.envSystem.hiddenFound;
    this.flags.hiddenTotal = this.envSystem.hiddenTotal;
    this.flags.discoveredObjectIds = this.envSystem.discoveredObjectIds;
    this.flags.bonusTimeMs = Math.round(this.bonusTimeMsAccum);
    return {
      ...this.flags,
      discoveredObjectIds: [...this.flags.discoveredObjectIds],
      eventsSeen: [...this.flags.eventsSeen],
    };
  }

  private finishRound(): void {
    if (this.roundOver) return;
    this.roundOver = true;
    this.reticleGraphics.setVisible(false);
    this.particles.clear();
    const flags = this.syncFlags();
    const summary: RoundSummary = createEmptyRoundSummary();
    summary.modeId = this.modeId;
    summary.mapId = this.mapId;
    summary.seed = this.seed;
    summary.dailyKey = this.dailyKey;
    summary.score = Math.round(this.score);
    summary.shots = this.shots;
    summary.hits = this.hits;
    summary.misses = this.misses;
    summary.accuracy = this.shots > 0 ? Math.min(1, this.hits / this.shots) : 0;
    summary.perfectHits = this.perfectHits;
    summary.maxCombo = this.combo.peak;
    summary.bestHit = this.bestHit;
    summary.bestHitTargetNameKey = this.bestHitTargetNameKey;
    summary.averageReactionMs = flags.reactiveHits > 0 ? flags.reactionMsSum / flags.reactiveHits : 0;
    summary.targetsHit = { ...this.targetsHit };
    summary.eventBonus = Math.round(this.eventBonusEarned);
    summary.rank = calculateRank(summary.score, this.modeId, this.elapsedMs);
    summary.durationMs = this.mode.durationMs;
    summary.elapsedMs = Math.round(this.elapsedMs);
    summary.targetCount = this.targetKills;
    summary.flags = flags;
    summary.eventMultiplierPeak = this.eventMultiplierPeak;
    this.game.events.emit(GAME_EVENT_ROUND_SUMMARY, summary);
  }

  private formatClock(ms: number): string {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }

  private buildChallenge(): { text: string; progress: number } {
    const bucket = Math.floor(this.elapsedMs / 7000) % 4;
    if (bucket === 0) {
      const value = Math.min(5, this.combo.perfectStreak);
      return { text: this.localize('hud.challenge.perfect', { value }), progress: value / 5 };
    }
    if (bucket === 1) {
      const value = Math.min(20, this.combo.hitsSinceMiss);
      return { text: this.localize('hud.challenge.flawless', { value }), progress: value / 20 };
    }
    if (bucket === 2) {
      const value = Math.min(5, this.flags.chainsTriggered);
      return { text: this.localize('hud.challenge.chain', { value }), progress: value / 5 };
    }
    const quick = this.flags.quickSwarms > 0;
    return { text: this.localize('hud.challenge.swarm'), progress: quick ? 1 : 0 };
  }

  private buildHud(): HudSnapshot {
    let timeText: string;
    let timeFraction: number;
    if (this.mode.tutorial) {
      timeText = '∞';
      timeFraction = 1;
    } else if (this.mode.durationMs === null) {
      timeText = this.formatClock(this.elapsedMs);
      timeFraction = Math.max(0, 1 - this.phase.progress);
    } else {
      const remaining = Math.max(0, this.mode.durationMs - this.elapsedMs + this.bonusTimeMsAccum);
      timeText = this.formatClock(remaining);
      timeFraction = Math.min(1, remaining / Math.max(1, this.mode.durationMs));
    }
    const event = this.activeEvent ? EVENT_CONFIGS[this.activeEvent.eventId] : null;
    const challenge = this.mode.tutorial ? { text: '', progress: 0 } : this.buildChallenge();
    return {
      score: Math.round(this.score),
      timeText,
      timeFraction,
      elapsedMs: Math.round(this.elapsedMs),
      combo: this.combo.count,
      comboMultiplier: this.currentComboMultiplier(),
      comboTimerFraction: comboTimeFraction(this.combo),
      magazine: this.ammo.magazine,
      magazineSize: this.ammo.magazineSize,
      reloading: this.ammo.reloading,
      reloadFraction: reloadFraction(this.ammo),
      reserve: this.ammo.reserve,
      eventNameKey: event ? event.nameKey : null,
      eventDescKey: event ? event.descKey : null,
      eventColor: event ? event.overlayColor : null,
      eventRemainingMs: this.activeEvent ? Math.max(0, this.activeEvent.endMs - this.elapsedMs) : 0,
      boss: this.bossController.status(),
      challengeText: challenge.text,
      challengeProgress: challenge.progress,
      multiplierBoostMs: Math.max(0, this.multiplierBoostUntilMs - this.elapsedMs),
      tutorialStep: this.tutorialStep,
      tutorialHits: this.tutorialHits,
      tutorialReloads: this.tutorialReloads,
      empty: isEmpty(this.ammo),
    };
  }

  private emitHud(): void {
    const payload = this.buildHud();
    this.game.events.emit(GAME_EVENT_HUD, payload);
    this.hudDirty = false;
    this.hudAccumMs = 0;
  }

  private updateDebug(dtMs: number): void {
    if (!import.meta.env.DEV) return;
    if (!this.debugEnabled) {
      this.debugText?.setVisible(false);
      return;
    }
    this.debugAccumMs += dtMs;
    if (this.debugAccumMs < 100) return;
    this.debugAccumMs = 0;
    if (!this.debugText) this.createDebugOverlay();
    if (!this.debugText) return;
    const lines = [
      `FPS ${Math.round(this.game.loop.actualFps)} | phase ${this.phase.id} | elapsed ${(this.elapsedMs / 1000).toFixed(1)}s`,
      `Difficulty ${this.difficulty.value.toFixed(2)} (adapt ${this.difficulty.adaptive >= 0 ? '+' : ''}${this.difficulty.adaptive.toFixed(2)}) [${this.difficulty.reason.join(', ')}]`,
      `Targets ${this.activeTargets.length} active | pool ${this.activeTargets.length + this.inactiveTargets.length} | balloons ${this.balloons.length}`,
      `Particles ${this.particles.activeCountValue} | popups ${this.activePopups}/${POPUP_POOL_LIMIT}`,
      `Event ${this.currentEventId ?? 'none'} | boss ${this.bossController.isActive ? 'active' : 'idle'} | combo ${this.combo.count} x${this.currentComboMultiplier().toFixed(2)}`,
      `Ammo ${this.ammo.magazine}/${this.ammo.magazineSize} reserve ${this.ammo.reserve ?? 'inf'} reloading ${this.ammo.reloading}`,
      `Chains ${this.flags.chainsTriggered}/${this.mapConfig.chains.length} | env ${this.flags.envObjectsHit}/${this.flags.envObjectsTotal} | hidden ${this.flags.hiddenFound}/${this.flags.hiddenTotal}`,
    ];
    this.debugText.setText(lines.join('\n'));
  }

  /** Pausiert die Szene über das Pause-Menü der UI. */
  pauseRound(): void {
    if (this.roundOver || this.tutorialComplete) return;
    this.scene.pause();
  }

  resumeRound(): void {
    if (this.scene.isActive()) return;
    this.scene.resume();
  }

  /** Beendet eine laufende Runde sofort (z. B. über „Runde beenden“ im Pause-Menü). */
  endRoundNow(): void {
    if (this.roundOver || this.tutorialComplete) return;
    this.finishRound();
  }

  performReloadKey(): void {
    this.performReload();
  }

  applySettings(settings: Settings): void {
    this.settings = { ...settings };
    this.translate = createTranslator(settings.language);
    if (this.particles) this.particles.configure(settings.quality, settings.particleDensity, settings.reducedMotion);
    if (this.weaponImage) this.weaponImage.setTexture(weaponTextureKey(settings.weaponSkin));
    audio.setVolumes(settings.volumes);
    if (this.reticleGraphics) this.updateReticleGraphic();
    this.hudDirty = true;
    this.emitHud();
  }

  toggleDebug(): boolean {
    if (!import.meta.env.DEV) return false;
    this.debugEnabled = !this.debugEnabled;
    if (this.debugEnabled) this.createDebugOverlay();
    else this.debugText?.setVisible(false);
    return this.debugEnabled;
  }

  restartRound(data: GameSceneData): void {
    this.scene.restart(data);
  }

  private handleShutdown(): void {
    if (this.reloadKeyHandler) {
      this.input.keyboard?.off('keydown', this.reloadKeyHandler);
      this.reloadKeyHandler = null;
    }
    audio.setWeather(false);
    this.popupPool = [];
    this.activePopups = 0;
    this.activeTargets = [];
    this.inactiveTargets = [];
    this.balloons = [];
    this.backgrounds = [];
    this.swarmTracker.clear();
    this.debugText = null;
  }
}
