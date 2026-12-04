/**
 * The round brain. No Phaser types here: everything visual happens through the
 * host interface, which makes the whole ruleset unit-testable.
 */

import { MODES, type GameModeDef } from '../../config/modes';
import { MAPS } from '../../config/maps';
import { SPAWN, TIMING, WEAPON } from '../../config/balance';
import { TARGETS } from '../../config/targets';
import type { TargetKindId } from '../../core/types';
import { ENV_OBJECTS, type EnvObjectDef } from '../../config/envObjects';
import { MINI_BOSSES, type MiniBossDef } from '../../config/minibosses';
import { CHALLENGES, ACHIEVEMENTS } from '../../config/challenges';
import type { GameModeId, MapId, QualityTier, RankId } from '../../core/types';
import { Rng } from '../../core/rng';
import { clamp } from '../../core/math';
import type { I18n } from '../../i18n';
import type { SaveStore } from '../../save/storage';
import { WeaponSystem } from '../../systems/weaponState';
import { ComboSystem } from '../../systems/comboState';
import { DifficultyDirector } from '../../systems/difficultyDirector';
import { SpawnDirector, type DirectorContext, type SpawnOrder } from '../../systems/spawnDirector';
import { EventDirector, type EventContext } from '../../systems/eventDirector';
import { ChainRunner, type ChainCommand } from '../../systems/chainRunner';
import { computeScore, timeBonus, type ScoreInput } from '../../systems/scoring';
import { rankForScore, type RankResult } from '../../systems/rank';
import { emptyRoundMetrics, goalsSatisfied, type RoundMetrics } from '../../systems/metrics';
import { computeRewards, type RewardResult } from '../../systems/roundReward';
import type { SfxName } from '../../audio/AudioDirector';

export interface RoundSetup {
  mode: GameModeId;
  map: MapId;
  seed: number;
  quality: QualityTier;
  /** accessibility: locked difficulty instead of adaptive */
  difficultyLock?: number;
  generousHitbox?: boolean;
}

export interface TargetHitData {
  kind: TargetKindId;
  x: number;
  y: number;
  distanceRatio: number;
  perfect: boolean;
  speed: number;
  depth: number;
  scale: number;
  decoy: boolean;
  hiddenInFog: boolean;
  armourPlates: number;
  apply: (damage: number) => { killed: boolean; armourBroken: boolean };
}

export interface BossHitData {
  bossId: MiniBossDef['id'];
  x: number;
  y: number;
  distanceRatio: number;
  weakSpot: boolean;
  armourBlocked: boolean;
  apply: (damage: number) => { killed: boolean; phaseChanged: boolean; newPhase: number };
}

export interface EnvHitData {
  envId: string;
  x: number;
  y: number;
  triggered: boolean;
  activate: () => void;
}

export type HitQuery =
  | { type: 'none' }
  | { type: 'target'; data: TargetHitData }
  | { type: 'boss'; data: BossHitData }
  | { type: 'env'; data: EnvHitData };

export interface HudSnapshot {
  state: RoundState;
  score: number;
  timeLeftSec: number;
  elapsedSec: number;
  durationSec: number;
  progress: number;
  ammo: number;
  magazine: number;
  reserve: number | null;
  reloading: boolean;
  reloadProgress: number;
  combo: number;
  multiplier: number;
  multiplierRatio: number;
  streak: number;
  perfectStreak: number;
  difficulty: number;
  phaseId: string;
  event: { nameKey: string; icon: string; accent: string; secondsLeft: number } | null;
  boss: { nameKey: string; health: number; phase: number; accent: string } | null;
  chain: { nameKey: string; stations: number } | null;
}

export interface RoundHost {
  spawn(order: SpawnOrder): void;
  queryHit(x: number, y: number): HitQuery;
  activeTargetCounts(): Record<string, number>;
  activeTargetTotal(): number;
  onShot(x: number, y: number, kicked: boolean): void;
  onMiss(x: number, y: number): void;
  popup(x: number, y: number, text: string, color: string, size?: number): void;
  announce(titleKey: string, subKey: string | null, accent: string, icon: string, ms?: number): void;
  narration(textKey: string, params?: Record<string, string | number>): void;
  sfx(name: SfxName, opts?: { pitch?: number; gain?: number; pan?: number }): void;
  shake(px: number, ms: number): void;
  hitstop(ms: number): void;
  flash(color: string, alpha: number): void;
  setWeather(mod: { fogScale?: number; windScale?: number; rainScale?: number; rain?: 'none' | 'light' | 'heavy' }): void;
  highlightEnv(envId: string, color: string): void;
  revealEnv(envId: string): void;
  activateEnv(envId: string): EnvHitData | null;
  bossAlive(): { id: MiniBossDef['id']; nameKey: string; health: number; phase: number; accent: string } | null;
  summonBoss(bossId: MiniBossDef['id']): void;
  addTime(sec: number): void;
  setTimescale(scale: number): void;
  music(intensity: number, track: 'hunt' | 'boss'): void;
  hud(snapshot: HudSnapshot): void;
}

export type RoundState = 'countdown' | 'playing' | 'paused' | 'ending' | 'ended';

export interface RoundOutcome {
  metrics: RoundMetrics;
  rank: RankResult;
  rewards: RewardResult;
  score: number;
  mode: GameModeId;
  map: MapId;
  seed: number;
  newChallenges: string[];
  newAchievements: string[];
  saveSummary: {
    xpGained: number;
    coinsGained: number;
    levelUp: boolean;
    newLevel: number;
    personalBest: number;
    previousBest: number;
    isNewRecord: boolean;
    dailyIsNewRecord: boolean;
  };
  targetsHit: Record<string, number>;
  secretsFound: string[];
  chainRewardScore: number;
}

const MULTIKILL_WINDOW_MS = 620;

export class RoundController {
  readonly setup: RoundSetup;
  readonly mode: GameModeDef;
  readonly rng: Rng;
  private host: RoundHost;
  private save: SaveStore;
  private i18n: I18n;

  private weapon: WeaponSystem;
  private combo: ComboSystem;
  private difficulty: DifficultyDirector;
  private spawner: SpawnDirector;
  private events: EventDirector;
  private chains: ChainRunner;

  metrics: RoundMetrics = emptyRoundMetrics();
  private state: RoundState = 'countdown';
  private countdownMs = TIMING.countdownMs;
  private elapsedMs = 0;
  private durationSec: number;
  private bonusTimeSec = 0;
  private score = 0;
  private chainRewardScore = 0;
  private targetsHit: Record<string, number> = {};
  private secretsFound = new Set<string>();
  private killTimes: number[] = [];
  private swarmKillTimes: number[] = [];
  private lastShotAtMs = 0;
  private bossSchedule: MiniBossDef['id'][] = [];
  private bossPending = false;
  private bossKilledCleanly = true;
  private slowmoUntilMs = 0;
  private timescale = 1;
  private lastReactionMs = 0;
  private ended = false;
  private endingMs = 0;

  constructor(setup: RoundSetup, host: RoundHost, save: SaveStore, i18n: I18n) {
    this.setup = setup;
    this.host = host;
    this.save = save;
    this.i18n = i18n;
    this.mode = MODES[setup.mode];
    this.rng = new Rng(setup.seed);
    this.durationSec = this.mode.timeLimit === 'fixed' ? this.mode.durationSec : 0;

    this.weapon = new WeaponSystem({
      magazine: this.mode.ammo.magazine,
      total: this.mode.ammo.total,
      autoReload: this.mode.ammo.autoReload,
      manualReloadAllowed: this.mode.ammo.manualReloadAllowed,
      reloadMs: WEAPON.reloadMs,
      minFireIntervalMs: this.mode.id === 'zen' ? 260 : WEAPON.minFireIntervalMs,
    });
    this.combo = new ComboSystem({
      windowSec: this.mode.comboWindowSec,
      maxMultiplier: this.mode.comboMaxMultiplier,
      missPenaltyScale: this.mode.missPenaltyScale,
    });
    this.difficulty = new DifficultyDirector(setup.mode, this.mode.difficultyStart);
    this.spawner = new SpawnDirector(new Rng(setup.seed * 2654435761), setup.mode, setup.map);
    this.events = new EventDirector(new Rng(setup.seed * 40503), setup.mode, setup.map);
    this.chains = new ChainRunner();
    this.scheduleBosses();
  }

  private scheduleBosses(): void {
    if (!this.mode.miniBossEnabled) return;
    const map = MAPS[this.setup.map];
    const pool = MINI_BOSSES.filter((b) => !b.preferMaps || b.preferMaps.includes(map.id));
    const picks = this.mode.id === 'endless' ? 3 : 2;
    for (let i = 0; i < picks; i++) {
      const boss = pool[(i + map.id.length) % pool.length];
      if (boss) this.bossSchedule.push(boss.id);
    }
  }

  // ---------------------------------------------------------------------------
  // lifecycle
  // ---------------------------------------------------------------------------

  start(): void {
    this.state = 'countdown';
    this.countdownMs = TIMING.countdownMs;
    this.host.music(0.25, 'hunt');
    this.host.announce('round.start', `mode.${this.mode.id}.blurb`, this.mode.accentColor, this.mode.icon, 1500);
  }

  get currentState(): RoundState {
    return this.state;
  }

  pause(): void {
    if (this.state === 'playing') this.state = 'paused';
  }

  resume(): void {
    if (this.state === 'paused') this.state = 'playing';
  }

  isBusy(): boolean {
    return this.state === 'countdown' || this.state === 'ending' || this.state === 'ended';
  }

  endRound(reason: 'time' | 'ammo' | 'quit' | 'manual' = 'manual'): RoundOutcome {
    if (this.ended) {
      return this.buildOutcome();
    }
    this.ended = true;
    this.state = 'ended';
    void reason;
    if (this.metrics.timeSec > 0) this.host.sfx('roundEnd');
    return this.buildOutcome();
  }

  update(dtMsRaw: number): void {
    if (this.state === 'paused' || this.state === 'ended') return;

    // hitstop / slow motion scale the whole simulation
    if (this.elapsedMs > this.slowmoUntilMs) this.timescale = 1;
    const dtMs = dtMsRaw * this.timescale;
    const dtSec = dtMs / 1000;

    if (this.state === 'countdown') {
      this.countdownMs -= dtMsRaw;
      if (this.countdownMs <= 0) {
        this.state = 'playing';
        this.host.sfx('uiSelect');
        this.host.music(0.5, 'hunt');
      }
      this.publishHud();
      return;
    }

    if (this.state === 'ending') {
      this.endingMs -= dtMsRaw;
      if (this.endingMs <= 0) this.endRound('time');
      this.publishHud();
      return;
    }

    this.elapsedMs += dtMs;
    this.metrics.timeSec = this.elapsedMs / 1000;

    const weaponTick = this.weapon.update(dtMs);
    if (weaponTick.reloadFinished) this.host.sfx('reloadEnd');

    this.combo.update(dtMs);

    const remaining = this.remainingSeconds;
    const progress = this.durationSec > 0 ? clamp(1 - remaining / this.durationSec, 0, 1) : clamp(this.elapsedMs / 180000, 0, 1);

    const perfectRatio = this.metrics.hits > 0 ? this.metrics.perfectHits / this.metrics.hits : 0;
    const snap = this.difficulty.update(dtSec, progress, perfectRatio, this.combo.combo);

    // --- events -------------------------------------------------------------
    const evtCtx: EventContext = {
      progress,
      difficulty: snap.factor,
      combo: this.combo.combo,
      bossPending: this.bossPending,
    };
    const evtTick = this.events.update(dtSec, evtCtx);
    if (evtTick.started) this.applyEventStart(evtTick.started.def);
    if (evtTick.ended) this.applyEventEnd(evtTick.ended.def);
    const mods = this.events.modifiers;
    this.host.setWeather({
      fogScale: 1 + mods.fog,
      windScale: 1 + mods.windGust,
      rainScale: mods.rain ? 1 : 1,
      rain: mods.rain ?? undefined,
    });

    // --- mini-bosses --------------------------------------------------------
    this.maybeSummonBoss(progress);

    // --- spawning -----------------------------------------------------------
    const counts = this.host.activeTargetCounts();
    const ctx: DirectorContext = {
      progress,
      difficulty: snap.factor,
      activeCounts: counts,
      activeTotal: this.host.activeTargetTotal(),
      eventKinds: mods.extraKinds as TargetKindId[],
      eventSpawnIntervalScale: mods.spawnIntervalScale,
      maxActiveOverride: this.mode.maxActiveTargets,
      combo: this.combo.combo,
    };
    if (this.elapsedMs > SPAWN.openingGraceMs) {
      const interval = this.difficulty.spawnInterval(
        SPAWN.baseIntervalMs,
        SPAWN.minIntervalMs,
        this.mode.spawnIntervalScale,
        mods.spawnIntervalScale,
      );
      const orders = this.spawner.update(dtSec, ctx, snap.factor, interval);
      for (const order of orders) this.host.spawn(order);
    }

    // --- chains -------------------------------------------------------------
    const chainTicks = this.chains.update(dtSec);
    for (const tick of chainTicks) {
      for (const cmd of tick.commands) this.runChainCommand(cmd, tick.chainId);
      if (tick.finished) {
        const def = this.chains.chainDef(tick.chainId);
        if (def) {
          const bonus = def.reward.points;
          this.chainRewardScore += bonus;
          this.score += bonus;
          this.metrics.chainsCompleted += 1;
          this.host.sfx('chain');
          this.host.announce('chain.completed', def.nameKey, '#ffd76b', '⛓️', 1500);
          if (def.secret) this.host.announce('chain.secret', def.nameKey, '#8ce8ff', '🔮', 1800);
        }
      }
    }

    // --- mode end conditions -------------------------------------------------
    if (this.durationSec > 0 && this.elapsedMs >= this.durationSec * 1000) {
      this.state = 'ending';
      this.endingMs = 900;
      this.host.announce('round.over', null, this.mode.accentColor, '🏁', 1200);
    } else if (this.weapon.outOfAmmoForGood) {
      this.state = 'ending';
      this.endingMs = 1100;
      this.host.announce('round.noAmmo', null, '#e88a3c', '🔫', 1200);
    }

    // low-time warning
    if (this.durationSec > 0) {
      const left = this.remainingSeconds;
      if (left <= 10 && Math.floor(left) !== Math.floor((this.elapsedMs - dtMs) / 1000) && left > 0) {
        this.host.sfx('timeWarn', { gain: 0.7 });
      }
    }

    this.metrics.score = this.score;
    this.host.music(clamp(0.35 + snap.factor * 0.35 + this.combo.multiplier * 0.06, 0.3, 1), this.bossPending ? 'boss' : 'hunt');
    this.publishHud();
  }

  get elapsedSeconds(): number {
    return this.elapsedMs / 1000;
  }

  get remainingSeconds(): number {
    if (this.durationSec <= 0) return 0;
    return Math.max(0, this.durationSec + this.bonusTimeSec - this.elapsedMs / 1000);
  }

  get currentScore(): number {
    return this.score;
  }

  // ---------------------------------------------------------------------------
  // shooting
  // ---------------------------------------------------------------------------

  shoot(x: number, y: number, aimSpeed: number): void {
    if (this.state !== 'playing') return;
    const result = this.weapon.fire();
    if (!result.fired) {
      if (result.reason === 'empty' || result.reason === 'noReserve') this.host.sfx('shotEmpty');
      this.host.narration(result.reason === 'cooldown' ? 'hud.waitCooldown' : 'hud.noAmmo');
      return;
    }

    this.metrics.shots += 1;
    const reaction = this.lastShotAtMs > 0 ? this.elapsedMs - this.lastShotAtMs : 600;
    this.lastShotAtMs = this.elapsedMs;
    this.lastReactionMs = reaction;
    this.host.onShot(x, y, true);

    const query = this.host.queryHit(x, y);
    const eventMult = this.events.modifiers.scoreMult;
    const trickshot = aimSpeed > 1500;
    void eventMult;

    if (query.type === 'target') {
      this.resolveTargetHit(query.data, trickshot);
      return;
    }
    if (query.type === 'boss') {
      this.resolveBossHit(query.data);
      return;
    }
    if (query.type === 'env') {
      this.resolveEnvHit(query.data);
      return;
    }
    this.resolveMiss(x, y);
  }

  private resolveTargetHit(data: TargetHitData, trickshot: boolean): void {
    const def = TARGETS[data.kind];
    const hit = this.combo.registerHit(data.perfect);
    this.metrics.hits += 1;
    this.difficulty.pushShot(true, this.lastReactionMs);
    this.targetsHit[data.kind] = (this.targetsHit[data.kind] ?? 0) + 1;
    this.save.markTargetSeen(data.kind);

    if (data.decoy) {
      // painted decoy: it looks like a bird but costs you the combo
      this.combo.registerMiss();
      this.metrics.misses += 1;
      this.metrics.hits -= 1;
      this.targetsHit[data.kind] = (this.targetsHit[data.kind] ?? 1) - 1;
      this.host.sfx('hitDecoy');
      this.host.popup(data.x, data.y, this.i18n.t('hit.decoy'), '#c2b8a6', 24);
      this.host.narration('hit.decoyNarration');
      this.publishHud();
      return;
    }

    if (data.armourPlates > 0 && !data.apply(1).armourBroken) {
      this.host.sfx('hitArmour');
      this.host.popup(data.x, data.y, this.i18n.t('hit.armour'), '#9aa7b3', 22);
      this.publishHud();
      return;
    }

    const kill = data.apply(1);
    const multikillIndex = this.registerKill(data.kind, data.x, data.y);
    const longshot = data.depth >= 0.62;
    const swarmBonus = this.registerSwarmKill(data.kind, data.x, data.y);

    const input: ScoreInput = {
      baseScore: def.baseScore,
      speed: data.speed,
      depth: data.depth,
      scale: data.scale,
      hitDistanceRatio: data.distanceRatio,
      perfectRadiusRatio: def.perfectRadiusRatio,
      combo: hit.combo,
      multiplier: hit.multiplier,
      perfectStreak: hit.perfectStreak,
      eventMultiplier: this.events.modifiers.scoreMult,
      sceneryMultiplier: this.chainMultiplier,
      multikillIndex,
      longshot,
      trickshot,
      swarmBonus,
      swarmBonusKey: 'bonus.swarm',
      noMissStreak: this.combo.noMissStreak,
      streakIndex: hit.streakBonus?.index ?? -1,
    };
    const scored = computeScore(input);
    this.score += scored.total;
    if (data.perfect) this.metrics.perfectHits += 1;
    if (longshot) this.metrics.longshots += 1;
    if (trickshot) this.metrics.trickshots += 1;
    if (swarmBonus) this.metrics.swarmBonusCount += 1;
    if (data.kind === 'goldschnabel' && this.events.modifiers.extraKinds.includes('goldschnabel')) {
      this.metrics.goldDuringStorm += 1;
    }

    this.host.sfx(data.perfect ? 'hitPerfect' : 'hit', { pitch: 1 + clamp(data.speed / 900, 0, 0.5) });
    this.host.popup(
      data.x,
      data.y,
      `+${scored.total}`,
      data.perfect ? '#ffe27a' : '#ffffff',
      data.perfect ? 30 : 26,
    );
    if (data.perfect) {
      this.host.hitstop(WEAPON.perfectHitstopMs);
      this.host.shake(2, 60);
    }

    if (hit.milestone !== null) {
      this.host.sfx('combo', { pitch: 1 + hit.milestone * 0.08 });
      this.host.announce('combo.milestone', null, '#f3c14e', '🔥', 900);
    }
    if (hit.streakBonus) {
      this.host.popup(data.x, data.y - 34, this.i18n.t('bonus.streak', { points: hit.streakBonus.points }), '#8ce8ff', 22);
    }
    if (multikillIndex >= 1) {
      this.host.sfx('chainStation', { pitch: 1 + multikillIndex * 0.12 });
      this.host.announce('bonus.multikill', null, '#ffd76b', '🎯', 800);
    }
    if (trickshot) this.host.announce('bonus.trickshot', null, '#b6f58c', '🌀', 750);
    if (longshot) this.host.popup(data.x, data.y - 30, this.i18n.t('bonus.longshot'), '#b6f58c', 20);
    if (data.hiddenInFog) this.host.popup(data.x, data.y + 26, this.i18n.t('bonus.fogShot'), '#cfe3ff', 20);

    if (kill.killed && this.bossPending) {
      // killing escorts while the boss is up is part of the duel
      this.host.sfx('kill', { gain: 0.7 });
    }

    this.metrics.maxCombo = Math.max(this.metrics.maxCombo, this.combo.combo);
    this.metrics.maxMultiplier = Math.max(this.metrics.maxMultiplier, this.combo.multiplier);
    this.metrics.maxHitStreak = Math.max(this.metrics.maxHitStreak, this.combo.streak);
    this.metrics.perfectStreak = Math.max(this.metrics.perfectStreak, this.combo.perfectStreak);
    this.metrics.multikillMax = Math.max(this.metrics.multikillMax, multikillIndex + 1);
    this.metrics.score = this.score;
    this.publishHud();
  }

  private resolveBossHit(data: BossBossHitAlias): void {
    const bossDef = MINI_BOSSES.find((b) => b.id === data.bossId);
    if (!bossDef) return;
    this.metrics.hits += 1;
    this.difficulty.pushShot(true, this.lastReactionMs);

    if (data.armourBlocked) {
      this.host.sfx('hitArmour');
      this.host.popup(data.x, data.y, this.i18n.t('hit.armour'), '#9aa7b3', 24);
      this.publishHud();
      return;
    }

    const res = data.apply(data.weakSpot ? 2 : 1);
    const points = data.weakSpot ? bossDef.perfectScore : bossDef.perHitScore;
    this.score += points;
    this.host.sfx('bossHit', { pitch: data.weakSpot ? 1.3 : 1 });
    this.host.popup(data.x, data.y, `+${points}`, data.weakSpot ? '#ffe27a' : '#ffffff', data.weakSpot ? 30 : 24);
    if (res.phaseChanged) {
      const phase = bossDef.phases[res.newPhase];
      if (phase?.announceKey) {
        this.host.announce('boss.phase', phase.announceKey, bossDef.accentColor, bossDef.icon, 1400);
      }
      this.host.sfx('bossRoar', { gain: 0.6 });
    }
    if (res.killed) {
      this.bossPending = false;
      this.metrics.bossKills += 1;
      if (this.bossKilledCleanly) this.metrics.bossKillWithoutMiss += 1;
      const bonus = Math.round(bossDef.baseScore * this.events.modifiers.scoreMult);
      this.score += bonus;
      if (bossDef.reward.timeSec) this.addTime(bossDef.reward.timeSec);
      if (bossDef.reward.multiplier) this.combo.addComboGift(Math.round(bossDef.reward.multiplier * 4));
      this.host.sfx('explode');
      this.host.flash('#ffd76b', 0.35);
      this.host.shake(WEAPON.screenshakePixels * 1.6, 260);
      this.host.announce('boss.defeated', bossDef.nameKey, bossDef.accentColor, '🏆', 2000);
      this.host.music(0.55, 'hunt');
    }
    this.metrics.score = this.score;
    this.publishHud();
  }

  private resolveEnvHit(data: EnvHitData): void {
    const def = ENV_OBJECTS[data.envId] as EnvObjectDef | undefined;
    if (!def) return;
    this.metrics.hits += 1;
    this.difficulty.pushShot(true, this.lastReactionMs);
    this.combo.noteCleanShot();
    if (data.triggered) {
      data.activate();
      this.metrics.envHits += 1;
      const points = Math.round(def.points * this.events.modifiers.scoreMult);
      this.score += points;
      this.host.sfx(envSfxName(def), { pan: panFromX(data.x) });
      this.host.popup(data.x, data.y, `+${points}`, '#ffd76b', 24);
      this.applyEnvReward(def, data);
    } else {
      this.host.sfx('hitArmour', { gain: 0.4 });
      this.host.popup(data.x, data.y, this.i18n.t('env.spent'), '#8d95a3', 20);
    }
    this.metrics.score = this.score;
    this.publishHud();
  }

  private applyEnvReward(def: EnvObjectDef, data: EnvHitData): void {
    switch (def.reward) {
      case 'time':
        this.addTime(def.rewardValue ?? 3);
        this.host.announce('env.rewardTime', def.nameKey, '#8ce8ff', '⏱️', 1200);
        break;
      case 'multiplier':
        this.combo.addComboGift(def.rewardValue ?? 2);
        this.host.announce('env.rewardMultiplier', def.nameKey, '#f3c14e', '✨', 1200);
        break;
      case 'slowmo':
        this.slowmoUntilMs = this.elapsedMs + 1600;
        this.timescale = 0.62;
        this.host.announce('env.rewardSlowmo', def.nameKey, '#b6f58c', '🐌', 1200);
        break;
      case 'chain':
        if (def.chain) {
          const instance = this.chains.start(def.chain);
          if (instance) {
            const chainDef = this.chains.chainDef(def.chain);
            if (chainDef) {
              this.host.announce('chain.started', chainDef.nameKey, '#ffd76b', chainDef.icon, 1500);
              this.host.sfx('chainStation');
              if (chainDef.secret) {
                this.metrics.secretsFound += 1;
                this.secretsFound.add(def.id);
                this.host.revealEnv(def.id);
              }
            }
          }
        }
        break;
      case 'secret':
        this.metrics.secretsFound += 1;
        this.secretsFound.add(def.id);
        this.host.revealEnv(def.id);
        this.host.announce('env.secret', def.nameKey, '#8ce8ff', '🔮', 1500);
        this.host.sfx('secret');
        break;
      case 'spawn':
        if (def.spawns) {
          for (const group of def.spawns) {
            const orders = this.spawner.queueBurst(group.kind, group.count, this.difficulty.factor, false, undefined, undefined);
            for (const order of orders) this.host.spawn(order);
          }
        }
        break;
      case 'points':
      default:
        break;
    }
    void data;
  }

  private resolveMiss(x: number, y: number): void {
    this.metrics.misses += 1;
    this.difficulty.pushShot(false, this.lastReactionMs);
    const broke = this.combo.registerMiss();
    this.host.onMiss(x, y);
    this.host.sfx('miss', { gain: 0.55 });
    if (broke.brokeCombo) {
      this.host.narration('combo.broken');
      this.bossKilledCleanly = false;
    }
    this.bossKilledCleanly = this.bossKilledCleanly && !broke.brokeCombo;
    this.metrics.score = this.score;
    this.publishHud();
  }

  /** external entry point: a chain reaction shot something else */
  chainHitEnv(envId: string): void {
    const data = this.host.activateEnv(envId);
    if (!data) return;
    const def = ENV_OBJECTS[envId] as EnvObjectDef | undefined;
    if (!def) return;
    this.score += Math.round(def.points * 0.6);
    this.metrics.envHits += 1;
    this.host.highlightEnv(envId, '#ffd76b');
    if (def.spawns) {
      for (const group of def.spawns) {
        for (const order of this.spawner.queueBurst(group.kind, group.count, this.difficulty.factor, false)) {
          this.host.spawn(order);
        }
      }
    }
  }

  private runChainCommand(cmd: ChainCommand, chainId: string): void {
    switch (cmd.action) {
      case 'hitEnv':
        if (cmd.envId) this.chainHitEnv(cmd.envId);
        break;
      case 'spawn':
        if (cmd.kind) {
          const orders = this.spawner.queueBurst(
            cmd.kind,
            cmd.count ?? 3,
            this.difficulty.factor,
            cmd.formation ?? false,
            undefined,
            chainId,
          );
          for (const order of orders) this.host.spawn(order);
        }
        break;
      case 'score':
        this.score += cmd.amount ?? 100;
        break;
      case 'multiplier':
        this.combo.addComboGift(cmd.amount ?? 2);
        break;
      case 'slowmo':
        this.slowmoUntilMs = this.elapsedMs + (cmd.amount ?? 1200);
        this.timescale = 0.6;
        break;
      case 'time':
        this.addTime(cmd.amount ?? 2);
        break;
      case 'sfx':
        this.host.sfx(cmd.textKey === 'explode' ? 'explode' : 'chainStation');
        break;
      case 'announce':
        if (cmd.textKey) this.host.announce(cmd.textKey, null, '#ffd76b', '⚡', 1100);
        break;
      case 'screenFx':
        this.host.flash(cmd.color ?? '#ffd76b', 0.28);
        this.host.shake(6, 160);
        break;
      case 'particles':
      default:
        break;
    }
    this.metrics.chainStationsMax = Math.max(this.metrics.chainStationsMax, this.chains.bestStations);
  }

  private registerKill(kind: TargetKindId, x: number, y: number): number {
    const now = this.elapsedMs;
    this.killTimes = this.killTimes.filter((t) => now - t <= MULTIKILL_WINDOW_MS);
    this.killTimes.push(now);
    this.host.sfx('kill', { pitch: 1 + clamp(TARGETS[kind]?.hitboxRadius ?? 40, 20, 60) / 220, pan: panFromX(x) });
    void y;
    return Math.max(0, this.killTimes.length - 1);
  }

  private registerSwarmKill(kind: TargetKindId, x: number, y: number): boolean {
    if (!TARGETS[kind]?.behaviour.swarm) return false;
    const now = this.elapsedMs;
    this.swarmKillTimes = this.swarmKillTimes.filter((t) => now - t <= 3200);
    this.swarmKillTimes.push(now);
    if (this.swarmKillTimes.length >= 5) {
      this.swarmKillTimes = [];
      this.score += 750;
      this.host.announce('bonus.swarm', null, '#b6f58c', '🐤', 1100);
      this.host.sfx('swarm');
      this.host.popup(x, y - 40, '+750', '#b6f58c', 26);
      return true;
    }
    return false;
  }

  private applyEventStart(def: { id: string; nameKey: string; accent: string; icon: string; effects: { burstOnStart?: { kind: TargetKindId; count: number; formation?: boolean }; comboGift?: number; timeBonusSec?: number } }): void {
    this.host.sfx('event');
    this.host.flash(def.accent, 0.22);
    this.metrics.eventsSeen = this.events.eventsSeen;
    if (def.effects.burstOnStart) {
      const orders = this.spawner.queueBurst(
        def.effects.burstOnStart.kind,
        def.effects.burstOnStart.count,
        this.difficulty.factor,
        def.effects.burstOnStart.formation ?? false,
        def.id,
      );
      for (const order of orders) this.host.spawn(order);
    }
    if (def.effects.comboGift) this.combo.addComboGift(def.effects.comboGift);
    if (def.effects.timeBonusSec) this.addTime(def.effects.timeBonusSec);
  }

  private applyEventEnd(def: { nameKey: string }): void {
    this.host.narration('event.ended');
    void def;
  }

  private maybeSummonBoss(progress: number): void {
    if (this.bossPending || this.bossSchedule.length === 0) return;
    const next = this.bossSchedule[0];
    const def = MINI_BOSSES.find((b) => b.id === next);
    if (!def) return;
    if (progress < def.minProgress) return;
    if (this.host.bossAlive()) return;
    this.bossSchedule.shift();
    this.bossPending = true;
    this.bossKilledCleanly = true;
    this.host.summonBoss(def.id);
    this.host.announce('boss.incoming', def.nameKey, def.accentColor, def.icon, 2200);
    this.host.sfx('bossRoar');
    this.host.music(0.9, 'boss');
  }

  addTime(sec: number): void {
    this.bonusTimeSec += sec;
  }

  /** mini-boss escorts and other script-driven flocks */
  requestEscort(kind: TargetKindId, count: number): void {
    for (const order of this.spawner.queueBurst(kind, count, this.difficulty.factor, true)) {
      this.host.spawn(order);
    }
  }

  get chainMultiplier(): number {
    const active = this.chains.active;
    if (active.length === 0) return 1;
    return 1 + active.length * 0.25;
  }

  private publishHud(): void {
    const mods = this.events.modifiers;
    const activeEvent = this.events.active;
    const boss = this.host.bossAlive();
    const activeChain = this.chains.active[0];
    const chainDef = activeChain ? this.chains.chainDef(activeChain.def.id) : undefined;
    this.host.hud({
      state: this.state,
      score: this.score,
      timeLeftSec: this.remainingSeconds,
      elapsedSec: this.elapsedSeconds,
      durationSec: this.durationSec,
      progress: this.durationSec > 0 ? clamp(1 - this.remainingSeconds / this.durationSec, 0, 1) : clamp(this.elapsedMs / 180000, 0, 1),
      ammo: this.weapon.ammo,
      magazine: this.weapon.magazineSize,
      reserve: this.weapon.totalRemaining,
      reloading: this.weapon.reloading,
      reloadProgress: this.weapon.reloadProgress,
      combo: this.combo.combo,
      multiplier: this.combo.multiplier,
      multiplierRatio: clamp(this.combo.snapshot.remainingRatio, 0, 1),
      streak: this.combo.streak,
      perfectStreak: this.combo.perfectStreak,
      difficulty: this.difficulty.factor,
      phaseId: this.spawner.phase.id,
      event: activeEvent
        ? {
            nameKey: activeEvent.def.nameKey,
            icon: activeEvent.def.icon,
            accent: activeEvent.def.accent,
            secondsLeft: Math.max(0, activeEvent.endsAt - this.events.elapsedSec),
          }
        : null,
      boss: boss ? { nameKey: boss.nameKey, health: boss.health, phase: boss.phase, accent: boss.accent } : null,
      chain: chainDef ? { nameKey: chainDef.nameKey, stations: activeChain?.stations ?? 0 } : null,
    });
    void mods;
  }

  reload(): void {
    if (this.state !== 'playing') return;
    const res = this.weapon.startReload();
    if (res.started) this.host.sfx('reloadStart');
  }

  cancelReload(): void {
    if (this.weapon.cancelReload()) this.host.sfx('uiBack', { gain: 0.4 });
  }

  // ---------------------------------------------------------------------------
  // results
  // ---------------------------------------------------------------------------

  private buildOutcome(): RoundOutcome {
    const scaledScore = Math.round(this.score * this.mode.scoreScale);
    this.metrics.score = scaledScore;
    this.metrics.accuracy = this.metrics.shots > 0 ? this.metrics.hits / this.metrics.shots : 0;
    this.metrics.chainsCompleted = this.chains.completed;
    this.metrics.secretChains = this.chains.secretChains;
    this.metrics.eventsSeen = Math.max(this.metrics.eventsSeen, this.events.eventsSeen);
    this.metrics.flawless = this.metrics.misses === 0 && this.metrics.shots >= 6 ? 1 : 0;
    if (this.metrics.flawless) this.save.markAchievementUnlocked('ach.noMissRound');

    const rank = rankForScore(scaledScore);
    const tb =
      this.durationSec > 0 && this.mode.id === 'precision'
        ? timeBonus(this.remainingSeconds, this.mode.timeBonusPerSecond)
        : 0;
    const withTimeBonus = scaledScore + tb;
    this.metrics.score = withTimeBonus;

    const rewards = computeRewards({
      metrics: this.metrics,
      rank: rank.rank,
      modeXpScale: this.mode.xpScale,
      chainsCompleted: this.chains.completed,
      chainRewards: this.chainRewardScore,
      miniBosses: this.metrics.bossKills,
      eventsSurvived: this.metrics.eventsSeen,
    });

    const save = this.save;
    const summary = save.applyRoundResult(
      {
        score: withTimeBonus,
        mode: this.setup.mode,
        map: this.setup.map,
        rank: rank.rank as RankId,
        seed: this.setup.seed,
        accuracy: this.metrics.accuracy,
        maxCombo: this.metrics.maxCombo,
        shots: this.metrics.shots,
        hits: this.metrics.hits,
        misses: this.metrics.misses,
        perfect: this.metrics.perfectHits,
        timeSec: this.metrics.timeSec,
        eventsSeen: this.metrics.eventsSeen,
        chainsCompleted: this.metrics.chainsCompleted,
        secretChains: this.metrics.secretChains,
        secretsFound: [...this.secretsFound],
        envHits: this.metrics.envHits,
        bossKills: this.metrics.bossKills,
        multikillBest: this.metrics.multikillMax,
        longestStreak: this.metrics.maxHitStreak,
        perfectStreakBest: this.metrics.perfectStreak,
        bestMultiplier: this.metrics.maxMultiplier,
        targetsHit: this.targetsHit,
        flawless: this.metrics.flawless === 1,
        xpGained: rewards.xp,
        coinsGained: rewards.coins,
      },
      new Date(),
    );

    const ctx = {
      round: this.metrics,
      stats: save.state.stats,
      progress: save.state.progress,
      goals: save.state.goals,
    };
    const roundInfo = { mode: this.setup.mode, map: this.setup.map };

    const newChallenges: string[] = [];
    for (const goal of goalsSatisfied(CHALLENGES, ctx, roundInfo)) {
      if (save.markChallengeCompleted(goal.id)) newChallenges.push(goal.id);
    }
    const newAchievements: string[] = [];
    for (const goal of goalsSatisfied(ACHIEVEMENTS, ctx, roundInfo)) {
      if (save.markAchievementUnlocked(goal.id)) newAchievements.push(goal.id);
    }

    if (newAchievements.length > 0) this.host.sfx('achievement');

    return {
      metrics: this.metrics,
      rank,
      rewards,
      score: withTimeBonus,
      mode: this.setup.mode,
      map: this.setup.map,
      seed: this.setup.seed,
      newChallenges,
      newAchievements,
      saveSummary: summary,
      targetsHit: this.targetsHit,
      secretsFound: [...this.secretsFound],
      chainRewardScore: this.chainRewardScore,
    };
  }
}

type BossBossHitAlias = BossHitData;

function panFromX(x: number): number {
  return clamp((x / 1600) * 2 - 1, -1, 1);
}

function envSfxName(def: EnvObjectDef): SfxName {
  switch (def.sound) {
    case 'bell':
    case 'chime':
      return 'gold';
    case 'splash':
      return 'splash';
    case 'explode':
      return 'explode';
    case 'wood':
    case 'thud':
      return 'hit';
    case 'glass':
      return 'hitArmour';
    case 'whoosh':
      return 'event';
    default:
      return 'hit';
  }
}

