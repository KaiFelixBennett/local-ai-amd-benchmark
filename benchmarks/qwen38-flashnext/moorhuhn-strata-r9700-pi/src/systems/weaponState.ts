/**
 * Weapon state machine: magazine, reserve (precision mode), reload with
 * optional cancellation, and fire-rate limiting. Pure + testable.
 */

export type WeaponPhase = 'ready' | 'reloading' | 'empty' | 'noReserve';

export interface WeaponOptions {
  magazine: number;
  /** total shots for the whole round (precision mode); null = unlimited reserve */
  total: number | null;
  autoReload: boolean;
  manualReloadAllowed: boolean;
  reloadMs: number;
  minFireIntervalMs: number;
}

export interface FireResult {
  fired: boolean;
  ammoLeft: number;
  becameEmpty: boolean;
  autoReloadStarted: boolean;
  reason: 'ok' | 'reloading' | 'empty' | 'cooldown' | 'noReserve';
}

export class WeaponSystem {
  private opts: WeaponOptions;
  private ammoValue: number;
  private reserveValue: number;
  private phaseValue: WeaponPhase = 'ready';
  private reloadElapsed = 0;
  private cooldown = 0;
  private spentValue = 0;

  constructor(options: WeaponOptions) {
    this.opts = options;
    this.ammoValue = options.magazine;
    this.reserveValue = options.total === null ? Infinity : Math.max(0, options.total - options.magazine);
  }

  get ammo(): number {
    return this.ammoValue;
  }

  get reserve(): number {
    return this.reserveValue;
  }

  get magazineSize(): number {
    return this.opts.magazine;
  }

  get phase(): WeaponPhase {
    return this.phaseValue;
  }

  get reloading(): boolean {
    return this.phaseValue === 'reloading';
  }

  get empty(): boolean {
    return this.ammoValue <= 0 && this.phaseValue !== 'reloading';
  }

  get shotsSpent(): number {
    return this.spentValue;
  }

  get reloadProgress(): number {
    return this.opts.reloadMs > 0 ? Math.min(1, this.reloadElapsed / this.opts.reloadMs) : 1;
  }

  get totalRemaining(): number {
    return this.opts.total === null ? Infinity : Math.max(0, this.opts.total - this.spentValue);
  }

  get canFire(): boolean {
    return this.phaseValue === 'ready' && this.ammoValue > 0 && this.cooldown <= 0;
  }

  fire(): FireResult {
    if (this.phaseValue === 'reloading') {
      return { fired: false, ammoLeft: this.ammoValue, becameEmpty: false, autoReloadStarted: false, reason: 'reloading' };
    }
    if (this.cooldown > 0) {
      return { fired: false, ammoLeft: this.ammoValue, becameEmpty: false, autoReloadStarted: false, reason: 'cooldown' };
    }
    if (this.ammoValue <= 0) {
      let started = false;
      if (this.opts.autoReload) {
        this.startReload();
        started = this.reloading;
      }
      return {
        fired: false,
        ammoLeft: 0,
        becameEmpty: false,
        autoReloadStarted: started,
        reason: this.reserveValue > 0 || this.opts.total === null ? 'empty' : 'noReserve',
      };
    }
    this.ammoValue -= 1;
    this.spentValue += 1;
    this.cooldown = this.opts.minFireIntervalMs;
    const becameEmpty = this.ammoValue === 0;
    let autoReloadStarted = false;
    if (becameEmpty && this.opts.autoReload && (this.opts.total === null || this.reserveValue > 0)) {
      this.startReload();
      autoReloadStarted = this.reloading;
    }
    if (this.ammoValue === 0 && !autoReloadStarted) this.phaseValue = this.reserveValue > 0 ? 'empty' : 'noReserve';
    return {
      fired: true,
      ammoLeft: this.ammoValue,
      becameEmpty,
      autoReloadStarted,
      reason: 'ok',
    };
  }

  startReload(): { started: boolean; reason: string } {
    if (!this.opts.manualReloadAllowed && this.ammoValue > 0 && !this.opts.autoReload) {
      return { started: false, reason: 'manualReloadDisabled' };
    }
    if (this.phaseValue === 'reloading') return { started: false, reason: 'already' };
    if (this.ammoValue >= this.opts.magazine) return { started: false, reason: 'full' };
    if (this.opts.total !== null && this.reserveValue <= 0) {
      this.phaseValue = 'noReserve';
      return { started: false, reason: 'noReserve' };
    }
    this.phaseValue = 'reloading';
    this.reloadElapsed = this.opts.autoReload ? 0 : this.reloadElapsed; // keep partial progress on manual restart
    return { started: true, reason: 'ok' };
  }

  /** Aborting a reload keeps the elapsed progress (tactical cancel). */
  cancelReload(): boolean {
    if (this.phaseValue !== 'reloading') return false;
    this.phaseValue = this.ammoValue > 0 ? 'ready' : 'empty';
    return true;
  }

  /** dt in ms */
  update(dtMs: number): { reloadFinished: boolean; needsReloadHint: boolean } {
    let reloadFinished = false;
    if (this.cooldown > 0) this.cooldown = Math.max(0, this.cooldown - dtMs);
    if (this.phaseValue === 'reloading') {
      this.reloadElapsed += dtMs;
      if (this.reloadElapsed >= this.opts.reloadMs) {
        const want = this.opts.magazine - this.ammoValue;
        const take = this.opts.total === null ? want : Math.min(want, this.reserveValue);
        this.ammoValue += take;
        if (this.opts.total !== null) this.reserveValue = Math.max(0, this.reserveValue - take);
        this.reloadElapsed = 0;
        this.phaseValue = this.ammoValue > 0 ? 'ready' : this.reserveValue > 0 ? 'empty' : 'noReserve';
        reloadFinished = true;
      }
    }
    const needsReloadHint =
      this.phaseValue !== 'reloading' && this.ammoValue <= 2 && (this.opts.total === null || this.reserveValue > 0);
    return { reloadFinished, needsReloadHint };
  }

  /** Force-feed ammo (bonus pickups, zen mode mercy). */
  grantAmmo(count: number): void {
    this.ammoValue = Math.min(this.opts.magazine, this.ammoValue + count);
    if (this.ammoValue > 0 && (this.phaseValue === 'empty' || this.phaseValue === 'noReserve')) {
      this.phaseValue = 'ready';
    }
  }

  get outOfAmmoForGood(): boolean {
    return this.ammoValue <= 0 && this.opts.total !== null && this.reserveValue <= 0;
  }

  reset(options?: Partial<WeaponOptions>): void {
    this.opts = { ...this.opts, ...(options ?? {}) };
    this.ammoValue = this.opts.magazine;
    this.reserveValue = this.opts.total === null ? Infinity : Math.max(0, this.opts.total - this.opts.magazine);
    this.phaseValue = 'ready';
    this.reloadElapsed = 0;
    this.cooldown = 0;
    this.spentValue = 0;
  }

  get options(): WeaponOptions {
    return this.opts;
  }

  get stateLabel(): string {
    switch (this.phaseValue) {
      case 'reloading':
        return 'reloading';
      case 'noReserve':
        return 'noReserve';
      case 'empty':
        return 'empty';
      default:
        return this.ammoValue === 0 ? 'empty' : 'ready';
    }
  }
}
