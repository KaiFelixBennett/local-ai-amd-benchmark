/** Weapon state machine, independent of Phaser so it can be unit-tested and reused. */

export interface WeaponConfig {
  magSize: number;
  reloadTime: number;
  cooldownMs: number;
  autoReload: boolean;
  /** total ammo pool for limited modes, null = infinite reserve */
  ammoLimited: number | null;
}

export type WeaponState = 'ready' | 'empty' | 'reloading';

export interface WeaponSnapshot {
  ammo: number;
  state: WeaponState;
  reloadProgress: number;
  reserve: number | null;
  shotsFired: number;
  reloads: number;
}

export class Weapon {
  private cfg: WeaponConfig;
  private ammoValue: number;
  private reserveValue: number | null;
  private reloadRemaining = 0;
  private cooldownRemaining = 0;
  private reloading = false;
  private shots = 0;
  private reloadCount = 0;
  private spent = 0;

  constructor(config: WeaponConfig) {
    this.cfg = config;
    this.ammoValue = config.magSize;
    this.reserveValue = config.ammoLimited;
  }

  get ammo(): number {
    return this.ammoValue;
  }

  get reserve(): number | null {
    return this.reserveValue;
  }

  get reloadProgress(): number {
    if (!this.reloading) return 0;
    return 1 - this.reloadRemaining / this.cfg.reloadTime;
  }

  get shotsFired(): number {
    return this.shots;
  }

  get reloads(): number {
    return this.reloadCount;
  }

  get state(): WeaponState {
    if (this.reloading) return 'reloading';
    if (this.ammoValue <= 0) return 'empty';
    return 'ready';
  }

  get canFire(): boolean {
    return !this.reloading && this.cooldownRemaining <= 0 && this.ammoValue > 0;
  }

  get canReload(): boolean {
    if (this.reloading) return false;
    if (this.ammoValue >= this.cfg.magSize) return false;
    if (this.reserveValue !== null && this.reserveValue <= 0) return false;
    return true;
  }

  update(dtMs: number): void {
    if (this.cooldownRemaining > 0) {
      this.cooldownRemaining = Math.max(0, this.cooldownRemaining - dtMs);
    }
    if (!this.reloading) return;
    this.reloadRemaining -= dtMs;
    if (this.reloadRemaining <= 0) {
      this.finishReload();
    }
  }

  fire(): boolean {
    if (!this.canFire) return false;
    this.ammoValue -= 1;
    this.shots += 1;
    this.cooldownRemaining = this.cfg.cooldownMs;
    if (this.reserveValue !== null) this.spent += 1;
    return true;
  }

  /**
   * Start a reload. In auto-reload modes an empty magazine triggers this automatically
   * from `update`; in Precision it must be requested explicitly.
   */
  startReload(): boolean {
    if (!this.canReload) return false;
    this.reloading = true;
    this.reloadRemaining = this.cfg.reloadTime;
    this.reloadCount += 1;
    return true;
  }

  /** Tactical cancel: keeps the current (empty) magazine, frees the state for firing. */
  cancelReload(): boolean {
    if (!this.reloading) return false;
    this.reloading = false;
    this.reloadRemaining = 0;
    return true;
  }

  private finishReload(): void {
    this.reloading = false;
    this.reloadRemaining = 0;
    const needed = this.cfg.magSize - this.ammoValue;
    if (needed <= 0) return;
    if (this.reserveValue === null) {
      this.ammoValue = this.cfg.magSize;
      return;
    }
    const taken = Math.min(needed, this.reserveValue);
    this.ammoValue += taken;
    this.reserveValue -= taken;
  }

  /** Tutorial helper: force the magazine to a specific size. */
  setAmmo(value: number): void {
    this.ammoValue = Math.max(0, Math.min(this.cfg.magSize, Math.round(value)));
  }

  /** Called every frame by the round controller so empty mags reload themselves. */
  autoUpdate(dtMs: number): void {
    this.update(dtMs);
    if (this.cfg.autoReload && this.ammoValue <= 0 && !this.reloading && this.canReload) {
      this.startReload();
    }
  }

  snapshot(): WeaponSnapshot {
    return {
      ammo: this.ammoValue,
      state: this.state,
      reloadProgress: this.reloadProgress,
      reserve: this.reserveValue,
      shotsFired: this.shots,
      reloads: this.reloadCount,
    };
  }

  /** Number of bullets pulled from a finite reserve over the whole round. */
  get spentRounds(): number {
    return this.spent;
  }
}
