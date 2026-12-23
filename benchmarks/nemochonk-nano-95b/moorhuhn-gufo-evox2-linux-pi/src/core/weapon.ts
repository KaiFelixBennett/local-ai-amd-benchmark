export type WeaponState = 'ready' | 'reloading' | 'empty';
export type ShotResult = 'fired' | 'empty' | 'reloading';

export interface WeaponOptions {
  magazine: number;
  reserve: number;
  reloadTime: number;
  autoReload: boolean;
}

export class Weapon {
  ammo: number;
  reserve: number;
  state: WeaponState = 'ready';
  reloadStartedAt = 0;
  reloadDuration: number;
  private readonly options: WeaponOptions;

  constructor(options: WeaponOptions) {
    this.options = { ...options };
    this.ammo = options.magazine;
    this.reserve = options.reserve;
    this.reloadDuration = options.reloadTime;
    if (this.ammo <= 0) this.state = 'empty';
  }

  get reloadProgress(): number {
    if (this.state !== 'reloading') return 0;
    return Math.min(1, (this.now - this.reloadStartedAt) / this.reloadDuration);
  }

  private now = 0;

  update(now: number): boolean {
    this.now = now;
    if (this.state !== 'reloading') return false;
    if (now - this.reloadStartedAt < this.reloadDuration) return false;
    const needed = this.options.magazine - this.ammo;
    const loaded = Math.min(needed, this.reserve);
    this.ammo += loaded;
    this.reserve -= loaded;
    this.state = this.ammo > 0 ? 'ready' : 'empty';
    return true;
  }

  fire(now: number): ShotResult {
    this.update(now);
    if (this.state === 'reloading') return 'reloading';
    if (this.ammo <= 0) {
      this.state = 'empty';
      if (this.options.autoReload && this.reserve > 0) this.reload(now);
      return 'empty';
    }
    this.ammo -= 1;
    this.now = now;
    if (this.ammo === 0) {
      this.state = 'empty';
      if (this.options.autoReload && this.reserve > 0) this.reload(now);
    }
    return 'fired';
  }

  reload(now: number): boolean {
    this.update(now);
    if (this.state === 'reloading') return false;
    if (this.ammo >= this.options.magazine || this.reserve <= 0) return false;
    this.state = 'reloading';
    this.reloadStartedAt = now;
    this.now = now;
    return true;
  }

  cancelReload(): boolean {
    if (this.state !== 'reloading') return false;
    this.state = this.ammo > 0 ? 'ready' : 'empty';
    return true;
  }

  get magazine(): number {
    return this.options.magazine;
  }

  get autoReload(): boolean {
    return this.options.autoReload;
  }
}
