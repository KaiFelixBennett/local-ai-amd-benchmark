/**
 * Spiel-Szene: treibt die Rundensimulation an, rendert Ziele, Umgebung, Waffe
 * und Effekte, verarbeitet Eingaben (Maus, Tastatur, Touch, Gamepad) und reichert
 * Simulation-Ereignisse mit Feedback (Sound, Partikel, Shake, Popups) an.
 */
import Phaser from 'phaser';
import { Rng } from '../core/rng';
import { RoundSim } from '../core/round';
import { MODES, TARGETS, WEAPON, type TargetDef } from '../core/config';
import { formatNumber, t, tVariant, tLoose } from '../core/localization';
import { applyRound, rankForScore, type RoundInput, type RoundRewards } from '../core/progress';
import { todayKey } from '../core/daily';
import { bestFor } from '../core/savegame';
import { MAPS } from '../render/maps';
import { Backdrop } from '../render/background';
import { Environment } from '../render/environment';
import { Fx } from '../render/fx';
import { TargetRenderer } from '../render/targets';
import { WeaponView } from '../render/weapon-view';
import type { App, RoundOptions } from './app';
import { DebugOverlay } from './debug';
import type { RoundResult, TargetId } from '../core/types';
import { activeChallengeDefs, challengeProgressFor } from '../core/challenges';

type State = 'countdown' | 'running' | 'ended';

type QuipKey = Parameters<typeof tVariant>[0];

type TutorialStep = {
  key: string;
  done: (() => boolean) | null;
};

export class GameScene extends Phaser.Scene {
  private app: App | null = null;
  private opts: RoundOptions | null = null;
  private sim: RoundSim | null = null;
  private backdrop: Backdrop | null = null;
  private env: Environment | null = null;
  private targets: TargetRenderer | null = null;
  private fx: Fx | null = null;
  private weapon: WeaponView | null = null;
  private debug = new DebugOverlay();
  private state: State = 'countdown';
  paused = false;
  private aimX = 960;
  private aimY = 540;
  private gamepadActive = false;
  private padPrev: boolean[] = [];
  private offs: (() => void)[] = [];
  private thunderTimer: Phaser.Time.TimerEvent | null = null;
  private stormTimer: Phaser.Time.TimerEvent | null = null;
  private frogTimer: Phaser.Time.TimerEvent | null = null;
  private musicIntensity = -1;
  private lastMusicCheck = 0;
  private bossKills: TargetId[] = [];
  private endReason: 'time' | 'ammo' | 'quit' = 'time';
  private tutorial = false;
  private tutorialIndex = 0;
  private tutorialDone = false;
  private tutorialSpawnTimer = 0;
  private manualReload = false;
  private tutHits = 0;
  private tutManualReloads = 0;
  private tutPerfect = 0;
  private tutEnv = 0;
  private lastHudUpdate = 0;
  private lastFpsUpdate = 0;
  private challengeInfo: { label: string; current: number; target: number } | null = null;

  constructor() {
    super('game');
  }

  init(data: { app: App; opts: RoundOptions }): void {
    this.app = data.app;
    this.opts = data.opts;
    this.paused = false;
    this.state = 'countdown';
    this.bossKills = [];
    this.offs = [];
    this.thunderTimer = null;
    this.stormTimer = null;
    this.frogTimer = null;
    this.musicIntensity = -1;
    this.tutorial = data.opts.tutorial;
    this.tutorialIndex = 0;
    this.tutorialDone = false;
    this.tutorialSpawnTimer = 0;
    this.manualReload = false;
    this.tutHits = 0;
    this.tutManualReloads = 0;
    this.tutPerfect = 0;
    this.tutEnv = 0;
  }

  get active(): boolean {
    return this.sim !== null && this.state !== 'ended';
  }

  get isPaused(): boolean {
    return this.paused;
  }

  get round(): RoundSim | null {
    return this.sim;
  }

  create(): void {
    const app = this.app;
    const opts = this.opts;
    if (!app || !opts) throw new Error('GameScene ohne Kontext gestartet');
    const map = MAPS[opts.map];
    const quality = app.settings.quality;
    // Uhr/Tweens können aus einer vorherigen, pausierten Runde angehalten sein.
    this.time.paused = false;
    this.tweens.resumeAll();
    this.cameras.main.setBackgroundColor(map.palette.skyTop);
    this.backdrop = new Backdrop(this, map, quality);
    this.fx = new Fx(this, app.settings);
    this.sim = new RoundSim(
      {
        mode: opts.mode,
        map: opts.map,
        seed: opts.seed,
        width: 1920,
        height: 1080,
        eventBias: map.eventBias,
      },
      new Rng(opts.seed),
    );
    this.env = new Environment(this, map, this.sim, this.fx, app.audio, this.backdrop);
    this.targets = new TargetRenderer(this, this.fx, app.settings);
    this.targets.debugHitboxes = this.debug.hitboxes;
    this.weapon = new WeaponView(this, this.fx, app.settings);
    this.wireEvents();
    this.bindInput();

    const mode = MODES[opts.mode];
    const hudTheme = app.save.progress.selected.hud.replace('hud_', '') || 'amber';
    const best = opts.tutorial ? 0 : bestFor(app.save, opts.mode, opts.map);
    app.hud.show(mode, hudTheme, best, app.settings.reducedFlashes);
    app.setHudVisible(true);
    app.hud.setFpsVisible(app.settings.showFps);
    if (mode.id === 'daily')
      app.hud.announce(
        t('menu.dailyTitle'),
        `${t('result.dailyBest')} ${formatNumber(app.save.daily.best)}`,
        'info',
        2500,
      );

    app.audio.startAmbient(opts.map);
    app.audio.startMusic(map.musicTheme, 0.4);
    this.musicIntensity = 0.4;
    this.cameras.main.fadeIn(350, 0, 0, 0);
    this.challengeInfo = this.loadChallengeInfo(app);

    if (this.tutorial) {
      this.sim.spawnBurst('moorflatter', 2, { x: 400, y: 300 }, 'tutorial');
      this.showTutorialStep();
    }
    this.startCountdown();
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.cleanup();
    });
  }

  private loadChallengeInfo(app: App): { label: string; current: number; target: number } | null {
    if (this.opts?.tutorial || this.opts?.mode === 'daily') return null;
    const defs = activeChallengeDefs(app.save.challenges);
    const open = defs.filter((d) => !app.save.challenges.completed.includes(d.id));
    const def = open[0];
    if (!def) return null;
    const p = challengeProgressFor(app.save.challenges, def.id);
    return { label: tLoose(def.nameKey), current: p.current, target: p.target };
  }

  // ------------------------------------------------------------ Ereignisse

  private wireEvents(): void {
    const sim = this.sim;
    const app = this.app;
    const fx = this.fx;
    const audio = app?.audio;
    const hud = app?.hud;
    if (!sim || !app || !fx || !audio || !hud) return;
    const bus = sim.bus;

    this.offs.push(
      bus.on('shot', () => {
        this.weapon?.onShot();
        fx.shake(WEAPON.screenShakeShot, 90);
        audio.play('shot');
      }),
      bus.on('shotEmpty', () => {
        this.weapon?.onDryFire();
        audio.play('dryFire');
      }),
      bus.on('reloadStart', (e) => {
        audio.play('reloadStart');
        this.time.delayedCall(e.durationMs * 0.45, () => {
          audio.play('reloadShell');
        });
        this.time.delayedCall(e.durationMs * 0.8, () => {
          audio.play('reloadShell');
        });
      }),
      bus.on('reloadDone', () => {
        audio.play('reloadDone');
        if (this.manualReload) {
          this.manualReload = false;
          this.tutManualReloads++;
        }
      }),
      bus.on('reloadCancel', () => {
        audio.play('reloadCancel');
      }),
      bus.on('hit', (e) => {
        const def = targetDef(e.target);
        const isBoss = def.traits.includes('boss');
        this.weapon?.onHit(e.perfect);
        if (e.fatal) {
          this.tutHits++;
          if (e.perfect) this.tutPerfect++;
          this.targets?.killView(e.id, def, e.x, e.y, e.perfect);
          fx.hitmarker(e.x, e.y, e.perfect ? 'perfect' : isBoss ? 'boss' : 'hit');
          fx.hitSparks(e.x, e.y, e.perfect);
          fx.shake(isBoss ? WEAPON.screenShakeBoss : WEAPON.screenShakeKill, isBoss ? 400 : 140);
          audio.play(e.perfect ? 'perfectHit' : isBoss ? 'bossHit' : 'hit');
          if (def.voice !== 'chime' && def.voice !== 'clank') audio.playVoice(def.voice, 1.1);
          if (e.points >= 0) {
            const big = e.points >= 500 || e.perfect;
            fx.popup(
              e.x,
              e.y - 50,
              e.perfect ? `${formatNumber(e.points)} ★` : `+${formatNumber(e.points)}`,
              e.perfect ? '#ffd93b' : e.points >= 500 ? '#ff6b9d' : '#ffffff',
              38,
              big,
            );
          } else {
            fx.popup(e.x, e.y - 50, formatNumber(e.points), '#ff6b6b', 40, true);
          }
          this.showBonusLabels(e.x, e.y, e.breakdown);
          if (e.perfect || Math.random() < 0.22)
            hud.quipShow(tVariant(def.quipKey as QuipKey, Math.floor(Math.random() * 4)));
          if (isBoss) fx.screenFlash(0xffffff, 0.3);
        } else {
          fx.hitmarker(e.x, e.y, 'armor');
          fx.armorShards(e.x, e.y);
          audio.play('hitArmor');
          fx.popup(e.x, e.y - 50, `+${formatNumber(e.points)}`, '#b8c4cc', 30);
          if (def.voice === 'clank') audio.playVoice('clank');
          fx.shake(WEAPON.screenShakeShot * 0.6, 80);
        }
        this.targets?.sync(sim);
      }),
      bus.on('miss', (e) => {
        fx.smokePuff(e.x, e.y, 2);
        if (e.brokeCombo) hud.quipShow(t('common.miss'), 900);
      }),
      bus.on('comboMilestone', (e) => {
        hud.announce(`${e.combo} ${t('announce.combo')}!`, `x${e.multiplier}`, 'great', 1200);
        audio.play('comboMilestone');
      }),
      bus.on('phaseChanged', (e) => {
        if (e.phase === 'buildup' || e.phase === 'finale' || e.phase === 'grandFinale') {
          hud.announce(
            tLoose(`hud.phase.${e.phase}`),
            '',
            e.phase === 'grandFinale' ? 'great' : 'info',
            1400,
          );
          audio.play('whoosh');
        }
      }),
      bus.on('eventStarted', (e) => {
        this.onEventStarted(e.label);
      }),
      bus.on('eventEnded', () => {
        this.onEventEnded();
      }),
      bus.on('bossSpawned', (e) => {
        hud.announce(t('announce.bossIncoming'), tLoose(`target.${e.id}`), 'warn', 2400);
        audio.play('bossRoar');
        fx.shake(WEAPON.screenShakeBoss, 600);
        fx.screenFlash(0xff6b6b, 0.18);
      }),
      bus.on('bossDamaged', (e) => {
        hud.announce(t('boss.phase'), `${e.phase + 1}`, 'warn', 1000);
        fx.shake(WEAPON.screenShakeKill * 2, 220);
      }),
      bus.on('bossDefeated', (e) => {
        this.bossKills.push(e.id as TargetId);
        hud.announce(t('boss.defeated'), `+${formatNumber(e.reward)}`, 'great', 2200);
        fx.confettiBurst(960, 400);
        fx.shake(WEAPON.screenShakeBoss, 500);
        audio.play('bossDefeated');
      }),
      bus.on('chainStep', () => {
        audio.play('envChain');
      }),
      bus.on('chainComplete', (e) => {
        hud.announce(t('announce.chain'), `+${formatNumber(e.bonus)}`, 'great', 1800);
        audio.play('multikill');
      }),
      bus.on('scoreChanged', (e) => {
        if (e.label === 'hidden' && e.x !== undefined && e.y !== undefined)
          fx.popup(e.x, e.y - 200, t('announce.hidden'), '#9df5ff', 34, true);
        else if (e.label === 'bossReward' && e.x !== undefined && e.y !== undefined)
          fx.popup(e.x, e.y - 120, `+${formatNumber(e.delta)}`, '#ff6b9d', 44, true);
        else if (e.label === 'trickshot' && e.x !== undefined && e.y !== undefined)
          fx.popup(e.x, e.y - 140, t('bonus.trickshot'), '#ff6b9d', 30, true);
        else if (e.label === 'fireflies' && e.x !== undefined && e.y !== undefined)
          fx.popup(e.x, e.y - 140, t('chain.fireflies'), '#d6ff7a', 30, true);
      }),
      bus.on('timeWarning', () => {
        hud.announce(t('announce.timeLow'), '', 'warn', 1500);
        audio.play('timeWarning');
      }),
      bus.on('swarmCleared', (e) => {
        hud.announce(t('announce.swarm'), `+${formatNumber(e.bonus)}`, 'great', 1400);
        audio.play('swarm');
      }),
      bus.on('timeScaleChanged', (e) => {
        fx.setSlowMo(e.scale < 0.9);
      }),
      bus.on('announcement', (e) => {
        hud.announce(tLoose(e.title), e.subtitle ? tLoose(e.subtitle) : '', e.tone ?? 'info', 1600);
      }),
      bus.on('targetSpawned', (e) => {
        const def = targetDef(e.kind);
        if (Math.random() < 0.2 && def.voice !== 'chime' && def.voice !== 'clank')
          audio.playVoice(def.voice, 0.9);
      }),
      bus.on('targetEscaped', (e) => this.targets?.removeView(e.id)),
      bus.on('environmentHit', () => {
        this.tutEnv++;
      }),
      bus.on('roundEnded', (e) => {
        this.onRoundEnded(e.reason);
      }),
    );
  }

  private showBonusLabels(x: number, y: number, breakdown: unknown): void {
    if (!breakdown || typeof breakdown !== 'object') return;
    const b = breakdown as { bonuses?: { label: string; value: number }[] };
    const bonuses = b.bonuses ?? [];
    bonuses.forEach((bo, i) => {
      const label = tLoose(`bonus.${bo.label}`);
      this.time.delayedCall(80 + i * 120, () =>
        this.fx?.popup(
          x + (i % 2 === 0 ? -60 : 60),
          y - 110 - i * 36,
          `${label} +${bo.value}`,
          '#9df5ff',
          26,
        ),
      );
    });
  }

  private onEventStarted(label: string): void {
    const app = this.app;
    const sim = this.sim;
    if (!app || !sim?.event) return;
    const def = sim.event.def;
    app.hud.announce(
      tLoose(label),
      tLoose(`${def.id}.desc`) !== `${def.id}.desc` ? tLoose(`event.${def.id}.desc`) : '',
      def.special === 'boss' ? 'warn' : 'great',
      2400,
    );
    this.backdrop?.setFog(Math.max(this.backdropFogBase(), def.fog));
    this.backdrop?.setRain(def.rain);
    this.backdrop?.setWind(MAPS[sim.map].windBase + def.wind);
    this.backdrop?.setTimeRift(def.timeScale < 1);
    if (def.special === 'moon') this.backdrop?.setMoonBoost(true);
    if (def.special === 'fireflies') this.backdrop?.setFireflies(30);
    if (def.special === 'reedRush') this.env?.rustleReeds();
    audioPlay(app, 'whoosh');
    if (def.lightning && this.thunderTimer === null) {
      this.thunderTimer = this.time.addEvent({
        delay: 2800,
        loop: true,
        callback: () => {
          this.lightning();
        },
      });
      this.time.delayedCall(400, () => {
        this.lightning();
      });
    }
    if (def.special === 'featherStorm' && this.stormTimer === null) {
      this.stormTimer = this.time.addEvent({
        delay: 140,
        loop: true,
        callback: () => this.fx?.featherRain(),
      });
    }
    if (def.special === 'frogConcert' && this.frogTimer === null) {
      this.frogTimer = this.time.addEvent({
        delay: 700,
        loop: true,
        callback: () => {
          app.audio.ambientCue('mistmoor');
        },
      });
    }
  }

  private backdropFogBase(): number {
    return this.opts ? MAPS[this.opts.map].fogBase : 0.2;
  }

  private lightning(): void {
    if (!this.app) return;
    this.backdrop?.flash(1);
    this.fx?.shake(0.6, 300);
    this.app.audio.play('thunder');
    this.time.delayedCall(120, () => this.backdrop?.flash(0.5));
  }

  private onEventEnded(): void {
    const app = this.app;
    const map = this.opts ? MAPS[this.opts.map] : MAPS.mistmoor;
    this.thunderTimer?.remove();
    this.thunderTimer = null;
    this.stormTimer?.remove();
    this.stormTimer = null;
    this.frogTimer?.remove();
    this.frogTimer = null;
    this.backdrop?.setFog(map.fogBase);
    this.backdrop?.setRain(map.weather === 'rain');
    this.backdrop?.setWind(map.windBase);
    this.backdrop?.setTimeRift(false);
    this.backdrop?.setMoonBoost(false);
    this.fx?.setSlowMo(false);
    app?.audio.play('uiBack');
  }

  // ------------------------------------------------------------ Eingaben

  private bindInput(): void {
    this.input.mouse?.disableContextMenu();
    this.input.on('pointerdown', (p: Phaser.Input.Pointer) => {
      void this.app?.audio.unlock();
      if (p.rightButtonDown()) {
        this.reload();
        return;
      }
      if (!p.leftButtonDown() && !p.wasTouch) return;
      this.aimX = p.worldX;
      this.aimY = p.worldY;
      this.gamepadActive = false;
      this.shoot(p.worldX, p.worldY);
    });
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => {
      if (p.wasTouch) return;
      this.gamepadActive = false;
    });
    this.input.on('gamepadconnected', () => this.app?.toast(t('howto.gamepad')));
  }

  private shoot(x: number, y: number): void {
    const sim = this.sim;
    if (!sim || this.paused || this.state !== 'running' || sim.over) return;
    const res = sim.fire(x, y);
    if (!res.fired || res.hitTarget) return;
    const envObj = this.env?.hitAt(x, y);
    if (envObj) {
      this.env?.hit(envObj, true);
      return;
    }
    sim.registerMiss(x, y);
  }

  reload(): void {
    if (this.paused || this.state !== 'running') return;
    if (this.sim?.reload()) this.manualReload = true;
  }

  toggleCrosshair(): void {
    if (this.weapon) this.weapon.setUserVisible(!this.weapon.visible);
  }

  toggleDebug(): void {
    this.debug.toggle();
    if (this.targets) this.targets.debugHitboxes = this.debug.hitboxes;
    this.debug.setVisible(this.targets?.count().toString() !== undefined);
  }

  setShowFps(v: boolean): void {
    this.app?.hud.setFpsVisible(v);
    if (!this.debug.available) this.debug.enabled = false;
  }

  setPaused(paused: boolean): void {
    this.paused = paused;
    this.app?.audio.setSuspended(paused);
    this.weapon?.setPaused(paused);
    // Timer und Tweens anhalten, damit Popups/Countdown während der Pause einfrieren.
    this.time.paused = paused;
    if (paused) this.tweens.pauseAll();
    else this.tweens.resumeAll();
  }

  private updateGamepad(dt: number): void {
    const pads = this.input.gamepad;
    if (!pads) return;
    const pad: Phaser.Input.Gamepad.Gamepad | undefined =
      pads.total > 0 ? pads.getPad(0) : undefined;
    if (!pad?.connected) return;
    const axisX = pad.axes.length > 0 ? (pad.axes[0]?.getValue() ?? 0) : 0;
    const axisY = pad.axes.length > 1 ? (pad.axes[1]?.getValue() ?? 0) : 0;
    if (Math.abs(axisX) > 0.15 || Math.abs(axisY) > 0.15) {
      this.gamepadActive = true;
      this.aimX = Phaser.Math.Clamp(this.aimX + axisX * 1500 * dt, 0, 1920);
      this.aimY = Phaser.Math.Clamp(this.aimY + axisY * 1500 * dt, 0, 1080);
    }
    const btn = (i: number): boolean => pad.buttons[i]?.pressed ?? false;
    const pressed = (i: number): boolean => btn(i) && !(this.padPrev[i] ?? false);
    if (pressed(0)) this.shoot(this.aimX, this.aimY);
    if (pressed(2)) this.reload();
    if (pressed(9)) this.app?.togglePause();
    this.padPrev = pad.buttons.map((b: { pressed: boolean }) => b.pressed);
  }

  // ------------------------------------------------------------ Countdown & Ende

  private startCountdown(): void {
    const hud = this.app?.hud;
    if (!hud) return;
    const audio = this.app?.audio;
    const steps = ['3', '2', '1', t('announce.go')];
    steps.forEach((text, i) => {
      this.time.delayedCall(i * 800, () => {
        if (this.state !== 'countdown' && i < 3) return;
        hud.countdown(text);
        audio?.play(i === 3 ? 'go' : 'countdown');
        if (i === 3) {
          this.state = 'running';
          this.time.delayedCall(700, () => {
            hud.countdown(null);
          });
        }
      });
    });
  }

  private onRoundEnded(reason: 'time' | 'ammo' | 'quit'): void {
    if (this.state === 'ended') return;
    // Eine evtl. aktive Pause (inkl. angehaltener Uhr) lösen, damit der Abschluss läuft.
    if (this.paused) this.setPaused(false);
    this.state = 'ended';
    this.endReason = reason;
    this.weapon?.setVisible(false);
    this.thunderTimer?.remove();
    this.stormTimer?.remove();
    this.frogTimer?.remove();
    this.app?.hud.announce(t('common.over'), '', 'info', 1200);
    this.app?.hud.tutorialHide();
    this.time.delayedCall(1000, () => {
      this.finishRound();
    });
  }

  private finishRound(): void {
    const app = this.app;
    const sim = this.sim;
    const opts = this.opts;
    if (!app || !sim || !opts) return;
    if (this.tutorial) {
      if (this.tutorialDone && !app.save.tutorialDone) {
        app.save.tutorialDone = true;
        app.persist();
      }
      app.toast(this.tutorialDone ? t('tutorial.finish') : t('tutorial.skip'));
      app.quitToMenu();
      return;
    }
    const par = sim.parScore();
    const input: RoundInput = {
      mode: opts.mode,
      map: opts.map,
      score: sim.score,
      hits: sim.hits,
      misses: sim.misses,
      shots: sim.weapon.shots,
      perfectHits: sim.perfectHits,
      bestCombo: sim.combo.bestCombo,
      bestPerfectStreak: sim.combo.bestPerfectStreak,
      bossesDefeated: sim.bossesDefeated,
      bossKinds: this.bossKills,
      longestChain: sim.longestChain,
      goldbeaks: sim.targetsHit.goldbeak ?? 0,
      goldInStorm: sim.goldInStorm,
      hiddenObjectsFound: sim.hiddenObjectsFound,
      swarmClears: sim.swarmClears,
      targetsHit: sim.targetsHit,
      envHits: sim.envHits,
      trickstersHit: sim.trickstersHit,
      durationSec: sim.elapsedSec,
      date: todayKey(),
      extraMetrics: sim.metrics(),
    };
    const rewards: RoundRewards = applyRound(app.save, input, par);
    const rank = rankForScore(sim.score, par);
    const result: RoundResult = {
      mode: opts.mode,
      map: opts.map,
      score: sim.score,
      hits: sim.hits,
      misses: sim.misses,
      shots: sim.weapon.shots,
      perfectHits: sim.perfectHits,
      bestCombo: sim.combo.bestCombo,
      bestHitValue: sim.bestHitValue,
      bestHitTarget: sim.bestHitTarget,
      avgReactionMs: sim.avgReactionMs(),
      targetsHit: sim.targetsHit,
      eventBonuses: Math.round(sim.eventBonusAccum),
      rank: rank.id,
      previousBest: rewards.previousBest,
      isRecord: rewards.isRecord,
      durationSec: sim.elapsedSec,
      bossesDefeated: sim.bossesDefeated,
      longestChain: sim.longestChain,
      maxStreakNoMiss: sim.combo.bestStreakNoMiss,
      maxPerfectStreak: sim.combo.bestPerfectStreak,
      swarmClears: sim.swarmClears,
      fastestSwarmClearSec: sim.fastestSwarmClearSec,
      hiddenObjectsFound: sim.hiddenObjectsFound,
      goldInStorm: sim.goldInStorm,
      xpGained: rewards.xpGained,
      coinsGained: rewards.coinsGained,
      date: input.date,
    };
    app.endRound(result, rewards, this.endReason, par);
    if (rewards.levelAfter > rewards.levelBefore) {
      app.toast(`${t('announce.levelUp')} <b>${rewards.levelAfter}</b>`, 'unlock');
      app.audio.play('levelUp');
    }
    for (const id of rewards.newUnlocks) {
      const key = id.startsWith('map_') || id.startsWith('mode_') ? id : `cosmetic.${id}`;
      app.toast(`${t('announce.unlock')}: <b>${tLoose(key)}</b>`, 'unlock');
    }
  }

  endRound(): void {
    this.sim?.quit();
  }

  pauseStats(): Record<string, string | number> {
    const sim = this.sim;
    if (!sim) return {};
    const acc = sim.accuracy();
    return {
      [t('hud.score')]: formatNumber(sim.score),
      [t('hud.time')]: sim.isEndless
        ? formatNumber(sim.elapsedSec)
        : formatNumber(Math.ceil(sim.timeLeftSec)),
      [t('hud.combo')]: sim.combo.combo,
      [t('result.hits')]: sim.hits,
      [t('result.misses')]: sim.misses,
      [t('result.accuracy')]: acc < 0 ? '–' : `${Math.round(acc * 100)} %`,
    };
  }

  // ------------------------------------------------------------ Tutorial

  private tutorialSteps(): TutorialStep[] {
    return [
      { key: 'tutorial.step1', done: () => this.tutHits >= 1 },
      {
        key: 'tutorial.step2',
        done: () => (this.sim?.weapon.shots ?? 0) >= (this.sim?.weapon.magazine ?? 6),
      },
      { key: 'tutorial.step3', done: () => this.tutManualReloads >= 1 },
      { key: 'tutorial.step4', done: () => (this.sim?.combo.combo ?? 0) >= 3 },
      { key: 'tutorial.step5', done: () => this.tutEnv >= 1 },
      { key: 'tutorial.step6', done: () => this.tutPerfect >= 1 },
    ];
  }

  private showTutorialStep(): void {
    const steps = this.tutorialSteps();
    const step = steps[this.tutorialIndex];
    if (!step) return;
    const n = this.tutorialIndex + 1;
    this.app?.hud.tutorialStep(
      this.tutorialIndex,
      steps.length,
      t('tutorial.title'),
      tLoose(step.key),
      n / steps.length,
    );
    // Für den Perfect-Hit-Schritt erscheint ein großer, langsamer Vogel in der Mitte.
    if (step.key === 'tutorial.step6') {
      this.sim?.spawnBurst('curvesailer', 1, { x: 960, y: 420 }, 'tutorial');
    }
  }

  /** Sorgt im Tutorial für ausreichend Ziele (auch für Combo/Schritt 4). */
  private ensureTutorialTargets(sim: RoundSim): void {
    const alive = sim.activeCount();
    if (alive >= 3) return;
    const kinds: TargetId[] = ['moorflatter', 'corkscrew', 'swiftfeather', 'flockling'];
    const kind = kinds[this.tutorialIndex % kinds.length] ?? 'moorflatter';
    sim.spawnBurst(
      kind,
      1,
      { x: 300 + Math.random() * 1300, y: 150 + Math.random() * 300 },
      'tutorial',
    );
  }

  private updateTutorial(dt: number): void {
    if (!this.tutorial) return;
    const sim = this.sim;
    if (!sim) return;
    this.tutorialSpawnTimer += dt;
    if (this.tutorialSpawnTimer > 2500) {
      this.tutorialSpawnTimer = 0;
      this.ensureTutorialTargets(sim);
    }
    const steps = this.tutorialSteps();
    const step = steps[this.tutorialIndex];
    if (!step) return;
    if (step.done?.()) {
      this.app?.hud.announce(tLoose(`${step.key}.done`), '', 'good', 1400);
      this.app?.audio.play('bonusTime');
      this.tutorialIndex++;
      if (this.tutorialIndex >= steps.length) {
        this.tutorialDone = true;
        this.time.delayedCall(1200, () => {
          sim.quit();
        });
      } else {
        this.showTutorialStep();
      }
    }
  }

  // ------------------------------------------------------------ Update

  override update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    const app = this.app;
    const sim = this.sim;
    if (!app || !sim) return;
    const pointer = this.input.activePointer;
    if (!this.gamepadActive && !pointer.wasTouch) {
      this.aimX = pointer.worldX;
      this.aimY = pointer.worldY;
    }
    if (!this.paused) {
      if (this.state === 'running') sim.update(dt);
      this.targets?.sync(sim);
      this.env?.update(dt);
      this.fx?.update(dt);
      this.backdrop?.update(dt, this.aimX, this.aimY);
      const snap = sim.snapshot();
      this.weapon?.update(dt, this.aimX, this.aimY, snap.reloading, snap.reloadProgress);
      this.updateTutorial(dt);
      this.updateGamepad(dt / 1000);
      this.updateMusic(snap.phase, snap.combo, sim.event?.def.musicIntensity ?? null);
      if (_time - this.lastHudUpdate > 90) {
        this.lastHudUpdate = _time;
        app.hud.update(
          snap,
          { chain: this.env?.activeChain() ?? null, challenge: this.challengeInfo },
          _time,
        );
      }
      if (app.settings.showFps && _time - this.lastFpsUpdate > 500) {
        this.lastFpsUpdate = _time;
        app.hud.setFps(`${this.game.loop.actualFps.toFixed(0)} FPS`);
      }
      if (this.debug.enabled) {
        this.debug.update(
          `FPS ${this.game.loop.actualFps.toFixed(0)}\nZiele ${sim.activeCount()} (Pool ${this.targets?.count() ?? 0})\nPartikel ~${this.fx?.liveParticles ?? 0}\nPhase ${snap.phase} (${snap.phaseIndex})\nSchwierigkeit ${snap.difficulty.toFixed(2)}\nSeed ${sim.seed}\nCombo ${snap.combo} x${snap.multiplier}`,
          _time,
        );
      }
    }
  }

  private updateMusic(phase: string, combo: number, eventIntensity: number | null): void {
    const now = this.time.now;
    if (now - this.lastMusicCheck < 1000) return;
    this.lastMusicCheck = now;
    let v = 0.4;
    switch (phase) {
      case 'buildup':
        v = 0.55;
        break;
      case 'midEvent':
        v = 0.7;
        break;
      case 'recover':
        v = 0.5;
        break;
      case 'finale':
        v = 0.8;
        break;
      case 'grandFinale':
        v = 1;
        break;
    }
    if (eventIntensity !== null) v = Math.max(v, eventIntensity);
    if (combo >= 10) v = Math.min(1, v + 0.1);
    if (Math.abs(v - this.musicIntensity) > 0.05) {
      this.musicIntensity = v;
      this.app?.audio.setMusicIntensity(v);
    }
  }

  applySettings(): void {
    const app = this.app;
    if (!app) return;
    this.weapon?.applySettings(app.settings);
    this.backdrop?.setQuality(app.settings.quality);
  }

  private cleanup(): void {
    this.time.paused = false;
    this.tweens.resumeAll();
    for (const off of this.offs) off();
    this.offs = [];
    this.thunderTimer?.remove();
    this.stormTimer?.remove();
    this.frogTimer?.remove();
    this.thunderTimer = null;
    this.stormTimer = null;
    this.frogTimer = null;
    this.sim?.bus.clear();
    this.weapon?.destroy();
    this.targets?.destroy();
    this.env?.destroy();
    this.fx?.destroy();
    this.backdrop?.destroy();
    this.app?.audio.stopMusic();
    this.app?.audio.stopAmbient();
    this.app?.setHudVisible(false);
    this.debug.setVisible(false);
    this.sim = null;
    this.weapon = null;
    this.targets = null;
    this.env = null;
    this.fx = null;
    this.backdrop = null;
  }
}

function audioPlay(app: App, name: Parameters<App['audio']['play']>[0]): void {
  app.audio.play(name);
}

/** Zieldefinition (inkl. Mini-Bosse); wirft deterministisch bei unbekannten IDs. */
function targetDef(id: string): TargetDef {
  if (id in TARGETS) return TARGETS[id as keyof typeof TARGETS];
  throw new Error(`Unbekanntes Ziel: ${id}`);
}
