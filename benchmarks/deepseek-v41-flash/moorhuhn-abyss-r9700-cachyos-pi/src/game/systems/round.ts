import { COMBO, MODES, type MapSpec, type ModeSpec } from '../../core/config';
import { comboWindowFor, difficultyTarget, stepDifficulty } from '../../core/difficulty';
import { comboAfterHit, comboAfterMiss, comboMultiplier, comboWindowAfterMiss, rankFor } from '../../core/scoring';
import { dateStamp } from '../../core/rng';
import type { EventDef } from '../data/events';
import type { RunMetrics } from '../../core/achievements';
import { phaseFor } from './spawnDirector';

export interface RoundSetup {
  mode: ModeSpec;
  map: MapSpec;
  duration: number;
  seed: number;
  date?: string;
}

export interface TickInputs {
  accuracy: number;
  reactionMs: number;
  score: number;
}

export class RoundState {
  readonly setup: RoundSetup;
  timeLeft: number;
  elapsed = 0;
  score = 0;
  combo = 0;
  bestCombo = 0;
  comboWindowMs: number;
  comboExpire = 0;
  private comboFade = 0;
  difficulty = 0.25;
  shots = 0;
  hits = 0;
  misses = 0;
  perfects = 0;
  bestHit = 0;
  hitsByKind: Record<string, number> = {};
  reactionSum = 0;
  reactionCount = 0;
  flawlessStreak = 0;
  flawless20 = false;
  perfectStreak = 0;
  perfectStreakMax = 0;
  chainMax = 0;
  bosses = 0;
  bossDefeated = false;
  bossFlawless = false;
  bossHitsTaken = 0;
  hiddenFound = 0;
  hiddenTotal = 0;
  goldenInThunder = false;
  perfectsInMoon = 0;
  swarmComplete = false;
  eventId: string | null = null;
  eventUntil = 0;
  eventMultiplier = 1;
  eventBonuses = 0;
  finished = false;
  slowmo = 1;
  wind = 0;
  fog = 0;
  rain = 0;
  thunder = 0;

  constructor(setup: RoundSetup) {
    this.setup = setup;
    this.timeLeft = setup.duration;
    this.comboWindowMs = setup.mode.comboWindow;
  }

  get mode(): ModeSpec {
    return this.setup.mode;
  }

  get map(): MapSpec {
    return this.setup.map;
  }

  get progress(): number {
    if (this.setup.duration <= 0) return Math.min(0.999, this.elapsed / 120);
    return Math.min(0.999, 1 - this.timeLeft / this.setup.duration);
  }

  get phase(): (typeof import('../../core/config').PHASES)[number] {
    return phaseFor(this.progress);
  }

  get comboMultiplier(): number {
    return comboMultiplier(this.combo);
  }

  get eventActive(): boolean {
    return this.eventId !== null && this.elapsed < this.eventUntil;
  }

  get accuracy(): number {
    return this.shots > 0 ? this.hits / this.shots : 0;
  }

  get averageReactionMs(): number {
    return this.reactionCount > 0 ? this.reactionSum / this.reactionCount : 700;
  }

  tick(dtSeconds: number, inputs: TickInputs): void {
    if (this.finished) return;
    const dt = Math.max(0, dtSeconds);
    this.elapsed += dt;
    if (this.setup.duration > 0) {
      this.timeLeft = Math.max(0, this.setup.duration - this.elapsed);
    } else {
      this.timeLeft = 0;
    }

    if (this.eventId && this.elapsed >= this.eventUntil) {
      this.eventId = null;
      this.eventMultiplier = 1;
      this.slowmo = 1;
      this.wind = 0;
      this.fog = 0;
      this.rain = 0;
      this.thunder = 0;
    }

    const target = difficultyTarget({
      accuracy: inputs.accuracy,
      combo: this.combo,
      reactionMs: this.averageReactionMs,
      misses: this.misses,
      shots: this.shots,
      score: inputs.score,
      par: this.mode.par,
      timeLeft: this.timeLeft,
      duration: this.setup.duration,
    });
    this.difficulty = stepDifficulty(this.difficulty, target, dt);
    this.comboWindowMs = comboWindowFor(this.mode.comboWindow, this.difficulty);

    if (this.combo > 0 && this.elapsed > this.comboExpire) {
      this.comboFade += dt;
      while (this.comboFade >= 0.3 && this.combo > 0) {
        this.comboFade -= 0.3;
        this.combo = Math.max(0, this.combo - 1);
      }
    } else {
      this.comboFade = 0;
    }
  }

  registerShot(): void {
    this.shots += 1;
  }

  registerHit(kind: string, points: number, perfect: boolean, context: { inMoon?: boolean; inThunder?: boolean } = {}): void {
    this.hits += 1;
    this.score += points;
    this.bestHit = Math.max(this.bestHit, points);
    this.hitsByKind[kind] = (this.hitsByKind[kind] ?? 0) + 1;
    this.combo = comboAfterHit(this.combo, perfect);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboExpire = this.elapsed + this.comboWindowMs / 1000;
    this.comboFade = 0;
    if (perfect) {
      this.perfects += 1;
      this.perfectStreak += 1;
      this.perfectStreakMax = Math.max(this.perfectStreakMax, this.perfectStreak);
      if (context.inMoon) this.perfectsInMoon += 1;
    } else {
      this.perfectStreak = 0;
    }
    this.flawlessStreak += 1;
    if (this.flawlessStreak >= 20) this.flawless20 = true;
    if (kind === 'golden' && context.inThunder) this.goldenInThunder = true;
  }

  registerPropHit(points: number): void {
    this.hits += 1;
    this.score += points;
    this.bestHit = Math.max(this.bestHit, points);
    this.combo = comboAfterHit(this.combo, false);
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.comboExpire = this.elapsed + this.comboWindowMs / 1000;
    this.comboFade = 0;
    this.flawlessStreak += 1;
    if (this.flawlessStreak >= 20) this.flawless20 = true;
  }

  registerMiss(): void {
    this.misses += 1;
    this.combo = comboAfterMiss(this.combo, this.mode.missPenalty);
    this.comboWindowMs = comboWindowAfterMiss(this.comboWindowMs, this.mode.comboWindow);
    this.flawlessStreak = 0;
    this.perfectStreak = 0;
    this.comboExpire = this.elapsed + this.comboWindowMs / 1000;
  }

  registerReaction(ms: number): void {
    if (!Number.isFinite(ms) || ms < 0) return;
    this.reactionSum += Math.min(3000, ms);
    this.reactionCount += 1;
  }

  addEventBonus(points: number): void {
    this.eventBonuses += Math.max(0, points);
  }

  startEvent(event: EventDef, durationScale = 1): void {
    this.eventId = event.id;
    this.eventUntil = this.elapsed + event.modifiers.duration * durationScale;
    this.eventMultiplier = Math.max(1, event.modifiers.scoreMultiplier);
    this.slowmo = event.modifiers.slowmo;
    this.wind = event.modifiers.wind;
    this.fog = event.modifiers.fog;
    this.rain = event.modifiers.rain;
    this.thunder = event.modifiers.thunder;
  }

  registerChain(stations: number): void {
    this.chainMax = Math.max(this.chainMax, stations);
  }

  registerBossDefeat(flawless: boolean): void {
    this.bosses += 1;
    this.bossDefeated = true;
    if (flawless) this.bossFlawless = true;
  }

  finish(): RunMetrics {
    this.finished = true;
    const rank = rankFor(this.score, this.mode.par).rank;
    return {
      modeId: this.mode.id,
      mapId: this.map.id,
      score: this.score,
      hits: this.hits,
      misses: this.misses,
      shots: this.shots,
      perfects: this.perfects,
      bestCombo: this.bestCombo,
      bestHit: this.bestHit,
      reactionMs: this.reactionCount > 0 ? this.averageReactionMs : 0,
      durationMs: Math.round(this.elapsed * 1000),
      accuracy: this.accuracy,
      rank,
      date: this.setup.date ?? dateStamp(),
      weatherEvent: this.eventId,
      chains: this.chainMax > 0 ? 1 : 0,
      chainMax: this.chainMax,
      bosses: this.bosses,
      hiddenObjectsFound: this.hiddenFound,
      hiddenObjectsTotal: this.hiddenTotal,
      goldenInThunder: this.goldenInThunder,
      perfectsInMoon: this.perfectsInMoon,
      swarmComplete: this.swarmComplete,
      bossFlawless: this.bossFlawless,
      flawless20: this.flawless20,
      perfectStreakMax: this.perfectStreakMax,
      hitsByKind: { ...this.hitsByKind },
      eventBonus: this.eventBonuses,
    };
  }

  /** Base combo window from the mode, exposed for the HUD. */
  get baseComboWindow(): number {
    return MODES[this.mode.id].comboWindow;
  }

  get comboSecondsLeft(): number {
    return Math.max(0, this.comboExpire - this.elapsed);
  }

  get perfectRatio(): number {
    return this.hits > 0 ? this.perfects / this.hits : 0;
  }

  get comboStepProgress(): number {
    return (this.combo % COMBO.step) / COMBO.step;
  }
}
