/**
 * Weapon / magazine state machine. Pure class with injected time.
 * States: ready (has ammo) -> reloading -> ready, plus empty transitions and
 * an optional finite total ammo pool (precision mode).
 */
import { BALANCE } from '../config/balance';

export type WeaponPhase = 'ready' | 'empty' | 'reloading';

export type FireOutcome =
  { ok: true } | { ok: false; reason: 'cooldown' | 'reloading' | 'empty' | 'noAmmo' };

export type ReloadOutcome =
  { ok: true; auto: boolean } | { ok: false; reason: 'full' | 'alreadyReloading' | 'noAmmo' };

export interface WeaponConfig {
  magSize: number;
  reloadMs: number;
  fireCooldownMs: number;
  autoReload: boolean;
  /** finite ammo pool for the whole round; undefined = unlimited */
  totalAmmo?: number;
}

export class Weapon {
  readonly magSize: number;
  mag: number;
  totalAmmo: number | undefined;
  phase: WeaponPhase = 'ready';

  private reloadStartedAt = Number.NEGATIVE_INFINITY;
  private reloadEndsAt = Number.NEGATIVE_INFINITY;
  private lastShotAt = Number.NEGATIVE_INFINITY;
  private cfg: WeaponConfig;

  constructor(cfg: WeaponConfig) {
    this.cfg = cfg;
    this.magSize = cfg.magSize;
    this.mag = cfg.magSize;
    this.totalAmmo = cfg.totalAmmo;
  }

  get isReloading(): boolean {
    return this.phase === 'reloading';
  }

  reloadProgress(now: number): number {
    if (this.phase !== 'reloading') return this.mag === this.magSize ? 1 : 0;
    return Math.min(
      1,
      (now - this.reloadStartedAt) / Math.max(1, this.reloadEndsAt - this.reloadStartedAt),
    );
  }

  /** Fraction of shells shown in the HUD (0..1 of the magazine). */
  get magFraction(): number {
    return this.mag / this.magSize;
  }

  canFire(now: number): FireOutcome {
    if (this.phase === 'reloading') return { ok: false, reason: 'reloading' };
    if (this.mag <= 0) return { ok: false, reason: 'empty' };
    if (now - this.lastShotAt < this.cfg.fireCooldownMs) return { ok: false, reason: 'cooldown' };
    return { ok: true };
  }

  /** Attempt to fire one shell. */
  fire(now: number): FireOutcome {
    const check = this.canFire(now);
    if (!check.ok) return check;
    this.mag -= 1;
    this.lastShotAt = now;
    if (this.mag <= 0) {
      if (this.cfg.autoReload && (this.totalAmmo === undefined || this.totalAmmo > 0)) {
        // auto reload kicks in via update() after a short beat
        this.phase = 'empty';
      } else {
        this.phase = 'empty';
      }
    }
    return { ok: true };
  }

  startReload(now: number, auto = false): ReloadOutcome {
    if (this.phase === 'reloading') return { ok: false, reason: 'alreadyReloading' };
    if (this.mag >= this.magSize) return { ok: false, reason: 'full' };
    if (this.totalAmmo !== undefined && this.totalAmmo <= 0) {
      return { ok: false, reason: 'noAmmo' };
    }
    this.phase = 'reloading';
    this.reloadStartedAt = now;
    this.reloadEndsAt = now + this.cfg.reloadMs;
    void auto;
    return { ok: true, auto };
  }

  /** Abort a running reload (tactical cancel). Shells are not recovered. */
  cancelReload(now: number): boolean {
    if (this.phase !== 'reloading') return false;
    this.phase = this.mag > 0 ? 'ready' : 'empty';
    this.reloadEndsAt = Number.NEGATIVE_INFINITY;
    void now;
    return true;
  }

  /**
   * Advance the state machine. Call every frame. Returns true when the reload
   * finished during this tick and when an auto reload was started.
   */
  update(now: number): { reloadFinished: boolean; autoReloadStarted: boolean } {
    let reloadFinished = false;
    let autoReloadStarted = false;
    if (this.phase === 'reloading' && now >= this.reloadEndsAt) {
      const want = this.magSize - this.mag;
      const take = this.totalAmmo === undefined ? want : Math.min(want, this.totalAmmo);
      this.mag += take;
      if (this.totalAmmo !== undefined) this.totalAmmo -= take;
      this.phase = this.mag > 0 ? 'ready' : 'empty';
      reloadFinished = true;
    } else if (
      this.phase === 'empty' &&
      this.cfg.autoReload &&
      (this.totalAmmo === undefined || this.totalAmmo > 0) &&
      now - this.lastShotAt >= BALANCE.weapon.autoReloadDelayMs
    ) {
      const res = this.startReload(now, true);
      autoReloadStarted = res.ok;
    }
    return { reloadFinished, autoReloadStarted };
  }

  reset(): void {
    this.mag = this.magSize;
    this.totalAmmo = this.cfg.totalAmmo;
    this.phase = 'ready';
    this.reloadStartedAt = Number.NEGATIVE_INFINITY;
    this.reloadEndsAt = Number.NEGATIVE_INFINITY;
    this.lastShotAt = Number.NEGATIVE_INFINITY;
  }
}
