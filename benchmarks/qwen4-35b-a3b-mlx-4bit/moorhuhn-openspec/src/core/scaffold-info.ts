export const GAME_TITLE = 'Moorland Mayhem – Featherstorm';
export const GAME_VERSION = '0.1.0';

/** Logical game resolution (16:9, desktop-first). */
export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

export function scaffoldInfo(): string {
  return `${GAME_TITLE} v${GAME_VERSION}`;
}