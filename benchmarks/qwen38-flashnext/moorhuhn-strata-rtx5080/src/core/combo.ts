/**
 * Reine Combo-Logik: Zähler, langsam auslaufendes Zeitfenster,
 * Multiplikator-Wachstum, Multikill-Fenster, Serien.
 */

export type MissPenalty = 'reset' | 'half' | 'none';

export interface ComboConfig {
  windowMs: number;
  step: number; // alle X Combos wächst der Multiplikator
  growth: number; // Zuwachs pro Stufe
  maxMult: number;
  missPenalty: MissPenalty;
  multikillWindowMs: number;
  multikillBonus: readonly number[]; // Index 0 = 2 Kills, 1 = 3 Kills, ...
  milestoneEvery: number; // alle N Combos -> Meilenstein
  perfectStreakBonus: number;
  perfectStreakEvery: number;
  noMissStreakBonus: number; // Bonus pro 5-Treffer-Serie ohne Fehlschuss
  noMissStreakEvery: number;
}

export interface ComboHitInfo {
  combo: number;
  mult: number;
  milestone: boolean;
  multikillCount: number;
  multikillBonus: number;
  perfectStreakBonus: number;
  noMissStreakBonus: number;
  perfectStreak: number;
  hitStreak: number;
}

export class ComboState {
  count = 0;
  hitStreak = 0;
  perfectStreak = 0;
  maxCombo = 0;
  private lastHitAt = -Infinity;
  private recentHitTimes: number[] = [];
  private expired = true;

  constructor(private cfg: ComboConfig) {}

  get mult(): number {
    const steps = Math.floor(this.count / this.cfg.step);
    return Math.min(this.cfg.maxMult, 1 + steps * this.cfg.growth);
  }

  onHit(now: number, perfect: boolean): ComboHitInfo {
    // Fenster verfallen lassen, bevor erhöht wird.
    this.tick(now);
    this.count++;
    this.hitStreak++;
    if (perfect) this.perfectStreak++;
    else this.perfectStreak = 0;
    this.maxCombo = Math.max(this.maxCombo, this.count);
    this.lastHitAt = now;
    this.expired = false;
    this.recentHitTimes.push(now);
    if (this.recentHitTimes.length > 8) this.recentHitTimes.shift();

    const mk = this.multikillCount(now);
    const multikillBonus =
      mk >= 2
        ? (this.cfg.multikillBonus[Math.min(mk - 2, this.cfg.multikillBonus.length - 1)] ?? 0)
        : 0;
    const perfectStreakBonus =
      this.cfg.perfectStreakEvery > 0 &&
      this.perfectStreak > 0 &&
      this.perfectStreak % this.cfg.perfectStreakEvery === 0
        ? this.cfg.perfectStreakBonus
        : 0;
    const noMissStreakBonus =
      this.cfg.noMissStreakEvery > 0 &&
      this.hitStreak > 0 &&
      this.hitStreak % this.cfg.noMissStreakEvery === 0
        ? this.cfg.noMissStreakBonus
        : 0;

    return {
      combo: this.count,
      mult: this.mult,
      milestone: this.cfg.milestoneEvery > 0 && this.count % this.cfg.milestoneEvery === 0,
      multikillCount: mk,
      multikillBonus,
      perfectStreakBonus,
      noMissStreakBonus,
      perfectStreak: this.perfectStreak,
      hitStreak: this.hitStreak,
    };
  }

  onMiss(): void {
    switch (this.cfg.missPenalty) {
      case 'reset':
        this.count = 0;
        break;
      case 'half':
        this.count = Math.floor(this.count / 2);
        break;
      case 'none':
        break;
    }
    this.hitStreak = 0;
    this.perfectStreak = 0;
  }

  /** Verfällt das Fenster, sinkt die Combo schrittweise (nicht hart). */
  tick(now: number): void {
    if (this.expired || this.count === 0) return;
    const age = now - this.lastHitAt;
    if (age > this.cfg.windowMs) {
      const decaySteps = Math.floor((age - this.cfg.windowMs) / this.cfg.windowMs) + 1;
      this.count = Math.max(0, this.count - decaySteps);
      this.lastHitAt = now;
      if (this.count === 0) this.expired = true;
    }
  }

  private multikillCount(now: number): number {
    let n = 0;
    for (const t of this.recentHitTimes) {
      if (now - t <= this.cfg.multikillWindowMs) n++;
    }
    return n;
  }
}

/**
 * Schwarm-Bonus: wurden genug Schwarmtreffer schnell genug gesetzt?
 * Reine Hilfsfunktion, testbar.
 */
export function swarmCleared(
  hitTimes: number[],
  required: number,
  windowMs: number,
): boolean {
  if (hitTimes.length < required) return false;
  const sorted = [...hitTimes].sort((a, b) => a - b);
  const slice = sorted.slice(sorted.length - required);
  return slice[slice.length - 1] - slice[0] <= windowMs;
}
