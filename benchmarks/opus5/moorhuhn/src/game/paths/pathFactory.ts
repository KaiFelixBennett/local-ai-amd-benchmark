/**
 * Builds concrete PathSpecs for a target type from seeded random numbers.
 * Every call consumes randomness only from the provided Rng so spawns replay exactly.
 */
import type { Rng } from '../core/rng';
import type { MapId, PathKind } from '../types';
import { FLIGHT_BAND, VIEW_H, WORLD_W } from '../config/world';
import { groundYAt, MAPS } from '../config/maps';
import { blankPath, type PathSpec } from './trajectory';

export interface PathRequest {
  kind: PathKind;
  speed: number;
  depthMin: number;
  depthMax: number;
  map: MapId;
  /** Force entry from the bottom edge (reeds, balloons). */
  fromBottom?: boolean;
  /** Optional preferred start x (chain spawns). */
  originX?: number;
  originY?: number;
}

const MARGIN = 140;

function bandY(rng: Rng, top = 0, bottom = 0): number {
  return rng.range(FLIGHT_BAND.top + top, FLIGHT_BAND.bottom - bottom);
}

function horizontalEntry(rng: Rng, req: PathRequest, spec: PathSpec): number {
  const dir = rng.sign();
  const span = rng.range(0.55, 1) * (WORLD_W + MARGIN * 2);
  if (req.originX !== undefined) {
    spec.x0 = req.originX;
    spec.x1 = req.originX + dir * span;
  } else if (dir > 0) {
    spec.x0 = -MARGIN;
    spec.x1 = spec.x0 + span;
  } else {
    spec.x0 = WORLD_W + MARGIN;
    spec.x1 = spec.x0 - span;
  }
  // If the path ends inside the world, push the exit past the nearest edge.
  if (spec.x1 > -MARGIN && spec.x1 < WORLD_W + MARGIN) {
    spec.x1 = dir > 0 ? WORLD_W + MARGIN : -MARGIN;
  }
  spec.y0 = req.originY ?? bandY(rng);
  spec.y1 = bandY(rng);
  return dir;
}

function travel(spec: PathSpec, speed: number, lengthFactor = 1): void {
  const dx = spec.x1 - spec.x0;
  const dy = spec.y1 - spec.y0;
  spec.travelSec = Math.max(1.2, (Math.sqrt(dx * dx + dy * dy) * lengthFactor) / Math.max(40, speed));
}

export function buildPath(rng: Rng, req: PathRequest): PathSpec {
  const spec = blankPath(req.kind);
  spec.depth0 = rng.range(req.depthMin, req.depthMax);
  spec.depth1 = Math.min(req.depthMax, Math.max(req.depthMin, spec.depth0 + rng.range(-0.15, 0.15)));
  spec.phase = rng.range(0, Math.PI * 2);
  // Nearer targets appear to move faster; far targets slower.
  const depthSpeed = req.speed * (1.15 - spec.depth0 * 0.45);
  const ground = MAPS[req.map].groundProfile;

  switch (req.kind) {
    case 'linear': {
      horizontalEntry(rng, req, spec);
      spec.amp = rng.range(4, 18);
      spec.freq = rng.range(1, 3);
      travel(spec, depthSpeed);
      break;
    }
    case 'sine': {
      horizontalEntry(rng, req, spec);
      spec.y0 = spec.y1 = bandY(rng, 80, 80);
      spec.amp = rng.range(40, 110);
      spec.freq = rng.range(2, 5);
      travel(spec, depthSpeed, 1.15);
      break;
    }
    case 'bezier':
    case 'hover': {
      horizontalEntry(rng, req, spec);
      spec.c1x = spec.x0 + (spec.x1 - spec.x0) * rng.range(0.2, 0.4);
      spec.c2x = spec.x0 + (spec.x1 - spec.x0) * rng.range(0.6, 0.8);
      spec.c1y = bandY(rng, -40, 0);
      spec.c2y = bandY(rng, -40, 0);
      travel(spec, depthSpeed, 1.2);
      if (req.kind === 'hover') {
        const stops = rng.int(1, 2);
        for (let i = 0; i < stops; i++) {
          spec.stops.push({
            at: (i + 1) / (stops + 1) + rng.range(-0.08, 0.08),
            duration: rng.range(0.6, 1.3),
          });
        }
      }
      break;
    }
    case 'spiral': {
      horizontalEntry(rng, req, spec);
      spec.y0 = spec.y1 = bandY(rng, 120, 120);
      spec.amp = rng.range(60, 110);
      spec.freq = rng.range(3, 6);
      travel(spec, depthSpeed, 1.4);
      break;
    }
    case 'loop': {
      horizontalEntry(rng, req, spec);
      spec.y0 = spec.y1 = bandY(rng, 60, 180);
      spec.amp = rng.range(70, 110);
      spec.freq = rng.range(2, 4);
      travel(spec, depthSpeed, 1.5);
      break;
    }
    case 'dive': {
      const dir = rng.sign();
      spec.x0 = req.originX ?? rng.range(200, WORLD_W - 200);
      spec.y0 = -MARGIN;
      spec.x1 = spec.x0 + dir * rng.range(900, 1500);
      spec.y1 = -MARGIN;
      const lowY = rng.range(FLIGHT_BAND.bottom - 160, FLIGHT_BAND.bottom + 20);
      spec.c1x = spec.x0 + dir * rng.range(150, 300);
      spec.c1y = lowY + 180;
      spec.c2x = spec.x1 - dir * rng.range(250, 420);
      spec.c2y = lowY + 140;
      travel(spec, depthSpeed, 1.6);
      break;
    }
    case 'zigzag': {
      const dir = horizontalEntry(rng, req, spec);
      const segments = rng.int(5, 8);
      spec.points.push(spec.x0, spec.y0);
      let y = spec.y0;
      for (let i = 1; i < segments; i++) {
        const x = spec.x0 + ((spec.x1 - spec.x0) * i) / segments + rng.range(-60, 60) * dir;
        y = Math.min(FLIGHT_BAND.bottom, Math.max(FLIGHT_BAND.top, y + rng.range(-260, 260)));
        spec.points.push(x, y);
      }
      spec.points.push(spec.x1, spec.y1);
      travel(spec, depthSpeed, 1.25);
      break;
    }
    case 'depthSwing': {
      horizontalEntry(rng, req, spec);
      spec.y0 = bandY(rng, 60, 160);
      spec.y1 = bandY(rng, 60, 160);
      spec.amp = rng.range(30, 70);
      spec.freq = rng.range(1, 2);
      spec.depthAmp = rng.range(0.38, 0.5);
      travel(spec, req.speed, 1.1);
      break;
    }
    case 'wind': {
      horizontalEntry(rng, req, spec);
      spec.amp = rng.range(40, 90);
      spec.freq = rng.range(1.5, 3.5);
      travel(spec, depthSpeed);
      break;
    }
    case 'hop': {
      const dir = rng.sign();
      let x = req.originX ?? rng.range(300, WORLD_W - 300);
      const hops = rng.int(3, 4);
      spec.amp = rng.range(110, 170);
      spec.points.push(x, groundYAt(ground, x) - 20);
      for (let i = 0; i < hops; i++) {
        x += dir * rng.range(160, 260);
        spec.points.push(x, groundYAt(ground, x) - 20);
      }
      // Final take-off out of the world.
      spec.points.push(x + dir * 1600, -MARGIN);
      spec.depth0 = spec.depth1 = rng.range(req.depthMin, req.depthMax);
      spec.travelSec = hops * 0.9 + 2.6;
      break;
    }
    case 'blink': {
      const count = rng.int(4, 6);
      let x = req.originX ?? rng.range(300, WORLD_W - 300);
      for (let i = 0; i < count; i++) {
        spec.points.push(x, bandY(rng, 40, 60));
        x = Math.min(WORLD_W - 150, Math.max(150, x + rng.range(-520, 520)));
      }
      spec.travelSec = count * rng.range(1.25, 1.6);
      break;
    }
    case 'float': {
      if (req.fromBottom) {
        spec.x0 = req.originX ?? rng.range(200, WORLD_W - 200);
        spec.y0 = VIEW_H + 120;
        spec.x1 = spec.x0 + rng.range(-300, 300);
        spec.y1 = -200;
        spec.amp = rng.range(30, 70);
        spec.freq = rng.range(1, 2);
        travel(spec, req.speed);
      } else {
        horizontalEntry(rng, req, spec);
        spec.amp = rng.range(40, 80);
        spec.freq = rng.range(1, 2.5);
        travel(spec, depthSpeed, 1.1);
      }
      break;
    }
  }

  if (req.fromBottom && req.kind !== 'float' && req.kind !== 'hop') {
    // Burst out of the reeds / ground and continue along the path.
    const x = req.originX ?? rng.range(200, WORLD_W - 200);
    spec.kind = 'bezier';
    spec.x0 = x;
    spec.y0 = VIEW_H + 80;
    const dir = rng.sign();
    spec.x1 = dir > 0 ? WORLD_W + MARGIN : -MARGIN;
    spec.y1 = bandY(rng, 0, 200);
    spec.c1x = x + dir * rng.range(40, 160);
    spec.c1y = rng.range(250, 520);
    spec.c2x = x + dir * rng.range(500, 900);
    spec.c2y = bandY(rng);
    travel(spec, depthSpeed * 1.2, 1.2);
    spec.stops.length = 0;
  }
  return spec;
}
