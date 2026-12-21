/**
 * RoundController wires a RoundSession to the scene: input → shots → hit tests,
 * session events → effects / audio / UI banners, and exposes a HUD snapshot.
 */
import type Phaser from 'phaser';
import type { MusicTrackId, WeatherMix } from '../audio/ids';
import { challengeById, challengeTarget, isCumulative, roundProgress } from '../progression/challenges';
import { BOSSES } from './config/bosses';
import { EVENTS } from './config/events';
import { MAPS } from './config/maps';
import { TARGETS } from './config/targets';
import { VIEW_W } from './config/world';
import type { BossController, BossHudInfo } from './entities/BossController';
import type { EnvObjectManager } from './entities/env/EnvObjectManager';
import { playArmorBreak, playKillReaction } from './entities/reactions';
import type { Target } from './entities/Target';
import type { TargetManager } from './entities/TargetManager';
import type { Crosshair } from './render/Crosshair';
import type { Effects } from './render/Effects';
import type { WeaponView } from './render/WeaponView';
import type { WorldView } from './render/WorldView';
import type { BannerPayload, GameServices } from './services';
import type { DailySetup } from './systems/daily';
import { RoundSession, type HitReport, type SessionEvents } from './systems/roundSession';
import type { RoundSummary } from './systems/summary';
import type { WeaponStatus } from './systems/weapon';
import type { EventId, MapId, ModeId } from './types';
import { TutorialController } from './TutorialController';

export interface RoundStartOptions {
  mode: ModeId;
  map: MapId;
  seed: number;
  daily: DailySetup | null;
  tutorial: boolean;
}

export interface HudEventInfo {
  id: EventId;
  color: string;
  remaining: number;
  announcing: boolean;
}

export interface HudChallenge {
  id: string;
  progress: number;
  target: number;
}

export interface HudState {
  mode: ModeId;
  map: MapId;
  tutorial: boolean;
  timed: boolean;
  timeLeft: number;
  timeMax: number;
  elapsed: number;
  score: number;
  combo: number;
  multiplier: number;
  comboWindow: number;
  ammo: number;
  magazine: number;
  reserve: number | null;
  weaponStatus: WeaponStatus;
  reloadProgress: number;
  streak: number;
  accuracy: number;
  events: HudEventInfo[];
  boss: BossHudInfo | null;
  challenge: HudChallenge | null;
  bonusMultiplier: number;
  bonusMultiplierFraction: number;
  finale: boolean;
  phase: string;
  difficulty: number;
}

export interface RoundDeps {
  scene: Phaser.Scene;
  services: GameServices;
  world: WorldView;
  effects: Effects;
  targets: TargetManager;
  env: EnvObjectManager;
  boss: BossController;
  crosshair: Crosshair;
  weapon: WeaponView;
  onEnded: (summary: RoundSummary, tutorial: boolean) => void;
}

const MAP_WEATHER: Record<MapId, Partial<WeatherMix>> = {
  nebelmoor: { wind: 0.25, frogs: 0.15 },
  sturmklippen: { wind: 0.6, waves: 0.9, rain: 0.15 },
  mondbruch: { wind: 0.15, night: 1 },
};

export class RoundController {
  readonly session: RoundSession;
  readonly hud: HudState;
  readonly options: RoundStartOptions;
  private readonly deps: RoundDeps;
  private readonly tutorial: TutorialController | null;
  private clockMs = 0;
  private shotVariant = 0;
  private audioTimer = 0;
  private challengeTimer = 0;
  private reloadHintShown = false;
  private readonly reports: HitReport[] = [];
  private readonly mix: WeatherMix = { wind: 0, rain: 0, storm: 0, frogs: 0, night: 0, waves: 0 };
  private musicTrack: MusicTrackId;
  private ended = false;

  constructor(deps: RoundDeps, options: RoundStartOptions) {
    this.deps = deps;
    this.options = options;
    const hiddenTotal = MAPS[options.map].objects.filter((o) => o.kind === 'bottle').length;
    this.session = new RoundSession({
      mode: options.mode,
      map: options.map,
      seed: options.seed,
      daily: options.daily,
      tutorial: options.tutorial,
      hiddenTotal,
    });
    this.musicTrack = this.session.mode.calmMusic ? 'zen' : options.map;
    const w = this.session.weapon;
    this.hud = {
      mode: options.mode,
      map: options.map,
      tutorial: options.tutorial,
      timed: this.session.timed,
      timeLeft: this.session.timeLeft,
      timeMax: this.session.mode.durationSec ?? this.session.mode.timeBank?.maxSec ?? 0,
      elapsed: 0,
      score: 0,
      combo: 0,
      multiplier: 1,
      comboWindow: 0,
      ammo: w.ammo,
      magazine: w.config.magazineSize,
      reserve: w.reserve,
      weaponStatus: w.status,
      reloadProgress: 0,
      streak: 0,
      accuracy: 0,
      events: [],
      boss: null,
      challenge: null,
      bonusMultiplier: 1,
      bonusMultiplierFraction: 0,
      finale: false,
      phase: 'calm',
      difficulty: 1,
    };
    this.tutorial = options.tutorial ? new TutorialController(deps, this.session) : null;
    this.bindSessionEvents();
    deps.boss.onResolved = (id, defeated, x, y) => {
      this.session.bossResolved(id, defeated, x, y);
      const t = this.deps.services.i18n;
      this.banner(
        defeated ? 'boss' : 'event',
        t.tx(defeated ? 'banner.bossDefeated' : 'banner.bossEscaped'),
        t.tx(`boss.${id}.name`),
        defeated ? '#ffd24d' : '#c9c2e8',
      );
      this.deps.services.audio.setMusic(this.musicTrack, 1.5);
    };
  }

  private get t() {
    return this.deps.services.i18n;
  }

  private banner(
    kind: BannerPayload['kind'],
    title: string,
    subtitle?: string,
    color?: string,
    eventId?: EventId,
  ): void {
    this.deps.services.ui.emit('banner', { kind, title, subtitle, color, eventId });
  }

  private pan(worldX: number): number {
    const sx = worldX - this.deps.scene.cameras.main.scrollX;
    return Math.max(-1, Math.min(1, (sx / VIEW_W) * 2 - 1));
  }

  start(): void {
    const audio = this.deps.services.audio;
    audio.setMusic(this.musicTrack, 1.2);
    audio.setAmbience(this.options.map);
    audio.play('roundStart');
    if (!this.options.tutorial) {
      const modeName = this.t.tx(`mode.${this.options.mode}.name`);
      const subtitle = this.options.daily
        ? this.t.tx(`daily.modifier.${this.options.daily.modifier.id}`)
        : this.t.tx(`map.${this.options.map}.name`);
      this.banner('start', modeName, subtitle, MAPS[this.options.map].palette.uiAccent);
    }
    this.tutorial?.start();
  }

  // ------------------------------------------------------------------ session events

  private bindSessionEvents(): void {
    const ev = this.session.events;
    const { effects, crosshair, weapon, services } = this.deps;
    const audio = services.audio;
    const on = <K extends keyof SessionEvents>(k: K, h: (p: SessionEvents[K]) => void) => ev.on(k, h);

    on('hit', ({ hit, combo }) => {
      const r = hit.report;
      const res = hit.result;
      const perfect = r.perfect;
      const bossHit = r.bossId !== null;
      effects.popup(
        r.x,
        r.y - 40,
        `${perfect ? this.t.tx('hud.perfect') + ' ' : ''}+${this.t.number(res.total)}`,
        perfect ? 'perfect' : 'normal',
      );
      if (res.significant && !bossHit) {
        const lines = res.lines
          .filter((l) => l.key !== 'base')
          .slice(0, 5)
          .map(
            (l) =>
              `${this.t.tx(`score.line.${l.key}`)} ${l.multiplicative ? '×' + l.value.toFixed(2).replace(/\.?0+$/, '') : '+' + l.value}`,
          );
        if (lines.length > 0) effects.breakdown(r.x, r.y, lines);
      }
      crosshair.hitMarker(perfect);
      const pan = this.pan(r.x);
      if (perfect) audio.play('hitPerfect', { pan });
      if (r.type) audio.play(TARGETS[r.type].hitSfx, { pan, pitch: 0.95 + Math.random() * 0.1 });
      audio.play('comboUp', { pitch: 1 + Math.min(1.2, combo.count * 0.03), volume: 0.45 });
      if (combo.milestone) {
        audio.play('comboMilestone');
        this.banner(
          'combo',
          this.t.tx('banner.combo', { n: combo.count }),
          this.t.tx('banner.multiplier', { m: combo.multiplier.toFixed(1) }),
          '#ffd24d',
        );
        effects.burst('confetti', VIEW_W / 2, 140, 18, undefined, true);
      }
      if (res.lines.some((l) => l.key === 'longshot')) {
        audio.play('longshot', { pan, volume: 0.6 });
        effects.popup(r.x, r.y - 90, this.t.tx('popup.longshot'), 'bonus');
      }
      if (r.trickshot) {
        audio.play('trickshot', { pan });
        effects.popup(r.x, r.y - 90, this.t.tx('popup.trickshot'), 'bonus');
      }
      const multikill = res.lines.find((l) => l.key === 'multikill');
      if (multikill) {
        audio.play('multikill', { pan });
        effects.popup(r.x, r.y - 120, this.t.tx('popup.multikill'), 'bonus');
      }
      // Game feel dosing.
      const valuable = r.type === 'goldschnabel' || res.total >= 600;
      effects.hitstop(perfect ? 55 : 32);
      effects.shake(r.killed ? 0.0035 : 0.002, 90);
      if (valuable && r.killed) {
        effects.slowMotion(0.35, 220);
        effects.flash(0xffe38a, 0.18, 160);
        audio.play('slowmoIn', { volume: 0.5 });
      }
      this.tutorial?.onHit(perfect);
    });

    on('miss', ({ x, y, comboLost }) => {
      if (comboLost > 0) {
        audio.play('comboLost', { volume: 0.7 });
        effects.popup(x, y - 30, this.t.tx('popup.comboLost', { n: comboLost }), 'penalty');
      }
    });

    on('comboDecay', ({ lost }) => {
      if (lost >= 5) audio.play('comboLost', { volume: 0.35, pitch: 1.2 });
    });

    on('bonus', ({ kind, points, x, y, detail }) => {
      const pan = this.pan(x);
      switch (kind) {
        case 'streak':
          audio.play('streak', { pan });
          this.banner(
            'streak',
            this.t.tx('banner.streak', { n: detail }),
            `+${this.t.number(points)}`,
            '#8ff0ff',
          );
          break;
        case 'perfectStreak':
          audio.play('perfectStreak', { pan });
          this.banner(
            'streak',
            this.t.tx('banner.perfectStreak', { n: detail }),
            `+${this.t.number(points)}`,
            '#ffe14d',
          );
          break;
        case 'swarm':
          audio.play('swarmBonus', { pan });
          effects.popup(x, y - 100, this.t.tx('popup.swarm', { n: detail }), 'big');
          effects.burst('confetti', x, y, 30);
          break;
        case 'boss':
          effects.popup(x, y - 60, `+${this.t.number(points)}`, 'big');
          return;
        case 'chain':
          audio.play('chainStation', { pitch: 1 + detail * 0.12, pan });
          break;
        case 'secret':
        case 'hidden':
          break;
        case 'environment':
          effects.popup(x, y, `+${points}`, 'info');
          return;
      }
      if (kind !== 'streak' && kind !== 'perfectStreak')
        effects.popup(x, y - 60, `+${this.t.number(points)}`, 'bonus');
    });

    on('penalty', ({ timeSec, comboLost, score, x, y }) => {
      audio.play('prank');
      audio.voice('trickster', 'taunt', { pan: this.pan(x) });
      effects.damageVignette();
      const parts: string[] = [];
      if (timeSec > 0) parts.push(`-${timeSec}s`);
      if (score > 0) parts.push(`-${score}`);
      if (comboLost > 0) parts.push(this.t.tx('popup.comboLost', { n: comboLost }));
      effects.popup(x, y - 40, parts.length > 0 ? parts.join('  ') : this.t.tx('popup.prank'), 'penalty');
      this.banner('penalty', this.t.tx('banner.pranked'), this.t.tx('banner.prankedSub'), '#ff9a3c');
    });

    on('multiplier', ({ multiplier, seconds, x, y }) => {
      audio.play('multiplierStart');
      effects.popup(x, y, `×${multiplier.toFixed(1)}`, 'big');
      this.banner(
        'chain',
        this.t.tx('banner.bonusMultiplier', { m: multiplier.toFixed(1) }),
        this.t.tx('banner.seconds', { n: seconds }),
        '#ffd24d',
      );
    });

    on('eventAnnounce', ({ event }) => {
      const id = event.def.id;
      audio.play(event.def.sfx);
      audio.sting(event.def.sting);
      if (id === 'miniBoss' && event.bossId) {
        this.banner(
          'boss',
          this.t.tx(`boss.${event.bossId}.name`),
          this.t.tx(`boss.${event.bossId}.title`),
          event.def.color,
        );
      } else {
        this.banner(
          id === 'featherstorm' ? 'finale' : 'event',
          this.t.tx(`event.${id}.name`),
          this.t.tx(`event.${id}.desc`),
          event.def.color,
          id,
        );
      }
    });

    on('eventStart', ({ event }) => {
      if (event.def.id === 'timeRift') audio.play('slowmoIn');
      if (event.def.id === 'thunderstorm') effects.flash(0xdde8ff, 0.3, 200);
    });

    on('eventEnd', ({ event }) => {
      audio.play('eventEnd', { volume: 0.6 });
      if (event.def.id === 'timeRift') audio.play('slowmoOut');
    });

    on('bossSpawn', ({ bossId }) => {
      this.deps.boss.spawn(bossId, this.session.seed ^ Math.floor(this.session.elapsed * 1000));
      audio.setMusic('boss', 0.8);
      audio.play('bossIntro');
      audio.voice(BOSSES[bossId].voice, 'taunt');
    });

    on('phaseChange', ({ phase }) => {
      if (phase.id === 'finale' && !this.session.activeEventIds.has('featherstorm')) {
        this.banner('finale', this.t.tx('banner.finale'), this.t.tx('banner.finaleSub'), '#ff9f43');
      }
    });

    on('timeWarning', ({ secondsLeft }) => {
      if (secondsLeft <= 5) audio.play('timeWarning', { pitch: secondsLeft === 1 ? 1.3 : 1 });
    });

    on('timeAdded', ({ seconds, x, y }) => {
      audio.play('timeBonus', { pan: this.pan(x) });
      effects.popup(x, y - 70, `+${seconds % 1 === 0 ? seconds : seconds.toFixed(1)}s`, 'bonus');
    });

    on('weaponReloadStart', () => {
      audio.play('reloadStart', { volume: 0.8 });
    });
    on('weaponShell', () => {
      audio.play('shellInsert', { pitch: 0.95 + Math.random() * 0.1 });
      weapon.shellInserted();
    });
    on('weaponReloaded', () => {
      audio.play('reloadEnd');
      weapon.reloadComplete();
    });

    on('chain', ({ chainId, stations, secret }) => {
      const def = MAPS[this.options.map].chains.find((c) => c.id === chainId);
      const total = def?.stations ?? stations;
      this.banner(
        'chain',
        this.t.tx('banner.chain', { n: stations, total }),
        this.t.tx(`chain.${chainId}`),
        secret ? '#c89cff' : '#8fd16a',
      );
      this.deps.effects.shake(0.003, 120);
    });

    on('secret', ({ id }) => {
      audio.play('secretFound');
      this.banner('secret', this.t.tx('banner.secret'), this.t.tx(`secret.${id}`), '#c89cff');
    });

    on('hidden', ({ count, total }) => {
      audio.play('secretFound', { volume: 0.7 });
      this.banner(
        'hidden',
        this.t.tx('banner.hidden', { n: count, total }),
        this.t.tx('banner.hiddenSub'),
        '#9fe0a0',
      );
    });

    on('ending', ({ reason }) => {
      audio.play('roundEnd');
      if (reason === 'time' || reason === 'ammo') {
        this.banner(
          'timeup',
          this.t.tx(reason === 'time' ? 'banner.timeup' : 'banner.noAmmo'),
          undefined,
          '#ffffff',
        );
        effects.slowMotion(0.4, 900);
      }
      crosshair.setVisible(false);
      weapon.setVisible(false);
    });

    on('ended', ({ summary }) => {
      if (this.ended) return;
      this.ended = true;
      audio.setMusic('results', 1.5);
      audio.setMusicFinale(false);
      this.deps.onEnded(summary, this.options.tutorial);
    });
  }

  // ------------------------------------------------------------------ input

  fire(sx: number, sy: number): void {
    const { session } = this;
    if (session.state !== 'running') return;
    const { scene, services, effects, crosshair, weapon, targets, env, boss } = this.deps;
    const audio = services.audio;
    const result = session.fire(this.clockMs);
    switch (result.kind) {
      case 'cooldown':
        return;
      case 'empty':
      case 'reloading':
        audio.play('shotEmpty');
        crosshair.emptyClick();
        if (!session.weapon.config.autoReload && !this.reloadHintShown) {
          this.reloadHintShown = true;
          this.banner('event', this.t.tx('banner.reloadHint'), undefined, '#ffffff');
        }
        return;
      case 'depleted':
        audio.play('shotEmpty', { pitch: 0.8 });
        crosshair.emptyClick();
        return;
      case 'fired':
        break;
    }

    audio.play('shot', { variant: this.shotVariant++ % 3, pan: (sx / VIEW_W) * 2 - 1 });
    weapon.fire();
    crosshair.shotImpulse();
    effects.shake(0.0022, 70);
    this.tutorial?.onShot();

    const cam = scene.cameras.main;
    const wx = sx + cam.scrollX;
    const wy = sy + cam.scrollY;
    const radius = session.weapon.config.shotRadius;
    const reports = this.reports;
    reports.length = 0;
    let absorbed = false;
    const t = session.elapsed;

    const bossTest = boss.hitTest(wx, wy, radius);
    if (bossTest) {
      if (!bossTest.real) {
        boss.popClone(bossTest.cloneIndex);
        absorbed = true;
      } else {
        const res = boss.applyHit(bossTest.perfect);
        if (res && res.damage > 0 && boss.state) {
          const pos = boss.position;
          reports.push({
            uid: -1,
            type: null,
            bossId: boss.state.config.id,
            speed: 320,
            depth: 0.2,
            size: 110,
            precision: bossTest.precision,
            perfect: bossTest.perfect,
            killed: res.defeated,
            armorHit: false,
            groupId: 0,
            groupSize: 1,
            reactionSec: null,
            spotlight: false,
            trickshot: false,
            x: pos.x,
            y: pos.y,
          });
        } else {
          absorbed = true;
        }
      }
    }

    const candidates = targets.hitTest(wx, wy, radius);
    for (const { target, test } of candidates) {
      reports.push(this.applyDamage(target, test.perfect, test.precision, false));
    }

    if (reports.length === 0 && !absorbed) {
      const obj = env.shoot(sx, sy);
      if (obj) {
        absorbed = true;
        this.tutorial?.onEnvironment();
      }
    }

    session.resolveShot(reports, absorbed, wx, wy);

    if (reports.length === 0) {
      effects.burst('smoke', wx, wy, 2, 0xe8e0d0);
      targets.scareNear(wx, wy, 1, t);
    } else if (reports.some((r) => !r.killed)) {
      targets.scareNear(wx, wy, 0.6, t);
    }
  }

  /** Apply one hit to a target and play its reaction. */
  private applyDamage(target: Target, perfect: boolean, precision: number, trickshot: boolean): HitReport {
    const { effects, services, env } = this.deps;
    const pan = this.pan(target.x);
    const speed = target.currentSpeed;
    const depth = target.depthValue;
    const size = target.size;
    const x = target.centerX;
    const y = target.centerY;
    const spotlight = env.inSpotlight(x, y);
    const reaction = target.firstSeenAt === null ? null : this.session.elapsed - target.firstSeenAt;
    const dmg = target.damage();
    if (dmg.killed) playKillReaction(target, effects, services.audio, pan, perfect);
    else if (dmg.armorHit) playArmorBreak(target, effects, services.audio, pan);
    return {
      uid: target.uid,
      type: target.type,
      bossId: null,
      speed,
      depth,
      size,
      precision,
      perfect,
      killed: dmg.killed,
      armorHit: dmg.armorHit,
      groupId: target.groupId,
      groupSize: target.groupSize,
      reactionSec: reaction,
      spotlight,
      trickshot,
      x,
      y,
    };
  }

  /** Environment knocked a target out (flying can, pumpkin splash …). */
  trickshot(target: Target): void {
    if (!target.alive || this.session.state !== 'running') return;
    const report = this.applyDamage(target, false, 0.5, true);
    if (report.killed || report.armorHit) this.session.resolveTrickshot(report);
  }

  reload(): void {
    if (this.session.reload(this.clockMs)) this.tutorial?.onReload();
  }

  quit(): void {
    this.session.beginEnd('quit');
  }

  // ------------------------------------------------------------------ frame

  update(realDtMs: number, aim: { x: number; y: number }): void {
    const realDt = realDtMs / 1000;
    this.clockMs += realDtMs;
    const s = this.session;
    const { targets, boss, services } = this.deps;
    s.update(realDt, this.clockMs);
    if (s.bonusMultiplierLeft > 0) {
      s.bonusMultiplierLeft -= realDt;
      if (s.bonusMultiplierLeft <= 0) s.bonusMultiplier = 1;
    }

    if (s.orders.length > 0) {
      for (const order of s.orders) targets.spawn(order);
      s.orders.length = 0;
    }
    this.tutorial?.update(realDt, aim);

    // Audio mix (throttled).
    this.audioTimer -= realDt;
    if (this.audioTimer <= 0) {
      this.audioTimer = 0.2;
      const audio = services.audio;
      if (!boss.active) audio.setMusicIntensity(s.musicIntensity);
      audio.setMusicFinale(s.isFinale);
      const base = MAP_WEATHER[this.options.map];
      const fx = s.effects.weather;
      this.mix.wind = Math.max(base.wind ?? 0, fx.wind, Math.min(1, Math.abs(this.deps.world.wind) / 300));
      this.mix.rain = Math.max(base.rain ?? 0, fx.rain);
      this.mix.storm = fx.storm;
      this.mix.frogs = Math.max(base.frogs ?? 0, fx.frogs);
      this.mix.night = Math.max(base.night ?? 0, fx.night);
      this.mix.waves = Math.max(base.waves ?? 0, fx.waves);
      audio.setWeather(this.mix);
    }

    this.updateHud(realDt);
  }

  private updateHud(dt: number): void {
    const s = this.session;
    const h = this.hud;
    const w = s.weapon;
    h.timed = s.timed;
    h.timeLeft = s.timeLeft;
    h.elapsed = s.elapsed;
    h.score = s.score;
    h.combo = s.combo.count;
    h.multiplier = s.combo.multiplier;
    h.comboWindow = s.combo.windowFraction;
    h.ammo = w.ammo;
    h.reserve = w.reserve;
    h.weaponStatus = w.status;
    h.reloadProgress = w.reloading ? (w.ammo + w.reloadProgress(this.clockMs)) / w.config.magazineSize : 0;
    h.streak = s.streak;
    h.accuracy = s.accuracy;
    h.boss = this.deps.boss.info;
    h.bonusMultiplier = s.bonusMultiplier;
    h.bonusMultiplierFraction =
      s.bonusMultiplierTotal > 0 ? Math.max(0, s.bonusMultiplierLeft / s.bonusMultiplierTotal) : 0;
    h.finale = s.isFinale;
    h.phase = s.phase.phase.id;
    h.difficulty = s.difficulty.factor;
    h.events.length = 0;
    for (const ev of s.activeEvents) {
      const announcing = s.elapsed < ev.startsAt;
      const total = ev.endsAt - ev.startsAt;
      h.events.push({
        id: ev.def.id,
        color: EVENTS[ev.def.id].color,
        remaining: announcing ? 1 : Math.max(0, Math.min(1, (ev.endsAt - s.elapsed) / Math.max(0.01, total))),
        announcing,
      });
    }
    this.challengeTimer -= dt;
    if (this.challengeTimer <= 0 && !this.options.tutorial) {
      this.challengeTimer = 0.5;
      h.challenge = this.liveChallenge();
    }
  }

  private liveChallenge(): HudChallenge | null {
    const profile = this.deps.services.profile();
    const summary = this.session.buildSummary();
    let best: HudChallenge | null = null;
    for (const cp of profile.challenges.active) {
      if (cp.done) continue;
      const def = challengeById(cp.id);
      if (!def) continue;
      const target = challengeTarget(def.goal);
      const value = roundProgress(def.goal, summary);
      const progress = Math.min(
        target,
        isCumulative(def.goal) ? cp.progress + value : Math.max(cp.progress, value),
      );
      const entry = { id: cp.id, progress, target };
      if (!best || progress / target > best.progress / best.target) best = entry;
    }
    return best;
  }

  get reloadFraction(): number | null {
    const w = this.session.weapon;
    return w.reloading ? (w.ammo + w.reloadProgress(this.clockMs)) / w.config.magazineSize : null;
  }

  dispose(): void {
    this.deps.boss.onResolved = null;
    this.tutorial?.dispose();
    this.session.dispose();
  }
}
