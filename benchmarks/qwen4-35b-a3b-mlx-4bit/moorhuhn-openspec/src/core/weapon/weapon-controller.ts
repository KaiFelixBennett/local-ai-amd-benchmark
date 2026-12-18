export type WeaponState = 'ready' | 'empty' | 'reloading';
export type FireResult = 'fired' | 'empty' | 'reloading';

export interface WeaponControllerOptions {
  magazineSize?: number;
  reloadDurationMs?: number;
  /** Delay between magazine empty and automatic reload start. */
  autoReloadDelayMs?: number;
  /** When false the empty magazine waits for a manual reload (Precision). */
  autoReload?: boolean;
}

export type StateListener = (state: WeaponState, shotsRemaining: number) => void;

/**
 * Pure weapon state machine: magazine, fire, manual/auto/cancelable reload.
 * Time advances through `update(dtMs)`; no Phaser dependency.
 */
export class WeaponController {
  readonly magazineSize: number;
  readonly reloadDurationMs: number;
  readonly autoReloadDelayMs: number;
  readonly autoReload: boolean;

  private shots: number;
  private currentState: WeaponState = 'ready';
  private reloadRemainingMs = 0;
  private autoReloadRemainingMs = 0;
  private listeners: StateListener[] = [];

  constructor(options: WeaponControllerOptions = {}) {
    this.magazineSize = options.magazineSize ?? 6;
    this.reloadDurationMs = options.reloadDurationMs ?? 900;
    this.autoReloadDelayMs = options.autoReloadDelayMs ?? 250;
    this.autoReload = options.autoReload ?? true;
    this.shots = this.magazineSize;
  }

  get state(): WeaponState {
    return this.currentState;
  }

  get shotsRemaining(): number {
    return this.shots;
  }

  onStateChange(listener: StateListener): () => void {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter((l) => l !== listener);
    };
  }

  /** Attempt to fire. Returns why the shot was accepted or rejected. */
  fire(): FireResult {
    if (this.currentState === 'reloading') return 'reloading';
    if (this.shots <= 0) {
      // Empty: auto-reload is pending; the click only triggers feedback.
      return 'empty';
    }
    this.shots -= 1;
    if (this.shots === 0) {
      this.autoReloadRemainingMs = this.autoReload ? this.autoReloadDelayMs : Number.POSITIVE_INFINITY;
      this.setState('empty');
    }
    return 'fired';
  }

  /** Manual (tactical) reload. Allowed from ready or empty, not while reloading. */
  startReload(): boolean {
    if (this.currentState === 'reloading') return false;
    this.beginReload();
    return true;
  }

  cancelReload(): boolean {
    if (this.currentState !== 'reloading') return false;
    this.reloadRemainingMs = 0;
    this.setState('empty');
    return true;
  }

  /** Advance timers; completes reloads and starts auto-reload after its delay. */
  update(dtMs: number): void {
    if (this.currentState === 'reloading') {
      this.reloadRemainingMs -= dtMs;
      if (this.reloadRemainingMs <= 0) {
        this.shots = this.magazineSize;
        this.reloadRemainingMs = 0;
        this.setState('ready');
      }
      return;
    }
    if (this.currentState === 'empty' && this.autoReload) {
      this.autoReloadRemainingMs -= dtMs;
      if (this.autoReloadRemainingMs <= 0) {
        this.beginReload();
      }
    }
  }

  private beginReload(): void {
    this.autoReloadRemainingMs = 0;
    this.reloadRemainingMs = this.reloadDurationMs;
    this.setState('reloading');
  }

  private setState(next: WeaponState): void {
    if (this.currentState === next) return;
    this.currentState = next;
    for (const listener of this.listeners) listener(this.state, this.shots);
  }
}