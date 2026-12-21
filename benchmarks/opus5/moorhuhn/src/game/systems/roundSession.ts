/**
 * RoundSession – the framework-free heart of a round. It owns weapon, combo,
 * scoring, streaks, difficulty, spawn scheduling, events and statistics and
 * reports everything through a typed emitter. The Phaser scene only renders,
 * hit-tests and forwards input.
 */
import {
  COMBO,
  DIFFICULTY,
  SCORING,
  SPAWN,
  WEAPON,
  type ComboConfig,
  type ScoringConfig,
  type WeaponConfig,
} from '../config/balance';
import { BOSSES } from '../config/bosses';
import type { ScriptedSpawn } from '../config/events';
import { MODES, type ModeConfig, type PhaseDef } from '../config/modes';
import { TARGETS } from '../config/targets';
import { Emitter } from '../core/emitter';
import { Rng } from '../core/rng';
import type { BossId, EventId, MapId, ModeId, TargetTypeId } from '../types';
import { ComboState, type ComboHitResult } from './combo';
import type { DailySetup } from './daily';
import { DifficultyDirector, type PerformanceSample } from './difficulty';
import {
  combineEffects,
  makeActiveEvent,
  neutralEffects,
  pickBoss,
  pickEvent,
  planRoundEvents,
  type ActiveEvent,
  type CombinedEffects,
  type PlannedEvent,
} from './eventDirector';
import { phaseAt, type PhaseInfo } from './phases';
import { computeRank, computeRating } from './rank';
import {
  computeHitScore,
  computeSwarmBonus,
  perfectStreakMilestoneBonus,
  streakMilestoneBonus,
  type HitScoreResult,
} from './scoring';
import { SpawnDirector, type SpawnContext, type SpawnOrder } from './spawnDirector';
import { emptyFlags, type RoundSummary, type ValuableHit } from './summary';
import { WeaponState, type FireResult } from './weapon';

export interface HitReport {
  uid: number;
  type: TargetTypeId | null;
  bossId: BossId | null;
  speed: number;
  depth: number;
  /** Average on-screen hitbox radius in px. */
  size: number;
  precision: number;
  perfect: boolean;
  /** Target was defeated by this hit. */
  killed: boolean;
  /** Armour stage broke without defeating the target. */
  armorHit: boolean;
  groupId: number;
  groupSize: number;
  reactionSec: number | null;
  spotlight: boolean;
  trickshot: boolean;
  x: number;
  y: number;
}

export interface ScoredHit {
  report: HitReport;
  result: HitScoreResult;
}

export type BonusKind =
  'streak' | 'perfectStreak' | 'swarm' | 'boss' | 'chain' | 'environment' | 'hidden' | 'secret';

export interface SessionEvents {
  hit: { hit: ScoredHit; combo: ComboHitResult };
  miss: { x: number; y: number; comboLost: number };
  comboDecay: { lost: number; count: number };
  bonus: { kind: BonusKind; points: number; x: number; y: number; detail: number };
  penalty: { timeSec: number; comboLost: number; score: number; x: number; y: number };
  multiplier: { multiplier: number; seconds: number; x: number; y: number };
  eventAnnounce: { event: ActiveEvent };
  eventStart: { event: ActiveEvent };
  eventEnd: { event: ActiveEvent };
  bossSpawn: { bossId: BossId; event: ActiveEvent };
  phaseChange: { phase: PhaseDef; index: number; cycle: number };
  timeWarning: { secondsLeft: number };
  timeAdded: { seconds: number; x: number; y: number };
  weaponReloadStart: { auto: boolean };
  weaponShell: { ammo: number };
  weaponReloaded: { ammo: number };
  chain: { chainId: string; stations: number; secret: boolean };
  secret: { id: string };
  hidden: { id: string; count: number; total: number };
  ending: { reason: EndReason };
  ended: { summary: RoundSummary };
}

export type EndReason = 'time' | 'ammo' | 'quit' | 'tutorial';

export interface SessionOptions {
  mode: ModeId;
  map: MapId;
  seed: number;
  daily: DailySetup | null;
  /** Tutorial: no random spawns, no timer, scripted by the tutorial controller. */
  tutorial?: boolean;
  /** Total hidden objects on the map (bottles). */
  hiddenTotal: number;
  /** Hidden objects already found in previous rounds (not required for "all found" in-round flag). */
  bossForced?: BossId;
}

interface PendingScripted {
  at: number;
  spawn: ScriptedSpawn;
  label: string;
  origin?: { x: number; y: number };
}

interface SwarmTracker {
  size: number;
  times: number[];
  lastX: number;
  lastY: number;
}

export class RoundSession {
  readonly mode: ModeConfig;
  readonly map: MapId;
  readonly seed: number;
  readonly daily: DailySetup | null;
  readonly tutorial: boolean;
  readonly events = new Emitter<SessionEvents>();

  readonly weapon: WeaponState;
  readonly combo: ComboState;
  readonly scoring: ScoringConfig;
  readonly difficulty: DifficultyDirector;
  readonly spawner: SpawnDirector;

  state: 'running' | 'ending' | 'ended' = 'running';
  /** Unscaled seconds since round start (excludes pauses). */
  elapsed = 0;
  /** Seconds left for timed / time-bank modes; Infinity for zen and tutorial. */
  timeLeft: number;
  score = 0;
  shots = 0;
  shotsHit = 0;
  hits = 0;
  misses = 0;
  perfects = 0;
  streak = 0;
  bestStreak = 0;
  perfectStreak = 0;
  bestPerfectStreak = 0;
  eventBonus = 0;
  envHits = 0;
  spawningEnabled: boolean;
  /** Temporary multiplier from environment rewards (lanterns, bell chain). */
  bonusMultiplier = 1;
  bonusMultiplierLeft = 0;
  bonusMultiplierTotal = 0;

  readonly effects: CombinedEffects = neutralEffects();
  readonly activeEvents: ActiveEvent[] = [];
  readonly activeEventIds = new Set<EventId>();
  readonly eventsSeen = new Set<EventId>();
  readonly phase: PhaseInfo;
  readonly orders: SpawnOrder[] = [];

  private readonly plan: PlannedEvent[];
  private readonly eventRng: Rng;
  private nextRandomEventAt = Infinity;
  private readonly pendingScripted: PendingScripted[] = [];
  private readonly swarms = new Map<number, SwarmTracker>();
  private readonly reactionTimes: number[] = [];
  private readonly typesHit: Partial<Record<TargetTypeId, number>> = {};
  private readonly bonuses: RoundSummary['bonuses'] = {
    streak: 0,
    perfectStreak: 0,
    swarm: 0,
    multikill: 0,
    trickshot: 0,
    longshot: 0,
    boss: 0,
    environment: 0,
  };
  private mostValuable: ValuableHit | null = null;
  private readonly bossesDefeated: BossId[] = [];
  private readonly chains: RoundSummary['chains'] = [];
  private readonly secrets = new Set<string>();
  private readonly hiddenFound = new Set<string>();
  private readonly flags = emptyFlags();
  private lastWarning = Infinity;
  private bossActive: BossId | null = null;
  private bossMisses = 0;
  private endTimer = 0;
  private endReason: EndReason = 'time';
  private readonly spawnCtx: SpawnContext;
  private readonly sample: PerformanceSample;
  private readonly hiddenTotal: number;
  private eventCounter = 0;

  constructor(opts: SessionOptions) {
    this.mode = MODES[opts.mode];
    this.map = opts.map;
    this.seed = opts.seed;
    this.daily = opts.daily;
    this.tutorial = !!opts.tutorial;
    this.hiddenTotal = opts.hiddenTotal;
    this.spawningEnabled = !this.tutorial;

    const weaponCfg: WeaponConfig = { ...WEAPON, ...this.mode.weapon };
    const comboCfg: ComboConfig = { ...COMBO, ...this.mode.combo };
    this.scoring = { ...SCORING, ...this.mode.scoring };
    if (this.daily) this.scoring.perfectBonus *= this.daily.modifier.perfectBonusMul;
    this.weapon = new WeaponState(weaponCfg);
    this.combo = new ComboState(comboCfg);
    this.difficulty = new DifficultyDirector(DIFFICULTY, this.mode.adaptiveDifficulty && !this.tutorial);
    this.spawner = new SpawnDirector(opts.seed, SPAWN);

    this.timeLeft = this.tutorial
      ? Infinity
      : (this.mode.durationSec ?? (this.mode.timeBank ? this.mode.timeBank.startSec : Infinity));

    const rng = new Rng(opts.seed);
    this.eventRng = rng.fork('events');
    this.plan = this.tutorial ? [] : planRoundEvents(this.mode, this.map, rng.fork('plan'));
    if (opts.bossForced) this.plan.push({ id: 'miniBoss', at: 3, bossId: opts.bossForced });
    if (!this.tutorial && this.mode.events.randomIntervalSec) {
      const [a, b] = this.mode.events.randomIntervalSec;
      this.nextRandomEventAt = this.eventRng.range(a, b);
    }

    this.phase = phaseAt(this.mode, 0);
    this.spawnCtx = {
      time: 0,
      map: this.map,
      phase: this.phase.phase,
      difficulty: this.difficulty.factor,
      activeEvents: this.activeEventIds,
      spawnRateMul: 1,
      speedMul: 1,
      typeWeights: {},
    };
    this.sample = {
      elapsedSec: 0,
      shots: 0,
      hits: 0,
      misses: 0,
      combo: 0,
      avgReactionSec: null,
      score: 0,
      parScorePerSec: this.mode.parScore / (this.mode.durationSec ?? 120),
      timeProgress: 0,
    };
  }

  get accuracy(): number {
    return this.shots > 0 ? this.shotsHit / this.shots : 0;
  }

  get timed(): boolean {
    return Number.isFinite(this.timeLeft);
  }

  get flawlessSoFar(): boolean {
    return this.misses === 0;
  }

  get currentBoss(): BossId | null {
    return this.bossActive;
  }

  get avgReactionSec(): number | null {
    if (this.reactionTimes.length === 0) return null;
    let sum = 0;
    for (const r of this.reactionTimes) sum += r;
    return sum / this.reactionTimes.length;
  }

  /** Music intensity 0..1 derived from phase, combo and events. */
  get musicIntensity(): number {
    const comboBoost = Math.min(0.25, this.combo.count / 80);
    return Math.min(1, this.phase.phase.musicIntensity + comboBoost + this.effects.musicBoost);
  }

  get isFinale(): boolean {
    return (
      this.activeEventIds.has('featherstorm') || (this.timed && this.timeLeft <= 15 && !this.mode.timeBank)
    );
  }

  // ------------------------------------------------------------------ update

  update(dt: number, nowMs: number): void {
    if (this.state === 'ended') return;

    const tick = this.weapon.update(nowMs);
    if (tick.inserted > 0) this.events.emit('weaponShell', { ammo: this.weapon.ammo });
    if (tick.completed) this.events.emit('weaponReloaded', { ammo: this.weapon.ammo });

    if (this.state === 'ending') {
      this.endTimer -= dt;
      if (this.endTimer <= 0) this.finish();
      return;
    }

    this.elapsed += dt;
    if (this.timed) {
      this.timeLeft = Math.max(0, this.timeLeft - dt);
      const whole = Math.ceil(this.timeLeft);
      if (whole <= 10 && whole < this.lastWarning && this.timeLeft > 0) {
        this.lastWarning = whole;
        this.events.emit('timeWarning', { secondsLeft: whole });
      }
      if (this.timeLeft <= 0) {
        this.beginEnd('time');
        return;
      }
    }

    const decayed = this.combo.update(dt);
    if (decayed > 0) this.events.emit('comboDecay', { lost: decayed, count: this.combo.count });

    this.updatePhase();
    this.updateEvents();

    this.sample.elapsedSec = this.elapsed;
    this.sample.shots = this.shots;
    this.sample.hits = this.shotsHit;
    this.sample.misses = this.misses;
    this.sample.combo = this.combo.count;
    this.sample.avgReactionSec = this.avgReactionSec;
    this.sample.score = this.score;
    this.sample.timeProgress = this.phase.progress;
    this.difficulty.offset = this.mode.timeBank
      ? this.phase.cycle * this.mode.timeBank.difficultyPerCycle
      : 0;
    this.difficulty.update(dt, this.sample);

    this.updateSpawns();

    // Precision: out of ammo with nothing left to do ends the round.
    if (this.weapon.status === 'depleted') this.beginEnd('ammo');
  }

  private updatePhase(): void {
    const prevIndex = this.phase.index;
    const prevCycle = this.phase.cycle;
    phaseAt(this.mode, this.elapsed, this.phase);
    if (this.phase.index !== prevIndex || this.phase.cycle !== prevCycle) {
      this.events.emit('phaseChange', {
        phase: this.phase.phase,
        index: this.phase.index,
        cycle: this.phase.cycle,
      });
    }
  }

  private updateEvents(): void {
    const now = this.elapsed;
    while (this.plan.length > 0 && this.plan[0]!.at <= now) {
      const planned = this.plan.shift()!;
      if (planned.id === 'miniBoss' && this.bossActive) continue;
      this.startEvent(planned.id, 'plan', planned.bossId);
    }
    if (now >= this.nextRandomEventAt && this.mode.events.randomIntervalSec) {
      const [a, b] = this.mode.events.randomIntervalSec;
      this.nextRandomEventAt = now + this.eventRng.range(a, b);
      const boss = !this.bossActive && this.eventRng.chance(this.mode.events.bossChance * 0.35);
      if (boss) this.startEvent('miniBoss', 'random', pickBoss(this.eventRng, this.map));
      else
        this.startEvent(
          pickEvent(this.eventRng, this.map, this.mode.calmMusic, [...this.activeEventIds]),
          'random',
        );
    }

    for (let i = this.activeEvents.length - 1; i >= 0; i--) {
      const ev = this.activeEvents[i]!;
      if (!ev.started && now >= ev.startsAt) {
        ev.started = true;
        this.eventsSeen.add(ev.def.id);
        this.events.emit('eventStart', { event: ev });
        if (ev.def.id === 'miniBoss' && ev.bossId) {
          this.bossActive = ev.bossId;
          this.bossMisses = 0;
          this.events.emit('bossSpawn', { bossId: ev.bossId, event: ev });
        }
        ev.def.effects.scripted.forEach((spawn, idx) =>
          this.pendingScripted.push({
            at: now + spawn.delay,
            spawn,
            label: `${ev.def.id}:${this.eventCounter}:${idx}`,
          }),
        );
      }
      // Boss events last until the boss is resolved.
      const bossRunning = ev.def.id === 'miniBoss' && this.bossActive !== null;
      if (now >= ev.endsAt && !bossRunning) {
        this.activeEvents.splice(i, 1);
        this.activeEventIds.delete(ev.def.id);
        this.events.emit('eventEnd', { event: ev });
      } else if (bossRunning && now >= ev.endsAt) {
        ev.endsAt = now + 1;
      }
    }
    combineEffects(this.activeEvents, now, this.effects);
    if (this.daily) {
      this.effects.wind += this.daily.modifier.baseWind;
      this.effects.fog = Math.max(this.effects.fog, this.daily.modifier.baseFog);
    }
  }

  /** Start an event now. Returns false if the same event is already running. */
  startEvent(id: EventId, source: ActiveEvent['source'], bossId?: BossId): boolean {
    if (this.activeEventIds.has(id)) return false;
    if (id === 'miniBoss' && this.bossActive) return false;
    this.eventCounter++;
    const ev = makeActiveEvent(
      id,
      this.elapsed,
      this.eventRng,
      source,
      bossId ?? (id === 'miniBoss' ? pickBoss(this.eventRng, this.map) : undefined),
    );
    this.activeEvents.push(ev);
    this.activeEventIds.add(id);
    this.events.emit('eventAnnounce', { event: ev });
    return true;
  }

  private updateSpawns(): void {
    const ctx = this.spawnCtx;
    ctx.time = this.elapsed;
    ctx.phase = this.phase.phase;
    ctx.difficulty = this.difficulty.factor;
    const modifier = this.daily?.modifier;
    ctx.spawnRateMul = this.mode.spawnRateMul * this.effects.spawnRateMul * (modifier?.spawnRateMul ?? 1);
    ctx.speedMul = this.mode.speedMul * this.effects.speedMul * (modifier?.speedMul ?? 1);
    const weights = ctx.typeWeights;
    for (const key of Object.keys(weights) as TargetTypeId[]) delete weights[key];
    for (const [k, v] of Object.entries(this.effects.typeWeights) as [TargetTypeId, number][]) weights[k] = v;
    if (modifier) {
      for (const [k, v] of Object.entries(modifier.typeWeights) as [TargetTypeId, number][])
        weights[k] = (weights[k] ?? 1) * v;
    }
    if (this.spawningEnabled) this.spawner.update(ctx, this.orders);

    for (let i = this.pendingScripted.length - 1; i >= 0; i--) {
      const p = this.pendingScripted[i]!;
      if (this.elapsed < p.at) continue;
      this.pendingScripted.splice(i, 1);
      if (p.spawn.formation || p.spawn.interval <= 0) {
        this.spawner.scripted(p.spawn, ctx, p.label, this.orders, p.origin);
      } else {
        for (let n = 0; n < p.spawn.count; n++) {
          this.pendingScripted.push({
            at: this.elapsed + n * p.spawn.interval,
            spawn: { ...p.spawn, count: 1, interval: 0 },
            label: `${p.label}:${n}`,
            origin: p.origin,
          });
        }
      }
    }
  }

  /** Queue a scripted spawn (chain reactions, tutorial). */
  spawnScripted(spawn: ScriptedSpawn, label: string, origin?: { x: number; y: number }): void {
    this.pendingScripted.push({ at: this.elapsed + spawn.delay, spawn, label, origin });
  }

  // ------------------------------------------------------------------ shooting

  fire(nowMs: number): FireResult {
    if (this.state !== 'running') return { kind: 'cooldown' };
    const wasReloading = this.weapon.reloading;
    const result = this.weapon.tryFire(nowMs);
    if (result.kind === 'fired') {
      this.shots += 1;
      if (this.weapon.reloading) this.events.emit('weaponReloadStart', { auto: true });
    } else if (result.kind === 'empty' && this.weapon.reloading && !wasReloading) {
      this.events.emit('weaponReloadStart', { auto: true });
    }
    return result;
  }

  reload(nowMs: number): boolean {
    if (this.state !== 'running') return false;
    const started = this.weapon.startReload(nowMs);
    if (started) this.events.emit('weaponReloadStart', { auto: false });
    return started;
  }

  /**
   * Resolve the outcome of one fired shot.
   * @param reports all targets hit by the shot (already damaged by the scene)
   * @param envHit whether an interactive object absorbed the shot
   */
  resolveShot(reports: readonly HitReport[], envHit: boolean, x: number, y: number): ScoredHit[] {
    const scored: ScoredHit[] = [];
    if (reports.length === 0) {
      if (envHit) {
        this.shotsHit += 1;
        return scored;
      }
      this.registerMiss(x, y);
      return scored;
    }
    this.shotsHit += 1;
    const kills = reports.filter((r) => r.killed && r.type !== 'taeuscher').length;
    let multikillApplied = false;
    for (const report of reports) {
      if (report.type === 'taeuscher') {
        this.applyTrickster(report);
        continue;
      }
      const hit = this.scoreHit(report, !multikillApplied && kills > 1 ? kills : 1);
      if (kills > 1 && !multikillApplied) multikillApplied = true;
      scored.push(hit);
    }
    return scored;
  }

  /** A target defeated by an environment effect (no shot involved). */
  resolveTrickshot(report: HitReport): ScoredHit | null {
    if (this.state !== 'running') return null;
    if (report.type === 'taeuscher') {
      this.applyTrickster(report);
      return null;
    }
    this.flags.trickshot = true;
    return this.scoreHit({ ...report, trickshot: true }, 1);
  }

  private scoreHit(report: HitReport, multikill: number): ScoredHit {
    const cfg = report.type ? TARGETS[report.type] : null;
    const bossCfg = report.bossId ? BOSSES[report.bossId] : null;
    let base = cfg ? cfg.baseScore : bossCfg ? bossCfg.scorePerHit : 0;
    if (cfg && report.armorHit && !report.killed) base = cfg.armorStageScore;

    const comboHit = this.combo.registerHit();
    this.hits += 1;
    this.streak += 1;
    if (this.streak > this.bestStreak) this.bestStreak = this.streak;
    if (report.perfect) {
      this.perfects += 1;
      this.perfectStreak += 1;
      if (this.perfectStreak > this.bestPerfectStreak) this.bestPerfectStreak = this.perfectStreak;
    } else {
      this.perfectStreak = 0;
    }
    if (report.reactionSec !== null && report.killed) this.reactionTimes.push(report.reactionSec);

    const result = computeHitScore(
      {
        baseScore: base,
        speed: report.speed,
        depth: report.depth,
        size: report.size,
        precision: report.precision,
        perfect: report.perfect,
        comboMultiplier: this.combo.multiplier,
        timeRemainingFraction:
          this.mode.durationSec !== null && this.timed ? this.timeLeft / this.mode.durationSec : null,
        eventMultiplier: this.scoreMultiplier,
        spotlight: report.spotlight,
        trickshot: report.trickshot,
        multikill,
        flawless: this.flawlessSoFar && this.hits >= 3,
      },
      this.scoring,
    );
    this.score += result.total;
    const eventMul = this.scoreMultiplier;
    if (eventMul > 1) {
      this.eventBonus += Math.round(result.total - result.total / eventMul);
    }
    for (const line of result.lines) {
      if (line.key === 'longshot') this.bonuses.longshot += line.value;
      if (line.key === 'trickshot') this.bonuses.trickshot += line.value;
      if (line.key === 'multikill') this.bonuses.multikill += line.value;
    }

    const label = report.type ?? report.bossId;
    if (label && (!this.mostValuable || result.total > this.mostValuable.score)) {
      this.mostValuable = { label, score: result.total };
    }
    if (report.killed && report.type) {
      this.typesHit[report.type] = (this.typesHit[report.type] ?? 0) + 1;
      if (report.type === 'goldschnabel' && this.activeEventIds.has('thunderstorm'))
        this.flags.goldInStorm = true;
      if (cfg?.timeBonus) this.addTime(cfg.timeBonus, report.x, report.y);
      if (report.type === 'bonusballon' && this.weapon.ammo === 0) this.flags.lastShellBalloon = true;
    }
    if (report.killed && this.mode.timeBank && report.type) {
      const tb = this.mode.timeBank;
      const decay = Math.pow(tb.cycleDecay, this.phase.cycle);
      this.addTime((report.perfect ? tb.perfectSec : tb.hitSec) * decay, report.x, report.y, true);
    }

    const scored: ScoredHit = { report, result };
    this.events.emit('hit', { hit: scored, combo: comboHit });

    const streakBonus = streakMilestoneBonus(this.streak, this.scoring);
    if (streakBonus > 0) {
      this.score += streakBonus;
      this.bonuses.streak += streakBonus;
      this.events.emit('bonus', {
        kind: 'streak',
        points: streakBonus,
        x: report.x,
        y: report.y,
        detail: this.streak,
      });
    }
    const perfectBonus = report.perfect ? perfectStreakMilestoneBonus(this.perfectStreak, this.scoring) : 0;
    if (perfectBonus > 0) {
      this.score += perfectBonus;
      this.bonuses.perfectStreak += perfectBonus;
      this.events.emit('bonus', {
        kind: 'perfectStreak',
        points: perfectBonus,
        x: report.x,
        y: report.y,
        detail: this.perfectStreak,
      });
    }
    if (report.killed && report.groupId > 0 && report.groupSize > 1) this.trackSwarm(report);
    return scored;
  }

  private trackSwarm(report: HitReport): void {
    let tracker = this.swarms.get(report.groupId);
    if (!tracker) {
      tracker = { size: report.groupSize, times: [], lastX: report.x, lastY: report.y };
      this.swarms.set(report.groupId, tracker);
    }
    tracker.times.push(this.elapsed);
    tracker.lastX = report.x;
    tracker.lastY = report.y;
    if (tracker.times.length === tracker.size) {
      const bonus = computeSwarmBonus(tracker.size, tracker.times, this.scoring);
      this.swarms.delete(report.groupId);
      if (bonus > 0) {
        this.score += bonus;
        this.bonuses.swarm += bonus;
        this.flags.swarmCleared = true;
        this.events.emit('bonus', {
          kind: 'swarm',
          points: bonus,
          x: report.x,
          y: report.y,
          detail: tracker.size,
        });
      }
    }
  }

  private registerMiss(x: number, y: number): void {
    this.misses += 1;
    this.streak = 0;
    this.perfectStreak = 0;
    if (this.bossActive) this.bossMisses += 1;
    const res = this.combo.registerMiss();
    this.events.emit('miss', { x, y, comboLost: res.lost });
  }

  private applyTrickster(report: HitReport): void {
    const penalty = TARGETS.taeuscher.penalty!;
    const scale = this.mode.penaltyScale;
    this.flags.tricksterHit = true;
    const comboLost = scale > 0 ? this.combo.applyFactor(penalty.comboFactor) : 0;
    const timeSec = scale > 0 && this.timed ? penalty.timeSec * scale : 0;
    const scoreLoss = Math.min(this.score, Math.round(penalty.scorePenalty * scale));
    this.score -= scoreLoss;
    if (timeSec > 0) this.timeLeft = Math.max(1, this.timeLeft - timeSec);
    this.events.emit('penalty', { timeSec, comboLost, score: scoreLoss, x: report.x, y: report.y });
  }

  addTime(seconds: number, x: number, y: number, silent = false): void {
    if (!this.timed || seconds <= 0) return;
    const cap = this.mode.timeBank ? this.mode.timeBank.maxSec : Infinity;
    this.timeLeft = Math.min(cap, this.timeLeft + seconds);
    if (this.timeLeft > 10) this.lastWarning = Infinity;
    if (!silent) this.events.emit('timeAdded', { seconds, x, y });
  }

  /** Start (or extend) a temporary score multiplier from environment rewards. */
  addTimedMultiplier(multiplier: number, seconds: number, x: number, y: number): void {
    if (this.state !== 'running') return;
    this.bonusMultiplier = Math.max(this.bonusMultiplier, multiplier);
    this.bonusMultiplierLeft = Math.max(this.bonusMultiplierLeft, seconds);
    this.bonusMultiplierTotal = this.bonusMultiplierLeft;
    this.events.emit('multiplier', { multiplier: this.bonusMultiplier, seconds, x, y });
  }

  /** Combined score multiplier of events and environment bonuses. */
  get scoreMultiplier(): number {
    return this.effects.scoreMultiplier * this.bonusMultiplier;
  }

  // ------------------------------------------------------------------ environment

  /** Points for shooting an interactive object (scaled by the combo multiplier). */
  awardEnvironment(points: number, x: number, y: number): number {
    this.envHits += 1;
    if (points <= 0) return 0;
    const total = Math.round((points * Math.max(1, this.combo.multiplier * 0.5 + 0.5)) / 5) * 5;
    this.score += total;
    this.bonuses.environment += total;
    this.events.emit('bonus', { kind: 'environment', points: total, x, y, detail: 0 });
    return total;
  }

  registerChain(chainId: string, stations: number, secret: boolean, x: number, y: number): void {
    const existing = this.chains.find((c) => c.id === chainId);
    if (existing) {
      if (stations <= existing.stations) return;
      existing.stations = stations;
    } else {
      this.chains.push({ id: chainId, stations, secret });
    }
    const points = 100 * stations;
    this.score += points;
    this.bonuses.environment += points;
    this.events.emit('chain', { chainId, stations, secret });
    this.events.emit('bonus', { kind: 'chain', points, x, y, detail: stations });
  }

  registerSecret(id: string, x: number, y: number): void {
    if (this.secrets.has(id)) return;
    this.secrets.add(id);
    this.score += 500;
    this.events.emit('secret', { id });
    this.events.emit('bonus', { kind: 'secret', points: 500, x, y, detail: 0 });
  }

  registerHidden(id: string, x: number, y: number): void {
    if (this.hiddenFound.has(id)) return;
    this.hiddenFound.add(id);
    const points = 250;
    this.score += points;
    if (this.hiddenFound.size >= this.hiddenTotal) this.flags.allHiddenFound = true;
    this.events.emit('hidden', { id, count: this.hiddenFound.size, total: this.hiddenTotal });
    this.events.emit('bonus', { kind: 'hidden', points, x, y, detail: this.hiddenFound.size });
  }

  // ------------------------------------------------------------------ bosses

  bossResolved(bossId: BossId, defeated: boolean, x: number, y: number): void {
    if (this.bossActive !== bossId) return;
    this.bossActive = null;
    if (defeated) {
      const reward = BOSSES[bossId].reward;
      this.bossesDefeated.push(bossId);
      this.score += reward.score;
      this.bonuses.boss += reward.score;
      if (this.bossMisses === 0) this.flags.bossNoMiss = true;
      if (this.activeEventIds.has('eclipse') || bossId === 'mondmaske') {
        if (this.secrets.has('eclipse')) this.flags.eclipseBoss = true;
      }
      this.events.emit('bonus', { kind: 'boss', points: reward.score, x, y, detail: 0 });
      this.addTime(reward.timeBonus, x, y);
    }
    const ev = this.activeEvents.find((e) => e.def.id === 'miniBoss');
    if (ev) ev.endsAt = Math.min(ev.endsAt, this.elapsed + 0.5);
  }

  // ------------------------------------------------------------------ ending

  beginEnd(reason: EndReason): void {
    if (this.state !== 'running') return;
    this.state = 'ending';
    this.endReason = reason;
    this.endTimer = reason === 'quit' || reason === 'tutorial' ? 0 : 1.6;
    this.weapon.cancelReload();
    this.events.emit('ending', { reason });
    if (this.endTimer <= 0) this.finish();
  }

  private finish(): void {
    if (this.state === 'ended') return;
    this.state = 'ended';
    this.events.emit('ended', { summary: this.buildSummary() });
  }

  buildSummary(): RoundSummary {
    const accuracy = this.accuracy;
    const rankInput = {
      score: this.score,
      parScore: this.scaledPar(),
      accuracy,
      shots: this.shots,
      accuracyWeight: this.mode.rankAccuracyWeight,
    };
    const flags = { ...this.flags, flawless: this.misses === 0 && this.hits >= 15 };
    const avg = this.avgReactionSec;
    let fastest: number | null = null;
    for (const r of this.reactionTimes) if (fastest === null || r < fastest) fastest = r;
    return {
      mode: this.mode.id,
      map: this.map,
      seed: this.seed,
      dailyKey: this.daily?.dateKey ?? null,
      dailyModifier: this.daily?.modifier.id ?? null,
      durationSec: this.elapsed,
      score: this.score,
      shots: this.shots,
      hits: this.hits,
      misses: this.misses,
      accuracy,
      perfects: this.perfects,
      bestCombo: this.combo.best,
      bestStreak: this.bestStreak,
      bestPerfectStreak: this.bestPerfectStreak,
      mostValuable: this.mostValuable,
      avgReactionMs: avg === null ? null : Math.round(avg * 1000),
      fastestReactionMs: fastest === null ? null : Math.round(fastest * 1000),
      typesHit: { ...this.typesHit },
      eventsSeen: [...this.eventsSeen],
      eventBonus: this.eventBonus,
      bonuses: { ...this.bonuses },
      bossesDefeated: [...this.bossesDefeated],
      chains: this.chains.map((c) => ({ ...c })),
      maxChainStations: this.chains.reduce((m, c) => Math.max(m, c.stations), 0),
      secretsFound: [...this.secrets],
      hiddenFound: [...this.hiddenFound],
      envHits: this.envHits,
      flags,
      rank: computeRank(rankInput),
      rating: computeRating(rankInput),
      parScore: rankInput.parScore,
    };
  }

  /** Open-ended modes scale par with the time actually played. */
  private scaledPar(): number {
    if (this.mode.durationSec !== null) return this.mode.parScore;
    return Math.max(1500, (this.mode.parScore / 120) * Math.max(30, this.elapsed));
  }

  get endReasonValue(): EndReason {
    return this.endReason;
  }

  dispose(): void {
    this.events.clear();
    this.orders.length = 0;
  }
}
