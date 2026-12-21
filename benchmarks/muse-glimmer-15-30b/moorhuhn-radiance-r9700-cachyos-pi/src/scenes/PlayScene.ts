import Phaser from 'phaser';
import { audio } from '../audio';
import { MODES, MAPS, getTargetDef, getBossDef } from '../config';
import { loadSave, saveSave, unlockMap } from '../save';
import { gameState } from '../game-state';
import { t } from '../i18n';
import {
  createRng,
  randomInt,
  randomRange,
  chance,
  getDailySeed,
  todayKey,
} from '../rng';
import {
  calculateHitScore,
  isPerfectHit,
  comboMultiplier,
  getRank,
  xpForRound,
  feathersForScore,
  COMBO_WINDOW_MS,
} from '../scoring';
import { computeDifficultyFactor } from '../difficulty';
import { Weapon } from '../weapon';
import { generateBackground } from '../textures';
import { computeFlightPosition, type FlightParams, type Edge } from '../flight';
import { phaseFromElapsed, type PhaseId } from '../spawn';
import { checkAchievements } from '../achievements';
import type {
  MapId,
  ModeId,
  SaveData,
  TargetType,
  BossId,
  RoundStats,
} from '../types';

interface ActiveTarget {
  id: number;
  type: TargetType;
  isBoss: boolean;
  bossId: BossId | null;
  sprite: Phaser.GameObjects.Image;
  flight: FlightParams;
  startTime: number;
  hp: number;
  maxHp: number;
  scale: number;
  startScale: number;
  endScale: number;
  hitRadius: number;
  speedFactor: number;
  depth: number;
  isSwarmMember: boolean;
  swarmId: number | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  lastFlap: number;
  wingUp: boolean;
  behindForeground: boolean;
  spawnTime: number;
  hasFlee: boolean;
  dead: boolean;
  isIllusion: boolean;
}

interface EnvObject {
  kind: string;
  x: number;
  y: number;
  radius: number;
  image: Phaser.GameObjects.Image | null;
  hitCount: number;
}

export class PlayScene extends Phaser.Scene {
  private save: SaveData;
  private modeId: ModeId = 'classic';
  private mapId: MapId = 'nebelmoor';
  private seed = 1;
  private rng: () => number = Math.random;

  private weapon = new Weapon();
  private gameActive = false;
  private paused = false;
  private ending = false;
  private elapsedMs = 0;

  private score = 0;
  private combo = 0;
  private lastHitTime = 0;
  private totalShots = 0;
  private totalHits = 0;
  private totalMisses = 0;
  private perfectHits = 0;
  private maxCombo = 0;
  private mostValuableHit = 0;
  private reactionSamples: number[] = [];
  private hitTargetTypes = new Set<TargetType>();
  private hitGolden = false;
  private hitDuringStorm = false;
  private chainCount = 0;
  private maxChainLength = 0;
  private bossesDefeated = 0;
  private hasBossDefeated = false;
  private lastChainLength = 0;
  private targetCount = 0;
  private nextTargetId = 1;
  private nextSwarmId = 1;
  private spawnAccumulatorMs = 0;
  private spawnIntervalMs = 1100;
  private windActiveUntil = 0;
  private stormActiveUntil = 0;
  private goldenActiveUntil = 0;
  private difficultyFactor = 1;
  private isWindActive = false;
  private isStormActive = false;
  private isGoldenActive = false;
  private currentEventId: string | null = null;
  private nextEventAtMs = 18000;
  private eventCount = 0;
  private shotVariant = 0;
  private swarmHits: Map<number, number> = new Map();
  private pendingReload = false;
  private activeTargets: ActiveTarget[] = [];
  private envObjects: EnvObject[] = [];
  private showHitbox = false;
  private bossActive = false;
  private timeScale = 1;
  private timeRiftUntil = 0;
  private finalPhaseTriggered = false;

  private scoreText!: Phaser.GameObjects.Text;
  private timeText!: Phaser.GameObjects.Text;
  private comboText!: Phaser.GameObjects.Text;
  private ammoText!: Phaser.GameObjects.Text;
  private reloadText!: Phaser.GameObjects.Text;
  private eventText!: Phaser.GameObjects.Text;
  private bossBarBg!: Phaser.GameObjects.Rectangle;
  private bossBarFill!: Phaser.GameObjects.Rectangle;
  private bossNameText!: Phaser.GameObjects.Text;
  private debugText!: Phaser.GameObjects.Text;
  private crosshairGraphics!: Phaser.GameObjects.Graphics;
  private fogRect!: Phaser.GameObjects.Rectangle;
  private pauseContainer!: Phaser.GameObjects.Container;
  private countdownText!: Phaser.GameObjects.Text;
  private pointerX = 640;
  private pointerY = 360;
  private crosshairPulse = 0;
  private muzzleFlashImg!: Phaser.GameObjects.Image;
  private envCooldownUntil = 0;
  private rainEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private featherEmitter: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private bgKey = 'bg-nebelmoor';

  constructor() {
    super({ key: 'PlayScene' });
    this.save = loadSave();
  }

  create(): void {
    this.save = loadSave();
    const pending = gameState.pendingGame;
    if (pending) {
      this.modeId = pending.mode;
      this.mapId = pending.map;
      if (pending.seedOverride !== undefined) {
        this.seed = pending.seedOverride;
      } else if (pending.mode === 'daily') {
        this.seed = getDailySeed(todayKey());
      } else {
        this.seed = Math.floor(Math.random() * 2147483647);
      }
    } else {
      this.modeId = 'classic';
      this.mapId = 'nebelmoor';
      this.seed = Math.floor(Math.random() * 2147483647);
    }

    this.rng = createRng(this.seed);
    this.resetState();

    this.bgKey = `bg-${this.mapId}`;
    if (!this.textures.exists(this.bgKey)) generateBackground(this, this.mapId, this.bgKey);
    this.add.image(640, 360, this.bgKey).setDepth(-100).setDisplaySize(1280, 720);

    // Fog overlay
    this.fogRect = this.add
      .rectangle(640, 360, 1280, 720, 0x9ca3af, 0)
      .setDepth(90);

    // Ambient floating particles (dust / fireflies)
    this.featherEmitter = this.add.particles(640, 360, 'particle-dot', {
      speed: { min: 10, max: 30 },
      lifespan: 3000,
      quantity: 1,
      frequency: 800,
      alpha: { start: 0.35, end: 0 },
      scale: { start: 0.5, end: 0.2 },
      tint: this.mapId === 'mondbruch' ? 0xfacc15 : 0xf59e0b,
    });
    this.featherEmitter.setDepth(5);

    // Rain emitter (hidden initially)
    this.rainEmitter = this.add.particles(640, -20, 'particle-dot', {
      speedY: { min: 400, max: 600 },
      lifespan: 600,
      quantity: 2,
      frequency: 30,
      alpha: { start: 0.6, end: 0.2 },
      scale: 0.5,
      emitting: false,
    });
    this.rainEmitter.setDepth(95);

    // Setup HUD
    this.setupHud();
    this.setupForeground();
    this.setupEnvObjects();
    this.setupInput();
    this.setupDebug();

    document.getElementById('game-container')?.classList.add('playing');

    // Audio init (already interacted via menu click, but safe)
    audio.init();
    audio.setVolumes(
      this.save.settings.masterVolume,
      this.save.settings.musicVolume,
      this.save.settings.sfxVolume,
      this.save.settings.ambientVolume,
    );
    audio.startMusic(0);
    if (this.mapId === 'sturmklippen') audio.setAmbientEnabled(true);

    this.showCountdownAndStart();
  }

  private resetState(): void {
    this.weapon = new Weapon();
    this.gameActive = false;
    this.paused = false;
    this.ending = false;
    this.elapsedMs = 0;
    this.score = 0;
    this.combo = 0;
    this.totalShots = 0;
    this.totalHits = 0;
    this.totalMisses = 0;
    this.perfectHits = 0;
    this.maxCombo = 0;
    this.mostValuableHit = 0;
    this.reactionSamples = [];
    this.hitTargetTypes = new Set();
    this.hitGolden = false;
    this.hitDuringStorm = false;
    this.chainCount = 0;
    this.maxChainLength = 0;
    this.bossesDefeated = 0;
    this.hasBossDefeated = false;
    this.lastChainLength = 0;
    this.targetCount = 0;
    this.nextTargetId = 1;
    this.nextSwarmId = 1;
    this.spawnAccumulatorMs = 0;
    this.difficultyFactor = 1;
    this.isWindActive = false;
    this.isStormActive = false;
    this.isGoldenActive = false;
    this.currentEventId = null;
    this.nextEventAtMs = 18000;
    this.eventCount = 0;
    this.shotVariant = 0;
    this.swarmHits = new Map();
    this.pendingReload = false;
    this.activeTargets = [];
    this.envObjects = [];
    this.bossActive = false;
    this.timeScale = 1;
    this.finalPhaseTriggered = false;
  }

  private setupHud(): void {
    const style: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '28px',
      color: '#ffffff',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 5,
    };
    const smallStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'ui-rounded, system-ui, sans-serif',
      fontSize: '20px',
      color: '#ffffff',
      fontStyle: 'bold',
      stroke: '#000000',
      strokeThickness: 4,
    };

    this.add.rectangle(0, 0, 1280, 56, 0x000000, 0.35).setOrigin(0, 0).setDepth(100);
    this.scoreText = this.add
      .text(14, 10, `${t('score', this.save.settings.language)}: 0`, style)
      .setDepth(101);
    this.timeText = this.add
      .text(640, 10, `${t('time', this.save.settings.language)}: --:--`, style)
      .setOrigin(0.5, 0)
      .setDepth(101);
    this.comboText = this.add
      .text(1266, 10, '', style)
      .setOrigin(1, 0)
      .setDepth(101);
    this.ammoText = this.add
      .text(1266, 56, '', smallStyle)
      .setOrigin(1, 0)
      .setDepth(101);
    this.reloadText = this.add
      .text(640, 110, '', smallStyle)
      .setOrigin(0.5, 0)
      .setDepth(101);

    this.eventText = this.add
      .text(640, 130, '', {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '32px',
        color: '#fbbf24',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 6,
      })
      .setOrigin(0.5, 0)
      .setDepth(102);

    // Boss bar
    this.bossBarBg = this.add.rectangle(640, 680, 360, 20, 0x111827, 0.8).setDepth(101);
    this.bossBarFill = this.add.rectangle(460, 680, 0, 16, 0xef4444, 1).setOrigin(0, 0.5).setDepth(102);
    this.bossNameText = this.add
      .text(640, 660, '', smallStyle)
      .setOrigin(0.5, 1)
      .setDepth(101);
    this.bossBarBg.visible = false;
    this.bossBarFill.visible = false;
    this.bossNameText.visible = false;

    this.debugText = this.add
      .text(14, 600, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '15px',
        color: '#4ade80',
        stroke: '#000000',
        strokeThickness: 3,
      })
      .setDepth(200);
    this.debugText.visible = false;

    // Pause button (always visible)
    const pauseBtn = this.add
      .text(14, 60, '⏸', { fontSize: '28px' })
      .setDepth(101)
      .setInteractive({ useHandCursor: true });
    pauseBtn.on('pointerdown', () => {
      if (!this.ending) this.showPause();
    });

    this.crosshairGraphics = this.add.graphics().setDepth(300);
    this.muzzleFlashImg = this.add.image(0, 0, 'muzzle-flash').setDepth(299).setVisible(false);
  }

  private setupForeground(): void {
    // Semi-transparent foreground reeds at the very bottom
    const tex = this.textures.createCanvas('foreground-reeds', 1280, 120);
    if (tex) {
      const ctx = tex.getContext();
      ctx.strokeStyle = 'rgba(26,26,46,0.95)';
      ctx.lineWidth = 7;
      const rng = createRng(99);
      for (let i = 0; i < 40; i++) {
        const x = rng() * 1280;
        const h = 30 + rng() * 60;
        ctx.beginPath();
        ctx.moveTo(x, 120);
        ctx.quadraticCurveTo(x + 6, 120 - h * 0.6, x + 12, 120 - h);
        ctx.stroke();
      }
      tex.refresh();
    }
    this.add.image(640, 660, 'foreground-reeds').setDepth(80);
  }

  private setupEnvObjects(): void {
    const defs: Array<{ kind: string; x: number; y: number }> = [];
    if (this.mapId === 'nebelmoor') {
      defs.push(
        { kind: 'bell', x: 1120, y: 590 },
        { kind: 'pumpkin', x: 140, y: 610 },
        { kind: 'mushroom', x: 320, y: 630 },
        { kind: 'sign', x: 1010, y: 590 },
        { kind: 'scarecrow', x: 900, y: 600 },
        { kind: 'bottle', x: 540, y: 640 },
        { kind: 'lantern', x: 1100, y: 560 },
      );
    } else if (this.mapId === 'sturmklippen') {
      defs.push(
        { kind: 'bell', x: 1120, y: 590 },
        { kind: 'pumpkin', x: 140, y: 610 },
        { kind: 'lantern', x: 1100, y: 560 },
        { kind: 'weather-vane', x: 1200, y: 500 },
        { kind: 'sign', x: 1010, y: 590 },
        { kind: 'bottle', x: 540, y: 640 },
        { kind: 'windmill', x: 170, y: 520 },
      );
    } else {
      defs.push(
        { kind: 'bell', x: 1120, y: 590 },
        { kind: 'pumpkin', x: 140, y: 610 },
        { kind: 'mushroom', x: 320, y: 630 },
        { kind: 'lantern', x: 1100, y: 560 },
        { kind: 'weather-vane', x: 1200, y: 500 },
        { kind: 'bottle', x: 540, y: 640 },
        { kind: 'sign', x: 1010, y: 590 },
      );
    }
    for (const d of defs) {
      const key = `obj-${d.kind}`;
      if (!this.textures.exists(key)) continue;
      const img = this.add.image(d.x, d.y, key).setDepth(20).setScale(0.85);
      this.envObjects.push({
        kind: d.kind,
        x: d.x,
        y: d.y,
        radius: 55,
        image: img,
        hitCount: 0,
      });
    }
  }

  private setupInput(): void {
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      this.drawCrosshair();
    });
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.pointerX = p.x;
      this.pointerY = p.y;
      // Right click
      if (p.event && (p.event as MouseEvent).button === 2) {
        this.handleReloadRequest();
        return;
      }
      // Left click – check if pause / end container is visible (they are handled by their own zones)
      if (this.paused || this.ending || !this.gameActive) return;
      this.handleShot(p.x, p.y);
    });
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (p.event && (p.event as MouseEvent).button === 2) {
        // prevent context menu handling duplicates – nothing
      }
    });
    this.input.on('contextmenu', (p: Phaser.Input.Pointer) => {
      p.event?.preventDefault?.();
    });
    this.input.keyboard?.on('keydown-R', () => this.handleReloadRequest());
    this.input.keyboard?.on('keydown-ESC', () => {
      if (this.gameActive && !this.ending && !this.paused) this.showPause();
      else if (this.paused) this.hidePause();
    });
    this.input.keyboard?.on('keydown-P', () => {
      if (this.gameActive && !this.ending && !this.paused) this.showPause();
    });
    this.input.keyboard?.on('keydown-F', () => {
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => undefined);
      } else {
        document.documentElement.requestFullscreen().catch(() => undefined);
      }
    });
    this.input.keyboard?.on('keydown-D', () => {
      this.showHitbox = !this.showHitbox;
      gameState.debugEnabled = this.showHitbox || gameState.debugEnabled;
      this.debugText.visible = true;
    });
  }

  private setupDebug(): void {
    if (gameState.debugEnabled) {
      this.debugText.visible = true;
      this.debugText.setText(
        `[DEBUG] FPS: -- | targets: 0 | seed: ${this.seed} | diff: ${this.difficultyFactor}\nPress D to toggle hitboxes.`,
      );
    }
  }

  private drawCrosshair(): void {
    this.crosshairGraphics.clear();
    const size = this.save.settings.crosshairSize + this.crosshairPulse * 6;
    const colorHex = this.save.settings.crosshairColor;
    const color = Phaser.Display.Color.HexStringToColor(colorHex).color;
    const useColorblind = this.save.settings.colorblind;
    const finalColor = useColorblind ? 0x22c55e : color;
    const x = this.pointerX;
    const y = this.pointerY;
    this.crosshairGraphics.lineStyle(3, finalColor, 1);
    this.crosshairGraphics.strokeCircle(x, y, size);
    // Cross lines (gap in center)
    const gap = 6;
    this.crosshairGraphics.lineBetween(x - size - 6, y, x - gap, y);
    this.crosshairGraphics.lineBetween(x + gap, y, x + size + 6, y);
    this.crosshairGraphics.lineBetween(x, y - size - 6, x, y - gap);
    this.crosshairGraphics.lineBetween(x, y + gap, x, y + size + 6);
    // Center dot
    this.crosshairGraphics.fillStyle(finalColor, 1);
    this.crosshairGraphics.fillCircle(x, y, 3);
    if (this.save.settings.highContrast) {
      this.crosshairGraphics.lineStyle(5, 0x000000, 0.6);
      this.crosshairGraphics.strokeCircle(x, y, size);
    }
  }

  private showCountdownAndStart(): void {
    this.countdownText = this.add
      .text(640, 360, '3', {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '120px',
        color: '#ffffff',
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 10,
      })
      .setOrigin(0.5, 0.5)
      .setDepth(400);
    let count = 3;
    const tick = (): void => {
      count--;
      if (count > 0) {
        this.countdownText.setText(String(count));
        this.time.delayedCall(500, tick);
      } else {
        this.countdownText.setText(this.tr('loading') === 'Lade…' ? 'GO!' : 'GO!');
        this.time.delayedCall(350, () => {
          this.countdownText.destroy();
          this.gameActive = true;
          audio.playButton();
          this.checkFinalPhase();
        });
      }
    };
    this.time.delayedCall(500, tick);
  }

  private tr(key: string): string {
    return t(key, this.save.settings.language);
  }

  private lastHudSecond = -1;
  update(_time: number, delta: number): void {
    this.drawCrosshair();
    if (this.paused || !this.gameActive) return;
    const scaledDelta = delta * this.timeScale;
    this.elapsedMs += scaledDelta;
    if (this.elapsedMs >= this.timeRiftUntil && this.timeScale < 1) {
      this.timeScale = 1;
    }
    // Check wind/storm/golden expiration
    const now = this.time.now;
    this.isWindActive = now < this.windActiveUntil;
    this.isStormActive = now < this.stormActiveUntil;
    this.isGoldenActive = now < this.goldenActiveUntil;

    const sec = Math.floor(this.elapsedMs / 1000);
    if (sec !== this.lastHudSecond) {
      this.lastHudSecond = sec;
      this.updateHud();
    }
    // Combo timeout
    if (this.combo > 0 && now - this.lastHitTime > COMBO_WINDOW_MS) {
      this.combo = 0;
      this.updateHud();
    }

    this.checkEndCondition();
    this.updateDifficulty();
    this.updateSpawning(scaledDelta);
    this.updateTargets();
    this.updateFogAndRain(now);
    this.updateDebug(_time);
    this.checkEventSchedule();
  }

  private updateHud(): void {
    const lang = this.save.settings.language;
    this.scoreText.setText(`${t('score', lang)}: ${this.score}`);
    this.timeText.setText(
      `${t('time', lang)}: ${this.getTimeDisplay()}`,
    );
    if (this.combo >= 2) {
      this.comboText.setText(`${t('combo', lang)} ${this.combo} x${comboMultiplier(this.combo).toFixed(1)}`);
    } else {
      this.comboText.setText('');
    }
    // Ammo pips
    let ammoStr = '';
    for (let i = 0; i < this.weapon.magazineSize; i++) {
      ammoStr += i < this.weapon.ammo ? '●' : '○';
    }
    this.ammoText.setText(`${t('ammo', lang)}: ${ammoStr} (${this.weapon.ammo}/${this.weapon.magazineSize})`);
    if (this.weapon.isReloading) {
      this.reloadText.setText(t('reloading', lang));
    } else if (this.pendingReload) {
      this.reloadText.setText('');
    } else {
      this.reloadText.setText('');
    }
  }

  private getTimeDisplay(): string {
    const modeCfg = MODES.find((m) => m.id === this.modeId);
    if (!modeCfg || !modeCfg.hasTimer || modeCfg.durationSec === null) {
      return '∞';
    }
    const remainingMs = modeCfg.durationSec * 1000 - this.elapsedMs;
    if (remainingMs <= 0) return '0:00';
    const remainingSec = Math.ceil(remainingMs / 1000);
    const minutes = Math.floor(remainingSec / 60);
    const seconds = remainingSec % 60;
    return `${minutes}:${String(seconds).padStart(2, '0')}`;
  }

  private getPhase(): PhaseId {
    const modeCfg = MODES.find((m) => m.id === this.modeId);
    return phaseFromElapsed(
      this.elapsedMs / 1000,
      modeCfg?.hasTimer ? (modeCfg.durationSec ?? null) : null,
    );
  }

  private updateDifficulty(): void {
    const info = computeDifficultyFactor({
      hitRate: this.totalShots > 0 ? this.totalHits / this.totalShots : 0,
      combo: this.combo,
      avgReactionMs:
        this.reactionSamples.length > 0
          ? this.reactionSamples.reduce((a, b) => a + b, 0) /
            this.reactionSamples.length
          : 0,
      remainingSeconds: this.getRemainingSeconds(),
      totalDurationSeconds: MODES.find((m) => m.id === this.modeId)?.durationSec ?? 0,
      missCount: this.totalMisses,
      score: this.score,
    });
    this.difficultyFactor = info.factor;
  }

  private getRemainingSeconds(): number {
    const modeCfg = MODES.find((m) => m.id === this.modeId);
    if (!modeCfg?.hasTimer || modeCfg.durationSec === null) return 999;
    return Math.max(0, modeCfg.durationSec - this.elapsedMs / 1000);
  }

  private checkEndCondition(): void {
    if (this.ending) return;
    const modeCfg = MODES.find((m) => m.id === this.modeId);
    if (!modeCfg?.hasTimer || modeCfg.durationSec === null) return;
    if (this.elapsedMs >= modeCfg.durationSec * 1000) {
      this.doEndRound();
    }
  }

  private checkFinalPhase(): void {
    if (this.finalPhaseTriggered) return;
    this.finalPhaseTriggered = true;
    // Final surge – checked via elapsed in update, but we flag here for safety
  }

  private updateSpawning(deltaMs: number): void {
    if (this.ending || this.paused) return;
    // Don't spawn during first 1s after start
    if (this.elapsedMs < 1000) return;
    // Zen: slower, calmer
    const isZen = this.modeId === 'zen';
    const baseInterval = isZen ? 2200 : this.spawnIntervalMs;
    // Adjust interval by difficulty
    const adjusted = baseInterval * (2 - this.difficultyFactor);
    this.spawnAccumulatorMs += deltaMs;
    if (this.spawnAccumulatorMs >= Math.max(500, adjusted)) {
      this.spawnAccumulatorMs = 0;
      this.spawnIntervalMs = randomInt(this.rng, 900, 1500);
      this.trySpawn();
    }
  }

  private updateTargets(): void {
    const now = this.time.now;
    for (const tgt of this.activeTargets) {
      if (tgt.dead) continue;
      const elapsed = now - tgt.startTime;
      const t = elapsed / tgt.flight.durationMs;
      if (t >= 1) {
        this.removeTarget(tgt);
        continue;
      }
      const pos = computeFlightPosition(tgt.flight, t);
      tgt.x = pos.x;
      tgt.y = pos.y;
      tgt.vx = pos.vx;
      tgt.vy = pos.vy;
      // Scale interpolation
      const scale = tgt.startScale + (tgt.endScale - tgt.startScale) * t;
      tgt.sprite.setPosition(pos.x, pos.y);
      tgt.sprite.setScale(scale);
      tgt.sprite.setFlipX(pos.vx < 0);
      // Flap animation
      if (now - tgt.lastFlap > 110) {
        tgt.lastFlap = now;
        tgt.wingUp = !tgt.wingUp;
        const key = tgt.isBoss
          ? `boss-${tgt.bossId}-${tgt.wingUp ? 'up' : 'down'}`
          : `bird-${tgt.type}-${tgt.wingUp ? 'up' : 'down'}`;
        if (this.textures.exists(key)) tgt.sprite.setTexture(key);
      }
    }
    this.activeTargets = this.activeTargets.filter((tgt) => !tgt.dead);
    // Draw hitboxes if enabled
    if (this.showHitbox) {
      const g = this.add.graphics().setDepth(290);
      for (const tgt of this.activeTargets) {
        g.lineStyle(2, 0x00ff00, 1);
        g.strokeCircle(tgt.x, tgt.y, tgt.hitRadius);
        g.lineStyle(1, 0xff0000, 1);
        g.strokeCircle(tgt.x, tgt.y, tgt.hitRadius * 0.4);
      }
      this.time.delayedCall(50, () => g.destroy());
    }
  }

  private updateFogAndRain(now: number): void {
    // Fog based on currentEventId
    if (this.currentEventId === 'fog' && now < this.windActiveUntil + 5000) {
      this.fogRect.setAlpha(0.35);
    } else if (this.currentEventId === 'fog') {
      this.fogRect.setAlpha(0);
      this.currentEventId = null;
    } else {
      this.fogRect.setAlpha(0);
    }
    if (now > this.envCooldownUntil) {
      // nothing – cooldown handled elsewhere
    }
  }

  private updateDebug(time: number): void {
    if (!gameState.debugEnabled) return;
    if (time % 100 !== 0) return;
    this.debugText.setText(
      `[DEBUG] FPS: ${Math.round(this.game.loop.actualFps)} | targets: ${this.activeTargets.length} | seed: ${this.seed} | diff: ${this.difficultyFactor.toFixed(2)} | phase: ${this.getPhase()} | elapsed: ${Math.floor(this.elapsedMs / 1000)}s`,
    );
  }

  private checkEventSchedule(): void {
    if (this.ending || this.paused) return;
    if (this.elapsedMs < this.nextEventAtMs) return;
    this.scheduleNextEvent();
    this.triggerRandomEvent();
  }

  private scheduleNextEvent(): void {
    this.nextEventAtMs = this.elapsedMs + randomInt(this.rng, 14000, 24000);
  }

  private triggerRandomEvent(): void {
    if (this.ending || this.paused) return;
    this.eventCount++;
    const mapCfg = MAPS.find((m) => m.id === this.mapId);
    const allowed = mapCfg?.eventIds ?? ['fog', 'golden_swarm', 'featherstorm'];
    const pick = allowed[randomInt(this.rng, 0, allowed.length - 1)];
    this.applyEvent(pick);
  }

  private applyEvent(eventId: string): void {
    this.currentEventId = eventId;
    const lang = this.save.settings.language;
    const keyMap: Record<string, string> = {
      fog: 'event_fog',
      wind_gust: 'event_wind',
      rain: 'event_rain',
      storm: 'event_storm',
      golden_swarm: 'event_golden_swarm',
      featherstorm: 'event_featherstorm',
      full_moon: 'event_full_moon',
      firefly_night: 'event_firefly_night',
      mass_start: 'event_mass_start',
      frog_concert: 'event_frog_concert',
      time_rift: 'event_time_rift',
      balloon: 'event_balloon',
    };
    const descKeyMap: Record<string, string> = {
      fog: 'event_fog_desc',
      wind_gust: 'event_wind_desc',
      rain: 'event_rain_desc',
      storm: 'event_storm_desc',
      golden_swarm: 'event_golden_swarm_desc',
      featherstorm: 'event_featherstorm_desc',
      full_moon: 'event_full_moon_desc',
      firefly_night: 'event_firefly_night_desc',
      mass_start: 'event_mass_start_desc',
      frog_concert: 'event_frog_concert_desc',
      time_rift: 'event_time_rift_desc',
      balloon: 'event_balloon_desc',
    };
    const title = t(keyMap[eventId] ?? 'event_announce', lang);
    const desc = t(descKeyMap[eventId] ?? 'event_announce', lang);
    audio.playEvent();
    this.showBanner(`${title} – ${desc}`);

    const now = this.time.now;
    switch (eventId) {
      case 'fog':
        this.fogRect.setAlpha(0.4);
        this.time.delayedCall(4000, () => this.fogRect.setAlpha(0));
        break;
      case 'wind_gust':
        this.windActiveUntil = now + 5000;
        audio.playWindGust();
        this.time.delayedCall(3000, () => {
          this.trySpawnForced('sturmvogel');
        });
        break;
      case 'rain':
        this.rainEmitter?.start();
        this.time.delayedCall(3500, () => this.rainEmitter?.stop());
        break;
      case 'storm':
        this.windActiveUntil = now + 5000;
        this.stormActiveUntil = now + 5000;
        audio.playThunder();
        this.rainEmitter?.start();
        this.time.delayedCall(3500, () => this.rainEmitter?.stop());
        this.time.delayedCall(2000, () => {
          this.trySpawnForced('sturmvogel');
        });
        break;
      case 'golden_swarm':
        this.goldenActiveUntil = now + 6000;
        audio.playGolden();
        this.time.delayedCall(1500, () => this.spawnGoldenBurst());
        break;
      case 'featherstorm':
        this.spawnFeatherstorm();
        break;
      case 'full_moon':
        if (this.mapId !== 'mondbruch') break;
        this.showBanner(`${title} – ${desc}`);
        break;
      case 'firefly_night':
        if (this.mapId !== 'mondbruch') break;
        this.time.delayedCall(1000, () => {
          for (let i = 0; i < 8; i++) {
            this.add.circle(
              randomInt(this.rng, 50, 1200),
              randomInt(this.rng, 300, 650),
              4,
              0xfacc15,
              0.9,
            ).setDepth(95);
          }
        });
        break;
      case 'mass_start':
        audio.playFrog();
        this.spawnBurst(3);
        break;
      case 'frog_concert':
        audio.playFrog();
        break;
      case 'time_rift':
        this.timeScale = 0.5;
        this.timeRiftUntil = this.elapsedMs + 1200;
        this.time.delayedCall(1200, () => {
          this.timeScale = 1;
        });
        break;
      case 'balloon':
        this.spawnBalloon();
        break;
      default:
        break;
    }
  }

  private showBanner(text: string): void {
    this.eventText.setText(text);
    this.tweens.add({
      targets: this.eventText,
      alpha: 1,
      duration: 200,
    });
    this.time.delayedCall(3000, () => {
      this.eventText.setText('');
    });
  }

  private spawnFeatherstorm(): void {
    this.showBanner(this.tr('event_featherstorm'));
    audio.playEvent();
    for (let i = 0; i < 4; i++) {
      this.time.delayedCall(i * 200, () => this.trySpawn());
    }
    this.time.delayedCall(500, () => {
      this.trySpawnForced('sturmvogel');
    });
  }

  private spawnBurst(count: number): void {
    for (let i = 0; i < count; i++) {
      this.time.delayedCall(i * 200, () => this.trySpawn());
    }
  }

  private spawnGoldenBurst(): void {
    for (let i = 0; i < 3; i++) {
      this.time.delayedCall(i * 250, () => this.trySpawnForced('goldschnabel'));
    }
  }

  private spawnBalloon(): void {
    const img = this.add.circle(
      randomInt(this.rng, 100, 1100),
      100,
      28,
      0xef4444,
      0.9,
    );
    img.setDepth(10);
    this.tweens.add({
      targets: img,
      x: 1280,
      duration: 2000,
      ease: 'Linear',
      onComplete: () => img.destroy(),
    });
    this.time.delayedCall(500, () => {
      audio.playPop();
    });
  }

  private trySpawnForced(type: TargetType): void {
    if (this.ending || this.paused) return;
    this.spawnTargetByType(type);
  }

  private trySpawn(): boolean {
    if (this.ending || this.paused) return false;
    // Boss check first (20% chance after 20s, if no boss active)
    if (this.elapsedMs > 20000 && !this.bossActive && chance(this.rng, 0.18)) {
      this.spawnBoss();
      return true;
    }

    const ctx = {
      phase: this.getPhase(),
      elapsedSec: Math.floor(this.elapsedMs / 1000),
      mapId: this.mapId,
      isStormActive: this.isStormActive,
      isWindActive: this.isWindActive,
      isGoldenActive: this.isGoldenActive,
      currentEventId: this.currentEventId,
    };
    // Pick type using weighted selection logic inline
    const entries: Array<{ value: TargetType; weight: number }> = [];
    for (const def of [
      ...this.loadTargetDefsForSpawn(),
    ]) {
      if (def.isFormation) continue;
      if (ctx.elapsedSec < def.minElapsedSec) continue;
      if (def.requiresEvent === 'wind' && !ctx.isWindActive && !ctx.isStormActive) {
        continue;
      }
            if (def.requiresEvent === 'golden' && !ctx.isGoldenActive) continue;
      const w = def.phaseWeights[ctx.phase] ?? 0;
      if (w <= 0) continue;
      entries.push({ value: def.id, weight: w });
    }
    if (entries.length === 0) return false;
    const total = entries.reduce((s, e) => s + Math.max(0, e.weight), 0);
    if (total <= 0) return false;
    let roll = this.rng() * total;
    let chosen: TargetType | null = null;
    for (const e of entries) {
      if (e.weight <= 0) continue;
      roll -= e.weight;
      if (roll < 0) {
        chosen = e.value;
        break;
      }
    }
    if (!chosen) chosen = entries[entries.length - 1].value;
    // Occasionally spawn a swarm
    if (chance(this.rng, 0.15) && ctx.elapsedSec >= 10) {
      this.spawnSwarm();
      return true;
    }
    this.spawnTargetByType(chosen);
    return true;
  }

  private loadTargetDefsForSpawn() {
    // Re-export from config via dynamic import alternative – use static list
    return [
      { id: 'moorflatterer' as TargetType, minElapsedSec: 0, requiresEvent: null, phaseWeights: [10, 8, 6, 7, 4], isFormation: false },
      { id: 'schnellfeder' as TargetType, minElapsedSec: 12, requiresEvent: null, phaseWeights: [0, 6, 7, 5, 6], isFormation: false },
      { id: 'korkenzieher' as TargetType, minElapsedSec: 8, requiresEvent: null, phaseWeights: [0, 5, 6, 5, 5], isFormation: false },
      { id: 'panzerpelz' as TargetType, minElapsedSec: 15, requiresEvent: null, phaseWeights: [0, 4, 5, 4, 4], isFormation: false },
      { id: 'goldschnabel' as TargetType, minElapsedSec: 12, requiresEvent: 'golden' as const, phaseWeights: [0, 2, 3, 2, 3], isFormation: false },
      { id: 'nebelfluesterer' as TargetType, minElapsedSec: 20, requiresEvent: null, phaseWeights: [0, 0, 4, 3, 3], isFormation: false },
      { id: 'taeuscher' as TargetType, minElapsedSec: 25, requiresEvent: null, phaseWeights: [0, 0, 3, 3, 3], isFormation: false },
      { id: 'schwarmvogel' as TargetType, minElapsedSec: 10, requiresEvent: null, phaseWeights: [0, 3, 4, 3, 3], isFormation: true },
      { id: 'kurvensegler' as TargetType, minElapsedSec: 18, requiresEvent: null, phaseWeights: [0, 3, 4, 4, 4], isFormation: false },
      { id: 'sturmvogel' as TargetType, minElapsedSec: 15, requiresEvent: 'wind' as const, phaseWeights: [0, 2, 3, 2, 2], isFormation: false },
    ];
  }

  private spawnSwarm(): void {
    const count = randomInt(this.rng, 3, 5);
    const swarmId = this.nextSwarmId++;
    for (let i = 0; i < count; i++) {
      this.time.delayedCall(i * 150, () => {
        this.spawnTargetByType('schwarmvogel', swarmId);
      });
    }
    this.time.delayedCall(200, () => {
      this.showBanner(this.tr('swarm_bonus'));
    });
  }

  private spawnTargetByType(type: TargetType, swarmId?: number): void {
    const def = getTargetDef(type);
    this.targetCount++;

    // Determine entry edge
    const edge = this.pickEdge();
    const { startX, startY, endX, endY } = this.computeEndpoints(edge);

    // Determine flight kind based on type
    let kind: FlightParams['kind'] = 'linear';
    let amplitude = 0;
    let waves = 1;
    let spiralRadius = 0;
    let spiralTurns = 1;
    let controlX = 640;
    let controlY = 200;

    const isLeftToRight = startX < endX;
    const isTop = startY < endY && Math.abs(startY - endY) > 200;

    switch (type) {
      case 'korkenzieher':
        kind = chance(this.rng, 0.6) ? 'spiral' : 'sine';
        if (kind === 'spiral') {
          spiralRadius = randomInt(this.rng, 50, 90);
          spiralTurns = randomInt(this.rng, 2, 3);
        } else {
          amplitude = randomInt(this.rng, 70, 120);
          waves = 2;
        }
        break;
      case 'schnellfeder':
        kind = 'sine';
        amplitude = randomInt(this.rng, 40, 70);
        waves = 2;
        break;
      case 'kurvensegler':
        kind = 'bezier';
        controlX = isLeftToRight
          ? randomInt(this.rng, 200, 500)
          : randomInt(this.rng, 780, 1080);
        controlY = randomInt(this.rng, 80, 250);
        if (chance(this.rng, 0.4)) kind = 'dive';
        break;
      case 'sturmvogel':
        kind = 'sine';
        amplitude = randomInt(this.rng, 50, 90);
        waves = 2;
        break;
      case 'panzerpelz':
      case 'moorflatterer':
      case 'goldschnabel':
      case 'nebelfluesterer':
      case 'taeuscher':
      case 'schwarmvogel':
        if (chance(this.rng, 0.3)) {
          kind = 'sine';
          amplitude = randomInt(this.rng, 30, 60);
          waves = 1;
        }
        break;
      default:
        break;
    }
    if (isTop && kind === 'linear') kind = 'dive';

    const distance = Math.hypot(endX - startX, endY - startY);
    const speed = def.baseSpeed * (1 + randomRange(this.rng, -def.speedVariance, def.speedVariance));
    const adjustedSpeed = speed * (this.modeId === 'blitz' ? 1.1 : 1) * (0.85 + this.difficultyFactor * 0.15);
    const durationMs = Math.max(400, (distance / adjustedSpeed) * 1000);

    const flight: FlightParams = {
      kind,
      startX,
      startY,
      endX,
      endY,
      controlX,
      controlY,
      amplitude,
      waves,
      spiralRadius,
      spiralTurns,
      durationMs,
      windInfluence: randomRange(this.rng, -0.5, 0.5),
    };

    const scale = randomRange(this.rng, def.minScale, def.maxScale);
    const startScale = scale;
    const endScale = type === 'kurvensegler' ? 1.25 : scale;

    const sprite = this.add.image(startX, startY, `bird-${type}-up`).setDepth(10);
    sprite.setScale(startScale);

    const behind = randomRange(this.rng, 0, 1) < 0.3;
    if (behind) sprite.setDepth(5);

    const target: ActiveTarget = {
      id: this.nextTargetId++,
      type,
      isBoss: false,
      bossId: null,
      sprite,
      flight,
      startTime: this.time.now,
      hp: def.hp,
      maxHp: def.hp,
      scale,
      startScale,
      endScale,
      hitRadius: def.hitRadius * scale,
      speedFactor: Math.random(),
      depth: behind ? 0.2 : 0.75,
      isSwarmMember: def.isSwarmMember,
      swarmId: swarmId ?? null,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      lastFlap: this.time.now,
      wingUp: true,
      behindForeground: behind,
      spawnTime: this.time.now,
      hasFlee: false,
      dead: false,
      isIllusion: false,
    };
    this.activeTargets.push(target);

    if (type === 'nebelfluesterer') {
      sprite.setAlpha(0.4);
      this.time.delayedCall(500, () => {
        if (!target.dead) sprite.setAlpha(1);
      });
      this.time.delayedCall(1800, () => {
        if (!target.dead && !this.ending) {
          // Brief visibility window – after 1.8s the bird fades again and is harder
          sprite.setAlpha(0.5);
        }
      });
    }
    if (type === 'goldschnabel' || type === 'sturmvogel') {
      this.tweens.add({
        targets: sprite,
        alpha: 0.75,
        duration: 150,
        yoyo: true,
        repeat: -1,
      });
    }
  }

  private pickEdge(): Edge {
    const roll = this.rng();
    if (roll < 0.4) return 'left';
    if (roll < 0.8) return 'right';
    if (roll < 0.9) return 'top';
    return 'bottom';
  }

  private computeEndpoints(edge: Edge): {
    startX: number;
    startY: number;
    endX: number;
    endY: number;
  } {
    const startY = randomInt(this.rng, 80, 420);
    const endY = randomInt(this.rng, 80, 420);
    if (edge === 'left') {
      return {
        startX: -60,
        startY,
        endX: randomInt(this.rng, 1340, 1420),
        endY,
      };
    }
    if (edge === 'right') {
      return {
        startX: 1340,
        startY,
        endX: randomInt(this.rng, -120, -40),
        endY,
      };
    }
    if (edge === 'top') {
      return {
        startX: randomInt(this.rng, 100, 1180),
        startY: -60,
        endX: randomInt(this.rng, 100, 1180),
        endY: randomInt(this.rng, 500, 700),
      };
    }
    // bottom – dive in
    return {
      startX: randomInt(this.rng, 100, 1180),
      startY: 780,
      endX: randomInt(this.rng, 100, 1180),
      endY: randomInt(this.rng, 100, 300),
    };
  }

  private spawnBoss(): void {
    this.bossActive = true;
    let bossId: BossId = 'armored';
    const roll = this.rng();
    if (this.mapId === 'mondbruch' && roll < 0.35) {
      bossId = 'night';
    } else if (roll < 0.55) {
      bossId = 'acrobat';
    } else {
      bossId = 'armored';
    }
    const def = getBossDef(bossId);
    audio.playBossIntro();
    this.bossBarBg.visible = true;
    this.bossBarFill.visible = true;
    this.bossNameText.visible = true;
    this.bossNameText.setText(`${this.tr('boss_intro')} ${this.tr(def.nameKey)}`);
    this.bossBarFill.width = 0;

    const startX = -80;
    const startY = randomInt(this.rng, 120, 300);
    const endX = 1360;
    const endY = randomInt(this.rng, 120, 300);
    const flight: FlightParams = {
      kind: bossId === 'acrobat' ? 'sine' : 'linear',
      startX,
      startY,
      endX,
      endY,
      controlX: 640,
      controlY: 200,
      amplitude: bossId === 'acrobat' ? 90 : 0,
      waves: 2,
      spiralRadius: 0,
      spiralTurns: 1,
      durationMs: bossId === 'acrobat' ? 2400 : 3000,
      windInfluence: 0,
    };
    const sprite = this.add.image(startX, startY, `boss-${bossId}-up`).setDepth(15);
    sprite.setScale(1.2);
    const target: ActiveTarget = {
      id: this.nextTargetId++,
      type: 'moorflatterer',
      isBoss: true,
      bossId,
      sprite,
      flight,
      startTime: this.time.now,
      hp: def.hp,
      maxHp: def.hp,
      scale: 1.2,
      startScale: 1.2,
      endScale: 1.2,
      hitRadius: 56,
      speedFactor: 0.6,
      depth: 0.8,
      isSwarmMember: false,
      swarmId: null,
      x: startX,
      y: startY,
      vx: 0,
      vy: 0,
      lastFlap: this.time.now,
      wingUp: true,
      behindForeground: false,
      spawnTime: this.time.now,
      hasFlee: false,
      dead: false,
      isIllusion: false,
    };
    this.activeTargets.push(target);
    this.showBanner(
      `${this.tr('boss_intro')} ${this.tr(def.nameKey)} – ${this.tr('boss_intro')}`,
    );
  }

  private removeTarget(tgt: ActiveTarget): void {
    if (tgt.dead) return;
    tgt.dead = true;
    if (tgt.isBoss) {
      this.bossActive = false;
      this.bossBarBg.visible = false;
      this.bossBarFill.visible = false;
      this.bossNameText.visible = false;
    }
    tgt.sprite.destroy();
    if (tgt.isBoss) {
      this.showBanner(this.tr('boss_intro'));
    }
  }

  private handleShot(x: number, y: number): void {
    this.crosshairPulse = 1;
    this.time.delayedCall(80, () => {
      this.crosshairPulse = 0;
    });
    if (this.weapon.isReloading) {
      audio.playEmptyClick();
      this.showPopup(x, y - 30, this.tr('reloading'), '#fbbf24');
      return;
    }
    if (this.weapon.isEmpty()) {
      this.totalShots++;
      audio.playEmptyClick();
      if (this.pendingReload) return;
      if (this.modeId === 'precision') {
        this.showPopup(x, y - 30, this.tr('no_ammo'), '#f87171');
        this.cameras.main.shake(60, 0.003);
        return;
      }
      // Auto-reload
      this.startReload();
      this.updateHud();
      return;
    }

    const fired = this.weapon.fire();
    if (!fired) return;
    this.totalShots++;
    this.shotVariant = (this.shotVariant + 1) % 3;
    audio.playShot(this.shotVariant);
    this.cameras.main.shake(70, 0.006 * (this.save.settings.shakeIntensity || 1));
    this.muzzleFlashImg.setPosition(x, y).setVisible(true);
    this.time.delayedCall(60, () => this.muzzleFlashImg.setVisible(false));
    this.updateHud();

    // Hit detection against targets (closest first)
    let bestTarget: ActiveTarget | null = null;
    let bestDist = Infinity;
    for (const tgt of this.activeTargets) {
      if (tgt.dead) continue;
      const dist = Math.hypot(x - tgt.x, y - tgt.y);
      if (dist <= tgt.hitRadius && dist < bestDist) {
        bestDist = dist;
        bestTarget = tgt;
      }
    }
    if (bestTarget) {
      this.handleTargetHit(bestTarget, bestDist, x, y);
      this.checkPostShot();
      return;
    }

    // Env object hit?
    const env = this.envObjects.find(
      (o) => Math.hypot(x - o.x, y - o.y) <= o.radius,
    );
    if (env) {
      this.handleEnvHit(env, x, y);
      this.checkPostShot();
      return;
    }

    // Miss
    this.totalMisses++;
    audio.playMiss();
    this.cameras.main.shake(40, 0.003);
    this.showPopup(x, y - 20, this.tr('miss'), '#f87171');
    this.combo = 0;
    this.updateHud();
    this.checkPostShot();
  }

  private checkPostShot(): void {
    // Auto reload when magazine empty after firing
    if (
      this.weapon.isEmpty() &&
      !this.weapon.isReloading &&
      this.modeId !== 'precision'
    ) {
      this.pendingReload = true;
      this.time.delayedCall(200, () => {
        if (!this.weapon.isReloading) this.startReload();
        this.pendingReload = false;
      });
    }
  }

  private handleTargetHit(
    tgt: ActiveTarget,
    dist: number,
    shotX: number,
    shotY: number,
  ): void {
    const now = this.time.now;
    const reactionMs = now - tgt.spawnTime;
    this.reactionSamples.push(reactionMs);
    if (this.reactionSamples.length > 20) this.reactionSamples.shift();

    const isPerfect = isPerfectHit(dist, tgt.hitRadius);
    const isLongshot = Math.abs(tgt.vx) > 350 || Math.abs(tgt.vy) > 350;
    const isTrickshot = tgt.vy > 280 || tgt.behindForeground || tgt.flight.kind === 'dive';

    if (tgt.isBoss) {
      tgt.hp--;
      this.totalHits++;
      audio.playHit();
      if (isPerfect) audio.playPerfect();
      this.cameras.main.shake(80, 0.005);
      this.bossBarFill.width = Math.max(
        0,
        (tgt.hp / tgt.maxHp) * 356,
      );
      this.showPopup(shotX, shotY - 30, this.tr('hit'), '#fbbf24');
      // Combo update (boss hits count)
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.lastHitTime = now;
      const breakdown = calculateHitScore({
        basePoints: 100,
        speedFactor: tgt.speedFactor,
        isPerfect,
        depth: tgt.depth,
        sizeFactor: 0.5,
        combo: this.combo,
        eventMultiplier: 1,
        isSwarmMember: false,
        isLongshot,
        isTrickshot,
        isBossHit: true,
      });
      this.score += breakdown.total;
      this.updateHud();
      if (tgt.hp <= 0) {
        this.bossesDefeated++;
        this.hasBossDefeated = true;
        const def = getBossDef(tgt.bossId ?? 'armored');
        this.score += def.basePoints;
        audio.playBossDefeated();
        this.showPopup(shotX, shotY - 60, `${this.tr('boss_defeated')} +${def.basePoints}`, '#4ade80');
        this.spawnFeathers(shotX, shotY);
        this.removeTarget(tgt);
      } else {
        this.showPopup(shotX, shotY - 60, this.tr('hit'), '#fbbf24');
        this.spawnFeathers(shotX, shotY);
        // Boss speed-up: shorten remaining duration
        tgt.flight.durationMs = Math.max(600, tgt.flight.durationMs * 0.85);
        tgt.startTime = now - (now - tgt.startTime) * 0.85;
      }
      return;
    }

    // Regular target
    this.totalHits++;
    if (isPerfect) this.perfectHits++;
    if (tgt.type === 'goldschnabel') {
      this.hitGolden = true;
      audio.playGolden();
    } else if (this.isStormActive) {
      this.hitDuringStorm = true;
    }
    if (this.isStormActive) this.hitDuringStorm = true;

    // Combo
    this.combo++;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.lastHitTime = now;
    if (this.combo >= 5) audio.playCombo(this.combo);
    if (this.combo === 5 || this.combo === 10 || this.combo === 15 || this.combo === 20) {
      this.showPopup(shotX, shotY - 70, this.tr('combo_milestone').replace('{combo}', String(this.combo)), '#fbbf24');
    }

    // Multi-hit handling (Panzerpelz)
    tgt.hp--;
    if (tgt.hp > 0) {
      audio.playHit();
      this.cameras.main.shake(60, 0.004);
      this.spawnFeathers(shotX, shotY);
      this.showPopup(shotX, shotY - 30, this.tr('hit'), '#fbbf24');
      // Speed up remaining flight
      tgt.flight.durationMs = Math.max(500, tgt.flight.durationMs * 0.85);
      tgt.startTime = now - (now - tgt.startTime) * 0.85;
      this.updateHud();
      return;
    }

    // Full hit processing
    const def = getTargetDef(tgt.type);
    const breakdown = calculateHitScore({
      basePoints: def.basePoints,
      speedFactor: tgt.speedFactor,
      isPerfect,
      depth: tgt.depth,
      sizeFactor: Math.max(0, Math.min(1, (tgt.scale - 0.7) / 0.5)),
      combo: this.combo,
      eventMultiplier: this.currentEventId === 'featherstorm' ? 2 : 1,
      isSwarmMember: tgt.isSwarmMember,
      isLongshot,
      isTrickshot,
      isBossHit: false,
    });

    // Täuscher special-case
    if (tgt.type === 'taeuscher') {
      this.score = Math.max(0, this.score - 30);
      audio.playHit();
      this.showPopup(shotX, shotY - 30, 'Täuscher! -30', '#f87171');
      this.spawnFeathers(shotX, shotY);
      this.removeTarget(tgt);
      this.updateHud();
      return;
    }

    this.score += breakdown.total;
    if (breakdown.total > this.mostValuableHit) {
      this.mostValuableHit = breakdown.total;
    }
    this.hitTargetTypes.add(tgt.type);
    this.cameras.main.shake(70, 0.005 * (this.save.settings.shakeIntensity || 1));
    if (isPerfect) {
      audio.playPerfect();
      this.showPopup(shotX, shotY - 30, `${this.tr('perfect_hit')} +${breakdown.total}`, '#fbbf24');
    } else {
      audio.playHit();
      this.showPopup(shotX, shotY - 30, `+${breakdown.total}`, '#ffffff');
    }
    if (isLongshot) this.showPopup(shotX, shotY - 60, this.tr('longshot'), '#93c5fd');
    if (isTrickshot) this.showPopup(shotX, shotY - 60, this.tr('trickshot'), '#c4b5fd');
    this.spawnFeathers(shotX, shotY, tgt.type === 'goldschnabel');

    // Swarm tracking
    if (tgt.swarmId !== null) {
      const count = (this.swarmHits.get(tgt.swarmId) ?? 0) + 1;
      this.swarmHits.set(tgt.swarmId, count);
      if (count >= 2) {
        this.score += 40;
        this.showPopup(shotX, shotY - 90, this.tr('swarm_bonus'), '#4ade80');
        audio.playChain();
      }
    }

    this.removeTarget(tgt);
    this.updateHud();
  }

  private handleReloadRequest(): void {
    if (this.ending || this.paused || !this.gameActive) return;
    if (this.weapon.isReloading) return;
    if (this.weapon.ammo >= this.weapon.magazineSize) return;
    this.startReload();
  }

  private startReload(): void {
    if (!this.weapon.startReload()) return;
    audio.playReload();
    this.updateHud();
    this.time.delayedCall(this.weapon.reloadTimeMs, () => {
      this.weapon.finishReload();
      this.updateHud();
    });
  }

  private handleEnvHit(env: EnvObject, shotX: number, shotY: number): void {
    this.totalHits++;
    audio.playPop();
    env.hitCount++;
    this.spawnFeathers(shotX, shotY);
    this.showPopup(shotX, shotY - 20, '+10', '#ffffff');
    this.score += 10;

    // Chain logic – at least 5 distinct chains
    switch (env.kind) {
      case 'bell':
        this.chainCount++;
        this.lastChainLength = 2;
        this.maxChainLength = Math.max(this.maxChainLength, 2);
        audio.playChain();
        this.showPopup(shotX, shotY - 50, this.tr('chain_triggered'), '#fbbf24');
        this.time.delayedCall(300, () => this.trySpawn());
        break;
      case 'pumpkin':
        this.chainCount++;
        this.lastChainLength = 2;
        this.maxChainLength = Math.max(this.maxChainLength, 2);
        audio.playChain();
        this.showPopup(shotX, shotY - 50, this.tr('chain_pumpkin'), '#fbbf24');
        this.spawnFeathers(shotX, shotY);
        break;
      case 'mushroom':
        this.chainCount++;
        this.lastChainLength = 2;
        this.maxChainLength = Math.max(this.maxChainLength, 2);
        audio.playChain();
        this.showPopup(shotX, shotY - 50, this.tr('chain_mushroom'), '#fbbf24');
        this.spawnFeathers(shotX, shotY);
        break;
      case 'bottle':
        this.chainCount++;
        this.lastChainLength = 1;
        this.maxChainLength = Math.max(this.maxChainLength, 1);
        audio.playChain();
        this.showPopup(shotX, shotY - 50, this.tr('chain_bottle'), '#fbbf24');
        break;
      case 'lantern':
        this.chainCount++;
        this.lastChainLength = 1;
        audio.playChain();
        this.showPopup(shotX, shotY - 50, this.tr('chain_default'), '#fbbf24');
        break;
      case 'windmill':
        this.chainCount++;
        this.lastChainLength = 2;
        this.maxChainLength = Math.max(this.maxChainLength, 2);
        audio.playChain();
        this.showPopup(shotX, shotY - 50, this.tr('chain_windmill'), '#fbbf24');
        break;
      case 'sign':
      case 'scarecrow':
      case 'weather-vane':
        this.showPopup(shotX, shotY - 50, this.tr('chain_default'), '#fbbf24');
        break;
      default:
        break;
    }
    this.updateHud();
  }

  private spawnFeathers(x: number, y: number, isGolden = false): void {
    const count = Math.round(8 * this.save.settings.particleDensity);
    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2;
      const dist = 20 + Math.random() * 30;
      const px = x + Math.cos(angle) * dist;
      const py = y + Math.sin(angle) * dist;
      const img = this.add.image(px, py, 'particle-feather').setDepth(150);
      if (isGolden) img.setTint(0xfbbf24);
      this.tweens.add({
        targets: img,
        x: px + Math.cos(angle) * 40,
        y: py + 60,
        alpha: 0,
        duration: 400,
        ease: 'Quad.easeOut',
        onComplete: () => img.destroy(),
      });
    }
  }

  private showPopup(x: number, y: number, text: string, color: string): void {
    const popup = this.add
      .text(x, y, text, {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '26px',
        color,
        fontStyle: 'bold',
        stroke: '#000000',
        strokeThickness: 5,
      })
      .setDepth(250)
      .setOrigin(0.5, 0.5);
    this.tweens.add({
      targets: popup,
      y: y - 40,
      alpha: 0,
      duration: 600,
      ease: 'Quad.easeOut',
      onComplete: () => popup.destroy(),
    });
  }

  private showPause(): void {
    if (this.paused) return;
    this.paused = true;
    audio.playButton();
    this.pauseContainer = this.add.container(0, 0).setDepth(400);
    const bg = this.add.rectangle(640, 360, 1280, 720, 0x000000, 0.7);
    const panel = this.add.rectangle(640, 360, 420, 340, 0x111827, 0.95).setStrokeStyle(2, 0x4b5563);
    const title = this.add
      .text(640, 210, this.tr('paused'), {
        fontFamily: 'ui-rounded, system-ui, sans-serif',
        fontSize: '42px',
        color: '#fbbf24',
        fontStyle: 'bold',
      })
      .setOrigin(0.5, 0.5);
    this.pauseContainer.add([bg, panel, title]);

    const btn = (
      y: number,
      label: string,
      cb: () => void,
    ): void => {
      const b = this.add
        .text(640, y, label, {
          fontFamily: 'ui-rounded, system-ui, sans-serif',
          fontSize: '24px',
          color: '#ffffff',
          fontStyle: 'bold',
        })
        .setOrigin(0.5, 0.5)
        .setInteractive({ useHandCursor: true });
      b.on('pointerdown', () => {
        audio.playButton();
        cb();
      });
      this.pauseContainer.add(b);
      const rect = this.add.rectangle(640, y, 320, 44, 0x7c3aed, 0.9).setDepth(399);
      rect.setInteractive({ useHandCursor: true });
      rect.on('pointerdown', () => {
        audio.playButton();
        cb();
      });
      this.pauseContainer.add(rect);
    };
    btn(300, this.tr('resume'), () => this.hidePause());
    btn(360, this.tr('restart'), () => this.scene.restart());
    btn(420, this.tr('quit_to_menu'), () => {
      document.getElementById('game-container')?.classList.remove('playing');
      this.scene.start('MenuScene');
    });
  }

  private hidePause(): void {
    this.paused = false;
    if (this.pauseContainer) {
      this.pauseContainer.destroy();
    }
  }

  private doEndRound(): void {
    if (this.ending) return;
    this.ending = true;
    this.gameActive = false;
    audio.playGameOver();
    this.spawnFeatherstorm();
    this.cameras.main.shake(120, 0.008);
    document.getElementById('game-container')?.classList.remove('playing');
    const modeCfg = MODES.find((m) => m.id === this.modeId);
    const durationSec = Math.round(this.elapsedMs / 1000);
    const accuracy = this.totalShots > 0 ? this.totalHits / this.totalShots : 0;
    const perfectRatio = this.totalHits > 0 ? this.perfectHits / this.totalHits : 0;
    const rank = getRank(this.score, accuracy, perfectRatio);
    const avgReaction =
      this.reactionSamples.length > 0
        ? Math.round(
            this.reactionSamples.reduce((a, b) => a + b, 0) / this.reactionSamples.length,
          )
        : 0;

    const stats: RoundStats = {
      mode: this.modeId,
      map: this.mapId,
      score: this.score,
      shots: this.totalShots,
      hits: this.totalHits,
      misses: this.totalMisses,
      perfectHits: this.perfectHits,
      maxCombo: this.maxCombo,
      maxComboStreak: this.maxCombo,
      mostValuableHit: this.mostValuableHit,
      avgReactionMs: avgReaction,
      totalReactionMs: this.reactionSamples.reduce((a, b) => a + b, 0),
      hitTargetTypes: [...this.hitTargetTypes],
      hitGolden: this.hitGolden,
      hitDuringStorm: this.hitDuringStorm,
      chainCount: this.chainCount,
      maxChainLength: this.maxChainLength,
      bossesDefeated: this.bossesDefeated,
      durationSec,
      endlessSurvivedSec: this.modeId === 'endless' ? durationSec : 0,
      date: new Date().toISOString(),
      seed: this.seed,
      accuracy,
    };

    // Save handling
    this.save = loadSave();
    const previousBest = this.save.bestScore;
    const isNewRecord = this.score > previousBest;
    // Update totals
    this.save.totalGames++;
    this.save.totalShots += this.totalShots;
    this.save.totalHits += this.totalHits;
    this.save.totalMisses += this.totalMisses;
    this.save.totalPerfectHits += this.perfectHits;
    this.save.totalScore += this.score;
    if (this.hitGolden) this.save.hitGoldenTotal++;
    this.save.bossesDefeatedTotal += this.bossesDefeated;
    this.save.chainReactionsTotal += this.chainCount;
    this.save.maxChainLengthTotal = Math.max(
      this.save.maxChainLengthTotal,
      this.maxChainLength,
    );
    if (this.totalMisses === 0 && this.totalShots > 0) {
      this.save.gamesWithoutMiss++;
    }
    const xpGain = xpForRound(this.score, this.totalHits, rank);
    this.save.xp += xpGain;
    this.save.feathers += feathersForScore(this.score);

    // Highscores
    const highscoreEntry = {
      score: this.score,
      mode: this.modeId,
      map: this.mapId,
      date: new Date().toISOString().slice(0, 10),
    };
    this.save.highscores.push(highscoreEntry);
    this.save.highscores.sort((a, b) => b.score - a.score);
    this.save.highscores = this.save.highscores.slice(0, 20);
    if (this.score > this.save.bestScore) {
      this.save.bestScore = this.score;
      this.save.bestScoreMode = this.modeId;
    }
    // Map unlocks
    const wasUnlockedSturm = this.save.unlockedMaps.includes('sturmklippen');
    unlockMap(this.save, 'sturmklippen');
    if (!wasUnlockedSturm) {
      // unlocked after first game
    }
    if (this.score >= 800) {
      unlockMap(this.save, 'mondbruch');
    }
    // Daily record
    if (this.modeId === 'daily') {
      const today = todayKey();
      this.save.dailyPlayed[today] = true;
      const prevDaily = this.save.dailyRecords[today] ?? 0;
      if (this.score > prevDaily) {
        this.save.dailyRecords[today] = this.score;
      }
    } else {
      const today = todayKey();
      this.save.dailyPlayed[today] = this.save.dailyPlayed[today] ?? false;
    }
    this.save.lastPlayedDate = new Date().toISOString().slice(0, 10);
    saveSave(this.save);

    // Achievements
    const newlyUnlocked = checkAchievements(this.save, {
      lastScore: this.score,
      lastRank: rank,
      lastPerfectHits: this.perfectHits,
      lastMaxCombo: this.maxCombo,
      lastAccuracy: accuracy,
      lastMisses: this.totalMisses,
      lastHitGolden: this.hitGolden,
      lastBossDefeated: this.hasBossDefeated,
      lastChainLength: Math.max(this.lastChainLength, this.maxChainLength),
      totalGamesAfter: this.save.totalGames,
    });
    if (newlyUnlocked.length > 0) {
      this.save.unlockedAchievements.push(...newlyUnlocked);
      saveSave(this.save);
    }
    void modeCfg;

    gameState.setLastResult(stats, rank, isNewRecord);
    this.time.delayedCall(900, () => {
      this.scene.start('ResultScene');
    });
  }
}