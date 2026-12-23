export interface DifficultySample {
  accuracy: number;
  averageReaction: number;
  combo: number;
  misses: number;
  shots: number;
  remainingRatio: number;
  score: number;
}

export class DifficultyDirector {
  factor = 1;
  private readonly min = 0.72;
  private readonly max = 1.65;

  update(sample: DifficultySample): number {
    let delta = 0;
    if (sample.accuracy >= 80) delta += 0.12;
    else if (sample.accuracy < 35 && sample.shots >= 3) delta -= 0.1;
    if (sample.averageReaction > 0 && sample.averageReaction < 650) delta += 0.08;
    else if (sample.averageReaction > 1800) delta -= 0.06;
    if (sample.combo >= 15) delta += 0.08;
    if (sample.misses >= 8) delta -= 0.08;
    if (sample.remainingRatio < 0.2) delta += 0.05;
    if (sample.score > 15000) delta += 0.04;
    this.factor = Math.min(this.max, Math.max(this.min, this.factor + delta));
    return this.factor;
  }

  speedMultiplier(): number {
    return 0.88 + this.factor * 0.12;
  }

  intervalMultiplier(): number {
    return 1.12 - this.factor * 0.12;
  }
}
