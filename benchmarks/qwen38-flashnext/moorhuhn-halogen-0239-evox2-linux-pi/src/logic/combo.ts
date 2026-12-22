/**
 * Pure combo state machine (no Phaser, no DOM). Deterministic for tests.
 * All balancing is injected via ComboConfig so modes can tune it.
 */

export interface ComboTier {
  at: number;
  mult: number;
}

export interface ComboConfig {
  tiers: ComboTier[];
  windowSec: number;
  /** Window shrinks per hit down to minWindowSec (decaying window). */
  shrinkPerHitSec: number;
  minWindowSec: number;
  /** Factor the combo drops to on a miss (0..1). */
  missPenaltyFactor: number;
  /** Milestones that fire celebration feedback. */
  milestones: number[];
  streakBonuses: { at: number; bonus: number }[];
  perfectStreakBonus: { at: number; bonus: number }[];
  multikill: { windowSec: number; minKills: number; bonusPerExtraKill: number };
}

export type ComboEvent =
  | { type: 'milestone'; combo: number }
  | { type: 'streak'; at: number; bonus: number }
  | { type: 'perfectStreak'; at: number; bonus: number }
  | { type: 'multikill'; kills: number; bonus: number }
  | { type: 'broken'; from: number; to: number };

export interface ComboHitInfo {
  perfect: boolean;
}

/**
 * Pure combo state machine (no Phaser, no DOM). Deterministic for tests.
 */
export class ComboMachine {
  combo = 0;
  private windowLeft = 0;
  private windowMax = 0;
  private streakNoMiss = 0;
  private perfectStreak = 0;
  private bestCombo = 0;
  private multikillTimes: number[] = [];
  private cfg: ComboConfig;

  constructor(cfg: ComboConfig) {
    this.cfg = cfg;
  }

  get multiplier(): number {
    let mult = 1;
    for (const tier of this.cfg.tiers) if (this.combo >= tier.at) mult = tier.mult;
    return mult;
  }

  get windowFrac(): number {
    return this.windowMax > 0 ? this.windowLeft / this.windowMax : 0;
  }

  get snapshot(): {
    combo: number;
    multiplier: number;
    windowFrac: number;
    bestCombo: number;
    streakNoMiss: number;
    perfectStreak: number;
    multikillMax: number;
  } {
    return {
      combo: this.combo,
      multiplier: this.multiplier,
      windowFrac: this.windowFrac,
      bestCombo: this.bestCombo,
      streakNoMiss: this.streakNoMiss,
      perfectStreak: this.perfectStreak,
      multikillMax: this.maxMultikill,
    };
  }

  private maxMultikill = 0;

  /** Advance the decaying window by dt seconds. Emits 'broken' events. */
  tick(dt: number): ComboEvent[] {
    const events: ComboEvent[] = [];
    if (this.combo > 0) {
      this.windowLeft -= dt;
      if (this.windowLeft <= 0) {
        const from = this.combo;
        this.combo = 0;
        this.windowLeft = 0;
        this.windowMax = 0;
        events.push({ type: 'broken', from, to: 0 });
      }
    }
    return events;
  }

  hit(_info: ComboHitInfo, nowSec: number): ComboEvent[] {
    const events: ComboEvent[] = [];
    this.combo += 1;
    this.streakNoMiss += 1;
    this.perfectStreak += 1;
    if (this.combo > this.bestCombo) this.bestCombo = this.combo;

    // Decaying window: every hit slightly shortens the remaining window floor.
    const shrink = Math.max(
      this.cfg.minWindowSec,
      this.cfg.windowSec - this.combo * this.cfg.shrinkPerHitSec,
    );
    this.windowMax = shrink;
    this.windowLeft = shrink;

    for (const m of this.cfg.milestones) {
      if (this.combo === m) events.push({ type: 'milestone', combo: m });
    }
    for (const s of this.cfg.streakBonuses) {
      if (this.streakNoMiss === s.at) events.push({ type: 'streak', at: s.at, bonus: s.bonus });
    }
    for (const s of this.cfg.perfectStreakBonus) {
      if (this.perfectStreak === s.at)
        events.push({ type: 'perfectStreak', at: s.at, bonus: s.bonus });
    }

    // Multikill window (kills within a short time window).
    this.multikillTimes.push(nowSec);
    this.multikillTimes = this.multikillTimes.filter(
      (t) => nowSec - t <= this.cfg.multikill.windowSec,
    );
    if (this.multikillTimes.length >= this.cfg.multikill.minKills) {
      const kills = this.multikillTimes.length;
      if (kills > this.maxMultikill) this.maxMultikill = kills;
      events.push({
        type: 'multikill',
        kills,
        bonus: this.cfg.multikill.bonusPerExtraKill * (kills - 1),
      });
    }
    return events;
  }

  miss(): ComboEvent[] {
    const events: ComboEvent[] = [];
    if (this.combo > 0) {
      const from = this.combo;
      const factor = this.cfg.missPenaltyFactor;
      this.combo = Math.floor(this.combo * factor);
      this.streakNoMiss = 0;
      this.windowLeft = this.windowLeft * factor;
      if (this.combo < from) events.push({ type: 'broken', from, to: this.combo });
    } else {
      this.streakNoMiss = 0;
    }
    this.perfectStreak = 0;
    return events;
  }

  reset(): void {
    this.combo = 0;
    this.windowLeft = 0;
    this.windowMax = 0;
    this.streakNoMiss = 0;
    this.perfectStreak = 0;
    this.bestCombo = 0;
    this.multikillTimes = [];
    this.maxMultikill = 0;
  }
}
