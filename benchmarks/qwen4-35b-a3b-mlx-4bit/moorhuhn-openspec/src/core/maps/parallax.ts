/** Pure parallax offset math, unit-testable without Phaser. */

/** Horizontal travel amplitude in px at factor 1 and a pointer at the edge. */
export const PARALLAX_AMPLITUDE_X = 36;
/** Vertical travel amplitude in px at factor 1 and a pointer at the edge. */
export const PARALLAX_AMPLITUDE_Y = 18;

/**
 * Layers move opposite the pointer, centered on screen. At the exact center
 * the offset is zero; at the screen edge a layer with factor 1 travels the
 * full amplitude. Nearer layers (larger factor) move more.
 */
export function parallaxOffset(
  pointerX: number,
  pointerY: number,
  width: number,
  height: number,
  factor: number,
): { x: number; y: number } {
  const nx = width > 0 ? (pointerX - width / 2) / (width / 2) : 0;
  const ny = height > 0 ? (pointerY - height / 2) / (height / 2) : 0;
  // `+ 0` normalizes -0 to +0 so exact-center pointers compare cleanly.
  return {
    x: -nx * PARALLAX_AMPLITUDE_X * factor + 0,
    y: -ny * PARALLAX_AMPLITUDE_Y * factor + 0,
  };
}