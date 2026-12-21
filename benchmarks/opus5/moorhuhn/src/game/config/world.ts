/** Logical resolution and world dimensions. */
export const VIEW_W = 1920;
export const VIEW_H = 1080;
/** The hunting ground is a panorama wider than the screen; the camera pans. */
export const WORLD_W = 2880;

export type LayerId = 'sky' | 'far' | 'mid' | 'near' | 'front';

export const LAYER_IDS: readonly LayerId[] = ['sky', 'far', 'mid', 'near', 'front'];

/** Parallax scroll factors. near = 1 is the gameplay plane. */
export const LAYER_SCROLL: Record<LayerId, number> = {
  sky: 0.05,
  far: 0.25,
  mid: 0.55,
  near: 1,
  front: 1.3,
};

/** Width in pixels (at quality 1) a layer texture needs to cover the full pan range. */
export function layerWidth(layer: LayerId): number {
  return Math.ceil(VIEW_W + (WORLD_W - VIEW_W) * LAYER_SCROLL[layer]);
}

/** Render depth bands (Phaser display depth). */
export const DEPTH = {
  sky: 0,
  skyDecor: 5,
  far: 10,
  farDecor: 12,
  targetsFar: 15,
  mid: 20,
  midObjects: 22,
  midDecor: 24,
  targetsMid: 28,
  near: 30,
  nearObjects: 34,
  nearDecor: 36,
  targetsNear: 40,
  boss: 42,
  effects: 50,
  front: 60,
  weather: 70,
  popups: 80,
  gun: 90,
  flash: 95,
  crosshair: 100,
  debug: 200,
} as const;

/** Vertical band where flying targets live. */
export const FLIGHT_BAND = { top: 90, bottom: 760 } as const;
