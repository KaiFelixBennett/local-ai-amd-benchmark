/** Clamps a value into the 0..1 gain range. */
export const clamp01 = (value: number): number =>
  Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : 0;

/**
 * Effective gain of one channel: master × channel, both clamped. Pure so the
 * mixing rules are testable without a Web Audio context.
 */
export function channelGain(master: number, channel: number): number {
  return clamp01(master) * clamp01(channel);
}