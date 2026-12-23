/**
 * Munitions- und Nachladelogik als reine Zustandsmaschine.
 * Zustände: ready (schussbereit), empty (Magazin leer), reloading (lädt nach).
 */
export type WeaponState = 'ready' | 'empty' | 'reloading';

export type WeaponOptions = {
  magazine: number;
  reloadSec: number;
  autoReload: boolean;
  /** Gesamtmunition (Precision) oder null für unbegrenzte Reserven. */
  totalAmmo: number | null;
};

export type WeaponEvent = 'reloaded' | 'outOfAmmo' | null;

export class Weapon {
  readonly magazine: number;
  readonly reloadDurationMs: number;
  readonly autoReload: boolean;
  private readonly initialTotal: number | null;
  ammo: number;
  /** Verbleibende Reserven außerhalb des Magazins. */
  reserve: number | null;
  reloading = false;
  private reloadElapsedMs = 0;
  private shotsFired = 0;

  constructor(opts: WeaponOptions) {
    this.magazine = opts.magazine;
    this.reloadDurationMs = opts.reloadSec * 1000;
    this.autoReload = opts.autoReload;
    this.initialTotal = opts.totalAmmo;
    this.ammo = opts.magazine;
    this.reserve = opts.totalAmmo === null ? null : Math.max(0, opts.totalAmmo - opts.magazine);
  }

  get state(): WeaponState {
    if (this.reloading) return 'reloading';
    return this.ammo > 0 ? 'ready' : 'empty';
  }

  get isReloadable(): boolean {
    if (this.reloading) return false;
    if (this.ammo >= this.magazine) return false;
    return this.reserve === null || this.reserve > 0;
  }

  get reloadProgress(): number {
    if (!this.reloading) return 0;
    return Math.min(1, this.reloadElapsedMs / this.reloadDurationMs);
  }

  get shots(): number {
    return this.shotsFired;
  }

  /** Reservemunition inklusive der Schüsse im Magazin (null = unbegrenzt). */
  get totalRemaining(): number | null {
    if (this.reserve === null) return null;
    return this.reserve + this.ammo;
  }

  canShoot(): boolean {
    return this.state === 'ready';
  }

  /** Gibt einen Schuss ab. Gibt false zurück, wenn nicht geschossen werden konnte. */
  shoot(): boolean {
    if (this.state !== 'ready') return false;
    this.ammo--;
    this.shotsFired++;
    return true;
  }

  /** Startet das Nachladen. Gibt false zurück, wenn nicht möglich. */
  startReload(): boolean {
    if (!this.isReloadable) return false;
    this.reloading = true;
    this.reloadElapsedMs = 0;
    return true;
  }

  /** Bricht ein laufendes Nachladen ab (taktischer Cancel-Reload). */
  cancelReload(): boolean {
    if (!this.reloading) return false;
    this.reloading = false;
    this.reloadElapsedMs = 0;
    return true;
  }

  /**
   * Aktualisiert den Nachladevorgang. Gibt 'reloaded' zurück, wenn das
   * Nachladen abgeschlossen wurde, oder 'outOfAmmo', wenn weder Munition
   * noch Reserven vorhanden sind.
   */
  update(dtMs: number): WeaponEvent {
    if (!this.reloading) return null;
    this.reloadElapsedMs += dtMs;
    if (this.reloadElapsedMs < this.reloadDurationMs) return null;
    this.reloading = false;
    this.reloadElapsedMs = 0;
    this.fillMagazine();
    return this.ammo === 0 ? 'outOfAmmo' : 'reloaded';
  }

  /** Wird nach einem Schuss aufgerurt; löst Auto-Reload aus, wenn nötig. */
  afterShot(): boolean {
    if (this.ammo === 0 && this.autoReload) {
      return this.startReload();
    }
    return false;
  }

  /** Setzt die Waffe für eine neue Runde zurück. */
  reset(): void {
    this.ammo = this.magazine;
    this.reloading = false;
    this.reloadElapsedMs = 0;
    this.shotsFired = 0;
    this.reserve =
      this.initialTotal === null ? null : Math.max(0, this.initialTotal - this.magazine);
  }

  private fillMagazine(): void {
    const need = this.magazine - this.ammo;
    if (this.reserve === null) {
      this.ammo = this.magazine;
      return;
    }
    const take = Math.min(need, this.reserve);
    this.ammo += take;
    this.reserve -= take;
  }
}
