/**
 * Particle density scaling helpers shared by every emitter consumer.
 * Density 0 suppresses emission entirely; positive bases never round below 1
 * so a visible burst stays visible at low densities.
 */
export function particleCount(base: number, density: number): number {
  if (density <= 0) return 0;
  return Math.max(1, Math.round(base * density));
}

/**
 * Emission interval for continuous emitters: lower density means a longer
 * interval. Returns 0 when emission is suppressed; callers skip the emitter.
 */
export function particleFrequency(baseMs: number, density: number): number {
  if (density <= 0) return 0;
  return Math.round(baseMs / density);
}