export interface ScoreInput {
  base: number;
  speed?: number;
  depth?: number;
  size?: number;
  precision?: number;
  combo?: number;
  eventMultiplier?: number;
  longshot?: boolean;
  trickshot?: boolean;
  flockBonus?: number;
}

export function comboMultiplier(combo: number): number {
  return Math.min(5, 1 + Math.floor(Math.max(0, combo) / 5) * 0.25);
}

export function calculateScore(input: ScoreInput): number {
  const speedBonus = Math.min(80, (input.speed ?? 0) * 0.18);
  const depthBonus = (input.depth ?? 0.5) * 90;
  const sizeBonus = Math.max(0, 1 - (input.size ?? 1)) * 100;
  const precision = Math.max(0, Math.min(1, input.precision ?? 0));
  const perfectBonus = precision >= 0.62 ? 100 + precision * 100 : 0;
  const combo = input.combo ?? 0;
  const streakBonus = Math.min(300, combo * 8);
  const eventMultiplier = Math.max(0.1, input.eventMultiplier ?? 1);
  const longshot = input.longshot ? 150 : 0;
  const trickshot = input.trickshot ? 250 : 0;
  const raw = input.base + speedBonus + depthBonus + sizeBonus + perfectBonus + streakBonus + longshot + trickshot + (input.flockBonus ?? 0);
  return Math.round((raw * comboMultiplier(combo) * eventMultiplier) / 5) * 5;
}

export function rankForScore(score: number): string {
  if (score >= 24000) return 'SSS';
  if (score >= 16000) return 'SS';
  if (score >= 10000) return 'S';
  if (score >= 6000) return 'A';
  if (score >= 3000) return 'B';
  if (score >= 1000) return 'C';
  return 'D';
}

export class ComboTracker {
  combo = 0;
  perfectStreak = 0;
  bestCombo = 0;
  timeLeft = 0;
  private readonly window: number;

  constructor(window: number) {
    this.window = window;
  }

  hit(perfect: boolean, delta: number): number {
    this.combo += 1;
    this.perfectStreak = perfect ? this.perfectStreak + 1 : 0;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    this.timeLeft = this.window + Math.min(1.2, delta * 0.001);
    return this.combo;
  }

  miss(): void {
    this.combo = Math.max(0, Math.floor(this.combo * 0.5));
    this.perfectStreak = 0;
    this.timeLeft = this.window * .5;
  }

  update(delta: number): void {
    if (this.timeLeft <= 0) return;
    this.timeLeft = Math.max(0, this.timeLeft - delta);
    if (this.timeLeft === 0) {
      this.combo = 0;
      this.perfectStreak = 0;
    }
  }

  get multiplier(): number {
    return comboMultiplier(this.combo);
  }
}

export interface DifficultyInput {
  accuracy: number;
  combo: number;
  reaction: number;
  timeRemaining: number;
  misses: number;
  score: number;
}

/** Bounded, explainable adaptation: never jumps more than 25% per update. */
export class DifficultyDirector {
  factor = 1;

  update(input: DifficultyInput): number {
    const accuracy = Number.isFinite(input.accuracy) ? input.accuracy : 0.5;
    const reaction = Number.isFinite(input.reaction) ? input.reaction : 700;
    let target = 1 + (accuracy - 0.45) * 0.45 + Math.min(0.18, input.combo * 0.006);
    target += reaction < 450 ? 0.12 : reaction > 1100 ? -0.1 : 0;
    target += input.timeRemaining < 20 ? 0.12 : 0;
    target -= Math.min(0.16, input.misses * 0.012);
    target += Math.min(0.12, input.score / 100000);
    target = Math.max(0.75, Math.min(1.5, target));
    const change = Math.max(-0.25, Math.min(0.25, target - this.factor));
    this.factor = Math.round((this.factor + change) * 100) / 100;
    return this.factor;
  }

  spawnInterval(base: number): number {
    return Math.max(0.22, base / this.factor);
  }
}
