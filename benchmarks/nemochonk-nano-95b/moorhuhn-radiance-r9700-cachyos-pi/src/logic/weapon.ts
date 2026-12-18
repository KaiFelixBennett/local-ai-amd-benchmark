export type WeaponState = 'ready' | 'empty' | 'reloading';

export interface WeaponOptions {
  magazine?: number;
  reloadTime?: number;
  autoReload?: boolean;
  limitedAmmo?: boolean;
  startingAmmo?: number;
}

export class Weapon {
  readonly magazineSize: number;
  readonly reloadTime: number;
  readonly autoReload: boolean;
  readonly limitedAmmo: boolean;
  ammo: number;
  reserve: number;
  state: WeaponState = 'ready';
  reloadRemaining = 0;
  private emptyTimer = 0;

  constructor(options: WeaponOptions = {}) {
    this.magazineSize = options.magazine ?? 6;
    this.reloadTime = options.reloadTime ?? 1.05;
    this.autoReload = options.autoReload ?? true;
    this.limitedAmmo = options.limitedAmmo ?? false;
    this.ammo = options.startingAmmo ?? this.magazineSize;
    this.reserve = this.limitedAmmo ? 24 : Number.POSITIVE_INFINITY;
  }

  shoot(): boolean {
    if (this.state === 'reloading' || this.ammo <= 0) {
      if (this.ammo <= 0 && this.state !== 'reloading') this.state = 'empty';
      return false;
    }
    this.ammo -= 1;
    this.state = this.ammo === 0 ? 'empty' : 'ready';
    if (this.ammo === 0 && this.autoReload) this.emptyTimer = 0.22;
    return true;
  }

  reload(_manual = false): boolean {
    if (this.state === 'reloading' || this.ammo === this.magazineSize) return false;
    if (this.limitedAmmo && this.reserve <= 0) {
      this.state = 'empty';
      return false;
    }
    this.state = 'reloading';
    this.reloadRemaining = this.reloadTime;
    this.emptyTimer = 0;
    return true;
  }

  cancelReload(): void {
    if (this.state !== 'reloading') return;
    this.state = this.ammo === 0 ? 'empty' : 'ready';
    this.reloadRemaining = 0;
    if (this.ammo === 0 && this.autoReload) this.emptyTimer = .5;
  }

  update(deltaSeconds: number): void {
    if (this.state === 'reloading') {
      this.reloadRemaining = Math.max(0, this.reloadRemaining - deltaSeconds);
      if (this.reloadRemaining === 0) this.finishReload();
      return;
    }
    if (this.state === 'empty' && this.autoReload) {
      this.emptyTimer -= deltaSeconds;
      if (this.emptyTimer <= 0) this.reload();
    }
  }

  private finishReload(): void {
    if (this.limitedAmmo) {
      const needed = this.magazineSize - this.ammo;
      const loaded = Math.min(needed, this.reserve);
      this.ammo += loaded;
      this.reserve -= loaded;
    } else {
      this.ammo = this.magazineSize;
    }
    this.state = this.ammo > 0 ? 'ready' : 'empty';
    this.reloadRemaining = 0;
  }

  get reloadProgress(): number {
    return this.state === 'reloading' ? 1 - this.reloadRemaining / this.reloadTime : 0;
  }
}
