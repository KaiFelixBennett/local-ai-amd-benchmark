/** Deterministic weapon / magazine state machine. Presentation lives elsewhere. */

export interface WeaponConfig {
  magSize: number;
  reloadTime: number;
  autoReload: boolean;
  reserveAmmo: number | null;
}

export type WeaponState = 'ready' | 'empty' | 'reloading';

export class Weapon {
  readonly magSize: number;
  readonly reloadTime: number;
  readonly autoReload: boolean;
  readonly reserve: number | null;
  ammo: number;
  reserveAmmo: number | null;
  state: WeaponState = 'ready';
  reloadElapsed = 0;

  constructor(config: WeaponConfig) {
    this.magSize = config.magSize;
    this.reloadTime = config.reloadTime;
    this.autoReload = config.autoReload;
    this.reserve = config.reserveAmmo;
    this.ammo = config.magSize;
    this.reserveAmmo = config.reserveAmmo;
  }

  get isReady(): boolean {
    return this.state === 'ready' && this.ammo > 0;
  }

  get reloadProgress(): number {
    return this.state === 'reloading' ? Math.min(1, this.reloadElapsed / this.reloadTime) : 0;
  }

  get reserveInfinite(): boolean {
    return this.reserveAmmo === null;
  }

  /** Consume a round. Returns false when dry or busy. */
  fire(): boolean {
    if (this.state === 'reloading' || this.ammo <= 0) {
      if (this.ammo <= 0 && this.state !== 'reloading') this.state = 'empty';
      return false;
    }
    this.ammo -= 1;
    if (this.ammo === 0) {
      this.state = 'empty';
      if (this.autoReload && this.canReload()) this.startReload();
    }
    return true;
  }

  canReload(): boolean {
    if (this.state === 'reloading') return false;
    if (this.ammo >= this.magSize) return false;
    if (this.reserveAmmo !== null && this.reserveAmmo <= 0) return false;
    return true;
  }

  /** Start reload. Returns false if magazine full, reloading, or out of reserve. */
  startReload(): boolean {
    if (!this.canReload()) return false;
    this.state = 'reloading';
    this.reloadElapsed = 0;
    return true;
  }

  /** Tactically cancel an in-progress reload; magazine stays as it was. */
  cancelReload(): boolean {
    if (this.state !== 'reloading') return false;
    this.state = this.ammo > 0 ? 'ready' : 'empty';
    this.reloadElapsed = 0;
    return true;
  }

  /** Advance reload timer. Returns true on the frame reload completes. */
  update(dt: number): boolean {
    if (this.state !== 'reloading') return false;
    this.reloadElapsed += dt;
    if (this.reloadElapsed >= this.reloadTime) {
      this.finishReload();
      return true;
    }
    return false;
  }

  finishReload(): void {
    if (this.state !== 'reloading') return;
    const needed = this.magSize - this.ammo;
    if (this.reserveAmmo !== null) {
      const take = Math.min(needed, this.reserveAmmo);
      this.ammo += take;
      this.reserveAmmo -= take;
    } else {
      this.ammo = this.magSize;
    }
    this.reloadElapsed = 0;
    this.state = this.ammo > 0 ? 'ready' : 'empty';
  }

  /** Called after an empty-mag dry click: may auto-start reload. */
  notifyDryClick(): boolean {
    if (this.ammo > 0) return false;
    if (this.state === 'empty' && this.autoReload && this.canReload()) {
      return this.startReload();
    }
    return false;
  }

  refillAll(): void {
    this.ammo = this.magSize;
    if (this.reserve !== null) this.reserveAmmo = this.reserve;
    this.state = 'ready';
    this.reloadElapsed = 0;
  }
}
