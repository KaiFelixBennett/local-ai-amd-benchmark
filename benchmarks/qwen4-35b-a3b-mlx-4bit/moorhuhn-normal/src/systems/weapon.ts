/**
 * Pure weapon state machine: 6-shot magazine, reload states, auto-reload and
 * the Precision-mode rules (limited reserve, no auto reload).
 *
 * The machine is time-driven: callers pass `nowMs`; `update()` completes
 * reloads. All state transitions are returned as results so the presentation
 * layer can react (sounds, animations) without the logic knowing about Phaser.
 */

export type WeaponStateName = 'ready' | 'empty' | 'reloading';

export interface WeaponConfig {
  magazineSize: number;
  /** null = unlimited reserve. */
  reserveAmmo: number | null;
  autoReload: boolean;
  reloadMs: number;
  /** Delay after the last shot before auto-reload starts (0 = immediate). */
  autoReloadDelayMs: number;
}

export interface FireResult {
  fired: boolean;
  /** Ammo left in the magazine after firing (0 when the shot emptied it). */
  ammoInMag: number;
  /** Reserve ammo after firing (null when unlimited). */
  reserve: number | null;
  /** True when this shot triggered the transition to 'empty'. */
  justEmptied: boolean;
  /** True when auto-reload was started by this shot. */
  autoReloadStarted: boolean;
}

export interface ReloadResult {
  started: boolean;
  /** False when the magazine is already full or a reload is running. */
  reason?: 'full' | 'busy' | 'no_ammo';
  reserve: number | null;
}

export class Weapon {
  private state: WeaponStateName = 'ready';
  private ammoInMag: number;
  private reserve: number | null;
  private reloadEndsAt = 0;
  private lastShotAt = -Infinity;

  constructor(private readonly cfg: WeaponConfig) {
    this.ammoInMag = cfg.magazineSize;
    this.reserve = cfg.reserveAmmo;
  }

  getState(): WeaponStateName {
    return this.state;
  }

  getAmmoInMag(): number {
    return this.ammoInMag;
  }

  getReserve(): number | null {
    return this.reserve;
  }

  canFire(): boolean {
    return this.state === 'ready' && this.ammoInMag > 0;
  }

  isReloading(): boolean {
    return this.state === 'reloading';
  }

  /** Configured reload duration in ms (for HUD progress + controller). */
  getReloadMs(): number {
    return this.cfg.reloadMs;
  }

  /** Attempt to fire. Returns fired=false when the weapon is not ready. */
  fire(nowMs: number): FireResult {
    if (!this.canFire()) {
      return {
        fired: false,
        ammoInMag: this.ammoInMag,
        reserve: this.reserve,
        justEmptied: false,
        autoReloadStarted: false,
      };
    }
    this.ammoInMag -= 1;
    this.lastShotAt = nowMs;
    const justEmptied = this.ammoInMag === 0;

    let autoReloadStarted = false;
    if (justEmptied) {
      const hasReserve = this.reserve === null || this.reserve > 0;
      if (this.cfg.autoReload && hasReserve) {
        // Auto-reload starts after a short, satisfying delay.
        this.state = 'empty';
        autoReloadStarted = false; // starts in update() after the delay
      } else {
        this.state = 'empty';
      }
    }

    return {
      fired: true,
      ammoInMag: this.ammoInMag,
      reserve: this.reserve,
      justEmptied,
      autoReloadStarted,
    };
  }

  /** Start a manual reload. Interrupts nothing (reloads are not cancellable
   *  mid-animation in this game, but a fresh reload can always be started
   *  when the state is 'ready'/'empty' with ammo available). */
  reload(nowMs: number): ReloadResult {
    if (this.state === 'reloading') {
      return { started: false, reason: 'busy', reserve: this.reserve };
    }
    if (this.ammoInMag >= this.cfg.magazineSize) {
      return { started: false, reason: 'full', reserve: this.reserve };
    }
    if (this.reserve !== null && this.reserve <= 0) {
      return { started: false, reason: 'no_ammo', reserve: this.reserve };
    }
    this.state = 'reloading';
    this.reloadEndsAt = nowMs + this.cfg.reloadMs;
    return { started: true, reserve: this.reserve };
  }

  /** Advance the machine; completes reloads and triggers delayed auto-reload. */
  update(nowMs: number): { reloadCompleted: boolean; autoReloadStarted: boolean } {
    let reloadCompleted = false;
    let autoReloadStarted = false;

    if (this.state === 'reloading' && nowMs >= this.reloadEndsAt) {
      const take =
        this.reserve === null
          ? this.cfg.magazineSize
          : Math.min(this.cfg.magazineSize, this.reserve);
      this.ammoInMag = take;
      if (this.reserve !== null) this.reserve -= take;
      this.state = 'ready';
      reloadCompleted = true;
    } else if (
      this.state === 'empty' &&
      this.cfg.autoReload &&
      nowMs - this.lastShotAt >= this.cfg.autoReloadDelayMs
    ) {
      const hasReserve = this.reserve === null || this.reserve > 0;
      if (hasReserve && this.ammoInMag < this.cfg.magazineSize) {
        this.state = 'reloading';
        this.reloadEndsAt = nowMs + this.cfg.reloadMs;
        autoReloadStarted = true;
      }
    }

    return { reloadCompleted, autoReloadStarted };
  }

  /** Total available shots (magazine + reserve). null reserve = unlimited. */
  totalShots(): number | null {
    if (this.reserve === null) return null;
    return this.ammoInMag + this.reserve;
  }

  reset(): void {
    this.state = 'ready';
    this.ammoInMag = this.cfg.magazineSize;
    this.reserve = this.cfg.reserveAmmo;
    this.reloadEndsAt = 0;
    this.lastShotAt = -Infinity;
  }
}