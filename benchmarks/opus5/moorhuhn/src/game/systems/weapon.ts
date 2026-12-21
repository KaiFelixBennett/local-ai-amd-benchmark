/**
 * Pure weapon state machine: magazine, reserve, cooldown and shell-by-shell
 * reloading. Time is passed in explicitly (game time, ms) so it is testable and
 * pauses naturally with the game clock.
 */
import type { WeaponConfig } from '../config/balance';

export type WeaponStatus = 'ready' | 'empty' | 'reloading' | 'depleted';

export type FireResult =
  | { kind: 'fired'; ammoLeft: number; interruptedReload: boolean }
  | { kind: 'empty' }
  | { kind: 'cooldown' }
  | { kind: 'reloading' }
  | { kind: 'depleted' };

export interface WeaponTick {
  /** Shells inserted during this update. */
  inserted: number;
  /** Reload finished during this update. */
  completed: boolean;
}

export class WeaponState {
  readonly config: WeaponConfig;
  ammo: number;
  reserve: number | null;
  reloading = false;
  shotsFired = 0;
  private nextShellAt = 0;
  private cooldownUntil = 0;
  private readonly tick: WeaponTick = { inserted: 0, completed: false };

  constructor(config: WeaponConfig) {
    this.config = config;
    this.ammo = config.magazineSize;
    this.reserve = config.reserveAmmo;
  }

  get status(): WeaponStatus {
    if (this.reloading) return 'reloading';
    if (this.ammo > 0) return 'ready';
    if (this.reserve !== null && this.reserve <= 0) return 'depleted';
    return 'empty';
  }

  /** Total shells still available (magazine + reserve); Infinity when unlimited. */
  get totalAvailable(): number {
    return this.reserve === null ? Infinity : this.ammo + this.reserve;
  }

  get canReload(): boolean {
    return (
      !this.reloading && this.ammo < this.config.magazineSize && (this.reserve === null || this.reserve > 0)
    );
  }

  tryFire(nowMs: number): FireResult {
    if (nowMs < this.cooldownUntil) return { kind: 'cooldown' };
    let interruptedReload = false;
    if (this.reloading) {
      if (this.ammo <= 0) return { kind: 'reloading' };
      // Firing with shells already loaded cancels the reload – tactical reload.
      this.reloading = false;
      interruptedReload = true;
    }
    if (this.ammo <= 0) {
      if (this.reserve !== null && this.reserve <= 0) return { kind: 'depleted' };
      if (this.config.autoReload) this.startReload(nowMs);
      return { kind: 'empty' };
    }
    this.ammo -= 1;
    this.shotsFired += 1;
    this.cooldownUntil = nowMs + this.config.fireCooldownMs;
    if (this.ammo === 0 && this.config.autoReload) this.startReload(nowMs);
    return { kind: 'fired', ammoLeft: this.ammo, interruptedReload };
  }

  /** Begin reloading. Returns false if nothing to do. */
  startReload(nowMs: number): boolean {
    if (!this.canReload) return false;
    this.reloading = true;
    this.nextShellAt = nowMs + this.config.reloadStartMs + this.config.shellInsertMs;
    return true;
  }

  cancelReload(): void {
    this.reloading = false;
  }

  /** Advance reloading. The returned object is reused – copy values if needed. */
  update(nowMs: number): WeaponTick {
    this.tick.inserted = 0;
    this.tick.completed = false;
    while (this.reloading && nowMs >= this.nextShellAt) {
      if (this.ammo >= this.config.magazineSize || (this.reserve !== null && this.reserve <= 0)) {
        this.reloading = false;
        this.tick.completed = true;
        break;
      }
      this.ammo += 1;
      if (this.reserve !== null) this.reserve -= 1;
      this.tick.inserted += 1;
      this.nextShellAt += this.config.shellInsertMs;
      if (this.ammo >= this.config.magazineSize || (this.reserve !== null && this.reserve <= 0)) {
        this.reloading = false;
        this.tick.completed = true;
      }
    }
    return this.tick;
  }

  /** Progress of the current reload in [0,1] for HUD animation. */
  reloadProgress(nowMs: number): number {
    if (!this.reloading) return 0;
    const remaining = Math.max(0, this.nextShellAt - nowMs);
    const shell = this.config.shellInsertMs;
    return 1 - Math.min(1, remaining / Math.max(1, shell));
  }

  addReserve(amount: number): void {
    if (this.reserve !== null) this.reserve += amount;
  }
}
