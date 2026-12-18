import type { Bird, BirdHitInfo } from '../entities/bird';
import type { PropEntity } from '../entities/propEntity';
import { precisionFromDistance } from '../systems/scoring';

export interface BirdShotHit {
  kind: 'bird';
  bird: Bird;
  info: BirdHitInfo;
}

export interface PropShotHit {
  kind: 'prop';
  prop: PropEntity;
}

export type ShotHit = BirdShotHit | PropShotHit | null;

/**
 * Pure hit resolution for one shot at world point (x, y).
 *
 * Birds are tested first (they always render in front of props) with
 * nearest-first ordering so overlapping targets resolve to the one the
 * player sees on top. Hitboxes are ellipses scaled by the bird's effective
 * on-screen scale; the inner perfect ellipse marks bullseye hits.
 */
export function resolveShot(
  x: number,
  y: number,
  birds: readonly Bird[],
  props: readonly PropEntity[],
): ShotHit {
  // Nearest birds first (higher depth = closer to the camera).
  const candidates = birds
    .filter((b) => b.state === 'flying' || b.state === 'fleeing')
    .sort((a, b) => b.depth - a.depth);

  for (const bird of candidates) {
    const s = bird.effScale;
    const dx = x - bird.x;
    const dy = y - bird.y;
    const rx = bird.def.hitbox.rx * s;
    const ry = bird.def.hitbox.ry * s;
    const normDist = Math.hypot(dx / rx, dy / ry);
    if (normDist > 1) continue;

    const prx = bird.def.hitbox.perfectRx * s;
    const pry = bird.def.hitbox.perfectRy * s;
    const perfect = Math.hypot(dx / prx, dy / pry) <= 1;
    return {
      kind: 'bird',
      bird,
      info: { precision: precisionFromDistance(normDist), perfect },
    };
  }

  for (const prop of props) {
    if (!prop.revealed) continue;
    const s = prop.sprite.scale;
    const dx = x - prop.x;
    const dy = y - prop.y;
    const rx = prop.def.hitbox.rx * s;
    const ry = prop.def.hitbox.ry * s;
    if (Math.hypot(dx / rx, dy / ry) > 1) continue;
    return { kind: 'prop', prop };
  }

  return null;
}

/**
 * Debug helper: true when (x, y) is inside any hittable entity's hitbox.
 * Used by the debug overlay's hitbox view; not part of normal gameplay.
 */
export function isInsideAnyHitbox(x: number, y: number, birds: readonly Bird[]): boolean {
  return resolveShot(x, y, birds, []) !== null;
}