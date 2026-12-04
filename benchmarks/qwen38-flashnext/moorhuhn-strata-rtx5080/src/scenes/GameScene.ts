import Phaser from 'phaser';
import { BOSS_DEFS } from '../config/bosses';
import { BALANCE } from '../config/balance';
import { MAP_DEFS } from '../config/maps';
import { MODE_DEFS, TUTORIAL_STEPS, type RoundPhase } from '../config/modes';
import { EVENT_DEFS, type RoundEventDef } from '../config/roundEvents';
import { TARGET_DEFS } from '../config/targetTypes';
import { COSMETICS, newlyUnlocked, unlockRules } from '../config/unlocks';
import { ACHIEVEMENT_DEFS, CHALLENGE_DEFS, evaluateAchievements, progressChallenge, type AchievementCtx } from '../core/achievements';
import { ComboState, swarmCleared } from '../core/combo';
import { DifficultyDirector } from '../core/difficulty';
import { dailyKey } from '../core/dailySeed';
import type { RoundFinished } from '../core/gameEvents';
import { Rng } from '../core/rng';
import { computeHitScore } from '../core/scoring';
import { RoundTracker } from '../core/stats';
import { WeaponSystem } from '../core/weapon';
import { buildAllSharedTextures, buildCrosshairTexture } from '../art/textures';
import { WORLD_H, WORLD_W } from '../art/backgrounds';
import { Boss } from '../entities/Boss';
import { InteractableObj } from '../entities/InteractableObj';
import { FlightPath } from '../entities/flight';
import { Target, TargetPool } from '../entities/Target';
import type { TargetTypeId, BossId, ModeId, MapId } from '../types';
import { getApp, SCENE_GAME } from '../game/appContext';
import { FxManager } from '../game/fx';
import { SpawnDirector, type SpawnPlan } from '../game/spawnDirector';
import { WeatherLayer } from '../game/weather';

interface RoundData {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
}

type SceneState = 'countdown' | 'playing' | 'ending' | 'done';

const FG_DEPTH = 4.5;

/** Effektive Treffer-Ebene (verdeckungskorrekte Reihenfolge). */
function layerKeyOf(kind: 'boss' | 'prop' | 'target', band = 0): string {
  if (kind === 'boss') return 'L5';
  if (kind === 'prop') return 'L4';
  return band === 3 ? 'L6' : `L${band + 1}`;
}
const LAYER_ORDER = ['L1', 'L2', 'L3', 'L4', 'L5', 'L6'];

export class GameScene extends Phaser.Scene {
  // Runde & Zeit
  private state: SceneState = 'countdown';
  private now = 0; // logische Weltzeit ms (skaliert, pausiert mit Szene)
  private startedAt = 0;
  private timeLeftMs = 0;

  // Systeme
  private rng!: Rng;
  private vfx!: Rng;
  private weapon!: WeaponSystem;
  private combo!: ComboState;
  private director!: DifficultyDirector;
  private tracker!: RoundTracker;
  private spawner!: SpawnDirector;
  private fx!: FxManager;
  private weather!: WeatherLayer;
  private pool!: TargetPool;
  private active: Target[] = [];
  private speedMap = new WeakMap<Target, number>();
  private groupMap = new WeakMap<Target, number>();
  private swarmGroups = new Map<number, { total: number; left: number; times: number[] }>();
  private swarmSeq = 0;
  private boss: Boss | null = null;
  private interactables: InteractableObj[] = [];

  // Modi
  private modeId: ModeId = 'classic';
  private mapId: MapId = 'moor';
  private seed = 0;
  private phaseIdx = 0;
  private phase: RoundPhase = 'calm';
  private event: RoundEventDef | null = null;
  private eventEndAt = 0;
  private nextEventAt = 0;
  private envMultUntil = 0;

  // Kette
  private chainNextId: string | null = null;
  private chainDeadline = 0;
  private chainLen = 0;

  // Combo-/Treffer-Tracker
  private lastHitAt = -Infinity;

  // Tutorial
  private tutStep = -1;
  private tutStats = { shot: 0, hits: 0, gold: 0, armor: 0, reload: 0, decoy: 0, cans: 0 };

  // Anzeige
  private crossImg: Phaser.GameObjects.Image | null = null;
  private gunImg!: Phaser.GameObjects.Image;
  private muzzle!: Phaser.GameObjects.Image;
  private recoil = 0;
  private debugOn = false;
  private debugAccum = 0;
  private musicAccum = 0;
  private offers: (() => void)[] = [];
  private finishOnce = false;

  constructor() {
    super(SCENE_GAME);
  }

  // ------------------------------------------------------------- Lifecycle

  init(data: RoundData): void {
    this.modeId = data.modeId;
    this.mapId = data.mapId;
    this.seed = data.seed >>> 0;
    this.rng = new Rng(this.seed);
    this.vfx = new Rng(this.seed ^ 0x51f30f);
  }

  create(): void {
    const app = getApp();
    const mode = MODE_DEFS[this.modeId];
    const map = MAP_DEFS[this.mapId];
    const settings = app.save.data_.settings;

    buildAllSharedTextures(this.textures);

    this.weapon = new WeaponSystem(mode.weapon);
    this.combo = new ComboState(mode.combo);
    this.director = new DifficultyDirector(mode.difficulty);
    this.tracker = new RoundTracker();
    this.spawner = new SpawnDirector(mode, map, this.director, this.rng);
    this.fx = new FxManager(this, {
      shake: settings.shake,
      particles: settings.particles,
      reducedMotion: settings.reducedMotion,
      quality: settings.quality,
    });
    this.weather = new WeatherLayer(this, map, settings.quality);
    this.pool = new TargetPool(this, settings.quality === 'low' ? 24 : BALANCE.pools.targets);

    // -- Hintergrund-Ebenen mit Parallax
    const sky = this.add.image(0, 0, `map_${this.mapId}_sky`).setOrigin(0).setDepth(0);
    sky.setDisplaySize(WORLD_W * 1.04, WORLD_H * 1.04);
    sky.setPosition(-WORLD_W * 0.02, -WORLD_H * 0.02);
    const far = this.add.image(0, WORLD_H - 420, `map_${this.mapId}_far`).setOrigin(0).setDepth(0.4);
    far.setDisplaySize(WORLD_W * 1.03, 420);
    far.x = -WORLD_W * 0.015;
    const near = this.add.image(0, WORLD_H - 380, `map_${this.mapId}_near`).setOrigin(0).setDepth(1);
    near.setDisplaySize(WORLD_W * 1.05, 380);
    near.x = -WORLD_W * 0.025;
    this.add.image(0, WORLD_H - 220, `map_${this.mapId}_ground`).setOrigin(0).setDepth(1.8);
    const fg = this.add.image(0, WORLD_H - 300, `map_${this.mapId}_fg`).setOrigin(0).setDepth(FG_DEPTH);
    fg.setDisplaySize(WORLD_W * 1.06, 300);
    fg.x = -WORLD_W * 0.03;
    this.parallaxLayers = [
      { img: sky, f: map.parallaxFar * 0.35 },
      { img: far, f: map.parallaxFar },
      { img: near, f: map.parallaxNear },
      { img: fg, f: map.parallaxNear * 1.5 },
    ];

    // -- Interaktive Objekte
    for (const def of map.interactables) {
      this.interactables.push(new InteractableObj(this, def, WORLD_W, WORLD_H));
    }

    // -- Waffe & Fadenkreuz
    const profile = app.save.data_.profile;
    const gunCos = COSMETICS.find((c) => c.id === profile.activeWeaponSkin);
    this.gunImg = this.add
      .image(WORLD_W / 2, WORLD_H + 70, `gun_${gunCos?.gunTone ?? 'wood'}`)
      .setOrigin(0.16, 0.5)
      .setScale(0.52)
      .setDepth(7);
    this.muzzle = this.add.image(0, 0, 'fx_muzzle').setDepth(7.2).setVisible(false);
    this.rebuildCrosshair();

    // -- Eingabe
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      app.audio.ensureContext();
      if (p.rightButtonDown()) this.toggleReload();
      else this.shoot(p.x, p.y);
    });
    const kb = settings.keybinds;
    const onKey = (ev: KeyboardEvent): void => {
      if (kb.reload.includes(ev.key) || kb.reload.includes(ev.code)) this.toggleReload();
    };
    window.addEventListener('keydown', onKey);
    this.offers.push(() => window.removeEventListener('keydown', onKey));

    // -- Bus-Abonnements
    this.offers.push(app.bus.on('settings:applied', () => this.onSettings()));
    this.offers.push(app.bus.on('debug:toggle', () => this.toggleDebug()));

    // -- Audio-Grundstimmung
    const musicMap = this.mapId;
    app.audio.setSettings({ ...app.save.data_.settings, maxConcurrentSfx: BALANCE.audio.maxConcurrentSfx });
    app.audio.startMusic(musicMap, mode.zen ? 'zen' : 'calm');
    app.audio.setAmbient(map.ambient[0] ?? 'wind');

    // -- Timer-Setup
    this.now = 0;
    this.MAP_WIND = map.windStrength;
    this.timeLeftMs = mode.durationMs > 0 ? mode.durationMs : 0;
    this.spawner.reset(0, this.modeId === 'tutorial' ? 1600 : 1400);
    this.nextEventAt = mode.eventEveryMs;

    if (this.modeId === 'tutorial') {
      this.startTutorialStep(0);
    } else {
      getApp().ui.coach(null);
    }
    this.startCountdown();
    this.updateHudHard(true);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.cleanup());
  }

  private parallaxLayers: { img: Phaser.GameObjects.Image; f: number }[] = [];

  private cleanup(): void {
    for (const off of this.offers) off();
    this.offers = [];
    this.pool.destroyAll();
    for (const it of this.interactables) it.destroy();
    this.interactables = [];
    this.boss?.destroy();
    this.boss = null;
    this.weather.destroy();
    this.fx.destroy();
    this.active = [];
    this.swarmGroups.clear();
    const app = getApp();
    app.audio.stopAmbient();
    getApp().ui.coach(null);
    app.ui.countdown(null);
    app.ui.debug(null);
  }

  // ------------------------------------------------------------- Countdown

  private startCountdown(): void {
    this.state = 'countdown';
    const app = getApp();
    const steps = ['3', '2', '1', app.t('countdown.go')];
    steps.forEach((s, i) => {
      this.time.delayedCall(i * 800 + 60, () => {
        app.ui.countdown(s);
        app.audio.playSfx(i === 3 ? 'achievement' : 'countdown');
        if (i === 3) {
          this.time.delayedCall(650, () => {
            app.ui.countdown(null);
            this.state = 'playing';
            this.startedAt = this.now;
          });
        }
      });
    });
  }

  // ------------------------------------------------------------- Main loop

  override update(_t: number, rawDelta: number): void {
    if (this.state === 'done') return;
    const delta = Math.min(50, rawDelta);
    const app = getApp();

    // Langsame Zeit für Entities (Slowmo), Rundenlogik läuft mit logischer Zeit
    const escale = Math.min(this.fx.entityTimeScale, this.event?.timeScale ?? 1);
    const dtE = delta * escale;

    if (this.state === 'playing' || this.state === 'ending') {
      this.now += delta;
    }

    const hitStopped = this.fx.hitStopUntil > this.time.now;

    // Parallax (nur horizontales Driften gemäß Zeigerposition)
    const px = Phaser.Math.Clamp(this.input.activePointer.x / WORLD_W, 0, 1);
    for (const l of this.parallaxLayers) {
      l.img.x = -l.img.displayWidth * 0.015 - (px - 0.5) * l.f * 2;
    }

    // Fadenkreuz & Waffe
    this.crossImg?.setPosition(this.input.activePointer.x, this.input.activePointer.y);
    this.aimGun();

    const windX = this.MAP_WIND + (this.event?.windX ?? 0);

    if (!hitStopped) {
      // Ziele
      for (const tgt of this.active) {
        tgt.update(dtE, windX, this.now);
        tgt.applyLayering(FG_DEPTH);
      }
      // Despawn-Sweep
      for (let i = this.active.length - 1; i >= 0; i--) {
        const tgt = this.active[i];
        if (!tgt.active) {
          this.spawner.noteDespawn(tgt.def.id);
          this.active.splice(i, 1);
        }
      }
      for (const it of this.interactables) it.update(dtE);
      this.revealNearHidden();
      if (this.boss?.active) this.boss.update(dtE, this.now, this.input.activePointer.x);
    }

    this.weather.update(dtE, windX);
    this.fx.update();

    if (this.state !== 'playing') {
      if (this.state === 'countdown') this.debugTick(delta);
      return;
    }

    // Waffe
    const wasReloading = this.weapon.state === 'reloading';
    this.weapon.update(this.now);
    if (wasReloading && this.weapon.state !== 'reloading') {
      app.audio.playSfx('reloadDone');
      this.tutStats.reload++;
    }

    // Combo-Fenster verfallen lassen
    this.combo.tick(this.now);

    // Rundenzeit
    if (MODE_DEFS[this.modeId].durationMs > 0) {
      this.timeLeftMs -= delta;
      if (this.timeLeftMs <= 0) {
        this.timeLeftMs = 0;
        this.endRound('time');
        return;
      }
    }

    const elapsed = this.now - this.startedAt;
    const duration = MODE_DEFS[this.modeId].durationMs > 0 ? MODE_DEFS[this.modeId].durationMs : 600_000;
    const frac = elapsed / duration;

    // Endlos-Phasen fraktalisieren (Minutenmarke /10)
    const phaseFrac = MODE_DEFS[this.modeId].durationMs > 0 ? frac : elapsed / 600_000;

    // Phasen & Eventplan
    this.updatePhase(phaseFrac);
    this.updateEvent(elapsed);

    // Difficulty Director
    this.director.update(this.now, {
      accuracy: this.tracker.shots >= 6 ? this.tracker.hits / this.tracker.shots : null,
      combo: this.combo.count,
      avgReactionMs: null,
      misses: this.tracker.misses,
      elapsedFrac: Math.min(1, phaseFrac),
    });

    // Spawnplan
    if (this.modeId !== 'tutorial' && this.spawner.due(this.now)) {
      const plan = this.spawner.plan(this.now, this.event);
      this.executePlan(plan);
      this.spawner.scheduleNext(this.now, this.currentPhaseDef().spawnMul, this.event);
    }

    // Boss-Chance an Phasengrenzen
    this.maybeBoss(phaseFrac);

    // Ketten-Deadline
    if (this.chainNextId && this.now > this.chainDeadline) {
      this.completeChain();
    }

    // Event-Ende
    if (this.event && this.now >= this.eventEndAt) this.stopEvent();

    // Precisions-Ende: Munition aus
    const wcfg = MODE_DEFS[this.modeId].weapon;
    if (Number.isFinite(wcfg.reserveAmmo) && this.weapon.reserve <= 0 && this.weapon.isEmpty) {
      this.endRound('ammo');
      return;
    }
    // Endlos: Fehlschussbudget
    const budget = MODE_DEFS[this.modeId].missBudget;
    if (budget !== undefined && budget - this.tracker.misses <= 0) {
      this.endRound('misses');
      return;
    }

    // Tutorial-Schritte
    if (this.modeId === 'tutorial') this.updateTutorial(elapsed);

    this.updateHudHard(false);
    this.debugTick(delta);
    this.musicTick(delta);
  }

  private MAP_WIND = 0;

  // ------------------------------------------------------------- HUD / Audio

  private updateHudHard(force: boolean): void {
    const app = getApp();
    const ui = app.ui;
    ui.setScore(this.tracker.score);
    if (MODE_DEFS[this.modeId].durationMs > 0) ui.setTimeLeft(this.timeLeftMs, true);
    else ui.setElapsed(this.now);
    ui.setPhaseKey(this.phase);
    const windowMs = MODE_DEFS[this.modeId].combo.windowMs;
    const frac = Math.max(0, 1 - (this.now - this.lastHitAt) / windowMs);
    ui.setCombo(this.combo.count, this.combo.mult, this.combo.count > 0 ? frac : 0);
    ui.setAmmo(
      this.weapon.magazine,
      this.weapon.magSize,
      this.weapon.reserve,
      this.weapon.state,
      this.weapon.reloadProgress,
    );
    const budget = MODE_DEFS[this.modeId].missBudget;
    if (budget !== undefined) ui.setMissesLeft(Math.max(0, budget - this.tracker.misses));
    if (force) {
      const ch = CHALLENGE_DEFS.find((c) => {
        const st = app.save.data_.challenges[c.id];
        return !st || !st.done;
      });
      if (ch) {
        const st = app.save.data_.challenges[ch.id] ?? { progress: 0, done: false };
        ui.setChallenge(`${app.t(`ch.${ch.id}.name`)} · ${st.progress}/${ch.goal}`);
      }
    }
  }

  private musicTick(delta: number): void {
    this.musicAccum += delta;
    if (this.musicAccum < 2400) return;
    this.musicAccum = 0;
    const app = getApp();
    if (this.boss?.active) {
      app.audio.setMusicIntensity(4);
      return;
    }
    const phaseBonus = ['calm', 'recovery'].includes(this.phase) ? 0 : ['ramp', 'midEvent'].includes(this.phase) ? 1 : 2;
    const comboBonus = this.combo.count >= 15 ? 2 : this.combo.count >= 6 ? 1 : 0;
    const evBonus = this.event ? 1 : 0;
    app.audio.setMusicIntensity(Phaser.Math.Clamp(phaseBonus + comboBonus + evBonus, 0, 3));
  }

  private debugTick(delta: number): void {
    if (!this.debugOn) return;
    this.debugAccum += delta;
    if (this.debugAccum < 400) return;
    this.debugAccum = 0;
    const app = getApp();
    const lines = [
      `FPS ${Math.round(this.game.loop.actualFps)} | state ${this.state} | seed ${this.seed}`,
      `targets ${this.active.length}/${this.pool.size()} | particles ${this.fx.activeParticles}`,
      `phase ${this.phase} x${this.currentPhaseDef().spawnMul} | difficulty ${this.director.factor.toFixed(2)} (speed ${this.director.speedMul.toFixed(2)})`,
      `event ${this.event?.id ?? '—'} ${this.event ? `left ${((this.eventEndAt - this.now) / 1000).toFixed(1)}s` : ''}`,
      `chain ${this.chainNextId ?? '—'} len ${this.chainLen} | hidden ${this.tracker.hiddenFound.size}/${MAP_DEFS[this.mapId].hiddenTotal}`,
      `combo ${this.combo.count} x${this.combo.mult.toFixed(1)} | time ${this.timeLeftMs}ms | slowmo ${this.fx.entityTimeScale}x`,
    ];
    app.ui.debug(lines.join('\n'));
  }

  private toggleDebug(): void {
    if (!import.meta.env.DEV) return;
    this.debugOn = !this.debugOn;
    if (!this.debugOn) getApp().ui.debug(null);
  }

  private onSettings(): void {
    const s = getApp().save.data_.settings;
    this.fx.setSettings({ shake: s.shake, particles: s.particles, reducedMotion: s.reducedMotion, quality: s.quality });
    this.rebuildCrosshair();
  }

  private rebuildCrosshair(): void {
    const app = getApp();
    const s = app.save.data_.settings;
    const cos = COSMETICS.find((c) => c.id === app.save.data_.profile.activeCrosshair);
    const style = cos?.style ?? 'default';
    const key = buildCrosshairTexture(this.textures, style, s.crosshairColor, s.crosshairSize, s.highContrastHit);
    if (this.crossImg?.active) this.crossImg.setTexture(key);
    else {
      if (this.crossImg) this.crossImg.destroy();
      this.crossImg = this.add
        .image(this.input.activePointer.x, this.input.activePointer.y, key)
        .setDepth(10);
    }
  }

  private aimGun(): void {
    const cx = this.input.activePointer.x;
    const cy = this.input.activePointer.y;
    const gx = WORLD_W / 2;
    const gy = WORLD_H + 70;
    const ang = Math.atan2(cy - gy, cx - gx);
    const norm = Phaser.Math.Angle.Wrap(ang);
    // Nach hinten versetzt entlang der Zielrichtung
    const back = 26 + this.recoil * 34;
    this.gunImg.x = gx - Math.cos(norm) * back;
    this.gunImg.y = gy - Math.sin(norm) * back;
    this.gunImg.rotation = norm;
    this.gunImg.setFlipY(cy > gy && Math.abs(norm) > Math.PI / 2);
    // Mündungsposition am Laufende
    const tip = 235 * this.gunImg.scaleX;
    this.muzzle.x = this.gunImg.x + Math.cos(norm) * tip;
    this.muzzle.y = this.gunImg.y + Math.sin(norm) * tip;
    this.recoil = Math.max(0, this.recoil - 0.06);
  }

  // ------------------------------------------------------------- Schießen

  private toggleReload(): void {
    if (this.state !== 'playing') return;
    const app = getApp();
    if (this.weapon.state === 'reloading') {
      if (this.weapon.cancelReload(this.now)) app.audio.playSfx('uiBack');
    } else if (this.weapon.startReload(this.now)) {
      app.audio.playSfx('reloadStart');
    }
  }

  private shoot(x: number, y: number): void {
    if (this.state !== 'playing') return;
    const app = getApp();
    const res = this.weapon.tryFire(this.now);
    if (res === 'busy') return;
    if (res === 'dry') {
      app.audio.playSfx('dry');
      return;
    }

    this.tracker.recordShot();
    this.tutStats.shot++;
    app.audio.playSfx('shot', 0.85 + this.vfx.range(0, 0.3));
    this.recoil = 1;
    this.fx.shake(0.35, 110);
    if (this.crossImg)
      this.tweens.add({ targets: this.crossImg, scale: 1.32, duration: 70, yoyo: true, ease: 'Quad.out' });

    // Mündungsfeuer
    this.muzzle.setVisible(true);
    this.muzzle.setScale(0.9 + this.vfx.range(0, 0.35));
    this.muzzle.angle = this.vfx.range(-20, 20);
    this.tweens.add({
      targets: this.muzzle,
      alpha: { from: 1, to: 0 },
      duration: 90,
      onComplete: () => this.muzzle.setVisible(false),
    });
    this.fx.burst('smoke', this.muzzle.x, this.muzzle.y, 3, 90);

    this.resolveHits(x, y);
  }

  /** Verdeckungskorrekte Treffer-Auflösung: nur die vorderste Treffer-Ebene zählt. */
  private resolveHits(x: number, y: number): void {
    const app = getApp();

    type Cand =
      | { kind: 'target'; t: Target; hit: { offsetNorm: number; center: { x: number; y: number } }; layer: string }
      | { kind: 'boss'; b: Boss; hit: { illusion: boolean; center: { x: number; y: number }; offsetNorm: number }; layer: string }
      | { kind: 'prop'; o: InteractableObj; layer: string };

    const cands: Cand[] = [];
    for (const t of this.active) {
      const hit = t.hitTest(x, y);
      if (hit) cands.push({ kind: 'target', t, hit, layer: layerKeyOf('target', t.depthBand) });
    }
    if (this.boss?.active) {
      const hit = this.boss.hitTest(x, y);
      if (hit) cands.push({ kind: 'boss', b: this.boss, hit, layer: layerKeyOf('boss') });
    }
    for (const o of this.interactables) {
      if (o.hitTest(x, y)) cands.push({ kind: 'prop', o, layer: layerKeyOf('prop') });
    }

    if (cands.length === 0) {
      this.onMiss(x, y);
      return;
    }

    const topLayer = cands
      .map((c) => c.layer)
      .reduce((a, b) => (LAYER_ORDER.indexOf(b) > LAYER_ORDER.indexOf(a) ? b : a));
    const winners = cands.filter((c) => c.layer === topLayer);

    if (winners[0].kind === 'prop') {
      for (const w of winners) if (w.kind === 'prop') this.hitProp(w.o);
    } else if (winners[0].kind === 'boss') {
      for (const w of winners) if (w.kind === 'boss') this.hitBoss(w.b, w.hit.illusion, w.hit.center);
    } else {
      const kills: Target[] = [];
      for (const w of winners) {
        if (w.kind !== 'target') continue;
        const died = w.t.takeHit(this.now);
        if (w.t.def.armor > 0) {
          app.audio.playSfx('armoredHit');
          this.tutStats.armor++;
          this.fx.burst('sparkle', w.hit.center.x, w.hit.center.y, 6, 140);
        } else if (!died) {
          this.fx.burst('puff', w.hit.center.x, w.hit.center.y, 4, 90);
        }
        if (died) kills.push(w.t);
        else w.t.evadeIfNear(x, y, 260);
      }
      if (kills.length === 0) {
        // Panzerung blockt, aber der Schuss zählt als Treffer-Kontakt
        this.fx.hitMarker(x, y, false, '#e0e6e0');
      }
      for (const k of kills) this.registerKill(k, x, y, kills.length);
      if (kills.length > 0) this.fx.hitStop(this.valuableHitStop(kills));
    }
  }

  private valuableHitStop(kills: Target[]): number {
    const gold = kills.some((k) => k.def.id === 'goldbill');
    if (gold) return BALANCE.fx.slowmoValuableMs;
    return kills.length >= 2 ? BALANCE.fx.hitStopMs : 0;
  }

  private onMiss(x: number, y: number): void {
    this.tracker.recordMiss();
    this.combo.onMiss();
    this.boss?.registerMiss();
    this.fx.hitMarker(x, y, false, '#9aa79a');
    for (const t of this.active) t.evadeIfNear(x, y, 130);
    this.updateHudHard(false);
  }

  // ------------------------------------------------------------- Kills & Punkte

  private registerKill(t: Target, x: number, y: number, multi: number): void {
    const app = getApp();
    const def = t.def;

    const speedUsed = this.speedMap.get(t) ?? def.speed;
    const speedNorm = Phaser.Math.Clamp(speedUsed / 500, 0, 1);
    const depthNorm = 1 - t.depthBand / 3;
    const sizeNorm = Phaser.Math.Clamp(def.hitRadius / 40, 0, 1);
    const hit = t.hitTest(x, y);
    const offset = hit ? hit.offsetNorm : 0.5;
    const duration = MODE_DEFS[this.modeId].durationMs;
    const timeLeftNorm = duration > 0 ? this.timeLeftMs / duration : 1;
    const eventMult = (this.event?.scoreMult ?? 1) * (this.now < this.envMultUntil ? 2 : 1);

    // Täuscher: Bestrafung statt Punkte
    if (def.id === 'decoy') {
      this.handleDecoy(t, def.baseScore);
      t.despawn();
      this.spawner.noteDespawn(def.id);
      return;
    }

    const longshot = speedNorm >= BALANCE.scoring.longshotMinSpeedNorm;
    const trickshot = multi >= 2;

    // Serie & Combo genau einmal zählen.
    const perfect = offset <= def.perfectNorm;
    const comboInfo = this.combo.onHit(this.now, perfect);

    const bonuses = {
      multikill: comboInfo.multikillBonus,
      noMiss: comboInfo.noMissStreakBonus,
      longshot: longshot ? BALANCE.scoring.longshotBonus : 0,
      trickshot: trickshot ? BALANCE.scoring.trickshotBonus : 0,
    };

    const result = computeHitScore({
      base: def.baseScore,
      speedNorm,
      depthNorm,
      sizeNorm,
      centerOffsetNorm: offset,
      comboMult: this.combo.mult,
      timeLeftNorm,
      eventMult,
      bonuses,
      perfectOverride: perfect,
    });

    // Perfect-Serien-Bonus der Combo direkt gutschreiben.
    if (comboInfo.perfectStreakBonus > 0) {
      this.tracker.addBonus(Math.round(comboInfo.perfectStreakBonus * eventMult));
    }

    this.tracker.recordHit({
      typeId: def.id,
      points: result.points,
      perfect,
      reactionMs: Math.max(0, this.now - t.spawnedAt),
      longshot,
      trickshot,
    });

    // Live-Serien für Achievements
    this.tracker.hitStreakMax = Math.max(this.tracker.hitStreakMax, this.combo.hitStreak);
    this.tracker.perfectStreakMax = Math.max(this.tracker.perfectStreakMax, this.combo.perfectStreak);
    this.tracker.maxCombo = Math.max(this.tracker.maxCombo, this.combo.count);
    this.lastHitAt = this.now;

    // Feedback
    const color = perfect ? '#ffd36b' : '#ffffff';
    const label = def.displayedScoreOverride
      ? `${result.points}`
      : `${result.points}`;
    this.fx.popup(t.sprite.x, t.sprite.y - 30, label, color, result.points >= 900);
    if (perfect) this.fx.popup(t.sprite.x, t.sprite.y - 66, 'PERFECT', '#ffd36b', false);
    if (longshot) this.fx.popup(t.sprite.x + 40, t.sprite.y - 8, 'LONGSHOT', '#8fd7ff', false);
    if (trickshot) this.fx.popup(t.sprite.x - 44, t.sprite.y - 8, 'TRICKSHOT', '#c7a6ff', false);
    this.fx.hitMarker(t.sprite.x, t.sprite.y, perfect, perfect ? '#ffd36b' : '#e0ffe0');
    this.deathReaction(t);
    this.playKillSfx(def.id, perfect);

    if (comboInfo.milestone) {
      app.audio.playSfx('comboMilestone');
      app.ui.comboPulse(comboInfo.combo >= 15);
    }
    if (def.id === 'goldbill') {
      app.audio.playSfx('gold');
      this.tutStats.gold++;
      if (this.event?.id === 'storm') this.tracker.flag('goldInStorm');
    }
    if (trickshot) this.tracker.flag('trickshot');

    // Schwarm-Gruppe
    const gid = this.groupMap.get(t);
    if (gid !== undefined) {
      const g = this.swarmGroups.get(gid);
      if (g) {
        g.left--;
        g.times.push(this.now);
        if (g.left === 0) {
          if (swarmCleared(g.times, g.total, 3000)) {
            const bonus = Math.round(g.total * BALANCE.scoring.swarmBonusPerBird * eventMult);
            this.tracker.addBonus(bonus);
            this.tracker.flag('swarmBonus');
            app.bus.emit('toast', { icon: '🐦', titleKey: 'toast.swarm', n: bonus, kind: 'good' });
            app.audio.playSfx('swarmBonus');
            this.fx.burst('confetti', t.sprite.x, t.sprite.y, 18, 220);
          }
          this.swarmGroups.delete(gid);
        }
      }
    }

    if (def.id === 'armored' && def.armor > 0) app.audio.playSfx('shatter');

    t.despawn();
    this.spawner.noteDespawn(def.id);
    this.updateHudHard(false);
  }

  private handleDecoy(t: Target, base: number): void {
    const app = getApp();
    const def = TARGET_DEFS.decoy;
    app.audio.playSfx('decoy');
    this.tutStats.decoy++;
    const penalty = def.decoyPenalty ?? 'scoreLoss';
    if (penalty === 'scoreLoss') {
      this.fx.popup(t.sprite.x, t.sprite.y - 30, `${base}`, '#ff8f7a', true);
      this.fx.popup(t.sprite.x, t.sprite.y - 66, this.getAppT('toast.decoyScore'), '#ff8f7a');
    } else if (penalty === 'comboCut') {
      this.combo.onMiss();
      this.fx.popup(t.sprite.x, t.sprite.y - 30, '×0', '#ff8f7a', true);
      this.fx.popup(t.sprite.x, t.sprite.y - 66, this.getAppT('toast.decoyCombo'), '#ff8f7a');
    } else {
      if (MODE_DEFS[this.modeId].durationMs > 0) this.timeLeftMs = Math.max(1000, this.timeLeftMs - 4000);
      this.fx.popup(t.sprite.x, t.sprite.y - 30, '-4s', '#ff8f7a', true);
    }
    this.fx.burst('puff', t.sprite.x, t.sprite.y, 14, 200);
    this.fx.burst('confetti', t.sprite.x, t.sprite.y, 10, 160);
    // Punktabzug erfolgt über recordHit – dabei nie unter 0 fallen.
    const applied = penalty === 'scoreLoss' ? Math.max(base, -this.tracker.score) : 0;
    this.tracker.recordHit({ typeId: 'decoy', points: applied, perfect: false, reactionMs: null, longshot: false, trickshot: false });
    app.ui.hitFlash('rgba(255,120,90,0.18)');
  }

  private getAppT(key: string): string {
    return getApp().t(key);
  }

  private deathReaction(t: Target): void {
    const x = t.sprite.x;
    const y = t.sprite.y;
    const kind = t.def.onDeath;
    switch (kind) {
      case 'featherBurst':
        this.fx.burst('feather', x, y, 12, 180);
        break;
      case 'puff':
        this.fx.burst('puff', x, y, 8, 140);
        break;
      case 'spinOut':
        this.fx.burst('feather', x, y, 8, 120);
        this.fx.burst('star', x, y, 4, 160);
        break;
      case 'drop':
        this.fx.burst('drop', x, y, 8, 200);
        break;
      case 'confetti':
        this.fx.burst('confetti', x, y, 16, 240);
        break;
      case 'poof':
        this.fx.burst('puff', x, y, 14, 220);
        this.fx.burst('wisp', x, y, 5, 90);
        break;
      case 'shatter':
        this.fx.burst('sparkle', x, y, 14, 260);
        this.fx.burst('smoke', x, y, 6, 120);
        break;
    }
    this.fx.ring(x, y);
  }

  private playKillSfx(typeId: TargetTypeId, perfect: boolean): void {
    const app = getApp();
    if (perfect) {
      app.audio.playSfx('perfect');
      return;
    }
    const set = TARGET_DEFS[typeId].sfxSet;
    switch (set) {
      case 'gold':
        app.audio.playSfx('gold');
        break;
      case 'ghost':
        app.audio.playSfx('hit', 0.6);
        break;
      case 'metal':
        app.audio.playSfx('armoredHit');
        break;
      default:
        app.audio.playSfx('hit', 0.9 + this.vfx.range(0, 0.25));
    }
  }

  // ------------------------------------------------------------- Bosse

  private maybeBoss(frac: number): void {
    const mode = MODE_DEFS[this.modeId];
    if (!mode.bossAllowed || this.boss?.active) return;
    if (this.phase !== 'intense' && this.phase !== 'finale') return;
    const cands = Object.values(BOSS_DEFS).filter((b) => b.minElapsedFrac <= frac);
    if (cands.length === 0) return;
    if (!this.bossRollDue) return;
    this.bossRollDue = false;
    const pick = this.rng.pick(cands);
    if (this.rng.chance(pick.chance)) this.spawnBoss(pick.id);
  }
  private bossRollDue = true;

  private spawnBoss(id: BossId): void {
    const app = getApp();
    const def = BOSS_DEFS[id];
    this.boss = new Boss(this, def, this.rng);
    this.boss.onEscort = (typeId) => this.spawnOne(typeId, this.rng.range(0.9, 1.15));
    this.boss.spawn();
    app.audio.playSfx('bossIntro');
    app.audio.setMusicMood('boss');
    app.audio.startMusic(this.mapId, 'boss');
    this.fx.shake(0.9, 500);
    app.ui.banner(app.t(`boss.${id}.title`), app.t(`boss.${id}.sub`), 2800);
  }

  private hitBoss(b: Boss, illusion: boolean, center: { x: number; y: number }): void {
    const app = getApp();
    if (illusion) {
      app.audio.playSfx('decoy', 0.7);
      this.fx.burst('wisp', center.x, center.y, 10, 180);
      this.fx.popup(center.x, center.y - 30, '✖', '#8fd7ff', false);
      b.registerMiss();
      return;
    }
    const died = b.takeHit(this.now);
    app.audio.playSfx('bossHit');
    this.fx.hitMarker(center.x, center.y, false, '#ffffff');
    this.fx.burst('feather', center.x, center.y, 6, 150);
    if (died[1]) {
      app.bus.emit('toast', { icon: '⚡', titleKey: 'toast.bossPhase', n: b.phase + 1, kind: 'info' });
      this.fx.shake(0.7, 320);
    }
    if (died[0]) {
      const pts = Math.round(b.def.score * (this.event?.scoreMult ?? 1));
      this.tracker.score += pts;
      this.tracker.bossesDefeated++;
      if (b.flawless) this.tracker.flag('bossFlawless');
      this.fx.popup(b.sprite.x, b.sprite.y - 60, `${pts}`, '#ffd36b', true);
      this.fx.burst('confetti', b.sprite.x, b.sprite.y, 30, 300);
      this.fx.burst('feather', b.sprite.x, b.sprite.y, 40, 260);
      this.fx.shake(1, 420);
      app.audio.playSfx('bossDie');
      b.despawn();
      app.audio.setMusicMood(MODE_DEFS[this.modeId].zen ? 'zen' : 'calm');
      app.audio.startMusic(this.mapId, MODE_DEFS[this.modeId].zen ? 'zen' : 'calm');
      this.boss = null;
      this.bossRollDue = true;
    }
    this.updateHudHard(false);
  }

  // ------------------------------------------------------------- Events & Phasen

  private currentPhaseDef() {
    const phases = MODE_DEFS[this.modeId].phases;
    return phases[Math.min(this.phaseIdx, phases.length - 1)] ?? { atFrac: 0, phase: 'calm' as RoundPhase, spawnMul: 1 };
  }

  private updatePhase(frac: number): void {
    const phases = MODE_DEFS[this.modeId].phases;
    let idx = this.phaseIdx;
    while (idx + 1 < phases.length && frac >= phases[idx + 1].atFrac) idx++;
    if (idx !== this.phaseIdx) {
      this.phaseIdx = idx;
      const def = phases[idx];
      this.phase = def.phase;
      getApp().ui.setPhaseKey(def.phase);
      if (def.event) {
        this.triggerEvent(def.event === 'auto' ? this.pickEvent() : def.event);
      }
      if (def.phase === 'intense' || def.phase === 'finale') this.bossRollDue = true;
    }
  }

  private updateEvent(elapsed: number): void {
    const mode = MODE_DEFS[this.modeId];
    if (!mode.eventsEnabled || mode.eventsEnabled.length === 0) return;
    if (!this.event && elapsed >= this.nextEventAt) {
      this.triggerEvent(this.pickEvent());
      this.nextEventAt = elapsed + mode.eventEveryMs;
    }
  }

  private pickEvent(): keyof typeof EVENT_DEFS {
    const mode = MODE_DEFS[this.modeId];
    const map = MAP_DEFS[this.mapId];
    const pool = [...mode.eventsEnabled, map.specialEvent].filter(
      (id) => !EVENT_DEFS[id].mapExclusive || EVENT_DEFS[id].mapExclusive === map.id,
    );
    if (pool.length === 0) return 'fog';
    return this.rng.pick(pool);
  }

  private triggerEvent(id: keyof typeof EVENT_DEFS): void {
    const app = getApp();
    const ev = EVENT_DEFS[id];
    this.event = ev;
    this.eventEndAt = this.now + ev.durationMs;
    this.weather.applyEvent(ev);
    app.audio.playSfx('eventHorn');
    app.ui.banner(app.t(`event.${id}.title`), app.t(`event.${id}.hint`), 2600);
    if (ev.timeScale) this.fx.slowmo(ev.timeScale, ev.durationMs);
    if (ev.bonusTimeMs && MODE_DEFS[this.modeId].durationMs > 0) {
      this.timeLeftMs += ev.bonusTimeMs;
      app.bus.emit('toast', { icon: '⏱', titleKey: 'toast.timeBonus', n: Math.round(ev.bonusTimeMs / 1000), kind: 'good' });
      app.audio.playSfx('timeBonus');
    }
    if (id === 'bossTime') this.bossRollDue = true;
  }

  private stopEvent(): void {
    this.event = null;
    this.weather.applyEvent(null);
    const map = MAP_DEFS[this.mapId];
    getApp().audio.setAmbient(map.ambient[0] ?? 'wind');
  }

  // ------------------------------------------------------------- Spawns

  private executePlan(plan: SpawnPlan): void {
    let gid: number | undefined;
    if (plan.typeId === 'swarm') {
      gid = ++this.swarmSeq;
      this.swarmGroups.set(gid, { total: plan.count, left: plan.count, times: [] });
    }
    for (let i = 0; i < plan.count; i++) {
      const delay = plan.count > 1 ? i * (90 + this.vfx.int(0, 150)) : 0;
      if (delay === 0) {
        this.spawnOne(plan.typeId, plan.speedMul, plan.edge, plan.depthBand, gid);
      } else {
        this.time.delayedCall(delay, () => {
          if (this.state === 'playing') {
            this.spawnOne(plan.typeId, plan.speedMul, plan.edge, plan.depthBand, gid);
          }
        });
      }
    }
  }

  private spawnOne(
    typeId: TargetTypeId,
    speedMul: number,
    edge?: 'left' | 'right' | 'top' | 'bottom',
    depthBand?: number,
    gid?: number,
  ): Target {
    const def = TARGET_DEFS[typeId];
    const speed = def.speed * speedMul;
    const flight = new FlightPath({
      kind: this.rng.pick(def.paths),
      speed,
      rng: this.rng,
      fromEdge: edge,
    });
    const band = depthBand ?? this.rng.weighted([
      { item: 0, weight: 3 },
      { item: 1, weight: 5 },
      { item: 2, weight: 3 },
      { item: 3, weight: 1 },
    ]);
    const t = this.pool.acquire();
    t.spawn(this, def, flight, this.now, band);
    t.applyLayering(FG_DEPTH);
    this.speedMap.set(t, speed);
    if (gid !== undefined) this.groupMap.set(t, gid);
    this.active.push(t);
    this.spawner.noteSpawn(typeId);
    return t;
  }

  // ------------------------------------------------------------- Umgebung

  private revealNearHidden(): void {
    const px = this.input.activePointer.x;
    const py = this.input.activePointer.y;
    for (const o of this.interactables) {
      if (o.def.hidden && !o.visibleNow) {
        const b = o.sprite.getBounds();
        const cx = (b.x + b.right) / 2;
        const cy = (b.y + b.bottom) / 2;
        if (Math.hypot(px - cx, py - cy) < 150) {
          o.reveal();
          o.sprite.setAlpha(1);
          this.fx.burst('sparkle', cx, cy, 6, 90);
          getApp().bus.emit('toast', { icon: '🔍', titleKey: 'toast.hiddenFound', kind: 'good' });
        }
      }
    }
  }

  private hitProp(o: InteractableObj): void {
    const app = getApp();
    const def = o.def;
    o.hit(WORLD_W, WORLD_H);
    app.audio.playSfx('chain', 0.9 + this.vfx.range(0, 0.2));

    // Kette?
    const inChain = this.chainNextId === def.id;
    if (inChain) {
      this.chainLen++;
      const bonus = Math.round(BALANCE.scoring.chainStationBonus * this.chainLen * (this.event?.scoreMult ?? 1));
      this.tracker.addBonus(bonus);
      this.fx.popup(o.sprite.x, o.sprite.y - 50, `CHAIN ×${this.chainLen} +${bonus}`, '#8fffb0', true);
      app.bus.emit('toast', { icon: '⛓️', titleKey: 'toast.chain', n: this.chainLen, kind: 'good' });
      this.fx.shake(0.5, 200);
    } else {
      const pts = Math.round(def.points * (this.now < this.envMultUntil ? 2 : 1) * (this.event?.scoreMult ?? 1));
      this.tracker.addBonus(pts);
      this.fx.popup(o.sprite.x, o.sprite.y - 40, `+${pts}`, '#eaffea');
    }
    if (def.hidden && o.visibleNow && !this.tracker.hiddenFound.has(def.id)) {
      this.tracker.hiddenFound.add(def.id);
    }

    // Kette weiterführen / starten
    if (def.chainNext) {
      this.chainNextId = def.chainNext.id;
      this.chainDeadline = this.now + BALANCE.scoring.chainStepMs;
      if (this.chainLen === 0) this.chainLen = 1;
      const nxt = this.interactables.find((x) => x.def.id === def.chainNext?.id);
      if (nxt) {
        nxt.reveal();
        nxt.sprite.setAlpha(1);
        this.tweens.add({ targets: nxt.sprite, scaleX: 1.15, scaleY: 1.15, duration: 220, yoyo: true, repeat: 2 });
        this.fx.ring(o.sprite.x, o.sprite.y);
      }
    } else if (this.chainNextId && !inChain) {
      this.completeChain();
    }

    // Effekte
    const fx = this.fx;
    const eff = def.effect;
    if (!eff) {
      fx.burst('puff', o.sprite.x, o.sprite.y - 20, 6, 110);
    } else if (eff.type === 'points') {
      fx.burst('star', o.sprite.x, o.sprite.y - 20, 8, 160);
    } else if (eff.type === 'bonusTime') {
      if (MODE_DEFS[this.modeId].durationMs > 0) {
        this.timeLeftMs += BALANCE.scoring.bonusTimeMs;
        app.bus.emit('toast', { icon: '⏱', titleKey: 'toast.timeBonus', n: BALANCE.scoring.bonusTimeMs / 1000, kind: 'good' });
        app.audio.playSfx('timeBonus');
      }
    } else if (eff.type === 'slowmo') {
      this.fx.slowmo(BALANCE.scoring.timeRiftSlowmo, BALANCE.scoring.slowmoEnvMs);
      fx.burst('wisp', o.sprite.x, o.sprite.y - 20, 8, 80);
    } else if (eff.type === 'mult') {
      this.envMultUntil = this.now + BALANCE.scoring.multEventMs;
      app.bus.emit('toast', { icon: '✖️2', titleKey: 'toast.multOn', kind: 'good' });
      fx.burst('sparkle', o.sprite.x, o.sprite.y - 30, 12, 200);
    } else if (eff.type === 'spawnTarget') {
      const t = this.spawnOne(eff.target, this.director.speedMul);
      this.fx.burst('feather', t.sprite.x, t.sprite.y, 6, 120);
    } else if (eff.type === 'scare') {
      let n = 0;
      for (const t of this.active) {
        if (Math.hypot(t.sprite.x - o.sprite.x, t.sprite.y - o.sprite.y) < 320) {
          t.flee();
          n++;
        }
      }
      fx.burst('leaf', o.sprite.x, o.sprite.y - 20, 10, 200);
      if (n > 0) fx.popup(o.sprite.x, o.sprite.y - 60, `${n}!?`, '#ffe6a0');
    } else if (eff.type === 'chain') {
      fx.burst('ring', o.sprite.x, o.sprite.y - 20, 2, 60);
    }

    if (def.oneShot) o.markUsed();
    if (def.kind === 'cans') this.tutStats.cans++;
    this.updateHudHard(false);
  }

  private completeChain(): void {
    if (this.chainLen >= 2) {
      this.tracker.addChain(this.chainLen);
      if (this.chainLen >= 3) this.fx.shake(0.4, 200);
    }
    this.chainNextId = null;
    this.chainLen = 0;
  }

  // ------------------------------------------------------------- Tutorial

  private startTutorialStep(i: number): void {
    const steps = TUTORIAL_STEPS;
    if (i >= steps.length) {
      this.endRound('tutorial');
      return;
    }
    this.tutStep = i;
    const st = steps[i];
    this.tutStepStart = this.now;
    getApp().ui.coach(getApp().t(`tutorial.${st.id}`));
    if (st.spawn) {
      const typeMap: Record<string, TargetTypeId> = {
        flatterer: 'flatterer',
        goldbill: 'goldbill',
        armored: 'armored',
        corkscrew: 'corkscrew',
        decoy: 'decoy',
      };
      const tpe = typeMap[st.spawn.type];
      if (tpe) {
        for (let k = 0; k < st.spawn.count; k++) {
          this.time.delayedCall(k * 500, () => this.spawnOne(tpe, 0.8));
        }
      }
    }
  }
  private tutStepStart = 0;

  private updateTutorial(elapsed: number): void {
    const steps = TUTORIAL_STEPS;
    if (this.tutStep < 0 || this.tutStep >= steps.length) return;
    const st = steps[this.tutStep];
    const s = this.tutStats;
    const stepElapsed = this.now - this.tutStepStart;
    let met = false;
    switch (st.wait) {
      case 'shot': met = s.shot >= 1; break;
      case 'hit3': met = s.hits >= 3; break;
      case 'hitGold': met = s.gold >= 1; break;
      case 'armor2': met = s.armor >= 2; break;
      case 'reload': met = s.reload >= 1; break;
      case 'decoyHit': met = s.decoy >= 1; break;
      case 'cansHit': met = s.cans >= 1; break;
      case 'done': met = true; break;
    }
    // Hit-Counter führen: tracker.hits ist zuverlässig
    s.hits = this.tracker.hits;
    if (met || stepElapsed >= st.durationMs) {
      this.startTutorialStep(this.tutStep + 1);
    }
    // gezielte Nachschub-Spawns, damit nie Flaute entsteht
    if (this.active.length === 0 && stepElapsed > 2500) {
      const tp = st.spawn?.type === 'cans' ? 'flatterer' : (st.spawn?.type ?? 'flatterer');
      this.spawnOne(tp as TargetTypeId, 0.8);
    }
    void elapsed;
  }

  // ------------------------------------------------------------- Rundenende

  private endRound(reason: 'time' | 'ammo' | 'misses' | 'tutorial' | 'quit'): void {
    if (this.state === 'ending' || this.state === 'done') return;
    this.state = 'ending';
    const app = getApp();
    app.audio.playSfx('roundEnd');
    app.audio.stopMusic();
    this.time.delayedCall(1100, () => this.finishRound(reason));
    // restliche Ziele abräumen
    for (const t of this.active) {
      this.fx.burst('feather', t.sprite.x, t.sprite.y, 4, 120);
      t.despawn();
    }
    this.active = [];
  }

  private finishRound(reason: string): void {
    if (this.finishOnce) return;
    this.finishOnce = true;
    this.state = 'done';
    const app = getApp();
    const mode = MODE_DEFS[this.modeId];
    const map = MAP_DEFS[this.mapId];
    const duration = this.now - this.startedAt;
    const thresholds = this.modeId === 'tutorial' ? [Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER] : mode.rankThresholds;

    // Ränge + Summary
    const summary = this.tracker.finish(this.modeId, this.mapId, this.seed, duration, thresholds);

    // Save anlegen
    const dk = this.modeId === 'daily' ? dailyKey() : undefined;
    const reg = app.save.registerRound(summary, dk);

    // Achievements & Challenges
    const roundExt = {
      ...summary,
      flags: this.tracker.flags,
      hiddenFound: this.tracker.hiddenFound,
      perfectStreakMax: this.tracker.perfectStreakMax,
      hitStreakMax: this.tracker.hitStreakMax,
    };
    const found = this.tracker.hiddenFound;
    const allHidden = found.size >= map.hiddenTotal;
    const ctx: AchievementCtx = { round: roundExt, lifetime: app.save.data_.lifetime, allHiddenFoundThisMap: allHidden };
    const gained = evaluateAchievements(ACHIEVEMENT_DEFS, app.save.data_.achievements, ctx);
    const challengesGained: string[] = [];
    app.save.mutate((d) => {
      for (const id of gained) if (!d.achievements.includes(id)) d.achievements.push(id);
      for (const cdef of CHALLENGE_DEFS) {
        const prev = d.challenges[cdef.id] ?? { progress: 0, done: false };
        const r = progressChallenge(cdef, prev, roundExt);
        d.challenges[cdef.id] = { progress: r.progress, done: r.done };
        if (r.justCompleted) {
          challengesGained.push(cdef.id);
          d.profile.coins += cdef.coins;
        }
      }
      if (this.modeId === 'tutorial') d.profile.tutorialDone = true;
    });
    for (const id of gained) app.bus.emit('achievement:unlocked', id);

    // Freischaltungen
    const profileNow = app.save.data_.profile;
    const modeLvls = Object.fromEntries(Object.entries(MODE_DEFS).map(([k, v]) => [k, v.unlockLevel])) as Record<ModeId, number>;
    const mapLvls = Object.fromEntries(Object.entries(MAP_DEFS).map(([k, v]) => [k, v.unlockLevel])) as Record<MapId, number>;
    const newU = newlyUnlocked(
      unlockRules(modeLvls, mapLvls),
      profileNow.unlockedModes,
      profileNow.unlockedMaps,
      profileNow.level,
    );
    const newUnlocks: string[] = [];
    app.save.mutate((d) => {
      for (const u of newU) {
        if (u.kind === 'mode' && !d.profile.unlockedModes.includes(u.id as ModeId)) d.profile.unlockedModes.push(u.id as ModeId);
        if (u.kind === 'map' && !d.profile.unlockedMaps.includes(u.id as MapId)) d.profile.unlockedMaps.push(u.id as MapId);
        newUnlocks.push(u.kind === 'mode' ? `mode.${u.id}.title` : `map.${u.id}.title`);
      }
    });
    for (const k of newUnlocks) app.bus.emit('toast', { icon: '🔓', titleKey: 'toast.unlock', bodyKey: k, kind: 'good' });
    if (reg.levelUp) app.bus.emit('toast', { icon: '⭐', titleKey: 'toast.levelUp', n: profileNow.level, kind: 'good' });
    if (reg.newBest) app.bus.emit('toast', { icon: '🏆', titleKey: 'toast.record', kind: 'good' });
    if (reg.newDailyBest) app.bus.emit('toast', { icon: '📅', titleKey: 'toast.dailyNewBest', kind: 'good' });

    const payload: RoundFinished = {
      summary,
      newBest: reg.newBest,
      newDailyBest: reg.newDailyBest,
      xpEarned: reg.xp,
      coinsEarned: reg.coins,
      levelUp: reg.levelUp,
      newLevel: profileNow.level,
      newUnlocks,
      achievementsGained: gained,
      challengesGained,
      ...(dk ? { dailyKey: dk } : {}),
    };
    app.bus.emit('round:finished', payload);
    this.scene.stop();
    void reason;
  }
}
