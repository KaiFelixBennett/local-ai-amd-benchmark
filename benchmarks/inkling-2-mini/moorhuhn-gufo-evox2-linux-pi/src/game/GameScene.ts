/**
 * GameScene — orchestrates one full round.
 *
 * Responsibilities: scenery/environment/weapon rendering, input, spawning,
 * target lifecycle, scoring, combo, events, chains, bosses, particles, HUD.
 * All balancing lives in src/core/config.ts.
 */
import * as Phaser from 'phaser';
import {
  TARGETS, MODES, MAPS, SWARM_UNITS, SWARM_WINDOW_MS,
  BOSS_SPAWN_FRACTIONS, SCORE_RULES, HIT_STOP, SHAKE,
  type EventDef,
} from '../core/config';
import { makeRng, type Rng } from '../core/rng';
import { ComboTracker } from '../core/combo';
import { calcPoints, comboMultiplier as currentComboMultiplier } from '../core/scoring';
import { DifficultyDirector } from '../core/difficulty';
import { pickTargetKind, spawnInterval } from '../core/spawn';
import { reloadDurationMs as pureReloadDurationMs, createAmmo, finishReload } from '../core/ammo';
import { ChallengeTracker, CHALLENGES } from '../core/achievements';
import { Bird, type BirdSpec } from './Bird';
import { ParticlePool } from './particles';
import { ScorePopups } from './systems/Popups';
import { buildScenery, updateScenery, type SceneryHandles } from './Scenery';
import { Environment, type EnvObject } from './Environment';
import { EventScheduler } from './systems/Events';
import { ChainRunner } from './systems/Chains';
import type { ModeId, MapId, TargetKind, RunStats } from '../core/types';
import { emptyRunStats } from '../core/types';
import type { AudioManager } from '../audio/AudioManager';
import { ensureAllBirdTextures } from './textures';

export interface HudApi {
  setScore(n: number): void;
  setBest(n: number | null): void;
  setCombo(combo: number, mult: number, frac: number): void;
  setTimer(msLeft: number | null, totalMs: number | null): void;
  setAmmo(mag: number, size: number, left: number | null, reloading: boolean, frac: number, empty: boolean): void;
  setEvent(nameKey: string | null, frac: number): void;
  setBoss(nameKey: string | null, frac: number, phase: number): void;
  setChallenge(nameKey: string | null, text: string): void;
  setDailyChip(text: string | null): void;
  showBanner(title: string, category?: string): void;
  setEndRoundVisible(b: boolean): void;
  setHint(text: string | null): void;
  showCrosshair(x: number, y: number, visible: boolean): void;
}

export interface GameSceneData {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  tutorial: boolean;
  isDaily: boolean;
  dailySeedStr: number | null;
  ui: {
    crosshairSize: number;
    crosshairColor: string;
    highContrastHits: boolean;
    reducedMotion: boolean;
    reduceFlash: boolean;
    screenShake: number;
    particleDensity: number;
    quality: 'low' | 'medium' | 'high';
    weaponSkin: string;
    crosshairSkin: string;
    hudSkin: string;
    language: 'de' | 'en';
    keys: { reload: string; pause: string; endRound: string };
    [key: string]: unknown;
  };
  previousBest: number | null;
  previousBestCombo: number;
  audio?: import('../audio/AudioManager').AudioManager | null;
  hud?: HudApi | null;
  callbacks?: SceneCallbacks;
}

export interface SceneResult {
  mode: ModeId;
  map: MapId;
  seed: number;
  score: number;
  stats: RunStats;
  accuracy: number;
  perfectRate: number;
  reactionMs: number | null;
  valueMax: number;
  bestCombo: number;
  bestComboMult: number;
  multikills: number;
  chainsFired: number;
  chainStations: number;
  collectiblesFound: number;
  collectiblesTotal: number;
  bossesKilled: number;
  swarmsCompleted: number;
  eventsFired: string[];
  eventBonuses: number;
  challenges: Record<string, { done: boolean; best: number }>;
  endReason: 'time' | 'manual';
  duration: number;
}

export interface SceneCallbacks {
  onResults: (r: SceneResult) => void;
  onEndRound: () => void;
  onPause: () => void;
}

interface BossTrack {
  bird: Bird;
  kind: TargetKind;
  stage: number; // 1-3
  hadMiss: boolean;
}

interface SwarmTracker {
  id: number;
  unitIds: number[];
  hitIds: Set<number>;
  spawnedAt: number;
  done: boolean;
}

const W = 1280;
const H = 720;
const WEAPON_X = 640;
const WEAPON_Y = 745;
const SWARM_FULL_BONUS_POINTS = 150;

export class GameScene extends Phaser.Scene {
  private audio: AudioManager | null = null;
  private callbacks: SceneCallbacks = { onResults: () => undefined, onPause: () => undefined, onEndRound: () => undefined };
  private hud: HudApi | null = null;
  gdata: GameSceneData | null = null;

  private resting = true;
  private state: 'resting' | 'playing' | 'ending' | 'ended' = 'resting';
  private modeConfig: (typeof MODES)[ModeId] = MODES.classic;
  private mapConfig: (typeof MAPS)[MapId] = MAPS.moor;

  private clockMs = 0;
  private rng: Rng = makeRng(1);
  private score = 0;
  private stats: RunStats = emptyRunStats();
  private combo = new ComboTracker(1900);
  private difficulty = new DifficultyDirector(MODES.classic);
  private ammoMag = 6;
  private ammo = 6;
  private ammoReserve: number | null = null;
  private reloading = false;
  private reloadStartMs = 0;
  private reloadDurationMs = 900;
  private dryFlashUntil = 0;

  private targets: Bird[] = [];
  private debugText: Phaser.GameObjects.Text | null = null;
  private fpsSmoothed = 60;
  private lastDebugMs = 0;
  private particles!: ParticlePool;
  private popups!: ScorePopups;
  private scenery: SceneryHandles | null = null;
  private environment: Environment | null = null;
  private eventScheduler: EventScheduler | null = null;
  private chains!: ChainRunner;
  private activeEvent: EventDef | null = null;
  private fogOverlay: Phaser.GameObjects.Image | null = null;
  private tintOverlay: Phaser.GameObjects.Graphics | null = null;
  private lightningOverlay: Phaser.GameObjects.Graphics | null = null;
  private lightningUntil = 0;

  private swarms = new Map<number, SwarmTracker>();
  private swarmSeq = 1;
  private swarmsCompleted = 0;

  private tracker: BossTrack | null = null;
  private bossSpawnIdx = 0;

  private lastSpawnAt = -99999;
  private recentGold = 0;
  private windForce = 0;
  private timeRiftActive = false;
  private endAtMs: number | null = null;

  private pointerX = 640;
  private pointerY = 380;
  private crosshairKick = 0;
  private hitstopUntil = 0;
  private lastKillAt = -99999;
  private killCount = 0;
  private eventsFired: string[] = [];
  private valueMax = 0;
  private reactionSamples: number[] = [];
  private streak = 0;
  private perfectStreak = 0;
  private challenges: Map<string, ChallengeTracker> = new Map();
  private countdownUntil = 0;
  private endReason: 'time' | 'manual' = 'time';
  private timeAndEndRequested = false;
  private resultSent = false;

  private weapon: Phaser.GameObjects.Container | null = null;
  private camDriftX = 0;
  private camDriftY = 0;
  private lastHudMs = 0;
  private lastMusicMs = 0;

  constructor() {
    super({ key: 'GameScene' });
  }

  init(data?: (GameSceneData & Record<string, unknown>) | undefined): void {
    // Phaser always calls init with an object ({} on first boot) — treat
    // empty objects as the resting (menu) state, and require a real modeId.
    const d = data as GameSceneData | undefined | null;
    const valid = d && typeof d === 'object' && Object.keys(d).length > 0 && typeof d.modeId === 'string';
    this.gdata = valid ? d : null;
    this.resting = !this.gdata;
    if (this.gdata) {
      this.modeConfig = MODES[this.gdata.modeId];
      this.mapConfig = MAPS[this.gdata.mapId];
      this.rng = makeRng(this.gdata.seed);
      this.audio = (data as { audio?: AudioManager } | undefined)?.audio ?? null;
      this.callbacks = (data as { callbacks?: SceneCallbacks })?.callbacks ?? this.callbacks;
      this.hud = (data as { hud?: HudApi })?.hud ?? null;
    } else {
      this.modeConfig = MODES.classic;
      this.mapConfig = MAPS.moor;
      this.rng = makeRng((Date.now() & 0xffffffff) >>> 0);
    }
    this.state = this.resting ? 'resting' : 'playing';
    this.clockMs = 0;
  }

  create(): void {
    this.cameras.main.setBackgroundColor('#16281c');
    this.score = 0;
    this.stats = emptyRunStats();
    this.combo = new ComboTracker(this.modeConfig.comboWindowMs, this.modeConfig.comboDrainPerSec);
    this.difficulty = new DifficultyDirector(this.modeConfig);
    const ammoState = createAmmo(this.modeConfig);
    this.ammoMag = ammoState.size;
    this.ammo = ammoState.mag;
    this.ammoReserve = ammoState.reserve;
    this.reloading = false;
    this.dryFlashUntil = 0;
    this.targets = [];
    this.particles = new ParticlePool(this, this.particleCap());
    this.particles.init();
    this.popups = new ScorePopups(this);
    this.environment = new Environment(this, this.mapConfig, this.rng);
    this.chains = new ChainRunner();
    this.challenges = new Map(CHALLENGES.map((c) => [c.id, new ChallengeTracker(c)]));
    this.scenery = buildScenery(this, this.mapConfig, this.rng);
    this.weaponCreate();
    this.overlaysCreate();

    if (this.resting) {
      this.cameras.main.setScroll(0, 0);
      return;
    }

    this.eventScheduler = new EventScheduler(this.rng, {
      firstAtMs: this.modeConfig.id === 'zen' ? 20000 : 11000,
    });
    this.endAtMs = this.modeConfig.timeLimitMs;
    ensureAllBirdTextures(this);
    this.spawnedCount = 0;
    this.streak = 0;
    this.perfectStreak = 0;
    this.valueMax = 0;
    this.reactionSamples = [];
    this.killCount = 0;
    this.lastKillAt = -99999;
    this.eventsFired = [];
    this.timeRiftActive = false;
    this.windForce = 0;
    this.countdownUntil = 1500;
    this.endReason = 'time';
    this.timeAndEndRequested = false;
    this.resultSent = false;
    this.bossSpawnIdx = 0;
    this.tracker = null;
    this.swarms.clear();
    this.swarmsCompleted = 0;
    this.lastSpawnAt = -99999;

    this.setupInput();

    // initial burst
    this.time.delayedCall(420, () => {
      if (this.state === 'playing') {
        this.spawnTarget(this.rng.pick(['flatterer', 'flatterer', 'korkenzieher', 'kurvensegler'] as const));
        this.time.delayedCall(300, () => {
          if (this.state === 'playing') this.spawnTarget(this.rng.pick(['flatterer', 'schnellfeder'] as const));
        });
      }
    });

    this.audio?.startMusic(this.mapConfig.musicMood, 0.26);
    this.audio?.startAmbience(this.mapConfig.musicMood);

    this.showBanner(this.langStart(), 'start');
    this.emitHUD(true);
  }

  private spawnedCount = 0;

  private langStart(): string {
    return this.gdata?.ui.language === 'en' ? 'Let’s go!' : 'Los geht’s!';
  }

  private particleCap(): number {
    const base = this.gdata?.ui?.quality === 'low' ? 120 : this.gdata?.ui?.quality === 'high' ? 330 : 210;
    const density = this.gdata?.ui?.particleDensity ?? 1;
    return Math.round(base * Math.max(0.25, density));
  }

  // ------------------------------------------------------------- weapon
  private weaponCreate(): void {
    const skin = this.getWeaponSkin(this.gdata?.ui?.weaponSkin ?? 'standard');
    this.weapon = this.add.container(WEAPON_X, WEAPON_Y).setDepth(44);
    const body = this.add.graphics();
    body.fillStyle(Phaser.Display.Color.HexStringToColor(skin.body).color, 1);
    body.fillRect(-15, -30, 30, 44);
    body.fillStyle(Phaser.Display.Color.HexStringToColor(skin.accent).color, 1);
    body.fillRect(-6, -74, 12, 44);
    body.fillStyle(Phaser.Display.Color.HexStringToColor('#1a1410').color, 1);
    body.fillRect(-7, -80, 14, 8);
    body.fillStyle(Phaser.Display.Color.HexStringToColor('#f0d9a8').color, 1);
    body.fillCircle(-9, -18, 7);
    body.fillCircle(9, -18, 7);
    this.weapon.add(body);
  }

  private getWeaponSkin(style: string) {
    const list = [
      { id: 'standard', body: '#3b2f2a', accent: '#f6c453' },
      { id: 'moormoss', body: '#3d5240', accent: '#9fdc8b' },
      { id: 'goldschnabel', body: '#6b5b2a', accent: '#ffdf6b' },
      { id: 'nachtlicht', body: '#26203a', accent: '#8ef0d2' },
    ];
    return list.find((s) => s.id === style) ?? list[0]!;
  }

  private overlaysCreate(): void {
    this.tintOverlay = this.add.graphics().setDepth(82).setAlpha(0);
    this.lightningOverlay = this.add.graphics().setDepth(85).setAlpha(0);
    if (!this.textures.exists('fogBig')) {
      const c = document.createElement('canvas');
      c.width = 256; c.height = 256;
      const g = c.getContext('2d')!;
      const grad = g.createRadialGradient(128, 128, 6, 128, 128, 126);
      grad.addColorStop(0, 'rgba(233,220,192,0.9)');
      grad.addColorStop(0.55, 'rgba(233,220,192,0.38)');
      grad.addColorStop(1, 'rgba(233,220,192,0)');
      g.fillStyle = grad; g.fillRect(0, 0, 256, 256);
      this.textures.addCanvas('fogBig', c);
    }
    this.fogOverlay = this.add.image(640, 400, 'fogBig').setDepth(31).setScale(1.9, 1.25).setAlpha(0);
  }

  // ------------------------------------------------------------- input
  private setupInput(): void {
    this.input.on('pointermove', (pointer: Phaser.Input.Pointer) => {
      this.pointerX = pointer.position.x;
      this.pointerY = pointer.position.y;
      this.updateCrosshairDOM();
    });
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (pointer.button === 0) this.onShoot();
      else if (pointer.button === 2) this.startReload();
    });
    this.input.keyboard?.on('keydown', (event: KeyboardEvent) => {
      if (!this.gdata) return;
      const keys = this.gdata.ui.keys;
      if (event.code === keys.reload) this.startReload();
      else if (event.code === keys.pause) this.callbacks.onPause();
      else if (event.code === keys.endRound) this.callbacks.onEndRound();
    });
  }

  private updateCrosshairDOM(): void {
    if (!this.hud || this.resting) return;
    const rect = this.game.canvas.getBoundingClientRect();
    const cssX = rect.left + (this.pointerX / W) * rect.width;
    const cssY = rect.top + (this.pointerY / H) * rect.height;
    this.hud.showCrosshair(cssX, cssY, this.state === 'playing');
  }

  // ================================================================= update
  override update(_time: number, deltaMs: number): void {
    if (deltaMs > 0 && deltaMs < 200) {
      this.fpsSmoothed = this.fpsSmoothed * 0.92 + (1000 / deltaMs) * 0.08;
    }
    if (this.resting) {
      this.updateResting(_time, deltaMs);
      return;
    }
    if (this.state === 'ending' || this.state === 'ended') {
      this.updateParticles(deltaMs);
      this.popups.update(deltaMs);
      return;
    }
    if (this.state !== 'playing') return;

    const dtMs = Math.min(deltaMs, 33.34);

    // frozen mid-hitstop: world freezes, crosshair/camera still alive
    if (this.clockMs < this.hitstopUntil) {
      this.updateParticles(dtMs);
      this.popups.update(dtMs);
      this.updateCameraDrift(dtMs);
      this.updateWeaponAim();
      return;
    }

    this.clockMs += dtMs * (this.timeRiftActive ? 0.55 : 1);

    // end of round
    if (this.endAtMs !== null && this.clockMs >= this.endAtMs && !this.timeAndEndRequested) {
      this.endRound('time');
      return;
    }

    this.updateEvents();

    if (this.clockMs >= this.countdownUntil) {
      this.updateSpawner();
      this.updateBossSpawn();
    }

    this.updateTargets(dtMs);

    this.environment?.update(dtMs, this.clockMs / 1000);
    if (this.scenery) updateScenery(this.scenery, dtMs / 1000, this.clockMs / 1000);

    this.updateWeaponAim();
    this.updateParticles(dtMs);
    this.popups.update(dtMs);
    this.dispatchChains();

    if (this.combo.tick(dtMs / 1000)) this.emitComboHUD();

    this.difficulty.step(dtMs, {
      hits: this.stats.hits,
      shots: this.stats.shots,
      misses: this.stats.misses,
      avgReactionMs: this.reactionSamples.length > 0
        ? this.reactionSamples.reduce((a, b) => a + b, 0) / this.reactionSamples.length
        : null,
      currentCombo: this.combo.combo,
      timeLeftMs: this.endAtMs ? Math.max(0, this.endAtMs - this.clockMs) : null,
      score: this.score,
      previousBest: this.gdata?.previousBest ?? 0,
      mode: this.modeConfig,
    });

    if (this.clockMs - this.lastMusicMs > 260) {
      this.lastMusicMs = this.clockMs;
      const total = this.endAtMs ?? 120_000;
      const elapsed = Math.min(1, this.clockMs / total);
      const comboBoost = Math.min(0.45, this.combo.combo / 70);
      const eventBoost = this.activeEvent ? 0.16 : 0;
      this.audio?.setMusicIntensity(Math.min(0.95, 0.2 + comboBoost + 0.16 * elapsed + eventBoost));
    }

    this.updateBossPhases();

    this.updateDebugOverlay();
    this.updateCameraDrift(dtMs);
    if (this.hud && this.clockMs - this.lastHudMs > 100) {
      this.lastHudMs = this.clockMs;
      this.emitHUD();
    }

    // reload completion
    if (this.reloading && this.clockMs - this.reloadStartMs >= this.reloadDurationMs) {
      const after = finishReload({ mag: this.ammo, size: this.ammoMag, reserve: this.ammoReserve, reloading: true });
      this.reloading = false;
      this.ammo = after.mag;
      this.ammoReserve = after.reserve;
      this.audio?.reloadReady();
    }

    // lightning scheduler for storm event
    if (this.activeEvent?.id === 'storm' && !this.gdata?.ui.reduceFlash && this.clockMs > this.lightningUntil) {
      this.lightningUntil = this.clockMs + 900 + Math.random() * 1000;
      this.flashLightning();
    }
  }

  private updateResting(_time: number, _deltaMs: number): void {
    const t = _time / 1000;
    if (this.scenery) updateScenery(this.scenery, 1 / 60, t);
    this.environment?.update(16, t);
    if (this.cameras?.main) {
      this.cameras.main.setScroll(Math.sin(t * 0.13) * 14, Math.cos(t * 0.1) * 7);
    }
  }

  private ensureDebugOverlay(): void {
    if (!import.meta.env.DEV || this.debugText) return;
    this.debugText = this.add
      .text(12, 12, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '13px',
        color: '#b6ff7e',
        backgroundColor: 'rgba(0,0,0,0.55)',
        padding: { x: 6, y: 4 },
      })
      .setScrollFactor(0)
      .setDepth(99999);
  }

  private updateDebugOverlay(): void {
    if (!import.meta.env.DEV) return;
    this.ensureDebugOverlay();
    if (!this.debugText) return;
    const now = this.clockMs ?? 0;
    if (now - this.lastDebugMs < 250) return;
    this.lastDebugMs = now;
    const birds = this.targets.length;
    const particles = this.particles.activeCount();
    const diff = this.difficulty.value.toFixed(2);
    const combo = this.combo.combo;
    const state = this.state;
    const mm = Math.floor(this.clockMs / 60000).toString().padStart(2, '0');
    const ss = Math.floor((this.clockMs % 60000) / 1000).toString().padStart(2, '0');
    this.debugText.setText(
      `fps ${this.fpsSmoothed.toFixed(1)} | targets ${birds} | particles ${particles} | diff ${diff} | combo ${combo} | ${state} | ${mm}:${ss}`,
    );
  }

  private updateCameraDrift(dtMs: number): void {
    const targetX = ((this.pointerX - 640) / 640) * 20;
    const targetY = ((this.pointerY - 360) / 360) * 11;
    const k = Math.min(1, (dtMs / 1000) * 3.2);
    this.camDriftX += (targetX - this.camDriftX) * k;
    this.camDriftY += (targetY - this.camDriftY) * k;
    this.cameras.main.setScroll(-this.camDriftX, -this.camDriftY);
  }

  private updateWeaponAim(): void {
    if (!this.weapon) return;
    const angle = Math.atan2(this.pointerY - WEAPON_Y, this.pointerX - WEAPON_X);
    const clamped = Phaser.Math.Clamp(angle, -Math.PI + 0.35, -0.35);
    this.weapon.rotation = clamped + Math.PI / 2;
    this.crosshairKick = Math.max(0, this.crosshairKick - 0.12);
  }

  private updateParticles(dtMs: number): void {
    this.particles.update(dtMs / 1000);
  }

  // ================================================================= spawning
  private updateSpawner(): void {
    if (this.targets.length >= 9) return;
    const effective = spawnInterval(this.modeConfig.spawnIntervalMs[0], this.modeConfig.spawnIntervalMs[1], this.difficulty.value)
      / (this.activeEvent?.effects?.spawnBoost ?? 1);
    if (this.clockMs - this.lastSpawnAt < effective) return;
    this.lastSpawnAt = this.clockMs;

    const swarmInFlight = this.swarms.size > 0;
    const kind = pickTargetKind(this.rng, {
      map: this.gdata?.mapId ?? 'moor',
      mode: this.gdata?.modeId ?? 'classic',
      difficulty: this.difficulty.value,
      timeElapsedMs: this.clockMs,
      goldBoost: this.activeEvent?.effects?.goldBoost ?? 1,
      recentGold: this.recentGold,
      exclusiveBoost: true,
    });

    if (kind === 'schwarm' && swarmInFlight) return;
    if (kind === 'panzerpelz' && this.targets.some((t) => t.kind === 'panzerpelz')) return;
    if (kind === 'sturmvogel' && !this.windEventActive()) return;

    if (kind === 'schwarm') {
      this.spawnSwarm();
      return;
    }

    this.spawnTarget(kind);
    if (kind === 'goldschnabel') this.recentGold = 0;
    else this.recentGold++;
  }

  private windEventActive(): boolean {
    return this.activeEvent?.id === 'wind' || this.activeEvent?.id === 'featherstorm' || this.activeEvent?.id === 'rainfront';
  }

  private updateBossSpawn(): void {
    if (this.tracker) return;
    const durationMs = this.endAtMs ?? 0;
    const marks: number[] = durationMs > 0
      ? BOSS_SPAWN_FRACTIONS.map((f) => Math.round(durationMs * f))
      : [40_000, 95_000, 160_000];
    if (this.bossSpawnIdx >= marks.length) return;
    if (this.clockMs < marks[this.bossSpawnIdx]!) return;
    this.bossSpawnIdx++;
    const kinds: TargetKind[] = ['boss_panzer', 'boss_akrobatik', 'boss_nacht'];
    const kind = kinds[(this.bossSpawnIdx - 1) % kinds.length]!;
    this.spawnBoss(kind);
  }

  private spawnBoss(kind: TargetKind): void {
    if (this.tracker) return;
    const spec = this.makeSpec(kind);
    spec.createdAt = this.clockMs;
    this.spawnedCount++;
    const bird = new Bird(this, spec);
    this.targets.push(bird);
    this.tracker = { bird, kind, stage: 1, hadMiss: false };
    this.audio?.bossSpawn();
    this.showBanner(TARGETS[kind].nameKey, 'boss');
    this.cameras.main.shake(420, 0.006 * (this.gdata?.ui.screenShake ?? 1));
  }

  private spawnTarget(kind: TargetKind): void {
    const spec = this.makeSpec(kind);
    spec.createdAt = this.clockMs;
    this.spawnedCount++;
    const bird = new Bird(this, spec);
    this.targets.push(bird);
  }

  private spawnSwarm(): void {
    const swarmId = this.swarmSeq++;
    const anchorLeft = this.rng.pick([true, false] as const)!;
    const y = this.rng.range(150, 470);
    const exitX = anchorLeft ? 1440 : -160;
    const exitY = this.rng.range(140, 500);
    const baseX = anchorLeft ? -140 : 1440;

    const tracker: SwarmTracker = { id: swarmId, unitIds: [], hitIds: new Set(), spawnedAt: this.clockMs, done: false };
    for (let i = 0; i < SWARM_UNITS; i++) {
      const jitter = (i - SWARM_UNITS / 2) * 22 + this.rng.range(-10, 10);
      const spec: BirdSpec = {
        kind: 'schwarm',
        id: this.spawnedCount * 100 + i,
        x: baseX + (anchorLeft ? jitter * 0.4 : -jitter * 0.4),
        y: y + this.rng.range(-44, 44) + jitter,
        heading: 0,
        speed: this.rng.range(260, 360),
        depth: 2,
        ttlMs: 0,
        armor: 1,
        swarmId,
        swarmIndex: i,
        parametric: { exitX, exitY: exitY + this.rng.range(-60, 60), cycles: 1, amplitude: this.rng.range(22, 42) },
        createdAt: this.clockMs,
      };
      spec.ttlMs = this.travelTimeMs(spec);
      const bird = new Bird(this, spec);
      this.targets.push(bird);
      tracker.unitIds.push(spec.id);
      this.spawnedCount++;
    }
    this.swarms.set(swarmId, tracker);
  }

  private travelTimeMs(spec: BirdSpec): number {
    const dx = spec.parametric ? spec.parametric.exitX - spec.x : 0;
    const dy = spec.parametric ? spec.parametric.exitY - spec.y : 0;
    const dist = Math.hypot(dx, dy);
    const speed = spec.speed * this.modeConfig.baseSpeedFactor;
    return Math.max(3600, (dist / speed) * 1000 * 1.1);
  }

  private makeSpec(kind: TargetKind): BirdSpec {
    const cfg = TARGETS[kind];
    const side = this.rng.pick(['left', 'right', 'top'] as const);
    const difficultyFactor = 1 + (this.difficulty.value - 1) * 0.3;
    const speed = this.rng.range(cfg.speed[0], cfg.speed[1]) * this.modeConfig.baseSpeedFactor * difficultyFactor;
    const depth = this.pickDepth(kind);

    const exitY = this.rng.range(120, 520);
    let x = -140;
    let y = this.rng.range(140, 520);
    let exit = { x: 1440, y: exitY };
    let cycles = this.cyclesFor(kind);
    let amplitude = this.amplitudeFor(kind);

    if (side === 'right') {
      x = 1440;
      y = this.rng.range(140, 520);
      exit = { x: -160, y: exitY };
    } else if (side === 'top') {
      x = this.rng.range(200, 1080);
      y = -140;
      exit = { x: x + this.rng.range(-200, 200), y: 880 };
      cycles = 1;
      amplitude = 30;
    }

    const spec: BirdSpec = {
      kind,
      id: this.spawnedCount + 1,
      x, y,
      heading: Math.atan2(exit.y - y, exit.x - x),
      speed,
      depth,
      ttlMs: 0,
      armor: cfg.armor,
      parametric: { exitX: exit.x, exitY: exit.y, cycles, amplitude },
    };
    spec.ttlMs = this.travelTimeMs(spec);
    return spec;
  }

  private cyclesFor(kind: TargetKind): number {
    if (kind === 'korkenzieher') return this.rng.int(4, 6);
    if (kind === 'kurvensegler') return this.rng.int(3, 5);
    if (kind === 'boss_nacht') return this.rng.int(3, 4);
    if (kind === 'flatterer') return this.rng.int(1, 2);
    return this.rng.int(1, 3);
  }

  private amplitudeFor(kind: TargetKind): number {
    switch (kind) {
      case 'flatterer': return 46;
      case 'schnellfeder': return 60;
      case 'korkenzieher': return 108;
      case 'panzerpelz': return 32;
      case 'goldschnabel': return 40;
      case 'nebelfluesterer': return 54;
      case 'taeuuscher': return 48;
      case 'schwarm': return 40;
      case 'kurvensegler': return 84;
      case 'sturmvogel': return 92;
      case 'boss_panzer': return 170;
      case 'boss_akrobatik': return 0;
      case 'boss_nacht': return 120;
      default: return 50;
    }
  }

  private pickDepth(kind: TargetKind): 1 | 2 | 3 {
    const r = this.rng.next();
    if (kind === 'panzerpelz' || kind === 'boss_panzer') return this.rng.next() < 0.5 ? 1 : 2;
    if (kind === 'boss_akrobatik' || kind === 'boss_nacht' || kind === 'schwarm') return 2;
    if (r < 0.28) return 1;
    if (r < 0.78) return 2;
    return 3;
  }

  // ================================================================= targets
  private updateTargets(dtMs: number): void {
    for (let i = this.targets.length - 1; i >= 0; i--) {
      const t = this.targets[i]!;
      if (t.isDead || !t.update(dtMs * (this.timeRiftActive ? 0.55 : 1), this.windForceFor(t))) {
        if (this.tracker && this.tracker.bird === t) this.tracker = null;
        t.container.destroy(true);
        this.targets.splice(i, 1);
      }
    }
    // swarm check
    for (const [, swarm] of this.swarms) {
      if (swarm.done) continue;
      const alive = swarm.unitIds.filter((uid) => this.targets.some((t) => t.spec.id === uid));
      if (alive.length === 0) {
        swarm.done = true;
        const withinWindow = this.clockMs - swarm.spawnedAt <= SWARM_WINDOW_MS;
        if (swarm.hitIds.size === swarm.unitIds.length && withinWindow) this.completeSwarm(swarm);
      }
    }
    for (const [swarmId, swarm] of this.swarms) {
      if (swarm.done && this.clockMs - swarm.spawnedAt > 5000) this.swarms.delete(swarmId);
    }
  }

  private windForceFor(t: Bird): number {
    const mult = t.kind === 'sturmvogel' ? 2.6 : 1;
    return this.windForce * mult;
  }

  // ================================================================= events
  private updateEvents(): void {
    if (!this.eventScheduler) return;
    const res = this.eventScheduler.tick(this.clockMs);
    if (res.started) {
      this.activeEvent = res.started;
      this.eventsFired.push(res.started.id);
      this.timeRiftActive = res.started.effects?.timeScale !== undefined;
      this.showBanner(res.started.nameKey, 'event');
      this.audio?.eventAlarm();
      this.applyEventTint(res.started);
      if (res.started.id === 'frogConcert') this.audio?.frogs();
      if (res.started.id === 'fireflyNight') this.spawnFireflyBurst();
      if (res.started.id === 'balloon') this.spawnBalloonBurst();
      if (res.started.id === 'rainfront') this.spawnRain(10);
    }
    if (res.ended) {
      this.activeEvent = null;
      this.timeRiftActive = false;
      this.clearTint();
      this.hud?.setEvent(null, 0);
      this.audio?.eventLand();
    }
    this.applyActiveEventFx();
  }

  private applyEventTint(def: EventDef): void {
    const tint = def.effects?.tint;
    if (!this.tintOverlay || !tint) return;
    this.tintOverlay.clear();
    this.tintOverlay.fillStyle(Phaser.Display.Color.HexStringToColor(tint).color, 0.16);
    this.tintOverlay.fillRect(0, 0, W, H);
    this.tintOverlay.setAlpha(1);
  }

  private clearTint(): void {
    this.tintOverlay?.clear();
    this.tintOverlay?.setAlpha(0);
    this.timeRiftActive = false;
  }

  private applyActiveEventFx(): void {
    const targetFog = this.activeEvent?.effects?.fog ?? 0;
    if (this.fogOverlay) {
      const next = Phaser.Math.Linear(this.fogOverlay.alpha, targetFog * 0.45, 0.04);
      this.fogOverlay.setAlpha(next);
      if (next > 0.05) this.fogOverlay.x += Math.sin(this.clockMs * 0.00035) * 0.4;
    }
    const base = this.mapConfig.baseWind;
    const ev = this.activeEvent?.effects?.wind ?? 0;
    this.windForce = base + ev;
    if (this.hud && this.activeEvent) {
      this.hud.setEvent(this.activeEvent.nameKey, this.eventScheduler?.activeFraction(this.clockMs) ?? 0);
    }
    if (this.activeEvent?.id === 'rainfront' && !this.gdata?.ui.reduceFlash) {
      if (this.clockMs % 140 < 50) this.spawnRain(2);
    }
    if (this.activeEvent?.id === 'fireflyNight' && this.clockMs % 900 < 70) this.spawnFireflyBurst();
  }

  private spawnFireflyBurst(): void {
    for (let i = 0; i < 10; i++) {
      this.particles.drift('firefly', this.rng.range(60, 1220), this.rng.range(240, 600), '#eaffb0', 3600, 28);
    }
  }

  private spawnBalloonBurst(): void {
    this.particles.burst('goldshimmer', this.rng.range(200, 1080), this.rng.range(150, 400), { count: 6, speed: 80, lifespan: 1000, scale: 1.2 });
  }

  private spawnRain(count = 8): void {
    for (let i = 0; i < count; i++) {
      this.particles.burst('rain', this.rng.range(-60, W + 60), this.rng.range(-120, 420), {
        count: 1, speed: 560, spread: 0.14, direction: Math.PI / 2, lifespan: 480, scale: 1.15, gravity: 0,
      });
    }
  }

  private flashLightning(): void {
    if (!this.lightningOverlay) return;
    this.lightningOverlay.clear();
    this.lightningOverlay.fillStyle(0xffffff, 0.5);
    this.lightningOverlay.fillRect(0, 0, W, H);
    this.lightningOverlay.setAlpha(1);
    this.time.delayedCall(70, () => {
      this.lightningOverlay?.clear();
      this.lightningOverlay?.setAlpha(0);
    });
    this.cameras.main.shake(150, 0.004);
  }

  private triggerEventById(eventId: string): void {
    const def = this.eventScheduler?.allEvents().find((e) => e.id === eventId) ?? null;
    if (!def) return;
    // chain-triggered event: replaces/overrides the current event
    this.activeEvent = def;
    this.timeRiftActive = def.effects?.timeScale !== undefined;
    this.showBanner(def.nameKey, 'event');
    this.audio?.eventAlarm();
    this.applyEventTint(def);
    this.eventsFired.push(def.id);
    this.time.delayedCall(def.durationMs, () => {
      if (this.activeEvent === def) {
        this.activeEvent = null;
        this.timeRiftActive = false;
        this.clearTint();
        this.hud?.setEvent(null, 0);
        this.audio?.eventLand();
      }
    });
  }

  // ================================================================= chains
  private dispatchChains(): void {
    const steps = this.chains.tick(this.clockMs);
    for (const s of steps) {
      switch (s.action) {
        case 'spawn':
          if (typeof s.payload === 'string') this.spawnTarget(s.payload as TargetKind);
          break;
        case 'points':
          if (typeof s.payload === 'number') this.addScore(s.payload, 640, 210, 'chain');
          break;
        case 'event':
          if (typeof s.payload === 'string') this.triggerEventById(s.payload);
          break;
        case 'shake':
          this.cameras.main.shake(230, 0.004);
          break;
        case 'sound':
          if (typeof s.payload === 'string') {
            this.audio?.environmentPop(s.payload);
            this.audio?.chainPing(Math.max(0, (s.station ?? 1) - 1));
          }
          break;
        case 'chain_start':
          if (typeof s.payload === 'string') this.startChain(s.payload);
          break;
        case 'timeScale':
          break;
      }
    }
  }

  private startChain(chainId: string): void {
    const res = this.chains.start(chainId, this.clockMs);
    if (!res) return;
    this.stats.chainsFired++;
    this.stats.chainStations += res.stations;
    this.audio?.chainPing(0);
    this.showBanner(chainId, 'chain');
    this.challenges.get('ch_chain_5')?.update({ type: 'chainStation', total: res.stations });
  }

  // ================================================================= shooting
  private onShoot(): void {
    if (this.state !== 'playing') return;
    if (this.clockMs < this.countdownUntil) return;
    if (this.reloading) return;

    if (this.ammo <= 0) {
      if (this.modeConfig.autoReload) {
        this.startReload();
      } else {
        this.audio?.dryFire();
        this.dryFlashUntil = this.clockMs + 400;
        this.hud?.setHint(this.langNoAuto());
        this.time.delayedCall(700, () => this.hud?.setHint(null));
      }
      return;
    }

    this.stats.shots++;
    this.ammo--;
    this.audio?.shoot(this.rng.int(0, 2));
    this.recoilAndFlash();

    const hits = this.getTargetHits();
    if (hits.length > 0) {
      this.onTargetHit(hits[0]!.bird, hits[0]!.d, hits[0]!.perfect);
      return;
    }

    const envHit = this.environment?.hitTest(this.pointerX, this.pointerY) ?? null;
    if (envHit) {
      this.onEnvHit(envHit);
      return;
    }

    this.onMiss();
  }

  private getTargetHits(): { bird: Bird; d: number; perfect: boolean }[] {
    const results: { bird: Bird; d: number; perfect: boolean }[] = [];
    const sorted = [...this.targets].sort((a, b) => b.depth - a.depth);
    for (const bird of sorted) {
      const hit = bird.hitTest(this.pointerX, this.pointerY);
      if (hit) results.push({ bird, d: hit.d, perfect: hit.perfect });
    }
    return results;
  }

  private onTargetHit(bird: Bird, d: number, perfect: boolean): void {
    const now = this.clockMs;
    const cfg = TARGETS[bird.kind];
    const isBoss = bird.kind.startsWith('boss_');

    if (bird.spec.createdAt !== undefined && bird.spec.createdAt > 0) {
      this.reactionSamples.push(now - bird.spec.createdAt);
    }

    this.stats.hits++;
    this.stats.targetsHit[bird.kind] = (this.stats.targetsHit[bird.kind] ?? 0) + 1;
    if (perfect) this.stats.perfectHits++;

    this.streak++;
    if (perfect) this.perfectStreak++;
    else this.perfectStreak = 0;

    this.challenges.get('ch_streak_20')?.update({ type: 'hit', streak: this.streak });
    const perfectChallenge = this.challenges.get('ch_perfect_5');
    if (perfect) perfectChallenge?.update({ type: 'perfect', streak: this.perfectStreak });
    else perfectChallenge?.update({ type: 'hit', streak: 0 });

    const comboResult = this.combo.addHit(perfect);

    const killed = bird.takeDamage();

    // scoring
    const distFromCenter = Math.hypot(bird.x - 640, bird.y - 360);
    const longshot = distFromCenter > SCORE_RULES.longshotMinDist;
    const trickshot = this.activeEvent?.id === 'timeRift';
    const multikill = this.killCount > 0 && now - this.lastKillAt < SCORE_RULES.noiseWindowMs;
    const perfectStreakBonus = this.combo.perfectStreak >= 2;
    const precision = Math.min(1, d / Math.max(1, bird.radius));

    const scoring = calcPoints({
      basePoints: cfg.basePoints,
      speed: bird.spec.speed,
      size: cfg.size,
      depth: bird.depth,
      precision,
      comboMultiplier: comboResult.multiplier,
      eventMultiplier: this.activeEvent?.effects?.scoreMult ?? 1,
      perfect,
      longshot,
      trickshot,
      multikill,
      warmsCompleted: false,
      perfectStreak: perfectStreakBonus,
    });

    const total = scoring.total;
    this.score += total;
    this.valueMax = Math.max(this.valueMax, total);
    if (this.activeEvent) this.stats.eventBonuses++;
    if (multikill) this.stats.multikills++;

    if (bird.kind === 'goldschnabel') {
      this.stats.goldHits++;
      if (this.activeEvent?.id === 'storm') {
        this.stats.stormGoldHits++;
        this.challenges.get('ch_gold_storm')?.update({ type: 'stormGoldHit' });
      }
      this.audio?.rareHit();
    }

    if (bird.kind === 'schwarm' && bird.spec.swarmId !== undefined) {
      this.stats.warmsHits++;
      const swarm = this.swarms.get(bird.spec.swarmId);
      if (swarm) swarm.hitIds.add(bird.spec.id);
    }

    // popups
    const label = total >= 1000 ? 'big' : total >= 400 ? 'med' : 'small';
    const isGold = bird.kind === 'goldschnabel';
    this.popups.show(bird.x, bird.y - bird.radius, `+${total}`, {
      sub: scoring.parts.length > 1 ? scoring.parts.map((p) => p.label).join(' · ') : undefined,
      size: label === 'big' ? 34 : label === 'med' ? 26 : 20,
      color: perfect ? '#ffd54a' : isGold ? '#ffe27a' : '#ffffff',
    });

    this.spawnHitParticles(bird, perfect);

    if (isBoss) this.audio?.bossHit();
    else this.audio?.hit(perfect);

    if (!this.gdata?.ui.reducedMotion) {
      const hs = perfect ? HIT_STOP.perfectMs : isBoss ? HIT_STOP.bossMs : HIT_STOP.ms;
      this.hitstopUntil = this.clockMs + hs;
    }

    if (comboResult.milestone) {
      this.audio?.comboMilestone(comboResult.tier);
      this.showBanner(`COMBO ×${comboResult.multiplier.toFixed(1)}`, 'combo');
    }

    if (killed) this.onTargetKilled(bird, total);
    else this.onTargetDamaged(bird);
  }

  private onTargetDamaged(bird: Bird): void {
    const breakPoints = TARGETS[bird.kind].armorBreakPoints;
    if (breakPoints > 0) {
      this.score += breakPoints;
      this.popups.show(bird.x, bird.y - 30, `+${breakPoints}`, { size: 16, color: '#cbb8a0' });
    }
    this.particles.burst('spark', bird.x, bird.y, { count: 9, speed: 190, lifespan: 360, color: '#ffcf7d' });
  }

  private onTargetKilled(bird: Bird, _total: number): void {
    this.stats.kills++;
    this.killCount++;
    this.lastKillAt = this.clockMs;

    const isBoss = bird.kind.startsWith('boss_');
    if (isBoss) {
      this.stats.bossesKilled++;
      this.audio?.bossDefeated();
      this.cameras.main.shake(520, 0.011 * (this.gdata?.ui.screenShake ?? 1));
      this.showBanner(TARGETS[bird.kind].nameKey, 'bossDefeated');
      this.particles.burst('goldshimmer', bird.x, bird.y, { count: 24, speed: 280, lifespan: 1200, scale: 1.7 });
      this.challenges.get('ch_boss_no_miss')?.update({ type: 'bossKilled', bossHadMiss: this.tracker?.hadMiss ?? false });
      this.tracker = null;
      this.hud?.setBoss(null, 0, 0);
    }

    this.particles.burst('feather', bird.x, bird.y, { count: isBoss ? 26 : 10, speed: 210, lifespan: 1000, scale: isBoss ? 1.6 : 0.9, spin: 5 });
    this.particles.burst('smoke', bird.x, bird.y, { count: 6, speed: 60, lifespan: 800, scale: 1.1 });

    const img = bird.image;
    const sound = bird.kind === 'goldschnabel' ? 'rare' : 'norm';
    void sound;
    this.tweens.add({
      targets: img,
      angle: 80 + Math.random() * 140,
      scale: img.scale * 0.4,
      alpha: 0,
      duration: 340,
      ease: 'Cubic.Out',
      onComplete: () => { try { bird.container.destroy(true); } catch { /* */ } },
    });

    this.targets = this.targets.filter((t) => t !== bird);
  }

  private spawnHitParticles(bird: Bird, perfect: boolean): void {
    this.particles.burst('spark', bird.x, bird.y, { count: perfect ? 13 : 6, speed: perfect ? 250 : 160, lifespan: 420, color: perfect ? '#ffd54a' : '#ffffff' });
    if (perfect) this.particles.burst('star', bird.x, bird.y, { count: 3, speed: 90, lifespan: 420, scale: 1.3 });
  }

  private completeSwarm(swarm: SwarmTracker): void {
    this.swarmsCompleted++;
    this.stats.warmsCompleted++;
    this.stats.warmsHits = swarm.hitIds.size;
    this.score += SWARM_FULL_BONUS_POINTS;
    this.popups.show(640, 180, `SWARM +${SWARM_FULL_BONUS_POINTS}`, { color: '#ffe27a', size: 30 });
    this.showBanner('SWARM BONUS', 'swarm');
    this.audio?.rareHit();
    this.challenges.get('ch_swarm_3')?.update({ type: 'swarmCompleted' });
    this.swarms.delete(swarm.id);
  }

  private onEnvHit(obj: EnvObject): void {
    const now = this.clockMs;
    this.stats.hits++;
    this.streak++;
    this.challenges.get('ch_streak_20')?.update({ type: 'hit', streak: this.streak });
    this.challenges.get('ch_perfect_5')?.update({ type: 'miss', streak: 0 });

    const fresh = !obj.foundOnce && now >= obj.cooldownUntil;
    obj.foundOnce = true;
    obj.cooldownUntil = now + obj.cooldownMs;

    this.stats.collectiblesFound++;
    const points = fresh ? obj.points : Math.floor(obj.points / 2);
    this.score += points;
    this.valueMax = Math.max(this.valueMax, points);
    this.popups.show(obj.x, obj.y - 34, `+${points}`, { sub: fresh ? 'collect' : undefined, size: 21, color: '#8ef0d2' });

    this.audio?.environmentPop(obj.kind);
    this.particles.burst('spark', obj.x, obj.y, { count: 9, speed: 160, lifespan: 520, color: '#8ef0d2' });

    this.tweens.add({
      targets: obj.container,
      scale: obj.container.scale * 1.18,
      duration: 110,
      yoyo: true,
      repeat: 1,
      ease: 'Cubic.Out',
    });

    if (fresh && obj.chainId) this.startChain(obj.chainId);
    this.challenges.get('ch_collect_8')?.update({ type: 'collect', total: this.stats.collectiblesFound });
  }

  private onMiss(): void {
    this.stats.misses++;
    this.streak = 0;
    this.perfectStreak = 0;
    this.combo.miss();
    this.audio?.miss();
    this.popups.show(this.pointerX, this.pointerY - 16, this.langMiss(), { size: 15, color: '#b3afa0', lifespan: 520 });
    this.emitComboHUD();
    this.challenges.get('ch_streak_20')?.update({ type: 'miss', streak: 0 });
    this.challenges.get('ch_perfect_5')?.update({ type: 'miss', streak: 0 });

    for (const t of this.targets) {
      const dist = Math.hypot(t.x - this.pointerX, t.y - this.pointerY);
      if (dist < 420) t.scare();
    }

    if (this.tracker) this.tracker.hadMiss = true;
  }

  private recoilAndFlash(): void {
    this.crosshairKick = 1;
    if (!this.gdata?.ui.reducedMotion) {
      const intensity = SHAKE.shoot * (this.gdata?.ui.screenShake ?? 1) * 1.4;
      this.cameras.main.shake(70, intensity);
    }
    const muzzleX = WEAPON_X + Math.cos(this.muzzleAngle()) * 72;
    const muzzleY = WEAPON_Y + Math.sin(this.muzzleAngle()) * 72;
    this.particles.burst('light', muzzleX, muzzleY, { count: 6, speed: 210, spread: 1.2, direction: this.muzzleAngle(), lifespan: 160, scale: 1.5 });
    this.particles.burst('smoke', muzzleX, muzzleY, { count: 2, speed: 46, lifespan: 480, scale: 0.9 });
  }

  private muzzleAngle(): number {
    const a = Math.atan2(this.pointerY - WEAPON_Y, this.pointerX - WEAPON_X);
    return Phaser.Math.Clamp(a, -Math.PI + 0.35, -0.35);
  }

  private startReload(): void {
    if (this.state !== 'playing' || this.reloading) return;
    if (this.ammo >= this.ammoMag) return;
    if (this.ammoReserve !== null && this.ammoReserve <= 0) {
      this.audio?.dryFire();
      this.hud?.setHint(this.langNoAuto());
      this.time.delayedCall(700, () => this.hud?.setHint(null));
      return;
    }
    this.reloading = true;
    this.reloadStartMs = this.clockMs;
    this.reloadDurationMs = pureReloadDurationMs(this.modeConfig);
    this.audio?.reloadStart();
  }

  // ================================================================= scoring
  private addScore(amount: number, x: number, y: number, _kind: 'chain'): void {
    this.score += amount;
    this.popups.show(x, y, `+${amount}`, { size: 21, color: '#8ef0d2' });
  }

  private emitComboHUD(): void {
    if (!this.hud) return;
    const mult = currentComboMultiplier(this.combo.combo);
    this.hud.setCombo(this.combo.combo, mult, Math.max(0, this.combo.windowLeft / this.modeConfig.comboWindowMs));
  }

  private emitHUD(_force = false): void {
    if (!this.hud) return;
    this.hud.setScore(this.score);
    this.hud.setBest(this.gdata?.previousBest ?? null);
    if (this.gdata) this.hud.setDailyChip(this.gdata.isDaily ? `Daily · ${this.gdata.dailySeedStr}` : null);
    this.emitComboHUD();
    const totalMs = this.endAtMs;
    this.hud.setTimer(totalMs ? Math.max(0, totalMs - this.clockMs) : null, totalMs);
    const left = this.ammoReserve;
    this.hud.setAmmo(this.ammo, this.ammoMag, left, this.reloading, this.reloadFrac(), this.ammo <= 0);
    this.hud.setBoss(this.tracker ? TARGETS[this.tracker.kind].nameKey : null, this.tracker ? this.tracker.bird.hp / this.tracker.bird.maxHp : 0, this.tracker?.stage ?? 0);
    this.hud.setEvent(this.activeEvent ? this.activeEvent.nameKey : null, this.activeEvent ? (this.eventScheduler?.activeFraction(this.clockMs) ?? 0) : 0);
    this.hud.setChallenge(this.challengeName(), this.challengeValue());
    this.hud.setEndRoundVisible(true);
  }

  private showBanner(title: string, category: string = 'event'): void {
    this.hud?.showBanner(title, category);
  }

  private reloadFrac(): number {
    if (!this.reloading) return 1;
    return Math.min(1, Math.max(0, (this.clockMs - this.reloadStartMs) / this.reloadDurationMs));
  }

  private challengeName(): string | null {
    for (const [, tracker] of this.challenges) {
      if (!tracker.done) return tracker.def.nameKey;
    }
    return null;
  }

  private challengeValue(): string {
    for (const [, tracker] of this.challenges) {
      if (!tracker.done) return `${Math.min(tracker.best, tracker.def.target)} / ${tracker.def.target}`;
    }
    return '';
  }

  private langMiss(): string {
    return this.gdata?.ui.language === 'en' ? 'MISS' : 'Daneben!';
  }

  private langNoAuto(): string {
    return this.gdata?.ui.language === 'en' ? 'No auto-reload — press R' : 'Kein Auto-Nachladen — drücke R';
  }

  // ================================================================= bosses
  private updateBossPhases(): void {
    if (!this.tracker) return;
    const bird = this.tracker.bird;
    const hpFrac = bird.hp / this.tracker.bird.maxHp;
    const stage = hpFrac > 0.66 ? 1 : hpFrac > 0.33 ? 2 : 3;
    if (stage !== this.tracker.stage) {
      this.tracker.stage = stage;
      this.showBanner(`Phase ${stage}`, 'boss');
      this.audio?.bossHit();
      this.cameras.main.shake(380, 0.007);
      this.particles.burst('spark', bird.x, bird.y, { count: 14, speed: 210, lifespan: 520 });
    }
    // nacht-boss illusions
    if (bird.kind === 'boss_nacht' && bird.wantsIllusion(16.7)) {
      this.spawnIllusion(bird);
    }
  }

  private spawnIllusion(bird: Bird): void {
    const ghost = this.add.image(bird.x + this.rng.range(-90, 90), bird.y + this.rng.range(-50, 50), `bird_boss_nacht_0_0`)
      .setDepth(38).setAlpha(0.32);
    const ghostScale = Math.max(0.3, bird.image.scale * 0.75);
    ghost.setScale(ghostScale);
    this.tweens.add({
      targets: ghost,
      scale: ghostScale * 1.18,
      alpha: 0,
      duration: 1400,
      ease: 'Sine.In',
      onComplete: () => ghost.destroy(),
    });
  }

  // ================================================================= ending
  public endRoundManual(): void {
    if (this.state !== 'playing') return;
    this.endRound('manual');
  }

  private endRound(reason: 'time' | 'manual'): void {
    if (this.state !== 'playing') return;
    this.state = 'ending';
    this.endReason = reason;
    this.timeAndEndRequested = true;
    this.audio?.roundEnd();
    this.emitHUD(true);
    this.time.delayedCall(900, () => this.finishRound(reason));
  }

  private finishRound(_reason: 'time' | 'manual'): void {
    if (this.resultSent) return;
    this.resultSent = true;
    this.state = 'ended';

    // final challenge: accuracy
    const accuracy = this.stats.shots > 0 ? Math.round((this.stats.hits / this.stats.shots) * 100) : 0;
    this.challenges.get('ch_accuracy_80')?.update({ type: 'endRun', accuracy });

    const perfectRate = this.stats.hits > 0 ? Math.round((this.stats.perfectHits / this.stats.hits) * 100) : 0;
    const reaction = this.reactionSamples.length
      ? Math.round(this.reactionSamples.reduce((a, b) => a + b, 0) / this.reactionSamples.length)
      : null;

    this.stats.bestCombo = this.combo.best;
    this.stats.bestComboMult = this.combo.bestMultiplier;
    this.stats.maxPerfectStreak = this.combo.maxPerfectStreak;

    this.audio?.stopMusic();
    this.audio?.stopAmbience();
    this.hud?.showCrosshair(0, 0, false);

    const payload: SceneResult = {
      mode: this.gdata?.modeId ?? 'classic',
      map: this.gdata?.mapId ?? 'moor',
      seed: this.gdata?.seed ?? 1,
      score: this.score,
      stats: { ...this.stats, endAt: Date.now() },
      accuracy,
      perfectRate,
      reactionMs: reaction,
      valueMax: this.valueMax,
      bestCombo: this.combo.best,
      bestComboMult: this.combo.bestMultiplier,
      multikills: this.stats.multikills,
      chainsFired: this.stats.chainsFired,
      chainStations: this.stats.chainStations,
      collectiblesFound: this.stats.collectiblesFound,
      collectiblesTotal: this.environment?.objects.length ?? 0,
      bossesKilled: this.stats.bossesKilled,
      swarmsCompleted: this.swarmsCompleted,
      eventsFired: [...this.eventsFired],
      eventBonuses: this.stats.eventBonuses,
      challenges: Object.fromEntries([...this.challenges.entries()].map(([id, t]) => [id, { done: t.done, best: t.best }])),
      endReason: this.endReason,
      duration: this.clockMs,
    };
    this.callbacks.onResults(payload);
  }

  // ---------- public pause/quit/early-end API
  pause(): void { this.scene.pause(); }
  resume(): void { this.scene.resume(); }
  quitToMenu(): void { this.scene.stop(); }
  requestEndRound(): void {
    if (this.state !== 'playing') return;
    this.endRound('manual');
  }

  // ================================================================= lifecycle
  shutdown(): void {
    try { this.environment?.destroy(); } catch { /* */ }
    try { this.particles?.destroy(); } catch { /* */ }
    try { this.popups?.destroy(); } catch { /* */ }
    try { this.chains?.destroy(); } catch { /* */ }
  }
}

const _unused: EventDef | null = null;
void _unused;
