import type { TargetTypeId } from '../targets/definitions';

/** Bounded effects an environment chain can apply. */
export type EnvironmentEffect =
  | { kind: 'timeSlow'; factor: number; durationMs: number }
  | { kind: 'bonusTime'; seconds: number }
  | { kind: 'multiplier'; factor: number; durationMs: number }
  | { kind: 'hiddenSpawn'; targetId: TargetTypeId; count: number }
  | { kind: 'startle'; radius: number };

export const EFFECT_BOUNDS = {
  timeSlowMinFactor: 0.4,
  timeSlowMaxDurationMs: 5000,
  bonusTimeMaxSeconds: 10,
  multiplierMaxFactor: 4,
  multiplierMaxDurationMs: 10000,
  hiddenSpawnMaxCount: 6,
  startleMaxRadius: 400,
} as const;

/** Returns a human-readable bounds violation, or null when well-formed. */
export function effectBoundsError(effect: EnvironmentEffect): string | null {
  switch (effect.kind) {
    case 'timeSlow':
      if (effect.factor < EFFECT_BOUNDS.timeSlowMinFactor || effect.factor > 1) {
        return `timeSlow factor ${effect.factor} out of [${EFFECT_BOUNDS.timeSlowMinFactor}, 1]`;
      }
      if (effect.durationMs <= 0 || effect.durationMs > EFFECT_BOUNDS.timeSlowMaxDurationMs) {
        return `timeSlow duration ${effect.durationMs} out of (0, ${EFFECT_BOUNDS.timeSlowMaxDurationMs}]`;
      }
      return null;
    case 'bonusTime':
      if (effect.seconds <= 0 || effect.seconds > EFFECT_BOUNDS.bonusTimeMaxSeconds) {
        return `bonusTime ${effect.seconds} out of (0, ${EFFECT_BOUNDS.bonusTimeMaxSeconds}]`;
      }
      return null;
    case 'multiplier':
      if (effect.factor < 1 || effect.factor > EFFECT_BOUNDS.multiplierMaxFactor) {
        return `multiplier factor ${effect.factor} out of [1, ${EFFECT_BOUNDS.multiplierMaxFactor}]`;
      }
      if (effect.durationMs <= 0 || effect.durationMs > EFFECT_BOUNDS.multiplierMaxDurationMs) {
        return `multiplier duration ${effect.durationMs} out of (0, ${EFFECT_BOUNDS.multiplierMaxDurationMs}]`;
      }
      return null;
    case 'hiddenSpawn':
      if (!Number.isInteger(effect.count) || effect.count < 1 || effect.count > EFFECT_BOUNDS.hiddenSpawnMaxCount) {
        return `hiddenSpawn count ${effect.count} out of [1, ${EFFECT_BOUNDS.hiddenSpawnMaxCount}]`;
      }
      return null;
    case 'startle':
      if (effect.radius <= 0 || effect.radius > EFFECT_BOUNDS.startleMaxRadius) {
        return `startle radius ${effect.radius} out of (0, ${EFFECT_BOUNDS.startleMaxRadius}]`;
      }
      return null;
  }
}