export interface AmmoRules {
  magazineSize: number;
  reloadMs: number;
  autoReload: boolean;
  initialReserve: number | null;
}

export interface AmmoState {
  magazine: number;
  magazineSize: number;
  reserve: number | null;
  reloading: boolean;
  reloadRemainingMs: number;
  reloadMs: number;
  autoReload: boolean;
  totalShots: number;
}

export interface AmmoShootOutcome {
  fired: boolean;
  state: AmmoState;
  cancelledReload: boolean;
  autoReloadStarted: boolean;
  emptyClick: boolean;
}

export interface AmmoTickOutcome {
  state: AmmoState;
  reloadCompleted: boolean;
}

export function createAmmoState(rules: AmmoRules): AmmoState {
  return {
    magazine: rules.magazineSize,
    magazineSize: rules.magazineSize,
    reserve: rules.initialReserve,
    reloading: false,
    reloadRemainingMs: 0,
    reloadMs: rules.reloadMs,
    autoReload: rules.autoReload,
    totalShots: 0,
  };
}

export function hasReserve(state: AmmoState): boolean {
  return state.reserve === null || state.reserve > 0;
}

export function canReload(state: AmmoState): boolean {
  return !state.reloading && state.magazine < state.magazineSize && hasReserve(state);
}

export function isEmpty(state: AmmoState): boolean {
  return state.magazine <= 0 && !state.reloading;
}

export function isReadyToFire(state: AmmoState): boolean {
  return state.magazine > 0;
}

export function reloadFraction(state: AmmoState): number {
  if (!state.reloading || state.reloadMs <= 0) return 0;
  return Math.max(0, Math.min(1, 1 - state.reloadRemainingMs / state.reloadMs));
}

/** Startet ein manuelles Nachladen. Rückgabe enthält `started`. */
export function startReload(state: AmmoState): { state: AmmoState; started: boolean } {
  if (!canReload(state)) return { state, started: false };
  return {
    state: { ...state, reloading: true, reloadRemainingMs: state.reloadMs },
    started: true,
  };
}

/**
 * Abzug: Ein Schuss wird abgegeben, solange Munition im Magazin ist.
 * Ein laufendes Nachladen wird dabei abgebrochen, sofern noch Munition vorhanden ist.
 * Bei leerem Magazin und aktiviertem Auto-Reload startet das Nachladen sofort.
 */
export function tryShoot(state: AmmoState): AmmoShootOutcome {
  if (state.magazine <= 0) {
    return { fired: false, state, cancelledReload: false, autoReloadStarted: false, emptyClick: true };
  }
  const cancelledReload = state.reloading;
  const magazine = state.magazine - 1;
  let next: AmmoState = {
    ...state,
    magazine,
    reloading: false,
    reloadRemainingMs: 0,
    totalShots: state.totalShots + 1,
  };
  let autoReloadStarted = false;
  if (magazine === 0 && state.autoReload && hasReserve(next) && next.magazineSize > 0) {
    next = { ...next, reloading: true, reloadRemainingMs: state.reloadMs };
    autoReloadStarted = true;
  }
  return { fired: true, state: next, cancelledReload, autoReloadStarted, emptyClick: false };
}

/** Schließt das Nachladen ab, sobald der Timer abgelaufen ist. */
export function tickAmmo(state: AmmoState, deltaMs: number): AmmoTickOutcome {
  if (!state.reloading) return { state, reloadCompleted: false };
  const remaining = state.reloadRemainingMs - Math.max(0, deltaMs);
  if (remaining > 0) {
    return { state: { ...state, reloadRemainingMs: remaining }, reloadCompleted: false };
  }
  const needed = Math.max(0, state.magazineSize - state.magazine);
  let magazine = state.magazine;
  let reserve = state.reserve;
  if (reserve === null) {
    magazine = state.magazineSize;
  } else {
    const loaded = Math.min(needed, reserve);
    magazine += loaded;
    reserve -= loaded;
  }
  return {
    state: {
      ...state,
      magazine,
      reserve,
      reloading: false,
      reloadRemainingMs: 0,
    },
    reloadCompleted: true,
  };
}

export function canAutoReload(state: AmmoState): boolean {
  return state.autoReload && isEmpty(state) && hasReserve(state) && state.magazine < state.magazineSize;
}

/** Hilfsfunktion für genaue Munitionsanzeige in der HUD. */
export function ammoStatusTextKey(state: AmmoState): string {
  if (state.reloading) return 'hud.reloading';
  if (state.magazine <= 0) return 'hud.empty';
  return 'hud.ammo';
}
