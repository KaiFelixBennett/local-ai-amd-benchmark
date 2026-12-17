/**
 * Game scene: orchestrates backdrop, spawning, weapons, scoring, events,
 * bosses, environment chains, HUD emission and the round lifecycle.
 */

import { BOSSES, BIRDS, type BossId } from "../../config/birds";
import { chainsForMap, objectsForMap, type EnvObjectDef } from "../../config/environment";
import { MAPS, type MapId } from "../../config/maps";
import { MODES, type ModeDef, type ModeId } from "../../config/modes";
import { ACHIEVEMENTS } from "../../config/achievements";
import { audio, type SfxName } from "../../core/audio";
import { bus } from "../../core/bus";
import { store } from "../../core/store";
import { t } from "../../core/i18n";
import { createDifficultyState, updateDifficulty } from "../../logic/difficulty";
import { createComboState, registerHit, registerMiss, streakBonusPoints, tickCombo } from "../../logic/combo";
import { computeShotScore, sizeFactorForScale, speedFactorForSpeed } from "../../logic/scoring";
import { computeRank, roundFeathers, roundXp, type RoundResult } from "../../logic/rank";
import { Rng, hashStringToSeed } from "../../logic/rng";
import { classicPhases, type SpawnDecision } from "../../logic/spawn";
import { createAmmo, fire as fireAmmo, isDry, reload as reloadAmmo, tickAmmo, type AmmoStateModel } from "../../logic/ammo";
import { AchievementEngine } from "../../logic/achievements";
import { buildBackdrop, type BackdropHandle } from "../Backdrop";
import { BirdEntity, pathForSide, type DepthLane } from "../entities/BirdEntity";
import { BossEntity } from "../entities/BossEntity";
import { EnvEntity } from "../entities/EnvEntity";
import { FxManager } from "../fx/FxManager";
import { WeaponVisual } from "../Weapon";
import { RoundStats } from "../RoundStats";
import { ChainTracker, SwarmTracker } from "../systems/Bonuses";
import { SpawnDirector } from "../systems/SpawnDirector";
import { EventDirector } from "../systems/EventDirector";
import type { MapDef } from "../../config/maps";
import type { EventDef } from "../../config/events";

interface RoundOptionsData {
  mode: ModeId;
  map: MapId;
  seed?: number;
  tutorial?: boolean;
}

const BOSS_BY_MAP: Record<MapId, BossId> = {
  nebelmoor: "panzerkippe",
  sturmklippen: "fadenfluegel",
  mondbruch: "schattenkiez",
};

export class GameScene extends Phaser.Scene {
  private opts!: RoundOptionsData;
  private mode!: ModeDef;
  private mapDef!: MapDef;
  private rng!: Rng;
  private fx!: FxManager;
  private weapon!: WeaponVisual;
  private backdrop!: BackdropHandle;
  private spawnDirector!: SpawnDirector;
  private eventDirector!: EventDirector;
  private chains = new ChainTracker([]);
  private swarms = new SwarmTracker();
  private stats = new RoundStats();
  private combo = createComboState();
  private difficulty = createDifficultyState();
  private ammoModel!: AmmoStateModel;
  private achEngine!: AchievementEngine;

  private birds: BirdEntity[] = [];
  private envObjects: EnvEntity[] = [];
  private boss!: BossEntity;
  private swarmIds = new WeakMap<BirdEntity, number>();
  private swarmTotals = new Map<number, number>();

  private elapsed = 0;
  private timeLeft = 0;
  private score = 0;
  private ended = false;
  private hitstop = 0;
  private slowmoUntil = -1;
  private globalMultiplier = 1;
  private multiplierUntil = -1;
  private shotHistory: { t: number; hit: boolean }[] = [];
  private lastEnvHitAt = -10;
  private hudAccum = 0;
  private bossMissFree = true;
  private hiddenFoundRound: string[] = [];
  private debugText: Phaser.GameObjects.Text | null = null;
  private debugGfx: Phaser.GameObjects.Graphics | null = null;
  private tutorialStep = -1;
  private tutorialTimer = 0;
  private prevGamepadFire = false;
  private prevGamepadReload = false;
  private virtualPointer = { x: 640, y: 360 };
  private recentReactions: number[] = [];
  private lastHitAt = -10;
  private multikill = 0;
  private perfectStreak = 0;
  private onVisibility?: () => void;
  private fogPuffs: Phaser.GameObjects.Image[] = [];
  private pathRng!: Rng;
  private specialBeatAt = -1;

  constructor() {
    super("game");
  }

  init(data: RoundOptionsData): void {
    this.opts = {
      mode: data.mode ?? "classic",
      map: data.map ?? "nebelmoor",
      seed: data.seed,
      tutorial: data.tutorial ?? false,
    };
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    this.mode = MODES[this.opts.mode];
    this.mapDef = MAPS[this.opts.map];

    const seed =
      this.opts.seed ?? hashStringToSeed(`${Date.now()}:${Math.random()}`);
    this.rng = new Rng(seed);
    const spawnRng = this.rng.fork("spawn");
    const eventRng = this.rng.fork("events");
    const pathRng = this.rng.fork("paths");
    this.pathRng = pathRng;

    const phases = this.mode.phases ?? classicPhases();
    this.spawnDirector = new SpawnDirector(spawnRng, phases);
    this.eventDirector = new EventDirector(eventRng, this.mapDef.id, this.mode.eventRate);
    this.chains = new ChainTracker(chainsForMap(this.mapDef.id));
    this.swarms.reset();
    this.achEngine = new AchievementEngine(ACHIEVEMENTS, store.save.progress.achievements);
    this.achEngine.apply({ type: "roundStarted" });

    const s = store.save.settings;
    this.fx = new FxManager(this, {
      reducedMotion: s.reducedMotion,
      reducedFlashes: s.reducedFlashes,
      highContrast: s.highContrast,
    });
    this.fx.setShakeScale(s.screenshake);
    this.backdrop = buildBackdrop(this, this.mapDef.id);

    // Pool: create birds lazily up to a cap.
    this.birds = [];
    this.envObjects = [];
    const defs = objectsForMap(this.mapDef.id);
    defs.forEach((def, i) => {
      const env = new EnvEntity(this, def);
      const spread = (i + 0.5) / defs.length;
      const x = 70 + spread * (W - 140) + (this.rng.next() - 0.5) * 24;
      const y = H - 60 - this.rng.next() * 60;
      env.spawn(x, y, 0.85 + this.rng.next() * 0.35);
      this.envObjects.push(env);
    });

    this.boss = new BossEntity(this);
    this.weapon = new WeaponVisual(
      this,
      store.save.progress.equippedCrosshair,
      store.save.progress.equippedSkin,
    );
    this.registry.set("crosshairSize", s.crosshairSize);
    this.input.setDefaultCursor("none");

    this.ammoModel = createAmmo(this.mode.ammo);
    this.combo = createComboState();
    this.difficulty = createDifficultyState();
    this.stats = new RoundStats();
    this.score = 0;
    this.elapsed = 0;
    this.ended = false;
    this.timeLeft = this.mode.duration;
    this.hiddenFoundRound = [];
    this.bossMissFree = true;
    this.shotHistory = [];

    // Weather / ambience per map.
    if (this.mapDef.weather === "rain") this.fx.startRain();
    if (this.mapDef.weather === "fireflies") this.createFireflies();
    if (this.mapDef.id === "nebelmoor") {
      this.createFogPuffs(store.save.settings.quality === "low" ? 2 : 4);
    }
    audio.startAmbience(this.mapDef.ambient);
    audio.startMusic(this.mode.calm);
    audio.setMusicIntensity(0.15);

    // Input.
    this.input.on("pointerdown", (pointer: Phaser.Input.Pointer) => {
      if (pointer.rightButtonDown()) this.doReload();
      else this.shoot(pointer.x, pointer.y);
    });
    this.input.on("pointermove", (pointer: Phaser.Input.Pointer) => {
      this.virtualPointer.x = pointer.x;
      this.virtualPointer.y = pointer.y;
    });
    this.input.keyboard?.on("keydown-ESC", () => this.togglePause());
    this.input.keyboard?.on("keydown-P", () => this.togglePause());
    // Phaser keyboard events use bare key names ("keydown-R"), the ammo
    // config stores the DOM KeyboardEvent.code ("KeyR").
    this.input.keyboard?.on(
      `keydown-${s.reloadKey.replace(/^Key/, "")}`,
      () => this.doReload(),
    );

    this.onVisibility = () => {
      if (document.hidden && !this.scene.isPaused() && !this.ended) this.togglePause();
    };
    document.addEventListener("visibilitychange", this.onVisibility);

    this.events.once("shutdown", () => this.cleanup());

    bus.emit("round:start", { mode: this.opts.mode, map: this.opts.map });

    if (this.opts.tutorial) {
      this.tutorialStep = 0;
      this.tutorialTimer = 0;
      bus.emit("toast", { key: "tutorial.step1" });
    } else {
      // Dramaturgy beat: the map's special event fires mid-round.
      this.specialBeatAt = this.mode.duration > 0 ? this.mode.duration * 0.42 : 40;
    }

    if (import.meta.env.DEV && s.showDebug) this.createDebug();

    // E2E/debug hook: machine-readable round state for tests.
    (window as unknown as { __gameScene?: GameScene }).__gameScene = this;
  }

  private createFireflies(): void {
    const emitter = this.add.particles(0, 0, "p_spark", {
      x: { min: 0, max: this.scale.width },
      y: { min: this.scale.height * 0.45, max: this.scale.height },
      lifespan: 3600,
      speedY: { min: -12, max: -3 },
      speedX: { min: -7, max: 7 },
      scale: { start: 0.45, end: 0 },
      alpha: { start: 0.7, end: 0 },
      frequency: 260,
      tint: 0xd8ff9a,
    });
    emitter.setDepth(6);
  }

  private createFogPuffs(count: number): void {
    for (let i = 0; i < count; i++) {
      const puff = this.add
        .image(this.rng.range(0, this.scale.width), this.rng.range(380, 620), "p_puff")
        .setDepth(26)
        .setAlpha(0.24)
        .setScale(this.rng.range(5, 9));
      this.fogPuffs.push(puff);
    }
  }

  private createDebug(): void {
    this.debugText = this.add
      .text(10, 10, "", {
        fontFamily: "monospace",
        fontSize: "13px",
        color: "#9df2c8",
        backgroundColor: "rgba(0,0,0,0.55)",
      })
      .setDepth(100)
      .setScrollFactor(0);
    this.debugGfx = this.add.graphics().setDepth(99);
  }

  /* ---------------- Spawning ---------------- */

  private activeBirdCount(): number {
    let n = 0;
    for (const b of this.birds) if (b.active && !b.dying) n++;
    return n;
  }

  private obtainBird(): BirdEntity {
    for (const b of this.birds) if (!b.active) return b;
    if (this.birds.length < 24) {
      const b = new BirdEntity(this);
      this.birds.push(b);
      return b;
    }
    return this.birds[0];
  }

  private spawnBird(birdId: keyof typeof BIRDS, side: SpawnDecision["side"], lane: DepthLane): BirdEntity {
    const def = BIRDS[birdId];
    const speed = this.rng.range(def.speed[0], def.speed[1]);
    const cfg = pathForSide(side, this.scale.width, this.scale.height, () => this.pathRng.next(), def.pattern, speed);
    const bird = this.obtainBird();
    bird.spawn(birdId, cfg, lane, this.elapsed, (x, y) => {
      this.fx.sparks(x, y);
      audio.play("hitArmor", { pan: this.panFor(x) });
    }, () => this.pathRng.next());
    return bird;
  }

  private panFor(x: number): number {
    return Phaser.Math.Clamp((x / this.scale.width) * 2 - 1, -1, 1) * 0.7;
  }

  private spawnFormation(birdId: keyof typeof BIRDS, count: number): void {
    const fromLeft = this.rng.chance(0.5);
    const baseY = this.rng.range(140, 380);
    const swarmId = birdId === "schwarm" ? this.swarms.begin(count, this.elapsed) : -1;
    if (swarmId >= 0) this.swarmTotals.set(swarmId, count);
    for (let i = 0; i < count; i++) {
      const cfg = pathForSide(
        fromLeft ? "left" : "right",
        this.scale.width,
        this.scale.height,
        () => this.pathRng.next(),
        "formation",
        BIRDS[birdId].speed[0] + this.rng.range(0, 40),
      );
      // Slot offsets: V-formation.
      const row = Math.ceil(i / 2);
      const sideOff = i % 2 === 0 ? -1 : 1;
      cfg.startX += fromLeft ? -row * 46 : row * 46;
      cfg.startY = baseY + sideOff * row * 26 + this.rng.range(-8, 8);
      cfg.endY = cfg.startY + this.rng.range(-40, 40);
      const bird = this.obtainBird();
      bird.spawn(birdId, cfg, "mid", this.elapsed, undefined, () => this.pathRng.next());
      if (swarmId >= 0) this.swarmIds.set(bird, swarmId);
    }
  }

  private spawnBoss(): void {
    if (this.boss.active) return;
    const bossId = BOSS_BY_MAP[this.mapDef.id];
    this.boss.spawn(bossId, this.rng.chance(0.5));
    this.bossMissFree = true;
    audio.play("bossIntro");
    this.fx.flash(this.scale.width / 2, this.scale.height / 2, "p_flash", 3);
    this.fx.shake(1.4);
    bus.emit("toast", { key: "event.boss" });
    bus.emit("event:announce", { nameKey: BOSSES[bossId].nameKey, id: `boss_${bossId}` });
  }

  private handleSpawn(decision: SpawnDecision): void {
    if (decision.boss) {
      this.spawnBoss();
      return;
    }
    if (decision.count > 1) {
      this.spawnFormation(decision.birdId, decision.count);
      return;
    }
    const lane: DepthLane =
      decision.birdId === "kurvensegler"
        ? this.rng.chance(0.5) ? "back" : "front"
        : this.rng.chance(0.12) ? "back" : "mid";
    this.spawnBird(decision.birdId, decision.side, lane);
  }

  /* ---------------- Shooting ---------------- */

  private doReload(): void {
    if (this.ended) return;
    const res = reloadAmmo(this.ammoModel, this.mode.ammo);
    this.ammoModel = res.model;
    if (res.result.reason === "ok") audio.play("reloadStart");
    else if (res.result.reason === "empty") audio.play("empty");
    if (this.opts.tutorial && this.tutorialStep === 2 && res.result.reason === "ok") {
      this.advanceTutorial();
    }
  }

  private shoot(px: number, py: number): void {
    if (this.ended) return;
    const res = fireAmmo(this.ammoModel, this.mode.ammo);
    this.ammoModel = res.model;
    if (res.result.reason === "ok") {
      this.stats.addShot();
      this.weapon.fire();
      audio.play(this.stats.shots % 2 === 0 ? "shot" : "shotAlt", {
        pan: this.panFor(px),
        pitch: 0.94 + this.rng.next() * 0.12,
      });
      const muzzle = this.weapon.muzzlePos();
      this.fx.smoke(muzzle.x, muzzle.y);
      this.fx.shake(0.5);
      this.hitstop = 0.035;
      this.scanHit(px, py);
      if (this.opts.mode === "precision" && isDry(this.ammoModel)) {
        this.time.delayedCall(600, () => this.endRound());
      }
    } else if (res.result.reason === "empty" || res.result.reason === "out-of-ammo") {
      audio.play("empty", { pan: this.panFor(px) });
    } else if (res.result.reason === "cancelled-reload") {
      audio.play("reloadStart", { pan: this.panFor(px) });
    }
  }

  private scanHit(px: number, py: number): void {
    // 1) Boss
    if (this.boss.active) {
      const bres = this.boss.hitTest(px, py);
      if (bres.hit) {
        if (bres.illusion) {
          this.boss.popIllusion();
          audio.play("envPoof", { pan: this.panFor(px) });
          this.fx.puff(px, py);
          this.registerMiss(px, py);
          return;
        }
        this.damageBoss(px, py, bres.precision);
        return;
      }
    }

    // 2) Birds (front lane first)
    const sorted = this.birds
      .filter((b) => b.active && !b.dying)
      .sort((a, b) => (b.sprite.depth ?? 0) - (a.sprite.depth ?? 0));
    for (const bird of sorted) {
      const hit = bird.hitTest(px, py);
      if (hit && hit.hit) {
        this.hitBird(bird, px, py, hit.precision, hit.perfect);
        return;
      }
    }

    // 3) Environment objects — nearest center wins among hits.
    let bestEnv: EnvEntity | null = null;
    let bestDist = Infinity;
    for (const env of this.envObjects) {
      if (!env.hitTest(px, py)) continue;
      const d = env.distTo(px, py);
      if (d < bestDist) {
        bestDist = d;
        bestEnv = env;
      }
    }
    if (bestEnv) {
      this.hitEnv(bestEnv, px, py);
      return;
    }

    // 4) Miss
    this.registerMiss(px, py);
  }

  private hitBird(
    bird: BirdEntity,
    px: number,
    py: number,
    precision: number,
    perfect: boolean,
  ): void {
    const def = bird.def;
    this.fx.hitmarker(px, py, perfect);
    audio.play("hit", { pan: this.panFor(px) });

    // Decoy: humorous trap — no points, combo damage.
    if (def.id === "taeuscher") {
      this.registerMiss(px, py);
      bird.kill();
      this.fx.feathers(px, py, 0xffe07a);
      this.fx.feathers(px + 12, py - 8, 0xffe07a);
      audio.play("birdGiggle", { pan: this.panFor(px) });
      this.fx.popup(px, py - 20, "Täuscher!", false, true);
      this.fx.shake(0.8);
      return;
    }

    const reaction = bird.firstHitAt < 0 ? this.elapsed - bird.spawnTime : null;
    if (bird.firstHitAt < 0) bird.firstHitAt = this.elapsed;
    if (reaction !== null && reaction > 0) {
      this.recentReactions.push(reaction);
      if (this.recentReactions.length > 8) this.recentReactions.shift();
    }

    // Combo
    const comboCfg = this.mode.combo;
    const hitRes = registerHit(this.combo, comboCfg);
    this.combo = hitRes.state;
    if (hitRes.streakBonus) {
      audio.play("streak");
      this.fx.popup(bird.sprite.x, bird.sprite.y - 40, `SERIE! +${streakBonusPoints(this.combo)}`, true);
      this.score += Math.round(streakBonusPoints(this.combo) * this.mode.scoreMultiplier);
    } else if (this.combo.streak >= 3 && this.combo.streak % 5 === 0) {
      audio.play("comboUp");
    }

    // Score
    const lane = bird.lane;
    const depthFactor = lane === "back" ? 0.8 : lane === "front" ? 1.3 : 1;
    const longshot = lane === "back" || bird.sprite.scaleX < 0.75;
    const trickshot = this.elapsed - this.lastEnvHitAt < 1.2;
    const timeLeftFactor =
      this.mode.duration > 0 ? Math.max(0, this.timeLeft / this.mode.duration) : 0.5;
    const breakdown = computeShotScore({
      basePoints: def.basePoints,
      depthFactor,
      sizeFactor: sizeFactorForScale(bird.sprite.scaleX),
      speedFactor: speedFactorForSpeed(Math.abs(bird.vx)),
      precision,
      perfect,
      comboMultiplier: this.combo.multiplier,
      timeLeftFactor,
      eventMultiplier: this.eventDirector.modifiers.scoreMultiplier * this.globalMultiplier,
      longshot,
      trickshot,
      streakBonus: hitRes.streakBonus ? streakBonusPoints(this.combo) : 0,
    });
    const gained = Math.round(breakdown.total * this.mode.scoreMultiplier);
    this.score += gained;

    // Multikill: fast follow-up hits pay a flat bonus.
    this.multikill = this.elapsed - this.lastHitAt <= 0.9 ? this.multikill + 1 : 1;
    this.lastHitAt = this.elapsed;
    if (this.multikill >= 2) {
      const mkBonus = 20 * this.multikill;
      this.score += Math.round(mkBonus * this.mode.scoreMultiplier);
      this.fx.popup(px, py - 66, `MULTIKILL ×${this.multikill}`, true);
      audio.play("comboUp");
    }

    // Perfect-hit streak feedback.
    this.perfectStreak = perfect ? this.perfectStreak + 1 : 0;
    if (perfect && this.perfectStreak >= 3) {
      const psBonus = 10 * this.perfectStreak;
      this.score += Math.round(psBonus * this.mode.scoreMultiplier);
      this.fx.popup(px, py - 84, `PERFECT-SERIE ×${this.perfectStreak}`, true, true);
      audio.play("perfect");
    }

    // Tutorial: shooting the prompted target advances to the reload lesson.
    if (this.opts.tutorial && this.tutorialStep === 1) this.advanceTutorial();
    this.stats.addHit(def.id, gained, reaction, t(def.nameKey, store.lang));
    if (perfect) {
      this.stats.addPerfect();
      audio.play("perfect", { pan: this.panFor(px) });
      this.fx.ring(px, py, 0xffe07a);
    }
    this.fx.popup(px, py - 16, `+${gained}`, perfect, gained >= 600);
    if (trickshot) {
      this.fx.popup(px, py - 44, "TRICKSHOT!", true);
      this.score += Math.round(gained * 0.1);
    }
    this.achEngine.apply({ type: "hit", birdId: def.id, perfect });
    if (def.id === "goldschnabel" && this.eventDirector.activeEvent?.id === "storm") {
      this.achEngine.apply({ type: "goldDuringStorm" });
    }

    // Damage / kill
    const killed = bird.damage();
    if (killed) {
      this.fx.feathers(bird.sprite.x, bird.sprite.y, def.palette.body);
      audio.play((`bird${def.sound.charAt(0).toUpperCase()}${def.sound.slice(1)}`) as SfxName, {
        pan: this.panFor(bird.sprite.x),
      });
      // Swarm bookkeeping
      const swarmId = this.swarmIds.get(bird);
      if (swarmId !== undefined && swarmId >= 0) {
        const clear = this.swarms.kill(swarmId, this.elapsed);
        if (clear && clear.cleared) {
          const bonus = Math.round(300 * this.combo.multiplier * this.mode.scoreMultiplier);
          this.score += bonus;
          this.stats.eventBonusTotal += bonus;
          this.fx.popup(bird.sprite.x, bird.sprite.y - 60, `SCHWARM +${bonus}`, true, true);
          this.fx.ring(bird.sprite.x, bird.sprite.y, 0x9df2c8);
          audio.play("streak");
          this.achEngine.apply({
            type: "swarmCleared",
            killed: this.swarmTotal(swarmId),
            total: this.swarmTotal(swarmId),
            durationMs: clear.durationMs,
          });
        }
      }
    } else {
      // Armor plate broke off (damage() already swapped the texture).
      this.fx.sparks(bird.sprite.x, bird.sprite.y);
    }
  }

  private swarmTotal(id: number): number {
    return this.swarmTotals.get(id) ?? 4;
  }

  private damageBoss(px: number, py: number, precision: number): void {
    const res = this.boss.damage();
    audio.play("bossHit", { pan: this.panFor(px) });
    this.fx.hitmarker(px, py, precision <= this.boss.def.hitbox.perfectRadius);
    this.fx.sparks(px, py);
    this.fx.shake(0.7);
    if (res.phaseChanged) {
      audio.play("eventStinger");
      this.fx.shake(1.1);
      if (this.boss.def.id === "schattenkiez" && this.boss.def.phases === 3) {
        this.boss.activateIllusions();
      }
    }
    if (res.killed) {
      const reward = Math.round(
        (this.boss.def.reward + this.boss.def.basePoints) * this.mode.scoreMultiplier,
      );
      this.score += reward;
      this.stats.bossKills += 1;
      audio.play("bossDown");
      this.fx.confetti(this.boss.sprite.x, this.boss.sprite.y);
      this.fx.ring(this.boss.sprite.x, this.boss.sprite.y, 0xffc94a);
      this.fx.popup(this.boss.sprite.x, this.boss.sprite.y - 60, `+${reward}`, true, true);
      this.fx.shake(1.6);
      this.achEngine.apply({ type: "bossKilled", missFree: this.bossMissFree });
      this.boss.defeat(() => undefined);
    }
  }

  private hitEnv(env: EnvEntity, px: number, py: number): void {
    const def = env.def;
    this.lastEnvHitAt = this.elapsed;
    const destroyed = env.damage();

    // Chain bookkeeping for ANY object that belongs to a chain — the
    // completion step often has its own effect (bell, mushroom, bottle).
    const chainRes = this.chains.hit(def.id, this.elapsed);
    if (chainRes) {
      if (chainRes.completed) {
        const mult0 = this.eventDirector.modifiers.scoreMultiplier * this.globalMultiplier;
        const reward = Math.round(this.chains.rewardFor(chainRes.chainId) * mult0);
        this.score += reward;
        this.stats.chainBonuses += reward;
        this.stats.chainsCompleted += 1;
        this.fx.popup(px, py - 60, `KETTE! +${reward}`, true, true);
        this.fx.ring(px, py, 0xffc94a);
        this.fx.confetti(px, py);
        audio.play("recordFanfare");
        this.achEngine.apply({ type: "chain", stations: chainRes.stations });
      } else if (chainRes.next) {
        const nextEnv = this.envObjects.find((o) => o.def.id === chainRes.next);
        nextEnv?.setChainTarget(true);
        this.fx.popup(px, py - 44, "KETTE LÄUFT…", true);
      }
    }

    // Effect magnitude scales with the active global multiplier.
    const mult = this.eventDirector.modifiers.scoreMultiplier * this.globalMultiplier;
    if (def.points > 0) {
      const gained = Math.round(def.points * mult);
      this.score += gained;
      this.fx.popup(px, py - 20, `+${gained}`, false);
    }

    // Humor sound per object kind.
    const humorSound: Record<string, "envSplash" | "envCrash" | "envClang" | "envGong" | "envCreak" | "envRustle" | "envBubble" | "envShimmer" | "envSplat" | "envPoof" | "envClatter" | "envFizz" | "envHum" | "envOwls" | "envSmash" | "envSpin"> = {
      water: "envSplash", rope: "envCreak", bucket: "envClang", bell: "envGong",
      windmill: "envCreak", lantern: "envFizz", cans: "envClatter", sign: "envCrash",
      scarecrow: "envRustle", pumpkin: "envSplat", mushroom: "envPoof", treehole: "envOwls",
      reeds: "envRustle", cart: "envCrash", weathervane: "envSpin", bottle: "envSmash",
      fireflyCluster: "envShimmer", wisps: "envShimmer", lighthouseLamp: "envHum",
      boat: "envCreak", cauldron: "envBubble", balloon: "envPoof",
    };
    audio.play(humorSound[def.kind] ?? "envCrash", { pan: this.panFor(px) });

    // Kind-specific particles.
    if (def.kind === "water") this.fx.splash(px, py);
    else if (def.kind === "pumpkin") this.fx.feathers(px, py, 0xf5a04a);
    else if (def.kind === "mushroom") this.fx.puff(px, py);
    else this.fx.puff(px, py);

    switch (def.effect) {
      case "slowmo":
        this.slowmoUntil = this.elapsed + (def.magnitude ?? 3);
        this.fx.popup(px, py - 44, "ZEITDEHNUNG", true);
        break;
      case "bonusTime":
        if (this.mode.duration > 0) {
          this.timeLeft += def.magnitude ?? 5;
          this.fx.popup(px, py - 44, `+${def.magnitude ?? 5}s`, true);
        }
        break;
      case "multiplier":
        this.globalMultiplier = def.magnitude ?? 1.5;
        this.multiplierUntil = this.elapsed + 6;
        this.fx.popup(px, py - 44, `×${this.globalMultiplier} PUNKTE`, true);
        break;
      case "scareBirds":
        for (const b of this.birds) if (b.active) b.scare();
        break;
      case "revealHidden": {
        const hidden = this.envObjects.filter((o) => o.def.hidden);
        for (const o of hidden) o.sprite.setAlpha(1);
        this.fx.popup(px, py - 44, "VERSTECKTE OBJEKTE DECKEND!", true);
        break;
      }
      case "summonSwarm":
        this.spawnFormation("schwarm", 6);
        break;
      default:
        break;
    }

    // Hidden object discovery.
    if (def.hidden && !this.hiddenFoundRound.includes(def.id)) {
      this.hiddenFoundRound.push(def.id);
      const foundMap = store.save.progress.hiddenFound[this.mapDef.id] ?? [];
      if (!foundMap.includes(def.id)) {
        foundMap.push(def.id);
        store.save.progress.hiddenFound[this.mapDef.id] = foundMap;
        store.persist();
      }
      const total = (store.save.progress.hiddenFound[this.mapDef.id] ?? []).length;
      this.achEngine.apply({
        type: "hiddenFound",
        mapId: this.mapDef.id,
        objectId: def.id,
        totalOnMap: total,
      });
      this.fx.popup(px, py - 40, "VERSTECK FUND! +200", true);
      this.score += Math.round(200 * mult);
    }

    if (destroyed) {
      env.playDestroy();
      // Chain glow cleanup for destroyed targets.
      for (const o of this.envObjects) if (o !== env) o.setChainTarget(false);
    }
  }

  private registerMiss(px: number, py: number): void {
    this.stats.addMiss();
    this.shotHistory.push({ t: this.elapsed, hit: false });
    const cfg = {
      ...this.mode.combo,
      missPenalty: Math.round(this.mode.combo.missPenalty * this.mode.missPenaltyScale),
    };
    this.combo = registerMiss(this.combo, cfg);
    this.achEngine.apply({ type: "miss" });
    this.multikill = 0;
    this.perfectStreak = 0;
    if (this.boss.active) this.bossMissFree = false;
    this.fx.puff(px, py);
  }

  /* ---------------- Round lifecycle ---------------- */

  private togglePause(): void {
    if (this.ended) return;
    if (this.scene.isPaused()) {
      this.scene.resume();
      bus.emit("game:resume", undefined);
    } else {
      this.scene.pause();
      bus.emit("game:pause", undefined);
    }
  }

  /** Pause-menu abort: resume (timers frozen while paused), then evaluate. */
  abortRound(): void {
    if (this.ended) return;
    this.scene.resume();
    this.endRound();
  }

  private endRound(): void {
    if (this.ended) return;
    this.ended = true;
    audio.stopMusic();

    const summary = this.stats.toSummary(
      this.opts.mode,
      this.score,
      this.combo.bestStreak,
      this.combo.bestMultiplier,
    );
    const rank = computeRank(summary);
    const prevBest = store.save.stats.modeBest[this.opts.mode] ?? 0;
    const result: RoundResult = {
      ...summary,
      rank,
      accuracyPct: this.stats.accuracy(),
      bestShotPoints: this.stats.bestShotPoints,
      bestShotLabel: this.stats.bestShotLabel || "—",
      eventBonusTotal: this.stats.eventBonusTotal,
      birdsHit: { ...this.stats.birdsHit },
      birdsHitLabels: Object.keys(this.stats.birdsHit).map((id) =>
        t(`bird.${id}`, store.lang),
      ),
      isNewRecord: this.score > prevBest && this.stats.shots > 0,
      previousBest: prevBest,
      xpGained: roundXp(summary, rank),
      feathersGained: roundFeathers(summary, rank),
      newLevel: null,
      unlockedAchievements: [],
      chainBonuses: this.stats.chainBonuses,
      roundSeconds: this.elapsed,
      achievementsState: this.achEngine.getState(),
    };

    if (rank === "S" || rank === "SS" || rank === "SSS") {
      audio.play("recordFanfare");
      this.fx.confetti(this.scale.width / 2, 80);
      this.fx.confetti(this.scale.width * 0.3, 60);
      this.fx.confetti(this.scale.width * 0.7, 60);
    }
    if (result.isNewRecord) audio.play("recordFanfare", { pitch: 1.2 });

    this.input.setDefaultCursor("default");
    bus.emit("round:end", result);
  }

  private cleanup(): void {
    delete (window as unknown as { __gameScene?: GameScene }).__gameScene;
    if (this.onVisibility) {
      document.removeEventListener("visibilitychange", this.onVisibility);
      this.onVisibility = undefined;
    }
    for (const b of this.birds) b.destroy();
    this.birds = [];
    this.fx.destroy();
    this.weapon.destroy();
    this.backdrop.destroy();
    audio.stopAmbience();
    audio.stopMusic();
    this.input.setDefaultCursor("default");
    this.debugText?.destroy();
    this.debugGfx?.destroy();
    this.fogPuffs = [];
  }

  /* ---------------- Tutorial ---------------- */

  private advanceTutorial(): void {
    this.tutorialStep += 1;
    switch (this.tutorialStep) {
      case 1:
        bus.emit("toast", { key: "tutorial.step2" });
        this.spawnBird("moorflatterer", "left", "mid");
        break;
      case 2:
        bus.emit("toast", { key: "tutorial.step3" });
        break;
      case 3:
        bus.emit("toast", { key: "tutorial.step4" });
        store.save.progress.tutorialDone = true;
        store.persist();
        this.time.delayedCall(4000, () => this.endRound());
        break;
      default:
        break;
    }
  }

  private updateTutorial(dt: number): void {
    if (this.tutorialStep < 0) return;
    this.tutorialTimer += dt;
    if (this.tutorialStep === 0 && this.tutorialTimer > 2.5) {
      this.advanceTutorial();
    }
    if (this.tutorialStep === 1) {
      // Respawn the target if it escaped.
      const anyBird = this.birds.some((b) => b.active && !b.dying);
      if (!anyBird && this.tutorialTimer > 2) {
        this.tutorialTimer = 0;
        this.spawnBird("moorflatterer", "left", "mid");
      }
    }
  }

  /* ---------------- Main loop ---------------- */

  update(_time: number, deltaMs: number): void {
    const realDt = Math.min(deltaMs / 1000, 0.05);
    void _time;

    // Hitstop: freeze the world for a few ms on impact.
    let dt = realDt;
    if (this.hitstop > 0) {
      this.hitstop -= realDt;
      dt = 0;
    }
    const timeScale =
      this.eventDirector.modifiers.timeScale *
      (this.elapsed < this.slowmoUntil ? 0.55 : 1);
    const gdt = dt * timeScale;

    this.backdrop.update(realDt, Math.abs(this.eventDirector.modifiers.windPush) / 200);
    this.weapon.update(
      realDt,
      this.virtualPointer.x,
      this.virtualPointer.y,
      this.ammoModel.state === "reloading",
    );
    this.pollGamepad(realDt);

    for (const env of this.envObjects) {
      env.update(gdt, this.eventDirector.modifiers.windPush / 200);
    }
    for (const puff of this.fogPuffs) {
      puff.x += (6 + this.eventDirector.modifiers.windPush * 0.02) * realDt;
      puff.alpha = 0.18 + Math.sin(this.elapsed * 0.4 + puff.x * 0.01) * 0.08;
      if (puff.x > this.scale.width + 200) puff.x = -200;
    }

    if (this.ended) {
      // Keep the world alive behind the result screen, but no spawns/shots.
      this.updateBirds(gdt);
      this.boss.update(gdt);
      return;
    }

    this.elapsed += realDt;
    this.updateTutorial(realDt);

    // Round timer.
    if (this.mode.duration > 0) {
      this.timeLeft = this.mode.duration - this.elapsed;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        this.endRound();
        return;
      }
    }

    // Multiplier expiry.
    if (this.multiplierUntil > 0 && this.elapsed > this.multiplierUntil) {
      this.globalMultiplier = 1;
      this.multiplierUntil = -1;
    }

    // Difficulty director.
    const windowStart = this.elapsed - 12;
    this.shotHistory = this.shotHistory.filter((s) => s.t >= windowStart);
    const windowShots = this.shotHistory.length;
    const windowHits = this.shotHistory.filter((s) => s.hit).length;
    const accuracy = windowShots > 0 ? windowHits / windowShots : 0.5;
    const recentMisses = windowShots - windowHits;
    const timeProgress =
      this.mode.duration > 0
        ? this.elapsed / this.mode.duration
        : Math.min(1, this.elapsed / 300);
    this.difficulty = updateDifficulty(this.difficulty, {
      accuracy,
      streak: this.combo.streak,
      recentMisses,
      score: this.score,
      par: this.mode.duration > 0 ? this.mode.duration * 100 : 15000,
      timeProgress,
      reactionMs:
        this.recentReactions.length > 0
          ? this.recentReactions.reduce((a, b) => a + b, 0) / this.recentReactions.length
          : 0,
    }, realDt);

    // Spawn director (endless: wrap phases + rising pressure).
    const endlessBoost = this.opts.mode === "endless" ? 1 + this.elapsed / 240 : 1;
    const phaseElapsed =
      this.opts.mode === "endless" ? this.elapsed % 120 : this.elapsed;
    this.spawnDirector.tick(
      gdt * this.eventDirector.modifiers.spawnRate,
      {
        elapsed: phaseElapsed,
        activeCount: this.activeBirdCount(),
        difficultyFactor: this.difficulty.factor * endlessBoost,
        allowBoss: this.mode.bosses && !this.boss.active,
      },
      (decision) => this.handleSpawn(decision),
    );

    // Special dramaturgy beat mid-round.
    if (this.specialBeatAt > 0 && this.elapsed >= this.specialBeatAt) {
      this.specialBeatAt = -1;
      const res = this.eventDirector.triggerMapSpecial();
      if (res?.started) this.handleEventStarted(res.started, res.special);
    }

    // Events.
    const evRes = this.eventDirector.tick(realDt);
    if (evRes.started) this.handleEventStarted(evRes.started, evRes.special);
    if (evRes.ended) this.handleEventEnded(evRes.ended);

    // Birds.
    this.updateBirds(gdt);

    // Boss.
    if (this.boss.active) {
      const alive = this.boss.update(gdt);
      if (!alive) this.boss.deactivate();
    }

    // Ammo + combo clocks.
    const ammoRes = tickAmmo(this.ammoModel, realDt, this.mode.ammo);
    this.ammoModel = ammoRes.model;
    if (ammoRes.finished) audio.play("reloadEnd");
    this.combo = tickCombo(this.combo, realDt, this.mode.combo);

    // Chain + swarm expiry.
    this.chains.update(this.elapsed);
    this.swarms.update(this.elapsed);

    // Music intensity follows the drama.
    const intensity = Phaser.Math.Clamp(
      0.12 +
        this.combo.streak / 40 +
        (this.eventDirector.activeEvent ? 0.3 : 0) +
        (this.boss.active ? 0.35 : 0) +
        this.elapsed / 400,
      0,
      1,
    );
    audio.setMusicIntensity(this.mode.calm ? intensity * 0.5 : intensity);

    // HUD (throttled).
    this.hudAccum += realDt;
    if (this.hudAccum >= 0.1) {
      this.hudAccum = 0;
      this.emitHud();
    }

    if (this.debugText) this.updateDebug();
  }

  private updateBirds(dt: number): void {
    const wind = this.eventDirector.modifiers.windPush * (1 + 0.4 * Math.sin(this.elapsed * 0.7));
    for (const bird of this.birds) {
      if (!bird.active) continue;
      const alive = bird.update(dt, wind);
      // Mist whisperer: only briefly visible.
      if (bird.def.id === "nebelfluesterer" && !bird.dying) {
        const vis = Math.sin(this.elapsed * 0.9 + bird.spawnTime);
        bird.sprite.setAlpha(vis > 0.55 ? 1 : 0.22);
      } else if (!bird.dying) {
        bird.sprite.setAlpha(1);
      }
      if (!alive) {
        const swarmId = this.swarmIds.get(bird);
        if (swarmId !== undefined && swarmId >= 0) {
          // Escaped without being killed: drop the swarm quietly.
          this.swarmIds.delete(bird);
        }
        bird.recycle();
      }
    }
  }

  private handleEventStarted(def: EventDef, special?: EventDef["special"]): void {
    audio.play("eventStinger");
    bus.emit("event:announce", { nameKey: def.nameKey, id: def.id });
    this.backdrop.setTint(def.tint ?? null);
    if (def.ambient) audio.setAmbienceMix(def.ambient);
    if (def.id === "storm" || def.id === "rainfront") this.fx.startRain();
    if (def.bonusSeconds) this.timeLeft += def.bonusSeconds;

    switch (special) {
      case "swarmBurst":
        this.spawnFormation("schwarm", 6);
        break;
      case "goldenFlock":
        for (let i = 0; i < 3; i++) {
          this.time.delayedCall(i * 400, () => this.spawnBird("goldschnabel", "left", "mid"));
        }
        break;
      case "balloonRain":
        for (let i = 0; i < 4; i++) {
          this.time.delayedCall(i * 700, () => this.spawnBalloon());
        }
        break;
      case "featherstorm":
        for (let i = 0; i < 10; i++) {
          this.fx.feathers(this.rng.range(0, this.scale.width), this.rng.range(0, 400));
        }
        this.fx.shake(1.2);
        break;
      default:
        break;
    }
  }

  private handleEventEnded(def: EventDef): void {
    bus.emit("event:ended", { id: def.id });
    this.backdrop.setTint(null);
    audio.setAmbienceMix(this.mapDef.ambient);
    if (this.mapDef.weather !== "rain" && def.id !== "rainfront") this.fx.stopRain();
  }

  private spawnBalloon(): void {
    const def: EnvObjectDef = {
      id: `balloon_${Date.now()}`,
      kind: "balloon",
      points: 150,
      hp: 1,
      effect: "points",
      humor: "poof",
    };
    const env = new EnvEntity(this, def);
    env.spawn(this.rng.range(100, this.scale.width - 100), this.scale.height + 40, 1);
    this.envObjects.push(env);
    // Clean up when it floats away.
    this.time.delayedCall(14000, () => {
      const idx = this.envObjects.indexOf(env);
      if (idx >= 0) this.envObjects.splice(idx, 1);
      env.sprite.destroy();
      env.blades?.destroy();
    });
  }

  private emitHud(): void {
    const activeEvent = this.eventDirector.activeEvent;
    bus.emit("hud:update", {
      timeLeft: this.mode.duration > 0 ? this.timeLeft : -1,
      score: this.score,
      combo: Math.floor(this.combo.streak),
      multiplier: this.combo.multiplier,
      windowLeft: this.combo.windowLeft,
      ammo: {
        state: this.ammoModel.state,
        rounds: this.ammoModel.rounds,
        reserve: this.ammoModel.reserve,
        progress: this.ammoModel.reloadProgress,
      },
      eventName: activeEvent ? t(activeEvent.nameKey, store.lang) : undefined,
      boss: this.boss.active
        ? {
            name: t(this.boss.name, store.lang),
            hp: this.boss.hp,
            maxHp: this.boss.maxHp,
          }
        : null,
    });
  }

  private pollGamepad(dt: number): void {
    const gp = this.input.gamepad?.gamepads[0];
    if (!gp) return;
    const ax = gp.axes[2]?.value ?? 0;
    const ay = gp.axes[3]?.value ?? 0;
    if (Math.abs(ax) > 0.15 || Math.abs(ay) > 0.15) {
      this.virtualPointer.x = Phaser.Math.Clamp(this.virtualPointer.x + ax * 640 * dt, 0, this.scale.width);
      this.virtualPointer.y = Phaser.Math.Clamp(this.virtualPointer.y + ay * 480 * dt, 0, this.scale.height);
    }
    const firePressed = Boolean(gp.buttons[0]?.pressed || gp.buttons[5]?.pressed || gp.buttons[7]?.pressed);
    if (firePressed && !this.prevGamepadFire) {
      this.shoot(this.virtualPointer.x, this.virtualPointer.y);
    }
    this.prevGamepadFire = firePressed;
    const reloadPressed = Boolean(gp.buttons[4]?.pressed || gp.buttons[6]?.pressed);
    if (reloadPressed && !this.prevGamepadReload) this.doReload();
    this.prevGamepadReload = reloadPressed;
  }

  private updateDebug(): void {
    if (!this.debugText || !this.debugGfx) return;
    const fps = Math.round(this.game.loop.actualFps);
    const active = this.activeBirdCount();
    const particles = this.fx.activeParticles();
    const phase = this.spawnDirector.currentPhase(this.elapsed % 120).id;
    this.debugText.setText(
      [
        `FPS ${fps} · Seed ${this.opts.seed ?? "random"}`,
        `Ziele ${active}/${this.birds.length} · Partikel ${particles}`,
        `Phase ${phase} · Diff ${this.difficulty.factor.toFixed(2)} (${this.difficulty.reason})`,
        `Score ${this.score} · Combo ${Math.floor(this.combo.streak)} ×${this.combo.multiplier}`,
        `Ammo ${this.ammoModel.state} ${this.ammoModel.rounds}/${this.mode.ammo.magazineSize}`,
      ].join("\n"),
    );
    this.debugGfx.clear();
    this.debugGfx.lineStyle(1.5, 0x9df2c8, 0.8);
    for (const b of this.birds) {
      if (!b.active || b.dying) continue;
      const scale = b.sprite.scaleX;
      this.debugGfx.strokeEllipse(
        b.sprite.x,
        b.sprite.y,
        b.def.hitbox.halfW * 2 * scale,
        b.def.hitbox.halfH * 2 * scale,
      );
    }
    if (this.boss.active) {
      this.debugGfx.strokeEllipse(
        this.boss.sprite.x,
        this.boss.sprite.y,
        this.boss.def.hitbox.halfW * 2 * this.boss.def.scale,
        this.boss.def.hitbox.halfH * 2 * this.boss.def.scale,
      );
    }
    for (const env of this.envObjects) {
      if (!env.active || env.destroyed) continue;
      this.debugGfx.strokeRect(
        env.sprite.x - env.sprite.displayWidth * 0.31,
        env.sprite.y - env.sprite.displayHeight * 0.31,
        env.sprite.displayWidth * 0.62,
        env.sprite.displayHeight * 0.62,
      );
    }
  }
}