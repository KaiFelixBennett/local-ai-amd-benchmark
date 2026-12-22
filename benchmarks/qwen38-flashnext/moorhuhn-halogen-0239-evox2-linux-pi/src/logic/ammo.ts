/**
 * Weapon model: magazine, reload state machine, dry fire.
 * Pure and deterministic — the runtime renders its states.
 */

export interface AmmoConfig {
  magazineSize: number;
  reloadTimeSec: number;
  /** Reload can be started before empty ("tactical reload") if reserve exists. */
  autoReloadOnEmpty: boolean;
  /** Total reserve ammo, null = unlimited (classic). */
  totalReserve: number | null;
  /** If true, interrupted reloads keep no progress (precision mode). */
  allowTacticalReload: boolean;
  /** Delay (s) after firing during which reload cannot start (shoot -> reload buffer). */
  blockAfterShotSec: number;
}

export type WeaponState = 'ready' | 'fired' | 'empty' | 'reloading' | 'dry';

export interface WeaponEvents {
  fired?: boolean;
  dryFire?: boolean;
  reloadStart?: boolean;
  reloadFinish?: boolean;
  reloadCancel?: boolean;
}

export class WeaponModel {
  state: WeaponState = 'ready';
  ammo: number;
  reserve: number | null;
  reloadProgress = 0; // 0..1 while reloading

  private cfg: AmmoConfig;
  private lockTimer = 0;

  constructor(cfg: AmmoConfig) {
    this.cfg = cfg;
    this.ammo = cfg.magazineSize;
    this.reserve = cfg.totalReserve;
  }

  get canFire(): boolean {
    return this.state === 'ready' || this.state === 'fired';
  }

  /** Called on primary fire. Returns fired/dryFire events. */
  fire(nowSec: number, dt: number): WeaponEvents {
    void nowSec;
    this.tickTimers(dt);
    if (this.state === 'reloading') return {};
    if (this.lockTimer > 0) return {};
    if (this.ammo > 0) {
      this.ammo -= 1;
      this.lockTimer = this.cfg.blockAfterShotSec;
      const events: WeaponEvents = { fired: true };
      if (this.ammo === 0) {
        this.state = 'empty';
        if (this.cfg.autoReloadOnEmpty) {
          if (this.reserve === null || this.reserve > 0) {
            this.beginReload();
            events.reloadStart = true;
          }
        }
      } else {
        this.state = 'ready';
      }
      return events;
    }
    this.state = 'dry';
    return { dryFire: true };
  }

  /** Manual reload. Returns events. */
  reload(): WeaponEvents {
    if (this.state === 'reloading') {
      // Cancel is allowed for tactical reloads (not when empty, it must finish).
      if (this.ammo > 0) {
        this.reloadProgress = 0;
        this.state = this.ammo > 0 ? 'ready' : 'empty';
        return { reloadCancel: true };
      }
      return {};
    }
    if (this.lockTimer > 0) return {};
    if (this.ammo === this.cfg.magazineSize) return {};
    if (this.reserve !== null && this.reserve <= 0) return {};
    this.beginReload();
    return { reloadStart: true };
  }

  /** Advance the reload timer; call every frame. */
  tick(dt: number, _nowSec?: number): WeaponEvents {
    this.tickTimers(dt);
    if (this.state !== 'reloading') return {};
    this.reloadProgress += dt / this.cfg.reloadTimeSec;
    if (this.reloadProgress >= 1) {
      this.reloadProgress = 0;
      const want = this.cfg.magazineSize - this.ammo;
      const take = this.reserve === null ? want : Math.min(want, this.reserve);
      this.ammo += take;
      if (this.reserve !== null) this.reserve -= take;
      this.state = 'ready';
      return { reloadFinish: true };
    }
    return {};
  }

  private beginReload(): void {
    this.state = 'reloading';
    this.reloadProgress = 0;
  }

  private tickTimers(dt: number): void {
    if (this.lockTimer > 0) this.lockTimer -= dt;
    if (this.state === 'dry' && this.lockTimer <= 0) {
      this.state = this.ammo > 0 ? 'ready' : 'empty';
    }
    if (this.state === 'fired' && this.lockTimer <= 0) this.state = 'ready';
    if (
      (this.state as WeaponState) === 'empty' &&
      this.cfg.autoReloadOnEmpty &&
      (this.reserve === null || this.reserve! > 0)
    ) {
      this.beginReload();
    }
  }
}
