/**
 * Shared drawing kit for the creature, boss, gun and particle painters (barrel module).
 * Style bible: warm-dark ink outlines, cel shading (one purple-shifted shadow tone and
 * one warm highlight tone), light from the upper left, bezier-driven organic shapes.
 * Everything is deterministic and framework free.
 *
 * - kitCore: math, seeded PRNG, colour, paths, cel shading
 * - kitFace: eyes, brows, beaks, tongues, blush
 * - kitBody: wings, tails, feet, effects, flight/hit animation helpers
 */
export * from './kitCore';
export * from './kitFace';
export * from './kitBody';
