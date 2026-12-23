/**
 * The main gameplay scene: spawns, shooting, scoring, events, props, chains,
 * bosses, weather and the bridge to the DOM HUD.
 */
import Phaser from 'phaser';
import { BALANCE, GAME_H, GAME_W, modeDurationMs } from '../config/balance';
import { MAPS } from '../config/maps';
import { MODES } from '../config/modes';
import { SPECIES } from '../config/species';
import { EventBus } from '../core/bus';
import { clamp } from '../core/math';
import { SPECIES_LIST } from '../config/species';
import { buildBackgroundLayers, ensureFogTexture, type BackgroundLayers } from '../gfx/backgrounds';
import {
  generateBirdTextures,
  generateEventTextures,
  generateGunTexture,
  generateParticleTextures,
  generatePropTexture,
} from '../gfx/textures';
import { ComboTracker } from '../systems/combo';
import { DifficultyDirector } from '../systems/director';
import { ChainTracker } from '../systems/chains';
import {
  comboMultiplier,
  computeHitScoreWith,
  hitQuality,
  multikillBonus,
  noMissBonus,
  comboStreakBonus,
  perfectStreakBonus,
} from '../systems/scoring';
import { SpawnDirector, phaseForTime, type SpawnRequest } from '../systems/spawner';
import { buildPath } from '../systems/paths';
import { Rng } from '../core/rng';
import {
  accuracyOf,
  createRoundStats,
  feathersFromScore,
  registerHitSpecies,
  registerReaction,
  updateBestHit,
  xpFromScore,
} from '../systems/roundStats';
import { computeRank } from '../systems/ranks';
import { Weapon } from '../systems/weapon';
import { dailySeed } from '../core/rng';
import type { MapId, ModeId, RoundStats, Settings, SpeciesId } from '../core/types';
import { Target } from './Target';
import { EnvironmentProp } from './Props';
import { FxManager } from './Fx';
import type { GameUiEvents, HudState } from './gameEvents';
import type { AudioManager } from '../audio/manager';
import type { SaveManager } from '../save/storage';
import type { TranslateFn } from '../i18n/strings';

export interface GameServices {
  audio: AudioManager;
  save: SaveManager;
  t: TranslateFn;
  settings: Settings;
}

export interface GameSceneData {
  mode: ModeId;
  mapId: MapId;
  seed?: number;
  tutorial?: boolean;
}

interface SwarmState {
  total: number;
  killed: number;
  firstKillAt: number;
}

interface DynamicProp {
  prop: EnvironmentProp;
  vx: number;
  vy: number;
  ttl: number;
}

export class GameScene extends Phaser.Scene {
  // services
  private audio!: AudioManager;
  private save!: SaveManager;
  private t!: TranslateFn;
  private settings!: Settings;

  // round config
  private mode!: ModeId;
  private mapId!: MapId;
  private seed = 0;
  private durationMs = 0;
  private bonusTimeMs = 0;

  // clocks
  private gameClock = 0;
  private timeScale = 1;
  private slowmoUntil = 0;
  private hitstopUntil = 0;
  private paused = false;
  private over = false;

  // systems
  public bus = new EventBus<GameUiEvents>();
  private weapon!: Weapon;
  private combo!: ComboTracker;
  private stats!: RoundStats;
  private spawner!: SpawnDirector;
  private director!: DifficultyDirector;
  private chains!: ChainTracker;
  private fx!: FxManager;

  // world
  private layers!: BackgroundLayers;
  private fogSprites: Phaser.GameObjects.Image[] = [];
  private fogBaseAlpha = 0.4;
  private props: EnvironmentProp[] = [];
  private dynamicProps: DynamicProp[] = [];
  private targets: Target[] = [];
  private pool = new Map<string, Target[]>();
  private poolSize = 0;
  private boss: Target | null = null;

  // scoring state
  private score = 0;
  private scoreDisplay = 0;
  private eventMultiplier = 1;
  private multBoostUntil = 0;
  private swarms = new Map<number, SwarmState>();
  private killTimes: number[] = [];
  private recentMisses: number[] = [];
  private directorTick = 0;
  private hudTick = 0;
  private debugTick = 0;

  // event state
  private activeEventId: string | null = null;
  private lightningNext = 0;
  private balloonNext = 0;
  private frogNext = 0;

  // input
  private pointerWorld = { x: GAME_W / 2, y: GAME_H / 2 };
  private pointerMovedPx = 0;
  private reloadKey = 'KeyR';
  private pauseKey = 'Escape';
  private gamepadPrevButtons: boolean[] = [];
  private hitboxGraphics?: Phaser.GameObjects.Graphics;
  private showHitboxes = false;

  // tutorial
  private tutorialActive = false;
  private tutorialStep = 0;

  // parallax
  private parallaxX = 0;
  private parallaxY = 0;

  // misc
  private rewardRng!: Rng;
  private decoyHits = 0;
  private chainsCompletedCount = 0;
  private bossIllusions: Target[] = [];

  constructor() {
    super('Game');
  }

  init(data: GameSceneData): void {
    this.mode = data.mode;
    this.mapId = data.mapId;
    const services = this.game.registry.get('services') as GameServices;
    this.audio = services.audio;
    this.save = services.save;
    this.t = services.t;
    this.settings = { ...services.settings };

    const modeCfg = MODES[this.mode];
    this.seed =
      data.seed ??
      (this.mode === 'daily'
        ? dailySeed(new Date(), this.mapId)
        : (Math.random() * 0xffffffff) >>> 0);
    this.durationMs = modeDurationMs(this.mode);
    this.bonusTimeMs = 0;

    // reset state
    this.gameClock = 0;
    this.timeScale = 1;
    this.slowmoUntil = 0;
    this.hitstopUntil = 0;
    this.paused = false;
    this.over = false;
    this.score = 0;
    this.scoreDisplay = 0;
    this.eventMultiplier = 1;
    this.multBoostUntil = 0;
    this.swarms.clear();
    this.killTimes = [];
    this.recentMisses = [];
    this.activeEventId = null;
    this.targets = [];
    this.boss = null;
    this.tutorialActive = Boolean(data.tutorial) && !this.save.data.profile.tutorialDone;
    this.tutorialStep = 0;

    this.weapon = new Weapon({
      magSize: BALANCE.weapon.magSize,
      reloadMs: this.mode === 'precision' ? BALANCE.precision.reloadMs : BALANCE.weapon.reloadMs,
      fireCooldownMs: BALANCE.weapon.fireCooldownMs,
      autoReload: modeCfg.autoReload,
      totalAmmo: modeCfg.totalAmmo,
    });
    this.combo = new ComboTracker(
      BALANCE.combo.windowMs * modeCfg.comboWindowScale,
      modeCfg.zen === true,
    );
    this.stats = createRoundStats(this.mode, this.mapId, this.seed);
    this.stats.isDaily = this.mode === 'daily';
    if (this.mode === 'daily') {
      this.stats.dailyKey = new Date().toISOString().slice(0, 10);
    }
    this.spawner = new SpawnDirector(
      this.seed,
      this.mode,
      this.mapId,
      this.save.data.profile.level,
    );
    this.rewardRng = new Rng((this.seed ^ 0xbeef123) >>> 0);
    this.decoyHits = 0;
    this.chainsCompletedCount = 0;
    this.bossIllusions = [];
    this.director = new DifficultyDirector(modeCfg.directorEnabled);
    this.chains = new ChainTracker(MAPS[this.mapId]);
    this.reloadKey = this.settings.reloadKey;
    this.pauseKey = this.settings.pauseKey;
    this.showHitboxes = this.settings.showHitboxes;
  }

  create(): void {
    const map = MAPS[this.mapId];

    // textures
    for (const sp of SPECIES_LIST) {
      if (sp.boss || sp.maps?.includes(this.mapId) || !sp.maps) {
        generateBirdTextures(this.textures, sp.id);
      }
    }
    generateParticleTextures(this.textures);
    generateEventTextures(this.textures);
    generateGunTexture(this.textures);
    ensureFogTexture(this.textures);
    for (const prop of map.props) generatePropTexture(this.textures, prop.kind);

    // background
    this.layers = buildBackgroundLayers(this, this.mapId);

    // fog blobs
    this.fogBaseAlpha = map.fogAmount * 0.5;
    for (let i = 0; i < 7; i++) {
      const fog = this.add
        .image(Math.random() * GAME_W, 380 + Math.random() * 220, 'fog_blob')
        .setDepth(600 + i * 5);
      fog.setTint(Phaser.Display.Color.HexStringToColor(map.fogColor).color);
      fog.setAlpha(this.fogBaseAlpha * (0.5 + Math.random() * 0.5));
      const s = 2.2 + Math.random() * 2.4;
      fog.setScale(s, s * 0.7);
      fog.setData('speed', 6 + Math.random() * 14);
      fog.setData('baseY', fog.y);
      this.fogSprites.push(fog);
    }

    // props
    this.props = map.props.map((def) => new EnvironmentProp(this, def));

    // fx
    this.fx = new FxManager(this, {
      quality: this.settings.quality,
      particleDensity: this.settings.particleDensity,
      shakeIntensity: this.settings.shakeIntensity,
      reducedMotion: this.settings.reducedMotion,
      reducedFlashes: this.settings.reducedFlashes,
      highContrastPopups: this.settings.highContrastPopups,
    });
    this.fx.attachGun(GAME_W - 150, GAME_H + 30);

    // hitbox debug graphics
    this.hitboxGraphics = this.add.graphics().setDepth(990);

    // ambient leaves for moor/cliffs
    if (this.mapId !== 'moon') this.fx.setLeaves(true);
    if (this.mapId === 'moon') this.fx.setFireflies(true);

    // input
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', this.onPointerDown, this);
    this.input.on('pointermove', this.onPointerMove, this);
    this.input.keyboard?.on('keydown', this.onKeyDown, this);
    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this);

    // audio
    this.audio.startAmbience(this.mapId);
    this.audio.startMusic(this.mode === 'zen' ? 'calm' : 'build');

    // go banner
    this.bus.emit('hud:banner', {
      text: this.t('game.getReady'),
      durationMs: 900,
    });
    this.time.delayedCall(950, () => {
      this.bus.emit('hud:banner', { text: this.t('game.go'), color: '#ffd75e', durationMs: 700 });
      this.audio.playUI('click');
    });

    if (this.tutorialActive) {
      this.bus.emit('tutorial:step', { step: 1, text: this.t('tutorial.step1') });
    }

    this.events.once('shutdown', this.cleanup, this);
  }

  // ------------------------------------------------------------- input ----

  private onPointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.over || this.paused) return;
    this.audio.init();
    if (pointer.rightButtonDown()) {
      this.manualReload();
      return;
    }
    if (!pointer.leftButtonDown()) return;
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    this.fire(world.x, world.y);
  }

  private onPointerMove(pointer: Phaser.Input.Pointer): void {
    const world = pointer.positionToCamera(this.cameras.main) as Phaser.Math.Vector2;
    const dx = world.x - this.pointerWorld.x;
    const dy = world.y - this.pointerWorld.y;
    this.pointerMovedPx += Math.hypot(dx, dy);
    this.pointerWorld.x = world.x;
    this.pointerWorld.y = world.y;
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.code === this.reloadKey) {
      this.manualReload();
    } else if (event.code === this.pauseKey || event.code === 'KeyP') {
      this.togglePause();
    } else if (event.code === 'F3') {
      this.showHitboxes = !this.showHitboxes;
    }
  }

  private onResize(): void {
    // Phaser FIT handles scaling; nothing to do
  }

  private pollGamepad(): void {
    if (!('getGamepads' in navigator)) return;
    const pads = navigator.getGamepads();
    const pad = pads?.[0];
    if (!pad) return;
    const buttons = pad.buttons.map((b) => b.pressed);
    // fire: button 0 (trigger)
    if (buttons[0] && !this.gamepadPrevButtons[0]) {
      this.fire(this.pointerWorld.x, this.pointerWorld.y);
    }
    // reload: button 2
    if (buttons[2] && !this.gamepadPrevButtons[2]) {
      this.manualReload();
    }
    // pause: button 9 (start)
    if (buttons[9] && !this.gamepadPrevButtons[9]) {
      this.togglePause();
    }
    // aim: left stick moves the virtual pointer
    const ax = pad.axes[0] ?? 0;
    const ay = pad.axes[1] ?? 0;
    if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) {
      this.pointerWorld.x = clamp(this.pointerWorld.x + ax * 14, 0, GAME_W);
      this.pointerWorld.y = clamp(this.pointerWorld.y + ay * 14, 0, GAME_H);
    }
    this.gamepadPrevButtons = buttons;
  }

  private manualReload(): void {
    if (this.over || this.paused) return;
    const now = this.time.now;
    if (this.weapon.isReloading) {
      // tactical cancel
      if (this.weapon.cancelReload(now)) {
        this.audio.playUI('back');
      }
      return;
    }
    const res = this.weapon.startReload(now);
    if (res.ok) {
      this.audio.playReloadStart();
    } else if (res.reason === 'full') {
      this.audio.playUI('deny');
    }
  }

  // ------------------------------------------------------------- firing ---

  private fire(px: number, py: number): void {
    const now = this.time.now;
    const result = this.weapon.fire(now);
    if (!result.ok) {
      if (result.reason === 'empty') {
        this.audio.playDryFire();
        this.bus.emit('hud:banner', {
          text: this.t('hud.empty', { key: this.keyName(this.reloadKey) }),
          durationMs: 900,
          color: '#ff8888',
        });
        // precision mode: out of ammo entirely → round over
        if (this.weapon.totalAmmo !== undefined && this.weapon.totalAmmo <= 0) {
          this.endRound('ammo');
        }
      }
      return;
    }

    this.stats.shotsFired += 1;
    this.audio.playShot();
    const tip = this.fx.getGunTip();
    this.fx.gunFire(tip.x, tip.y);
    this.fx.shake(70, 0.35);
    this.hitstop(BALANCE.hitstopMs);

    // --- target hit detection (frontmost first; bosses included)
    const sorted = [...this.targets].sort((a, b) => b.sprite.depth - a.sprite.depth);
    for (const target of sorted) {
      const info = target.takeHit(px, py);
      if (!info) continue;
      this.onTargetHit(target, info);
      this.bus.emit('shot', { x: px, y: py, hit: true, perfect: info.perfect });
      return;
    }

    // --- prop hit detection
    const sortedProps = [...this.props, ...this.dynamicProps.map((d) => d.prop)].sort(
      (a, b) => b.sprite.depth - a.sprite.depth,
    );
    for (const prop of sortedProps) {
      if (!prop.contains(px, py)) continue;
      this.onPropHit(prop, px, py);
      this.bus.emit('shot', { x: px, y: py, hit: true, perfect: false });
      return;
    }

    // --- miss
    this.onMiss(px, py);
    this.bus.emit('shot', { x: px, y: py, hit: false, perfect: false });
  }

  private keyName(code: string): string {
    return code.replace('Key', '');
  }

  private onTargetHit(
    target: Target,
    info: { precision: number; perfect: boolean; worldX: number; worldY: number },
  ): void {
    const sp = target.species;

    // ---- decoy penalty
    if (sp.decoy && !target.isIllusion) {
      const penalty = BALANCE.scoring.decoyPenalty;
      this.score = Math.max(0, this.score + penalty);
      this.combo.registerMiss(this.gameClock);
      this.decoyHits += 1;
      this.audio.playDecoy();
      this.fx.cameraFlash(0xff5555, 160);
      this.fx.shake(160, 0.6);
      this.fx.popup(target.x, target.y - 40, this.t('hud.decoy'), { color: '#ff6b6b', big: true });
      this.fx.popup(target.x, target.y, `${penalty}`, { color: '#ff6b6b' });
      this.fx.featherBurst(target.x, target.y, 0x41414e, true);
      target.kill(this, false);
      this.releaseTarget(target);
      this.bus.emit('toast', { text: this.t('species.deceiver.desc'), kind: 'bad' });
      return;
    }

    // ---- illusion (nightshade duplicate)
    if (target.isIllusion) {
      this.fx.burst('ghost', target.x, target.y, { quantity: 12 });
      this.audio.playUI('deny');
      this.fx.popup(target.x, target.y - 30, this.t('species.bossNightshade.desc'), {
        color: '#9fd8ff',
        size: 16,
      });
      target.despawnInstant();
      this.releaseTarget(target);
      return;
    }

    const quality = hitQuality(info.precision, sp.perfectRatio);
    const applyResult = target.applyHit(this.gameClock, this);

    // plate hit: partial score + clank
    if (!applyResult.killed) {
      const plateScore = sp.armor?.plateScore ?? 30;
      this.addScore(plateScore, target, false);
      this.audio.playHit(2);
      this.fx.burst('sparks', info.worldX, info.worldY, { quantity: 8 });
      if (sp.armor && sp.armor.plateCount > 0) {
        this.fx.burst('wood', target.x, target.y, { quantity: 4, tint: 0x8f9dab });
      }
      this.fx.hitRing(info.worldX, info.worldY, false);
      this.combo.registerHit(this.gameClock, false);
      this.stats.shotsHit += 1;
      registerHitSpecies(this.stats, target.speciesId);
      if (target.isBoss) this.audio.playBossHit();
      else this.fx.shake(50, 0.2);
      return;
    }

    // ---- kill!
    this.stats.shotsHit += 1;
    registerHitSpecies(this.stats, target.speciesId);
    registerReaction(this.stats, target.aliveMs);

    const timeLeftFrac = Number.isFinite(this.durationMs)
      ? clamp(1 - (this.gameClock + this.bonusTimeMs) / (this.durationMs + this.bonusTimeMs), 0, 1)
      : 1;

    const breakdown = computeHitScoreWith(
      {
        baseScore: sp.baseScore,
        targetSpeed: target.speed,
        depth: target.depth,
        scale: target.renderScale,
        precision: info.precision,
        comboBefore: this.combo.count,
        timeLeftFrac,
        eventMultiplier: this.currentEventMultiplier(),
        centerDistancePx: Math.hypot(info.worldX - GAME_W / 2, info.worldY - GAME_H / 2),
      },
      quality,
    );

    // combo & streaks
    const newCombo = this.combo.registerHit(this.gameClock, quality === 'perfect');
    let bonus = 0;
    const streakBonus = comboStreakBonus(newCombo);
    bonus += streakBonus;
    const pStreakBonus = perfectStreakBonus(this.combo.perfectStreak);
    bonus += pStreakBonus;
    const nmBonus = noMissBonus(this.combo.noMissStreak);
    bonus += nmBonus;

    // multikill
    this.killTimes.push(this.gameClock);
    this.killTimes = this.killTimes.filter(
      (t) => this.gameClock - t <= BALANCE.scoring.multikillWindowMs,
    );
    const mkBonus = multikillBonus(this.killTimes.length);
    bonus += mkBonus;

    // swarm tracking
    if (target.swarmId !== null) {
      const swarm = this.swarms.get(target.swarmId);
      if (swarm) {
        if (swarm.killed === 0) swarm.firstKillAt = this.gameClock;
        swarm.killed += 1;
        this.stats.swarmKills += 1;
        if (swarm.killed >= swarm.total) {
          const fast = this.gameClock - swarm.firstKillAt <= BALANCE.scoring.swarmWindowMs;
          bonus += BALANCE.scoring.swarmBonus;
          if (fast) this.stats.swarmFastKills += 1;
          this.swarms.delete(target.swarmId);
          this.fx.confettiRain(target.x, target.y);
          this.fx.popup(GAME_W / 2, 180, this.t('hud.swarmBonus'), { big: true, color: '#7ae85d' });
          this.audio.playCombo(8);
        }
      }
    }

    // trickshot: perfect + longshot together
    let trickshot = false;
    if (breakdown.perfect && breakdown.longshot) {
      trickshot = true;
      bonus += Math.round(sp.baseScore * BALANCE.scoring.trickshotBonus);
      this.stats.trickshots += 1;
    }
    if (breakdown.longshot) this.stats.longshots += 1;

    const total = breakdown.total + bonus;
    this.addScore(total, target, true);

    // stats bookkeeping
    if (quality === 'perfect') this.stats.perfectHits += 1;
    updateBestHit(this.stats, target.speciesId, total);
    if (
      target.speciesId === 'goldbeak' &&
      (this.activeEventId === 'storm' || this.activeEventId === 'rainFront')
    ) {
      this.stats.goldDuringStorm += 1;
    }

    // ---- feedback
    const pitch = sp.sounds.hitPitch;
    this.audio.playHit(quality === 'perfect' ? 1 : 0, pitch);
    if (quality === 'perfect') this.audio.playCaw(sp.sounds.cawKey, 0.1);
    this.fx.hitRing(info.worldX, info.worldY, quality === 'perfect');
    this.fx.featherBurst(
      target.x,
      target.y,
      Phaser.Display.Color.HexStringToColor(sp.palette.body).color,
      target.isBoss,
    );
    if (target.speciesId === 'goldbeak') {
      this.fx.goldBurst(target.x, target.y);
      this.audio.playGold();
    }
    if (target.isBoss) {
      this.audio.playBossDown();
      this.fx.shake(400, 1);
      this.hitstop(BALANCE.bossHitstopMs);
      this.fx.confettiRain(target.x, target.y);
    } else {
      this.fx.shake(quality === 'perfect' ? 120 : 80, quality === 'perfect' ? 0.5 : 0.3);
      this.hitstop(quality === 'perfect' ? BALANCE.hitstopMs : BALANCE.hitstopMs / 2);
    }

    // popups
    this.fx.popup(target.x, target.y - 30, `+${total}`, {
      big: total >= 400,
      color: quality === 'perfect' ? '#ffd75e' : total >= 200 ? '#ffb84f' : '#ffffff',
    });
    if (quality === 'perfect') {
      this.fx.popup(target.x, target.y - 66, this.t('hud.perfect'), { color: '#ffd75e', size: 20 });
    }
    if (breakdown.longshot) {
      this.fx.popup(target.x, target.y - 90, this.t('hud.longshot'), {
        color: '#8fd6ee',
        size: 18,
      });
    }
    if (trickshot) {
      this.fx.popup(GAME_W / 2, 220, this.t('hud.trickshot'), { big: true, color: '#c58fe8' });
    }
    if (mkBonus > 0) {
      this.fx.popup(target.x + 60, target.y + 10, this.t('hud.multikill'), {
        color: '#ff9f1c',
        size: 20,
      });
    }
    if (streakBonus + pStreakBonus + nmBonus > 0) {
      this.fx.popup(
        target.x - 70,
        target.y + 10,
        this.t('hud.streak', { points: streakBonus + pStreakBonus + nmBonus }),
        { color: '#7ae85d', size: 18 },
      );
    }
    // breakdown for valuable hits
    if (total >= 500 || target.isBoss) {
      const lines = breakdown.factors
        .filter((f) => f.mult !== 1)
        .slice(0, 4)
        .map((f) => `${f.key} ×${f.mult.toFixed(2)}`);
      if (bonus > 0) lines.push(`bonus +${bonus}`);
      if (lines.length > 0) this.fx.breakdown(target.x, target.y + 40, lines);
    }

    // combo milestone sound
    if (newCombo > 0 && newCombo % BALANCE.combo.streakBonusEvery === 0) {
      this.audio.playCombo(newCombo);
    }

    // humor reaction text (rare, small)
    if (Math.random() < 0.25) {
      this.fx.popup(target.x + (Math.random() * 60 - 30), target.y + 46, this.t(sp.reactionKey), {
        color: '#e8dcc8',
        size: 14,
        life: 900,
      });
    }

    // death animation & release (bosses are handled by their onBossDefeated callback)
    if (!target.isBoss) {
      target.kill(this, false);
      this.time.delayedCall(950, () => this.releaseTarget(target));
    }
  }

  private onPropHit(prop: EnvironmentProp, px: number, py: number): void {
    const now = this.gameClock;
    const result = prop.react(this, this.chains, now);
    this.stats.shotsHit += 1; // props count as hits for accuracy
    if (result.score > 0) {
      this.addScore(Math.round(result.score * this.currentEventMultiplier()), prop.sprite, false);
      this.fx.popup(
        prop.sprite.x,
        prop.sprite.y - 40,
        `+${Math.round(result.score * this.currentEventMultiplier())}`,
        {
          color: '#e8dcc8',
          size: 18,
        },
      );
    }
    if (result.revealed) {
      this.stats.hiddenObjectsFound.push(`${this.mapId}:${prop.def.id}`);
      this.bus.emit('toast', { text: this.t('chain.station.hollow'), kind: 'secret' });
    }

    // effect sounds & particles
    switch (result.effect) {
      case 'splash':
        this.audio.playProp('splash');
        this.fx.burst('splash', px, py, { quantity: 14 });
        break;
      case 'spore':
        this.audio.playProp('spore');
        this.fx.burst('spores', px, py, { quantity: 14 });
        if (prop.def.humorKey)
          this.fx.popup(px, py - 50, this.t(prop.def.humorKey), { size: 15, color: '#d9b45f' });
        break;
      case 'clatter':
        this.audio.playProp('clatter');
        break;
      case 'ring':
        this.audio.playProp('ring');
        this.fx.burst('sparks', px, py, { quantity: 8, tint: 0xffd75e });
        break;
      case 'break':
        this.audio.playProp('break');
        this.fx.burst('wood', px, py, { quantity: 10 });
        if (prop.def.humorKey) this.fx.popup(px, py - 50, this.t(prop.def.humorKey), { size: 15 });
        break;
      case 'light':
        this.audio.playProp('light');
        this.fx.burst('sparks', px, py, { quantity: 10, tint: 0xffd75e });
        break;
      case 'startle':
        this.audio.playProp('startle');
        if (prop.def.humorKey) this.fx.popup(px, py - 50, this.t(prop.def.humorKey), { size: 15 });
        // scare nearby birds
        for (const t of this.targets) {
          if (t.alive && Math.hypot(t.x - px, t.y - py) < 260) t.startle(this, this.gameClock);
        }
        break;
      case 'confetti':
        this.audio.playProp('confetti');
        this.fx.confettiRain(px, py);
        break;
      case 'slowmo':
        this.audio.playEventSting('timeRift');
        this.triggerSlowmo(BALANCE.slowmo.durationMs);
        this.fx.popup(px, py - 60, this.t('event.timeRift'), { color: '#8fe3ff', big: true });
        break;
      case 'humor':
        this.audio.playProp('humor');
        if (prop.def.humorKey) this.fx.popup(px, py - 50, this.t(prop.def.humorKey), { size: 15 });
        break;
      default:
        this.audio.playProp('wobble');
    }

    // chain reactions
    const chain = result.chainResult;
    if (chain.accepted && chain.chainId) {
      this.stats.chainStations += 1;
      this.stats.bestChainStations = Math.max(
        this.stats.bestChainStations,
        this.chains.stationsHit(chain.chainId),
      );
      if (chain.stationLabel) {
        this.bus.emit('toast', { text: this.t(chain.stationLabel), kind: 'info' });
      }
      if (chain.completedChain) {
        this.stats.eventBonuses += chain.completedChain.rewardScore;
        this.chainsCompletedCount += 1;
        this.addScore(chain.completedChain.rewardScore, prop.sprite, false);
        this.bus.emit('toast', {
          text: this.t('chainCompleted', { name: this.t(chain.completedChain.nameKey) }),
          kind: 'good',
        });
        this.applyChainReward(chain.completedChain.rewardEffect, px, py);
        this.audio.playLevelUp();
      }
    }
  }

  private applyChainReward(reward: string, x: number, y: number): void {
    switch (reward) {
      case 'goldenSwarm': {
        this.fx.popup(GAME_W / 2, 200, this.t('chainReward.goldenSwarm'), {
          big: true,
          color: '#ffd75e',
        });
        for (let i = 0; i < 4; i++) {
          this.time.delayedCall(400 + i * 500, () => {
            this.spawnSingle('goldbeak', 0);
          });
        }
        break;
      }
      case 'timeSlow':
        this.triggerSlowmo(BALANCE.slowmo.durationMs * 1.4);
        this.fx.popup(GAME_W / 2, 200, this.t('chainReward.timeSlow'), {
          big: true,
          color: '#8fe3ff',
        });
        break;
      case 'bonusTime':
        if (Number.isFinite(this.durationMs)) {
          this.bonusTimeMs += 5000;
          this.audio.playTimeBonus();
          this.fx.popup(GAME_W / 2, 200, this.t('chainReward.bonusTime'), {
            big: true,
            color: '#7ae85d',
          });
        }
        break;
      case 'multBoost':
        this.multBoostUntil = this.gameClock + 8000;
        this.fx.popup(GAME_W / 2, 200, this.t('chainReward.multBoost'), {
          big: true,
          color: '#ff9f1c',
        });
        break;
      case 'confetti':
        this.fx.confettiRain(x, y);
        this.fx.popup(GAME_W / 2, 200, this.t('chainReward.confetti'), {
          big: true,
          color: '#ff6b6b',
        });
        break;
      case 'secret': {
        this.fx.confettiRain(x, y);
        this.fx.popup(GAME_W / 2, 200, this.t('chainReward.secret'), {
          big: true,
          color: '#c58fe8',
        });
        const secretKey = `${this.mapId}:secret`;
        if (!this.stats.secretsFound.includes(secretKey)) {
          this.stats.secretsFound.push(secretKey);
        }
        break;
      }
    }
  }

  private onMiss(px: number, py: number): void {
    this.stats.shotsMissed += 1;
    this.recentMisses.push(this.gameClock);
    this.recentMisses = this.recentMisses.filter((t) => this.gameClock - t < 10_000);
    const res = this.combo.registerMiss(this.gameClock);
    if (res.damaged && this.combo.count === 0 && res.expired === false) {
      // subtle feedback only – one mistake must not feel catastrophic
      this.fx.popup(px, py - 20, this.t('hud.missCombo'), { color: '#ff9e9e', size: 15 });
    }
    this.audio.playUI('back');
    // startle nearby birds
    for (const target of this.targets) {
      if (target.alive && Math.hypot(target.x - px, target.y - py) < 200) {
        target.startle(this, this.gameClock);
      }
    }
    // endless miss limit
    const limit = MODES[this.mode].missLimit;
    if (limit !== undefined && this.stats.shotsMissed >= limit) {
      this.endRound('misses');
    }
  }

  private addScore(points: number, _at?: unknown, _countAsHit = false): void {
    this.score += points;
  }

  private currentEventMultiplier(): number {
    let mult = this.eventMultiplier;
    if (this.gameClock < this.multBoostUntil) mult *= 1.5;
    return mult;
  }

  // ------------------------------------------------------------ spawning --

  private acquireTarget(speciesId: SpeciesId): Target {
    const key = speciesId;
    let list = this.pool.get(key);
    if (!list) {
      list = [];
      this.pool.set(key, list);
    }
    const existing = list.pop();
    if (existing) {
      this.poolSize--;
      return existing;
    }
    return new Target(
      this,
      speciesId,
      {
        style: 'linear',
        points: [{ x: 0, y: 0 }],
        ampX: 0,
        ampY: 0,
        freq: 0,
        phase: 0,
        dir: 1,
        durationMs: 1000,
      },
      0,
    );
  }

  private releaseTarget(target: Target): void {
    const idx = this.targets.indexOf(target);
    if (idx >= 0) this.targets.splice(idx, 1);
    if (target.isBoss && this.boss === target) this.boss = null;
    target.despawnInstant();
    const list = this.pool.get(target.speciesId) ?? [];
    if (list.length < 6 && target.sprite.active) {
      list.push(target);
      this.poolSize++;
    } else {
      target.destroy();
    }
  }

  private spawnRequests(reqs: SpawnRequest[]): void {
    for (const req of reqs) {
      const doSpawn = (): void => {
        if (this.over) return;
        this.spawnOne(req);
      };
      if (req.delayMs > 0) this.time.delayedCall(req.delayMs, doSpawn);
      else doSpawn();
    }
  }

  private spawnOne(req: SpawnRequest): void {
    const active = this.targets.filter((t) => t.alive).length;
    if (active >= BALANCE.spawn.maxConcurrentHard + 2) return;
    const target = this.acquireTarget(req.species);
    target.path = req.path;
    target.wind = this.currentWind();
    target.spawn(this.gameClock);
    if (req.formationId !== undefined) {
      target.swarmId = req.formationId;
      let swarm = this.swarms.get(req.formationId);
      if (!swarm) {
        swarm = { total: req.formationTotal ?? 5, killed: 0, firstKillAt: 0 };
        this.swarms.set(req.formationId, swarm);
      }
    }
    this.targets.push(target);
  }

  private spawnSingle(speciesId: SpeciesId, delayMs: number): void {
    const style = this.rewardRng.pick(SPECIES[speciesId].flightStyles) ?? 'linear';
    const path = buildPath(this.rewardRng, style);
    this.time.delayedCall(delayMs, () => {
      if (this.over) return;
      const target = this.acquireTarget(speciesId);
      target.path = path;
      target.wind = this.currentWind();
      target.spawn(this.gameClock);
      this.targets.push(target);
    });
  }

  private currentWind(): { x: number; y: number } {
    if (!this.activeEventId) return { x: 0, y: 0 };
    const ev = this.spawner.events.find((e) => e.event.id === this.activeEventId)?.event;
    if (!ev?.wind) return { x: 0, y: 0 };
    const dir = this.windDirection;
    return { x: ev.wind * 120 * dir, y: ev.wind * 18 };
  }

  private windDirection = 1;

  // -------------------------------------------------------------- events --

  private startEvent(eventId: string): void {
    const scheduled = this.spawner.events.find((e) => e.event.id === eventId);
    if (!scheduled) return;
    const ev = scheduled.event;
    this.activeEventId = eventId;
    this.windDirection = Math.random() < 0.5 ? -1 : 1;
    this.eventMultiplier = ev.scoreMult ?? 1;

    this.bus.emit('hud:banner', {
      text: this.t(ev.announceKey),
      color: MAPS[this.mapId].accent,
      durationMs: 2200,
    });
    this.audio.playEventSting(eventId);
    this.audio.setMusicIntensity(ev.id === 'featherstorm' ? 'finale' : 'event');

    if (ev.fog) this.setFogLevel(this.fogBaseAlpha * ev.fog);
    if (ev.rain) {
      this.fx.setRain(true, ev.wind ? ev.wind * 120 * this.windDirection : 0);
      this.audio.setRain(true, ev.rain);
    }
    if (ev.darkness) this.fx.setDarkness(ev.darkness * 0.55, 1500);
    if (ev.fireflies) this.fx.setFireflies(true);
    if (ev.slowmo) this.triggerSlowmo(ev.durationMs);
    if (ev.lightning) this.lightningNext = this.gameClock + 1200;
    if (ev.balloons) this.balloonNext = this.gameClock + 600;
    if (ev.frogs) this.frogNext = this.gameClock + 800;
    if (ev.massStart) this.fx.shake(300, 0.4);
    if (ev.id === 'featherstorm') {
      this.fx.shake(500, 0.7);
      this.fx.setRain(true, 160 * this.windDirection);
      this.audio.setRain(true, 0.6);
    }
  }

  private endEvent(): void {
    if (!this.activeEventId) return;
    this.activeEventId = null;
    this.eventMultiplier = 1;
    this.lightningNext = 0;
    this.setFogLevel(this.fogBaseAlpha);
    this.fx.setRain(false);
    this.audio.setRain(false);
    this.fx.setDarkness(this.mapId === 'moon' ? 0.18 : 0, 1500);
    this.fx.setFireflies(this.mapId === 'moon');
    this.audio.setMusicIntensity(phaseForTime(this.mode, this.gameClock) >= 4 ? 'climax' : 'build');
    // clear dynamic event props
    for (const d of this.dynamicProps) d.prop.destroy();
    this.dynamicProps = [];
  }

  private setFogLevel(alpha: number): void {
    for (const fog of this.fogSprites) {
      this.tweens.add({
        targets: fog,
        alpha: alpha * (0.5 + Math.random() * 0.5),
        duration: 2000,
      });
    }
  }

  private triggerSlowmo(durationMs: number): void {
    this.timeScale = BALANCE.slowmo.timeScale;
    this.slowmoUntil = this.time.now + durationMs;
    this.audio.playEventSting('timeRift');
  }

  private hitstop(ms: number): void {
    if (this.settings.reducedMotion) return;
    this.hitstopUntil = this.time.now + ms;
  }

  // ---------------------------------------------------------------- boss ---

  private spawnBoss(speciesId: SpeciesId): void {
    const target = this.acquireTarget(speciesId);
    const path = buildPath(this.rewardRng, speciesId === 'bossAcrobat' ? 'zigzag' : 'hover');
    target.path = path;
    target.spawn(this.gameClock);
    target.isBoss = true;
    target.bossHp = target.bossMaxHp;
    target.bossPhase = 1;
    this.targets.push(target);
    this.boss = target;

    target.onBossHit = (t) => {
      this.bus.emit('hud:boss', {
        nameKey: t.species.nameKey,
        hp: t.bossHp,
        maxHp: t.bossMaxHp,
        phase: t.bossPhase,
      });
      this.fx.shake(100, 0.5);
      // phase behaviors
      if (t.bossPhase >= 2) t.path.durationMs = Math.max(2600, t.path.durationMs * 0.8);
    };
    target.onBossPhase = (t, phase) => {
      this.audio.playBossHorn();
      this.fx.cameraFlash(0xffd75e, 200);
      this.bus.emit('hud:banner', {
        text: `${this.t(t.species.nameKey)} – ${this.t('boss.phase')} ${phase}`,
        color: '#ff9e9e',
        durationMs: 1400,
      });
      if (phase === 3 && speciesId === 'bossNightshade') {
        // spawn two illusions
        for (let i = 0; i < 2; i++) {
          const illusion = this.acquireTarget(speciesId);
          illusion.path = {
            ...t.path,
            points: t.path.points.map((p) => ({
              x: p.x + (i === 0 ? -90 : 90),
              y: p.y + (i === 0 ? -40 : 40),
            })),
          };
          illusion.spawn(this.gameClock);
          illusion.isIllusion = true;
          this.targets.push(illusion);
          this.bossIllusions.push(illusion);
        }
      }
      if (phase === 2) {
        // minion burst
        for (let i = 0; i < 2; i++) {
          this.time.delayedCall(300 + i * 400, () => this.spawnSingle('dartfeather', 0));
        }
      }
    };
    target.onBossDefeated = (t) => {
      this.stats.bossesDefeated += 1;
      if (this.combo.noMissStreak > 0) this.stats.bossesNoMiss += 1;
      this.bus.emit('hud:boss', null);
      this.bus.emit('toast', {
        text: this.t('boss.defeated', { name: this.t(t.species.nameKey) }),
        kind: 'good',
      });
      const reward = t.species.baseScore;
      this.addScore(reward, t.sprite, false);
      this.fx.popup(t.x, t.y - 60, `+${reward}`, { big: true, color: '#ffd75e' });
      this.boss = null;
      // pop all illusions
      for (const illusion of this.bossIllusions) {
        this.fx.burst('ghost', illusion.x, illusion.y, { quantity: 10 });
        illusion.despawnInstant();
        this.releaseTarget(illusion);
      }
      this.bossIllusions = [];
      this.time.delayedCall(1500, () => this.releaseTarget(t));
    };

    this.audio.playBossHorn();
    this.fx.setDarkness(0.3, 1200);
    this.time.delayedCall(1400, () => {
      if (!this.over) this.fx.setDarkness(this.mapId === 'moon' ? 0.18 : 0, 1200);
    });
    this.bus.emit('hud:banner', {
      text: this.t('boss.intro', { name: this.t(target.species.nameKey) }),
      color: '#ff6b6b',
      durationMs: 2000,
    });
    this.bus.emit('hud:boss', {
      nameKey: target.species.nameKey,
      hp: target.bossHp,
      maxHp: target.bossMaxHp,
      phase: 1,
    });
  }

  // ------------------------------------------------------- dynamic props --

  private spawnBalloon(): void {
    const def = {
      id: `balloon_${Date.now()}`,
      kind: 'balloon',
      x: 100 + Math.random() * (GAME_W - 200),
      y: GAME_H + 60,
      scale: 0.9,
      hitRadius: 40,
      score: 100,
      effect: 'timeBonus' as const,
      nameKey: 'prop.balloon',
    };
    const prop = new EnvironmentProp(this, def);
    prop.sprite.setDepth(650);
    this.dynamicProps.push({
      prop,
      vx: (Math.random() - 0.5) * 20,
      vy: -60 - Math.random() * 40,
      ttl: 9000,
    });
  }

  private spawnFrog(): void {
    const def = {
      id: `frog_${Date.now()}`,
      kind: 'frog',
      x: 120 + Math.random() * (GAME_W - 240),
      y: 600 + Math.random() * 70,
      scale: 0.8,
      hitRadius: 30,
      score: 60,
      effect: 'humor' as const,
      humorKey: 'reaction.swarmlet',
      nameKey: 'prop.frog',
    };
    const prop = new EnvironmentProp(this, def);
    prop.sprite.setDepth(520);
    this.dynamicProps.push({ prop, vx: 0, vy: 0, ttl: 8000 });
    this.audio.playCaw('ribbit', 0.12);
  }

  // --------------------------------------------------------------- loop ---

  override update(_time: number, delta: number): void {
    if (this.over) return;
    if (this.paused) return;
    const rawDt = Math.min(delta, 50);
    const now = this.time.now;

    // hitstop: freeze the world for a few ms
    if (now < this.hitstopUntil) {
      return;
    }

    // slow motion recovery
    if (this.timeScale < 1 && now >= this.slowmoUntil) {
      this.timeScale = 1;
    }
    const dt = rawDt * this.timeScale;
    this.gameClock += dt;

    // weapon state machine (real time so reload feels responsive)
    const wRes = this.weapon.update(now);
    if (wRes.reloadFinished) this.audio.playReloadFinish();
    if (wRes.autoReloadStarted) this.audio.playReloadStart();

    this.pollGamepad();

    // difficulty director (throttled)
    this.directorTick += rawDt;
    let directorState = this.director.fixed(
      Number.isFinite(this.durationMs) ? this.gameClock / this.durationMs : 0.5,
    );
    if (this.directorTick > 400) {
      this.directorTick = 0;
      const shots = Math.max(1, this.stats.shotsFired);
      directorState = this.director.update(
        {
          accuracy: this.stats.shotsHit / shots,
          combo: this.combo.count,
          recentMisses: this.recentMisses.length,
          timeFrac: Number.isFinite(this.durationMs)
            ? 1 - this.gameClock / (this.durationMs + this.bonusTimeMs)
            : 0.5,
          score: this.score,
        },
        400,
      );
    }

    // events
    const scheduledEvent = this.spawner.activeEventAt(this.gameClock);
    const scheduledId = scheduledEvent?.id ?? null;
    if (scheduledId !== this.activeEventId) {
      if (scheduledId) this.startEvent(scheduledId);
      else this.endEvent();
    }

    // lightning during storm events
    if (this.activeEventId && this.lightningNext > 0 && this.gameClock >= this.lightningNext) {
      const evDef = this.spawner.events.find((e) => e.event.id === this.activeEventId)?.event;
      if (evDef?.lightning) {
        this.fx.lightningFlash(0.5 + Math.random() * 0.3);
        this.audio.playLightning();
        this.lightningNext = this.gameClock + 1800 + Math.random() * 3200;
      }
    }

    // balloon/frog spawners
    if (this.activeEventId === 'balloonBash' && this.gameClock >= this.balloonNext) {
      this.balloonNext = this.gameClock + 1300 + Math.random() * 900;
      this.spawnBalloon();
    }
    if (this.activeEventId === 'frogConcert' && this.gameClock >= this.frogNext) {
      this.frogNext = this.gameClock + 1600 + Math.random() * 1200;
      this.spawnFrog();
    }

    // spawning
    const phase = phaseForTime(this.mode, this.gameClock);
    const spawnReqs = this.spawner.update({
      now: this.gameClock,
      phase,
      timeFrac: Number.isFinite(this.durationMs) ? this.gameClock / this.durationMs : 0.5,
      mapId: this.mapId,
      mode: this.mode,
      activeEvent: scheduledEvent ?? null,
      director: directorState,
      activeCount: this.targets.filter((t) => t.alive).length,
    });
    if (spawnReqs.length > 0) this.spawnRequests(spawnReqs);

    // bosses
    for (const due of this.spawner.dueBosses(this.gameClock)) {
      if (!this.boss) this.spawnBoss(due.species);
    }

    // targets
    for (const target of [...this.targets]) {
      target.update(this.gameClock, dt, this.settings.quality);
      if (target.state === 'gone') this.releaseTarget(target);
    }

    // props
    for (const prop of this.props) prop.update(this.gameClock);
    for (const d of [...this.dynamicProps]) {
      d.ttl -= dt;
      d.prop.sprite.x += (d.vx * dt) / 1000;
      d.prop.sprite.y += (d.vy * dt) / 1000;
      if (d.prop.state !== 'broken' && d.prop.state !== 'idle') {
        // react handles state
      }
      if (d.ttl <= 0 || d.prop.state === 'broken') {
        d.prop.destroy();
        this.dynamicProps.splice(this.dynamicProps.indexOf(d), 1);
      }
    }

    // chains expiry
    this.chains.update(this.gameClock);

    // combo expiry
    const comboRes = this.combo.update(this.gameClock);
    if (comboRes.expired && this.combo.bestCombo >= 6) {
      // gentle feedback
    }

    // fog drift
    for (const fog of this.fogSprites) {
      fog.x += ((fog.getData('speed') as number) * dt) / 1000;
      if (fog.x > GAME_W + 300) fog.x = -300;
      fog.y = (fog.getData('baseY') as number) + Math.sin(this.gameClock / 3000 + fog.x / 200) * 12;
    }

    // parallax toward pointer
    const targetPX = (this.pointerWorld.x / GAME_W - 0.5) * 2;
    const targetPY = (this.pointerWorld.y / GAME_H - 0.5) * 2;
    this.parallaxX += (targetPX - this.parallaxX) * 0.04;
    this.parallaxY += (targetPY - this.parallaxY) * 0.04;
    const drift = Math.sin(this.gameClock / 20_000) * 8;
    this.layers.sky.x = GAME_W / 2 - this.parallaxX * 8 + drift * 0.3;
    this.layers.far.x = GAME_W / 2 - this.parallaxX * 22 + drift;
    this.layers.mid.x = GAME_W / 2 - this.parallaxX * 46 + drift * 1.6;
    this.layers.water.x = GAME_W / 2 - this.parallaxX * 22;
    this.layers.fg.x = GAME_W / 2 + this.parallaxX * 70;
    this.layers.sky.y = GAME_H / 2 - this.parallaxY * 4;
    this.layers.far.y = GAME_H / 2 - this.parallaxY * 10;
    this.layers.mid.y = GAME_H / 2 - this.parallaxY * 18;

    // score display easing
    if (this.scoreDisplay !== this.score) {
      const diff = this.score - this.scoreDisplay;
      this.scoreDisplay += Math.ceil(Math.abs(diff) * 0.15) * Math.sign(diff);
      if (Math.abs(this.score - this.scoreDisplay) < 1) this.scoreDisplay = this.score;
    }

    // HUD sync (throttled ~30Hz)
    this.hudTick += rawDt;
    if (this.hudTick > 33) {
      this.hudTick = 0;
      this.emitHud(phase);
    }

    // debug (4Hz)
    this.debugTick += rawDt;
    if (this.debugTick > 250) {
      this.debugTick = 0;
      this.emitDebug(directorState, phase);
    }

    // hitbox debug drawing
    this.drawHitboxes();

    // tutorial progression
    this.updateTutorial();

    // end conditions
    if (Number.isFinite(this.durationMs)) {
      const total = this.durationMs + this.bonusTimeMs;
      if (this.gameClock >= total) {
        this.endRound(this.mode === 'zen' ? 'zen' : 'time');
      }
    }
    if (
      this.mode === 'precision' &&
      this.weapon.totalAmmo !== undefined &&
      this.weapon.totalAmmo <= 0 &&
      this.weapon.mag <= 0 &&
      !this.weapon.isReloading
    ) {
      this.endRound('ammo');
    }
  }

  private emitHud(phase: number): void {
    const remaining = Number.isFinite(this.durationMs)
      ? Math.max(0, this.durationMs + this.bonusTimeMs - this.gameClock)
      : this.gameClock;
    const total = Number.isFinite(this.durationMs) ? this.durationMs + this.bonusTimeMs : 1;
    const timeText = MODES[this.mode].countUp
      ? this.formatMs(this.gameClock)
      : this.formatMs(remaining);
    const nextEv = this.spawner.nextEvent(this.gameClock);
    const state: HudState = {
      timeText,
      timeFrac: clamp(remaining / total, 0, 1),
      score: this.score,
      scoreDisplay: this.scoreDisplay,
      combo: this.combo.count,
      comboMult: comboMultiplier(this.combo.count),
      comboWindowFrac: this.combo.windowFraction(this.gameClock),
      mag: this.weapon.mag,
      magSize: this.weapon.magSize,
      totalAmmo: this.weapon.totalAmmo,
      weaponPhase: this.weapon.phase,
      reloadFrac: this.weapon.reloadProgress(this.time.now),
      phaseIndex: phase,
      phaseNameKey: `hud.phase.${['intro', 'build', 'event', 'breather', 'climax', 'finale'][clamp(phase, 0, 5)]}`,
      misses: this.stats.shotsMissed,
      missLimit: MODES[this.mode].missLimit,
      eventActive: this.activeEventId
        ? (() => {
            const entry = this.spawner.events.find((e) => e.event.id === this.activeEventId);
            const remainFrac = entry
              ? clamp(
                  (entry.endMs - this.gameClock) / Math.max(1, entry.endMs - entry.startMs),
                  0,
                  1,
                )
              : 0;
            return {
              id: this.activeEventId,
              nameKey: entry?.event.announceKey ?? '',
              remainFrac,
            };
          })()
        : null,
      nextEvent: nextEv
        ? { nameKey: nextEv.event.announceKey, inMs: nextEv.startMs - this.gameClock }
        : null,
      chainArmed: this.chains.isArmedAny() ? this.chains.armedLabel() : null,
      perfectStreak: this.combo.perfectStreak,
      noMissStreak: this.combo.noMissStreak,
    };
    this.bus.emit('hud:update', state);
  }

  private formatMs(ms: number): string {
    const s = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${m}:${String(r).padStart(2, '0')}`;
  }

  private emitDebug(directorState: { factor: number; reason: string }, phase: number): void {
    if (!this.game.registry.get('debugEnabled')) return;
    this.bus.emit('debug', {
      fps: Math.round(this.game.loop.actualFps),
      targets: this.targets.length,
      particles: this.children.list.length,
      phase,
      difficulty: Number(directorState.factor.toFixed(2)),
      difficultyReason: directorState.reason,
      seed: this.seed,
      pools: this.poolSize,
      event: this.activeEventId,
    });
  }

  private drawHitboxes(): void {
    const g = this.hitboxGraphics;
    if (!g) return;
    g.clear();
    if (!this.showHitboxes && !this.game.registry.get('debugEnabled')) return;
    g.lineStyle(2, 0xff4444, 0.8);
    for (const t of this.targets) {
      if (!t.alive) continue;
      const hb = t.hitbox();
      g.strokeEllipse(hb.cx, hb.cy, hb.rx * 2, hb.ry * 2);
      g.lineStyle(1, 0xffd75e, 0.9);
      g.strokeEllipse(
        hb.cx,
        hb.cy,
        hb.rx * t.species.perfectRatio * 2,
        hb.ry * t.species.perfectRatio * 2,
      );
      g.lineStyle(2, 0xff4444, 0.8);
    }
    for (const p of this.props) {
      if (p.state === 'broken') continue;
      g.strokeCircle(p.sprite.x, p.sprite.y, p.def.hitRadius * p.def.scale);
    }
  }

  // ----------------------------------------------------------- tutorial ---

  private updateTutorial(): void {
    if (!this.tutorialActive) return;
    if (this.tutorialStep === 1 && this.pointerMovedPx > 240) {
      this.tutorialStep = 2;
      this.bus.emit('tutorial:step', { step: 2, text: this.t('tutorial.step2') });
      // guarantee a flapper
      this.spawnSingle('flapper', 200);
    } else if (this.tutorialStep === 2) {
      const hit = this.targets.some(
        (t) => t.speciesId === 'flapper' && (t.state === 'dying' || t.state === 'gone'),
      );
      if (hit) {
        this.tutorialStep = 3;
        this.bus.emit('tutorial:step', {
          step: 3,
          text: this.t('tutorial.step3', { key: this.keyName(this.reloadKey) }),
        });
      }
    } else if (
      this.tutorialStep === 3 &&
      !this.weapon.isReloading &&
      this.weapon.mag < this.weapon.magSize
    ) {
      this.tutorialStep = 4;
      this.bus.emit('tutorial:step', { step: 4, text: this.t('tutorial.step4') });
      this.time.delayedCall(3500, () => this.finishTutorial());
    }
  }

  finishTutorial(): void {
    if (!this.tutorialActive) return;
    this.tutorialActive = false;
    this.bus.emit('tutorial:step', null);
    this.bus.emit('toast', { text: this.t('tutorial.done'), kind: 'good' });
    this.save.update((s) => {
      s.profile.tutorialDone = true;
    });
    this.audio.playLevelUp();
  }

  // ------------------------------------------------------------- pause ---

  /** True once the round has ended. */
  isOver(): boolean {
    return this.over;
  }

  togglePause(): void {
    if (this.over) return;
    if (this.paused) {
      this.paused = false;
      this.time.paused = false;
      this.tweens.resumeAll();
      this.audio.resume();
      this.bus.emit('pause:toggle', false);
    } else {
      this.paused = true;
      this.time.paused = true;
      this.tweens.pauseAll();
      this.audio.suspend();
      this.bus.emit('pause:toggle', true);
    }
  }

  setPaused(p: boolean): void {
    this.paused = p;
  }

  isPaused(): boolean {
    return this.paused;
  }

  // --------------------------------------------------------------- end ----

  endRound(reason: 'time' | 'ammo' | 'misses' | 'zen' | 'quit'): void {
    if (this.over) return;
    this.over = true;
    this.stats.durationMs = this.gameClock;
    this.stats.score = this.score;
    this.stats.bestCombo = this.combo.bestCombo;
    this.stats.bestPerfectStreak = this.combo.bestPerfectStreak;
    this.stats.bestNoMissStreak = this.combo.bestNoMissStreak;
    this.stats.rank = computeRank({
      score: this.score,
      mode: this.mode,
      accuracy: accuracyOf(this.stats),
      bestCombo: this.combo.bestCombo,
    });
    this.stats.xpEarned = xpFromScore(this.score);
    this.stats.feathersEarned = feathersFromScore(this.score);

    const saveData = this.save.data;
    const key = `${this.mode}:${this.mapId}`;
    const prev = saveData.highscores[key]?.[0]?.score ?? 0;
    const newRecord = this.score > prev && this.score > 0;

    this.audio.setMusicIntensity('results');
    this.bus.emit('round:end', {
      stats: this.stats,
      reason,
      newRecord,
      previousBest: prev,
    });
    this.bus.emit('hud:boss', null);
    this.bus.emit('hud:banner', null);

    // persist results
    this.save.update((s) => {
      s.stats.roundsPlayed += 1;
      s.stats.totalShots += this.stats.shotsFired;
      s.stats.totalHits += this.stats.shotsHit;
      s.stats.totalPerfect += this.stats.perfectHits;
      s.stats.totalScore += this.score;
      s.stats.bestScore = Math.max(s.stats.bestScore, this.score);
      s.stats.totalFeathers += this.stats.feathersEarned;
      s.stats.totalPlayMs += this.gameClock;
      s.stats.bossesDefeated += this.stats.bossesDefeated;
      s.stats.chainsCompleted += this.chainsCompletedCount;
      s.stats.decoysHit += this.decoyHits;
      if (accuracyOf(this.stats) >= 0.8 && this.stats.shotsFired >= 15)
        s.stats.roundsWithAccuracy80 += 1;
      for (const secret of this.stats.secretsFound) {
        if (!s.stats.secretsFound.includes(secret)) s.stats.secretsFound.push(secret);
      }
      s.profile.xp += this.stats.xpEarned;
      s.profile.feathers += this.stats.feathersEarned;

      // highscore table
      const list = s.highscores[key] ?? [];
      list.push({
        score: this.score,
        rank: this.stats.rank,
        accuracy: accuracyOf(this.stats),
        date: Date.now(),
        combo: this.combo.bestCombo,
      });
      list.sort((a, b) => b.score - a.score);
      s.highscores[key] = list.slice(0, 5);

      // daily best
      if (this.mode === 'daily' && this.stats.dailyKey) {
        const prevDaily = s.dailyBests[this.stats.dailyKey];
        if (!prevDaily || this.score > prevDaily.score) {
          s.dailyBests[this.stats.dailyKey] = {
            score: this.score,
            rank: this.stats.rank,
            date: Date.now(),
          };
        }
      }

      // round history
      s.roundHistory.push({
        mode: this.mode,
        mapId: this.mapId,
        score: this.score,
        rank: this.stats.rank,
        timestamp: Date.now(),
      });
      if (s.roundHistory.length > 50) s.roundHistory = s.roundHistory.slice(-50);
    });
    this.save.save();
  }

  /** Called by the UI when the player wants to quit to the menu. */
  quitToMenu(): void {
    this.endRound('quit');
  }

  private cleanup(): void {
    this.input.off('pointerdown', this.onPointerDown, this);
    this.input.off('pointermove', this.onPointerMove, this);
    this.input.keyboard?.off('keydown', this.onKeyDown, this);
    this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this);
    this.audio.stopAmbience();
    this.fx?.destroy();
    for (const t of this.targets) t.destroy();
    this.targets = [];
    for (const list of this.pool.values()) {
      for (const t of list) t.destroy();
    }
    this.pool.clear();
    for (const p of this.props) p.destroy();
    this.props = [];
    for (const d of this.dynamicProps) d.prop.destroy();
    this.dynamicProps = [];
    this.bus.clear();
  }
}
