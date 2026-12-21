/**
 * Pure mini-boss health / phase state. Movement lives in the render entity.
 */
import { BOSSES, type BossConfig, type BossPhaseConfig } from '../config/bosses';
import type { BossId } from '../types';

export type BossStatus = 'intro' | 'fighting' | 'defeated' | 'escaped';

export interface BossHitResult {
  damage: number;
  phaseChanged: boolean;
  defeated: boolean;
  phase: BossPhaseConfig;
}

export class BossState {
  readonly config: BossConfig;
  hp: number;
  phaseIndex = 0;
  status: BossStatus = 'intro';
  /** Seconds spent fighting (excludes intro). */
  fightTime = 0;
  misses = 0;
  hits = 0;

  constructor(
    id: BossId,
    readonly introSec = 2.2,
  ) {
    this.config = BOSSES[id];
    this.hp = this.config.maxHp;
  }

  get phase(): BossPhaseConfig {
    return this.config.phases[this.phaseIndex]!;
  }

  get hpFraction(): number {
    return this.hp / this.config.maxHp;
  }

  get timeLeft(): number {
    return Math.max(0, this.config.timeLimitSec - this.fightTime);
  }

  get vulnerable(): boolean {
    return this.status === 'fighting';
  }

  update(dt: number, elapsedSinceSpawn: number): 'escaped' | null {
    if (this.status === 'intro' && elapsedSinceSpawn >= this.introSec) this.status = 'fighting';
    if (this.status !== 'fighting') return null;
    this.fightTime += dt;
    if (this.fightTime >= this.config.timeLimitSec) {
      this.status = 'escaped';
      return 'escaped';
    }
    return null;
  }

  hit(perfect: boolean): BossHitResult {
    if (!this.vulnerable) return { damage: 0, phaseChanged: false, defeated: false, phase: this.phase };
    const damage = perfect ? this.config.perfectDamage : 1;
    this.hp = Math.max(0, this.hp - damage);
    this.hits += 1;
    let phaseChanged = false;
    const fraction = this.hpFraction;
    for (let i = this.config.phases.length - 1; i > this.phaseIndex; i--) {
      if (fraction <= this.config.phases[i]!.hpThreshold) {
        this.phaseIndex = i;
        phaseChanged = true;
        break;
      }
    }
    const defeated = this.hp <= 0;
    if (defeated) this.status = 'defeated';
    return { damage, phaseChanged, defeated, phase: this.phase };
  }
}
