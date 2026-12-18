export interface Point {
  readonly x: number;
  readonly y: number;
}

/** Clamp a pointer position into the canvas rectangle. */
export function clampPointer(x: number, y: number, width: number, height: number): Point {
  return {
    x: Math.min(Math.max(x, 0), width),
    y: Math.min(Math.max(y, 0), height),
  };
}

/**
 * Exponentially smooth a position toward a target.
 * Jumps larger than `snapDistance` teleport instantly (no laggy catch-up).
 */
export function smoothFollow(current: Point, target: Point, factor: number, snapDistance: number): Point {
  const dx = target.x - current.x;
  const dy = target.y - current.y;
  if (dx * dx + dy * dy > snapDistance * snapDistance) {
    return { x: target.x, y: target.y };
  }
  return { x: current.x + dx * factor, y: current.y + dy * factor };
}