/**
 * Reines Waffen-/Munitionssystem (zustandsgesteuert, zeitbasiert, testbar).
 * Zustände: ready | empty | reloading. Nachladen taktisch abbruchbar.
 */

export type WeaponState = 'ready' | 'empty' | 'reloading';
export type FireResult = 'fired' | 'dry' | 'busy';

export interface WeaponConfig {
  magSize: number;
  reloadMs: number;
  autoReload: boolean;
  /** unendlich für die meisten Modi, sonst endlicher Vorrat */
  reserveAmmo: number;
}

export class WeaponSystem {
  readonly magSize: number;
  ammo: number;
  reserve: number;
  state: WeaponState;
  private reloadStartedAt = 0;
  private reloadElapsed = 0; // bleibt bei Abbruch erhalten
  private dryCooldownUntil = 0;

  constructor(cfg: WeaponConfig) {
    this.magSize = Math.max(1, cfg.magSize);
    this.ammo = this.magSize;
    this.reserve = cfg.reserveAmmo;
    this.state = 'ready';
    this.cfg = cfg;
  }
  private cfg: WeaponConfig;

  get magazine(): number {
    return this.ammo;
  }

  get reloadProgress(): number {
    if (this.state !== 'reloading') return 0;
    return Math.min(1, (this.reloadElapsedNow ?? 0) / this.cfg.reloadMs);
  }
  private reloadElapsedNow = 0;

  /** Feuern; 'busy' während des Nachladens, 'dry' bei leerem Magazin. */
  tryFire(now: number): FireResult {
    this.update(now);
    if (this.state === 'reloading') return 'busy';
    if (this.ammo <= 0) {
      if (now < this.dryCooldownUntil) return 'dry';
      this.dryCooldownUntil = now + 220;
      if (this.cfg.autoReload && this.reserve > 0) this.startReload(now);
      return 'dry';
    }
    this.ammo--;
    if (this.ammo === 0 && this.cfg.autoReload && this.reserve > 0) {
      // automatisch nachladen, aber Schuss zählt noch
      this.startReloadAfterShot(now);
    }
    return 'fired';
  }

  private startReloadAfterShot(now: number): void {
    // kleine Verzögerung, damit der Schuss visuell durchkommt
    this.state = 'reloading';
    this.reloadStartedAt = now + 140;
    this.reloadElapsed = 0;
    this.reloadElapsedNow = 0;
  }

  /** Taktisches Nachladen (R / Rechtsklick), nur wenn Magazin teilerweise leer. */
  startReload(now: number): boolean {
    if (this.state !== 'ready') return false;
    if (this.ammo >= this.magSize) return false;
    if (this.reserve <= 0) return false;
    this.state = 'reloading';
    this.reloadStartedAt = now;
    this.reloadElapsedNow = 0;
    return true;
  }

  /** Nachladen abbrechen – bereits investierte Zeit bleibt erhalten. */
  cancelReload(now: number): boolean {
    if (this.state !== 'reloading') return false;
    this.reloadElapsed = Math.max(0, now - this.reloadStartedAt);
    this.state = this.ammo > 0 ? 'ready' : 'empty';
    return true;
  }

  /** Zeit voranschreiten lassen; ladet automatisch fertig. */
  update(now: number): void {
    if (this.state !== 'reloading') return;
    const elapsed = this.reloadElapsed + Math.max(0, now - this.reloadStartedAt);
    this.reloadElapsedNow = elapsed;
    if (elapsed >= this.cfg.reloadMs) {
      const need = this.magSize - this.ammo;
      const take = Math.min(need, this.reserve);
      this.ammo += take;
      this.reserve = Number.isFinite(this.reserve) ? this.reserve - take : Infinity;
      this.state = 'ready';
      this.reloadElapsed = 0;
      this.reloadElapsedNow = 0;
    }
  }

  /** Nachladen erzwingen (auch volles Magazin? nein) – für Precision ohne Auto. */
  canReload(now: number): boolean {
    return this.state === 'ready' && this.ammo < this.magSize && this.reserve > 0 && now >= 0;
  }

  get isEmpty(): boolean {
    return this.ammo === 0 && this.state !== 'reloading';
  }
}
