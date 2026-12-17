/**
 * Weapon ammo state machine. Pure: the scene renders state, calls actions and
 * advances the reload timer. Supports Precision-mode rules (finite pool,
 * no auto reload) and interruptible reloads.
 */

export type AmmoState = "ready" | "empty" | "reloading";

export interface AmmoConfig {
  magazineSize: number;
  /** Seconds a full reload takes. */
  reloadSeconds: number;
  /** Seconds after which a reload can be cancelled with fire input. */
  cancelWindow: number;
  /** Auto reload when the magazine runs dry (disabled in Precision). */
  autoReload: boolean;
  /** Finite total ammo (Infinity = unlimited). */
  totalAmmo: number;
  /** DOM KeyboardEvent.code of the manual reload key. */
  reloadKey: string;
}

export const DEFAULT_AMMO: AmmoConfig = {
  magazineSize: 6,
  reloadSeconds: 1.1,
  cancelWindow: 0.45,
  autoReload: true,
  totalAmmo: Infinity,
  reloadKey: "KeyR",
};

export const PRECISION_AMMO: AmmoConfig = {
  magazineSize: 6,
  reloadSeconds: 1.4,
  cancelWindow: 0.45,
  autoReload: false,
  totalAmmo: 24,
  reloadKey: "KeyR",
};

export interface AmmoStateModel {
  state: AmmoState;
  rounds: number;
  /** Total remaining ammo (Infinity when unlimited). */
  reserve: number;
  /** Progress 0..1 while reloading. */
  reloadProgress: number;
  /** Time left in the cancel window. */
  cancelLeft: number;
}

export function createAmmo(cfg: AmmoConfig): AmmoStateModel {
  return {
    state: "ready",
    rounds: cfg.magazineSize,
    // The reserve holds everything OUTSIDE the magazine, so rounds+reserve
    // equals the finite pool exactly once.
    reserve:
      cfg.totalAmmo === Infinity ? Infinity : Math.max(0, cfg.totalAmmo - cfg.magazineSize),
    reloadProgress: 0,
    cancelLeft: 0,
  };
}

export interface FireResult {
  fired: boolean;
  reason: "ok" | "empty" | "reloading" | "out-of-ammo" | "cancelled-reload";
}

/** Pull the trigger. */
export function fire(
  model: AmmoStateModel,
  cfg: AmmoConfig,
): { model: AmmoStateModel; result: FireResult } {
  const next = { ...model };
  if (next.state === "reloading") {
    if (next.cancelLeft > 0) {
      // Tactical cancel: back to ready with whatever was loaded.
      next.state = "ready";
      next.reloadProgress = 0;
      next.cancelLeft = 0;
      return { model: next, result: { fired: false, reason: "cancelled-reload" } };
    }
    return { model: next, result: { fired: false, reason: "reloading" } };
  }
  if (next.rounds <= 0) {
    next.state = "empty";
    if (cfg.autoReload && next.reserve !== 0) {
      return startReload(next, cfg);
    }
    return { model: next, result: { fired: false, reason: "empty" } };
  }
  next.rounds -= 1;
  // Reserve only shrinks when rounds are loaded from it (tickAmmo/reload);
  // firing consumes the magazine, the pool stays intact until then.
  if (next.rounds <= 0) {
    next.state = "empty";
    if (cfg.autoReload && next.reserve !== 0) {
      // The last round WAS fired — the reload is just a follow-up.
      const reloaded = startReload(next, cfg);
      return { model: reloaded.model, result: { fired: true, reason: "ok" } };
    }
  }
  return { model: next, result: { fired: true, reason: "ok" } };
}

function startReload(
  model: AmmoStateModel,
  cfg: AmmoConfig,
): { model: AmmoStateModel; result: FireResult } {
  const want = Math.min(cfg.magazineSize - model.rounds, model.reserve);
  if (want <= 0) {
    return { model, result: { fired: false, reason: "out-of-ammo" } };
  }
  return {
    model: {
      ...model,
      state: "reloading",
      reloadProgress: 0,
      cancelLeft: cfg.cancelWindow,
    },
    result: { fired: false, reason: "ok" },
  };
}

/** Manual reload (R / right click). */
export function reload(
  model: AmmoStateModel,
  cfg: AmmoConfig,
): { model: AmmoStateModel; result: FireResult } {
  if (model.state === "reloading") {
    return { model, result: { fired: false, reason: "reloading" } };
  }
  if (model.rounds >= cfg.magazineSize || model.reserve === 0) {
    return { model, result: { fired: false, reason: "empty" } };
  }
  return startReload({ ...model, state: "reloading" }, cfg);
}

/** Advance the reload clock. Returns true when the reload just finished. */
export function tickAmmo(
  model: AmmoStateModel,
  dt: number,
  cfg: AmmoConfig,
): { model: AmmoStateModel; finished: boolean } {
  if (model.state !== "reloading") {
    return { model, finished: false };
  }
  const progress = model.reloadProgress + dt / cfg.reloadSeconds;
  const cancelLeft = Math.max(0, model.cancelLeft - dt);
  if (progress >= 1) {
    const loaded = Math.min(cfg.magazineSize, model.rounds + model.reserve);
    const reserve =
      model.reserve === Infinity ? Infinity : model.reserve - (loaded - model.rounds);
    return {
      model: {
        state: "ready",
        rounds: loaded,
        reserve,
        reloadProgress: 0,
        cancelLeft: 0,
      },
      finished: true,
    };
  }
  return {
    model: { ...model, reloadProgress: progress, cancelLeft },
    finished: false,
  };
}

/**
 * Precision mode: a dry weapon with no reserve ends the round instead of
 * auto-reloading. Returns true when the weapon is permanently out.
 */
export function isDry(model: AmmoStateModel): boolean {
  return model.state === "empty" && model.reserve === 0;
}