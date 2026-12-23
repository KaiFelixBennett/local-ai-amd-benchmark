/**
 * Pure ammo/reload rules — no Phaser, no DOM.
 */
import type { ModeConfig } from './config';
import { AMMO } from './config';

export interface AmmoState {
  mag: number;
  size: number;
  /** total reserve after magazine; null = unlimited */
  reserve: number | null;
  reloading: boolean;
}

/**
 * Create an ammo state from a mode config.
 * precision modes have a total cap; classic/others are unlimited.
 */
export function createAmmo(mode: ModeConfig): AmmoState {
  const size = mode.ammoMag;
  const reserve = mode.ammoTotal !== null && mode.ammoTotal !== undefined ? mode.ammoTotal - size : null;
  return { mag: size, size, reserve, reloading: false };
}

/** Seconds/ms the reload takes for this mode (precision is slower). */
export function reloadDurationMs(mode: ModeConfig): number {
  return mode.precisionFocused ? AMMO.reloadPrecisionMs : AMMO.reloadMs;
}

/** Can the player shoot right now? */
export function canShoot(state: AmmoState): boolean {
  return !state.reloading && state.mag > 0;
}

/** Apply a shot: returns the new state; never goes negative. */
export function shoot(state: AmmoState): AmmoState {
  if (!canShoot(state)) return state;
  return { ...state, mag: state.mag - 1 };
}

/** Apply a reload completion: mag refills from reserve. */
export function finishReload(state: AmmoState): AmmoState {
  const refill = state.reserve === null ? state.size : Math.min(state.size, state.mag + (state.reserve ?? 0));
  const reserveAfter = state.reserve === null ? null : Math.max(0, state.reserve - refill);
  return { ...state, mag: refill, reserve: reserveAfter, reloading: false };
}

/** Can we even start a reload? (mag empty OR explicit manual request) */
export function canReload(state: AmmoState, explicit: boolean): boolean {
  if (state.reloading) return false;
  if (state.mag >= state.size) return false;
  if (state.reserve !== null && state.reserve <= 0 && state.mag >= state.size) return false;
  return explicit || state.mag === 0 || (state.reserve !== null && state.reserve > 0);
}
