import Phaser from 'phaser';
import { AudioManager } from '../audio';
import { EVENT_DEFINITIONS, MODES } from '../config';
import { translate } from '../i18n';
import { ComboTracker, DifficultyDirector, calculateScore } from '../logic/scoring';
import { SeededRandom } from '../logic/rng';
import { Weapon } from '../logic/weapon';
import { EventDirector, type EventTrigger } from '../logic/events';
import { defaultSettings } from '../logic/save';
import type { GameCallbacks, HudState, Language, RoundConfig, RoundResult, RoundStats, Settings } from '../types';
import { createTextures } from './textures';
import { Effects } from './effects';
import { TargetEntity, type EnvironmentObject } from './entities';
import { TargetManager } from './targetManager';
import { World } from './world';
import type { ChainStep } from './content';
import { freshStats, makeResult, currentChallenge, phaseLabel } from './result';

export interface GameSceneData extends RoundConfig {
  settings: Settings;
  callbacks: GameCallbacks;
  language?: Language;
  previousBest?: number;
  weaponSkin?: string;
}

export class GameScene extends Phaser.Scene {
  private config: RoundConfig = { mode: 'classic', map: 'bog', seed: 'preview' };
  private settings: Settings = defaultSettings();
  private callbacks: GameCallbacks | null = null;
  private language: Language = 'de';
  private previousBest = 0;
  private weaponSkin = 'classic';
  private audio = new AudioManager(defaultSettings());
  private rng!: SeededRandom;
  private eventDirector!: EventDirector;
  private targets!: TargetManager;
  private world!: World;
  private effects!: Effects;
  private weapon!: Weapon;
  private combo!: ComboTracker;
  private director = new DifficultyDirector();
  private stats: RoundStats = freshStats();
  private crosshair!: Phaser.GameObjects.Image;
  private debugGraphics: Phaser.GameObjects.Graphics | null = null;
  private canvas: HTMLCanvasElement | null = null;
  private elapsed = 0;
  private bonusTime = 0;
  private score = 0;
  private ended = false;
  private paused = false;
  private slowTimer = 0;
  private chainMultiplierTimer = 0;
  private pointerX = 640;
  private pointerY = 360;
  private hudTimer = 0;
  private directorTimer = 0;
  private crosshairRecoil = 0;
  private shotPrecision = 0;
  private shotReaction = 0;
  private lastKillTimes: number[] = [];
  private flockHits = new Map<number, { count: number; first: number }>();
  private activeChains = new Set<string>();
  private chainTimers: Phaser.Time.TimerEvent[] = [];

  constructor() { super('game'); }

  init(data: GameSceneData): void {
    this.config = { mode: data.mode, map: data.map, seed: data.seed, duration: data.duration };
    this.settings = data.settings;
    this.callbacks = data.callbacks;
    this.language = data.language ?? this.settings.language;
    this.previousBest = data.previousBest ?? 0;
    this.weaponSkin = data.weaponSkin ?? 'classic';
    this.audio.setSettings(this.settings);
  }

  create(): void {
    createTextures(this);
    this.cameras.main.setBackgroundColor('#142d2b');
    this.rng = new SeededRandom(this.config.seed);
    this.eventDirector = new EventDirector(this.config.mode, this.config.map, this.rng);
    this.effects = new Effects(this, this.settings);
    this.world = new World(this, this.config.map, this.settings);
    this.world.create();
    this.targets = new TargetManager(this, this.rng, this.config.mode, this.config.map, { onHit: (target, killed) => this.handleTargetHit(target, killed) });
    this.weapon = new Weapon({ autoReload: MODES[this.config.mode].autoReload, limitedAmmo: MODES[this.config.mode].limitedAmmo });
    this.combo = new ComboTracker(MODES[this.config.mode].comboWindow);
    this.stats = freshStats();
    this.elapsed = 0; this.bonusTime = 0; this.score = 0; this.ended = false; this.paused = false; this.slowTimer = 0; this.chainMultiplierTimer = 0;
    this.crosshair = this.add.image(640, 360, 'crosshair').setDepth(100).setScale(this.settings.crosshairSize * .8);
    this.crosshair.setTint(this.colorNumber(this.settings.crosshairColor));
    if (import.meta.env.DEV) this.debugGraphics = this.add.graphics().setDepth(95).setVisible(false);
    this.canvas = this.game.canvas;
    this.canvas.style.cursor = 'none';
    this.canvas.addEventListener('contextmenu', this.preventContext);
    this.input.on('pointermove', this.handlePointerMove, this);
    this.input.on('pointerdown', this.handlePointerDown, this);
    this.input.keyboard?.on('keydown', this.handleKeyDown, this);
    document.addEventListener('visibilitychange', this.handleVisibility);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.audio.ensure();
    this.audio.startAmbience(this.config.map);
    this.callbacks?.onReady();
    this.emitHUD();
  }

  update(time: number, delta: number): void {
    if (this.ended || this.paused || !this.world) return;
    const realSeconds = Math.min(delta, 50) / 1000;
    const slow = this.slowTimer > 0 ? .35 : 1;
    this.slowTimer = Math.max(0, this.slowTimer - realSeconds);
    this.chainMultiplierTimer = Math.max(0, this.chainMultiplierTimer - realSeconds);
    this.elapsed += realSeconds;
    this.weapon.update(realSeconds * slow);
    this.combo.update(realSeconds * slow);
    for (const trigger of this.eventDirector.update(this.elapsed, realSeconds)) this.handleEvent(trigger);
    const activeEvent = this.eventDirector.active?.kind ?? null;
    this.world.setEvent(activeEvent);
    const wind = activeEvent === 'storm' || activeEvent === 'featherstorm' ? 145 : activeEvent === 'wind' ? 75 : this.config.map === 'cliffs' ? 18 : 0;
    this.targets.update(realSeconds * slow, this.elapsed * 1000, this.elapsed, activeEvent, this.director.factor, wind);
    if (this.debugGraphics) {
      this.debugGraphics.setVisible(this.settings.showFps);
      if (this.settings.showFps) {
        this.debugGraphics.clear().lineStyle(2, 0x8de1c2, .85);
        for (const target of this.targets.targets) this.debugGraphics.strokeCircle(target.sprite.x, target.sprite.y, target.radius);
      }
    }
    this.world.update(delta, time, this.pointerX, activeEvent);
    this.effects.update(delta);
    this.crosshairRecoil = Math.max(0, this.crosshairRecoil - realSeconds * 5);
    this.crosshair.setPosition(this.pointerX, this.pointerY).setScale(this.settings.crosshairSize * (.8 + this.crosshairRecoil));
    this.directorTimer -= realSeconds;
    if (this.directorTimer <= 0) {
      this.directorTimer = .5;
      const accuracy = this.stats.shots ? this.stats.hits / this.stats.shots : .5;
      const reaction = this.stats.reactionCount ? this.stats.reactionTotal / this.stats.reactionCount : 700;
      this.director.update({ accuracy, combo: this.combo.combo, reaction, timeRemaining: this.remaining, misses: this.stats.misses, score: this.score });
      this.audio.setIntensity(this.combo.combo / 10 + (activeEvent ? 1 : 0));
    }
    if (this.duration > 0 && this.remaining <= 0) this.endRound();
    this.hudTimer -= realSeconds;
    if (this.hudTimer <= 0) { this.hudTimer = .1; this.emitHUD(); }
  }

  private get duration(): number { return this.config.duration ?? MODES[this.config.mode].duration; }
  private get remaining(): number { return this.duration > 0 ? Math.max(0, this.duration + this.bonusTime - this.elapsed) : 0; }
  private get eventMultiplier(): number { return (this.eventDirector.active?.multiplier ?? 1) * (this.chainMultiplierTimer > 0 ? 2 : 1); }

  private handlePointerMove(pointer: Phaser.Input.Pointer): void {
    this.pointerX = pointer.x; this.pointerY = pointer.y;
  }

  private preventContext = (event: Event): void => { event.preventDefault(); };

  private handlePointerDown(pointer: Phaser.Input.Pointer): void {
    if (this.ended || this.paused) return;
    this.audio.ensure();
    if (pointer.button === 2) { this.reload(); return; }
    if (pointer.button !== 0 || !this.weapon.shoot()) {
      if (pointer.button === 0) { this.audio.empty(); this.effects.popup(this.pointerX, this.pointerY - 25, this.text('hud.empty'), '#ffb08a', 16); }
      return;
    }
    this.stats.shots += 1;
    this.audio.shoot();
    this.effects.muzzle(this.pointerX, this.pointerY, this.weaponSkin === 'mint' ? '#b9f4e5' : '#ffd45e');
    this.effects.shake(1);
    this.crosshairRecoil = .32;
    const target = this.targets.hitTest(this.pointerX, this.pointerY);
    if (target) {
      const distance = Math.hypot(this.pointerX - target.sprite.x, this.pointerY - target.sprite.y);
      this.shotPrecision = Math.max(0, 1 - distance / Math.max(1, target.radius));
      this.shotReaction = Math.max(80, target.age * 1000);
      this.targets.damage(target);
      return;
    }
    const object = this.world.hitTest(this.pointerX, this.pointerY);
    if (object) this.handleEnvironment(object);
    else this.handleMiss();
  }

  private handleKeyDown(event: KeyboardEvent): void {
    const key = event.key.toLowerCase();
    if (key === this.settings.keyReload.toLowerCase() || key === 'r') this.reload();
    if (key === 'escape' || key === this.settings.keyPause.toLowerCase()) {
      if (this.paused) this.resume(); else this.pause();
    }
  }

  reload(): void {
    if (this.weapon.state === 'reloading') { this.weapon.cancelReload(); this.audio.ui(); return; }
    if (this.weapon.reload(true)) this.audio.reload(); else this.audio.empty();
  }

  private handleTargetHit(target: TargetEntity, killed: boolean): void {
    if (target.kind === 'taeuscher') {
      this.combo.miss(); this.stats.misses += 1; this.score = Math.max(0, this.score - 150);
      this.effects.popup(target.sprite.x, target.sprite.y - 35, this.language === 'de' ? 'TÄUSCHER! Combo verloren' : 'DECOY! Combo lost', '#ff9eb5', 20);
      this.effects.burst(target.sprite.x, target.sprite.y, '#e78ca8', 14, 'feather'); this.audio.miss();
      return;
    }
    const perfect = this.shotPrecision >= .62;
    this.stats.hits += 1;
    if (!this.stats.targetKinds.includes(target.kind)) this.stats.targetKinds.push(target.kind);
    if (perfect) this.stats.perfectHits += 1;
    if (target.kind === 'goldschnabel') this.stats.goldHits += 1;
    const combo = this.combo.hit(perfect, 16);
    this.stats.maxCombo = Math.max(this.stats.maxCombo, combo);
    this.stats.reactionTotal += this.shotReaction; this.stats.reactionCount += 1;
    const activeEvent = this.eventDirector.active?.kind ?? null;
    const longshot = target.path.depth < .8 || Math.abs(target.sprite.x - 640) > 450;
    const trickshot = perfect && (target.kind === 'kurvensegler' || activeEvent === 'time-rift');
    let flockBonus = 0;
    if (target.formationId > 0 && (target.kind === 'schwarmvoegel' || target.kind === 'goldschnabel')) {
      const previous = this.flockHits.get(target.formationId) ?? { count: 0, first: this.elapsed };
      const entry = { count: previous.count + 1, first: previous.first };
      this.flockHits.set(target.formationId, entry);
      if (entry.count >= 3 && this.elapsed - entry.first <= 3) {
        flockBonus = 500; this.stats.eventBonuses += 500; this.flockHits.delete(target.formationId);
        this.effects.popup(target.sprite.x, target.sprite.y - 70, this.language === 'de' ? 'SCHWARMBONUS +500' : 'FLOCK BONUS +500', '#8de1c2', 22);
      }
    }
    const points = calculateScore({ base: target.definition.basePoints, speed: target.definition.speed, depth: target.path.depth, size: target.definition.size, precision: this.shotPrecision, combo, eventMultiplier: this.eventMultiplier, longshot, trickshot, flockBonus });
    this.score += points; this.stats.score = this.score; this.stats.bestHit = Math.max(this.stats.bestHit, points);
    this.stats.eventBonuses += Math.round(points * (this.eventMultiplier - 1));
    if (killed) {
      this.lastKillTimes = this.lastKillTimes.filter((stamp) => this.elapsed - stamp < .65);
      this.lastKillTimes.push(this.elapsed);
      if (this.lastKillTimes.length >= 2) {
        const bonus = (this.lastKillTimes.length - 1) * 250; this.score += bonus; this.stats.score = this.score;
        this.effects.popup(target.sprite.x, target.sprite.y - 90, this.language === 'de' ? `MULTIKILL +${bonus}` : `MULTIKILL +${bonus}`, '#f4c95d', 22);
      }
      if (target.kind.startsWith('boss-')) {
        this.stats.bossesDefeated += 1; this.effects.featherRain(45); this.audio.rare();
        this.showBanner(this.language === 'de' ? 'Boss besiegt!' : 'Boss defeated!', this.language === 'de' ? `+${target.definition.basePoints}` : `+${target.definition.basePoints}`, 1800);
      }
    }
    this.effects.ring(target.sprite.x, target.sprite.y, perfect ? '#fff3a0' : target.definition.accent);
    this.effects.hitmarker(target.sprite.x, target.sprite.y, perfect);
    this.effects.burst(target.sprite.x, target.sprite.y, target.definition.accent, killed ? 16 : 7, killed ? 'feather' : 'spark');
    if (perfect || points >= 500 || killed) this.effects.popup(target.sprite.x, target.sprite.y - 40, `+${points}${perfect ? '  PERFECT' : ''}${longshot ? '  LONGSHOT' : ''}`, perfect ? '#fff3a0' : '#fff3c4', perfect ? 25 : 21);
    else this.effects.popup(target.sprite.x, target.sprite.y - 35, `+${points}`, '#fff3c4', 19);
    if (perfect) this.audio.perfect(); else this.audio.hit();
    if (target.kind === 'goldschnabel' || target.kind.startsWith('boss-')) this.audio.rare();
    if (combo > 0 && combo % 5 === 0) { this.audio.combo(combo / 5); this.effects.popup(640, 210, `COMBO x${this.combo.multiplier}`, '#f4c95d', 28); }
    if (target.kind.startsWith('boss-') && target.phaseChanged) {
      this.effects.popup(target.sprite.x, target.sprite.y - 75, `${this.language === 'de' ? 'PHASE' : 'PHASE'} ${target.bossPhase}`, '#ffb08a', 25);
      this.audio.boss(); target.phaseChanged = false;
    }
    if (!killed && !target.kind.startsWith('boss-')) this.effects.popup(target.sprite.x, target.sprite.y + 35, this.language === 'de' ? 'RÜSTUNG −1' : 'ARMOR −1', '#d5c08a', 16);
  }

  private handleMiss(): void {
    this.stats.misses += 1; this.combo.miss(); this.targets.fleeAll(); this.audio.miss();
    this.effects.popup(this.pointerX, this.pointerY - 25, this.language === 'de' ? 'MISS' : 'MISS', '#ffb08a', 16);
  }

  private handleEnvironment(object: EnvironmentObject): void {
    if (object.kind === 'balloon') {
      const points = Math.round(400 * this.eventMultiplier); this.score += points; this.stats.score = this.score; this.stats.eventBonuses += points;
      object.cooldown = 99; object.sprite.setVisible(false); this.effects.burst(object.x, object.y, '#f27c68', 18, 'feather'); this.effects.popup(object.x, object.y - 30, `+${points}`, '#f4c95d', 24); this.audio.rare(); return;
    }
    const wasHidden = object.hidden;
    this.world.activate(object);
    if (wasHidden) this.stats.hiddenObjects += 1;
    const points = wasHidden ? 150 : 75; this.score += points; this.stats.score = this.score;
    this.effects.burst(object.x, object.y, object.kind === 'water' ? '#b9e4df' : '#f4c95d', 9, object.kind === 'mushroom' ? 'smoke' : 'spark');
    this.effects.popup(object.x, object.y - 35, `+${points}`, '#f4c95d', 18); this.audio.chain();
    if (object.kind === 'water') this.slowTimer = 1.4;
    if (object.kind === 'firefly' || object.kind === 'ghost') { this.bonusTime += 2; this.stats.eventBonuses += 2; }
    const chain = this.world.chainFor(object.id);
    if (chain) this.startChain(chain);
  }

  private startChain(chain: ChainStep[]): void {
    const key = chain[0]?.objectId ?? '';
    if (!key || this.activeChains.has(key)) return;
    this.activeChains.add(key); this.stats.chainReactions += 1;
    this.chainStep(chain, 0, key);
  }

  private chainStep(chain: ChainStep[], index: number, key: string): void {
    const step = chain[index];
    if (!step) { this.activeChains.delete(key); return; }
    const object = this.world.objects.find((item) => item.id === step.objectId);
    if (object) {
      this.world.activate(object);
      const points = 50 * (index + 1); this.score += points; this.stats.score = this.score;
      this.stats.maxChain = Math.max(this.stats.maxChain, index + 1);
      this.effects.popup(object.x, object.y - 45, this.language === 'de' ? `KETTE ${index + 1} +${points}` : `CHAIN ${index + 1} +${points}`, '#8de1c2', 18);
      this.applyChainAction(step.action);
    }
    if (index + 1 >= chain.length) { this.activeChains.delete(key); this.audio.chain(); return; }
    const timer = this.time.delayedCall(350, () => this.chainStep(chain, index + 1, key));
    this.chainTimers.push(timer);
  }

  private applyChainAction(action: ChainStep['action']): void {
    if (!action) return;
    if (action === 'bonus') { this.score += 500; this.stats.score = this.score; this.stats.eventBonuses += 500; }
    if (action === 'time') this.bonusTime += 3;
    if (action === 'multiplier') this.chainMultiplierTimer = 6;
    if (action === 'flock') this.targets.spawnFormation(5);
    if (action === 'slow') this.slowTimer = 2.2;
    if (action === 'scare') this.targets.fleeAll();
    if (action === 'secret') this.stats.hiddenObjects += 1;
  }

  private handleEvent(trigger: EventTrigger): void {
    const notice = { title: translate(trigger.titleKey, this.language), subtitle: translate(trigger.subtitleKey, this.language), kind: trigger.kind, duration: trigger.duration };
    this.callbacks?.onEvent(notice); this.audio.event();
    this.world.setEvent(trigger.kind);
    if (trigger.kind === 'boss' && trigger.bossKind) { this.targets.spawnBoss(trigger.bossKind); this.audio.boss(); }
    if (trigger.effect === 'flock') this.targets.spawnFormation(7);
    if (trigger.effect === 'golden') this.targets.spawnFormation(4, true);
    if (trigger.effect === 'slow') this.slowTimer = 2.5;
    if (trigger.effect === 'balloons') for (let i = 0; i < 5; i += 1) this.world.spawnBalloon(180 + i * 220, 150 + (i % 2) * 100);
    if (trigger.kind === 'featherstorm') { this.effects.featherRain(50); this.targets.spawnFormation(6); }
  }

  private showBanner(title: string, subtitle: string, duration: number): void {
    const banner = this.add.text(640, 145, `${title}\n${subtitle}`, { fontFamily: 'Arial, sans-serif', fontSize: '28px', fontStyle: 'bold', color: '#fff3c4', align: 'center', stroke: '#203632', strokeThickness: 7 }).setOrigin(.5).setDepth(90).setAlpha(0);
    this.tweens.add({ targets: banner, alpha: 1, y: 175, duration: 220, ease: 'Back.easeOut' });
    this.tweens.add({ targets: banner, alpha: 0, y: 115, delay: Math.max(300, duration - 500), duration: 450, onComplete: () => banner.destroy() });
  }

  pause(): void {
    if (this.ended || this.paused) return;
    this.paused = true; this.scene.pause(); this.audio.setPaused(true); this.callbacks?.onPause?.(true);
  }

  resume(): void {
    if (!this.paused) return;
    this.paused = false; this.scene.resume(); this.audio.setPaused(false); this.callbacks?.onPause?.(false);
  }

  finish(): void {
    if (this.paused) { this.paused = false; this.scene.resume(); }
    this.endRound();
  }

  private endRound(): void {
    if (this.ended) return;
    this.ended = true; this.audio.stopRound();
    const result: RoundResult = makeResult(this.config, { ...this.stats, score: this.score }, this.previousBest);
    this.callbacks?.onEnd(result);
  }

  private handleVisibility = (): void => { if (document.hidden && !this.paused && !this.ended) this.pause(); };

  private emitHUD(): void {
    if (!this.callbacks || !this.weapon || !this.combo) return;
    const active = this.eventDirector.active;
    const eventDefinition = active ? EVENT_DEFINITIONS[active.kind] : null;
    const boss = this.targets.boss;
    const challenge = currentChallenge(this.config.mode, this.config.map, this.stats);
    const state: HudState = {
      time: this.remaining, score: this.score, combo: this.combo.combo, multiplier: this.combo.multiplier, comboTime: this.combo.timeLeft,
      ammo: this.weapon.ammo, magazine: this.weapon.magazineSize, reloading: this.weapon.state === 'reloading', reloadProgress: this.weapon.reloadProgress,
      weaponState: this.weapon.state, eventName: eventDefinition ? translate(eventDefinition.titleKey, this.language) : '', eventTime: active?.remaining ?? 0, eventMultiplier: this.eventMultiplier,
      bossName: boss ? translate(boss.definition.nameKey, this.language) : '', bossHp: boss?.hp ?? 0, bossMaxHp: boss?.definition.hp ?? 0,
      phase: phaseLabel(this.eventDirector.phase(this.elapsed), this.language), challenge: translate(challenge.label, this.language), challengeProgress: challenge.progress,
      difficulty: this.director.factor, seed: this.config.seed, fps: this.game.loop.actualFps, activeTargets: this.targets.activeCount, activeParticles: this.effects.activeCount, poolSize: this.effects.poolSize + this.targets.activeCount,
    };
    this.callbacks.onHUD(state);
  }

  private text(key: string): string { return translate(key, this.language); }
  private colorNumber(color: string): number { return Number.parseInt(color.replace('#', ''), 16) || 0xffffff; }

  private shutdown(): void {
    this.canvas?.removeEventListener('contextmenu', this.preventContext);
    if (this.canvas) this.canvas.style.cursor = 'default';
    this.input.off('pointermove', this.handlePointerMove, this); this.input.off('pointerdown', this.handlePointerDown, this); this.input.keyboard?.off('keydown', this.handleKeyDown, this);
    document.removeEventListener('visibilitychange', this.handleVisibility);
    for (const timer of this.chainTimers) timer.remove(false);
    this.chainTimers = []; this.activeChains.clear(); this.flockHits.clear();
    this.targets?.destroy(); this.world?.destroy(); this.effects?.destroy(); this.debugGraphics?.destroy(); this.audio.stopRound();
  }
}

