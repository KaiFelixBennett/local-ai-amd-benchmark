export const MAGAZINE_SIZE = 6;
export const RELOAD_TIME_MS = 900;

export class Weapon {
  ammo: number;
  isReloading = false;
  readonly magazineSize: number;
  readonly reloadTimeMs: number;

  constructor(magazineSize = MAGAZINE_SIZE, reloadTimeMs = RELOAD_TIME_MS) {
    this.magazineSize = magazineSize;
    this.reloadTimeMs = reloadTimeMs;
    this.ammo = magazineSize;
  }

  canFire(): boolean {
    return !this.isReloading && this.ammo > 0;
  }

  /** Attempt to fire. Returns true if a shot was fired, false if empty/reloading. */
  fire(): boolean {
    if (this.isReloading) return false;
    if (this.ammo <= 0) return false;
    this.ammo -= 1;
    return true;
  }

  /** Begin a reload. Returns false if already reloading or magazine full. */
  startReload(): boolean {
    if (this.isReloading) return false;
    if (this.ammo >= this.magazineSize) return false;
    this.isReloading = true;
    return true;
  }

  /** Force reload even if full (used by auto-reload path on empty check). */
  startReloadForce(): boolean {
    if (this.isReloading) return false;
    this.isReloading = true;
    return true;
  }

  finishReload(): void {
    this.ammo = this.magazineSize;
    this.isReloading = false;
  }

  /** Cancel an in-progress reload without refilling (tactical cancel). */
  cancelReload(): boolean {
    if (!this.isReloading) return false;
    this.isReloading = false;
    return true;
  }

  isEmpty(): boolean {
    return this.ammo <= 0;
  }
}