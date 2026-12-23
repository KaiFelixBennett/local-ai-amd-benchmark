export class ComboSystem {
  combo = 0;
  highest = 0;
  perfectStreak = 0;
  bestPerfectStreak = 0;
  private expiresAt = 0;
  private readonly window: number;

  constructor(window: number) {
    this.window = window;
  }

  get multiplier(): number {
    return 1 + Math.min(8, Math.floor(this.combo / 5)) * 0.25;
  }

  get progress(): number {
    if (this.combo <= 0 || this.expiresAt <= 0) return 0;
    return Math.max(0, Math.min(1, (this.expiresAt - this.now) / this.window));
  }

  private now = 0;

  update(now: number): void {
    this.now = now;
    if (this.combo > 0 && now >= this.expiresAt) {
      this.combo = 0;
      this.perfectStreak = 0;
      this.expiresAt = 0;
    }
  }

  hit(now: number, perfect: boolean): { combo: number; milestone: boolean; perfectStreak: number } {
    this.update(now);
    this.combo += 1;
    this.highest = Math.max(this.highest, this.combo);
    this.perfectStreak = perfect ? this.perfectStreak + 1 : 0;
    this.bestPerfectStreak = Math.max(this.bestPerfectStreak, this.perfectStreak);
    this.expiresAt = now + this.window;
    const milestone = this.combo > 0 && this.combo % 10 === 0;
    return { combo: this.combo, milestone, perfectStreak: this.perfectStreak };
  }

  miss(): void {
    this.combo = Math.floor(this.combo * 0.5);
    this.perfectStreak = 0;
  }

  reset(): void {
    this.combo = 0;
    this.perfectStreak = 0;
    this.expiresAt = 0;
  }
}
