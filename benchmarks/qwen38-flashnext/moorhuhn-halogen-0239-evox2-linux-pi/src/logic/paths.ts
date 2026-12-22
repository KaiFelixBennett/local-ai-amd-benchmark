import type { PathPoint, PathSpec } from '../logic/types';

/**
 * Pure flight-path evaluation. Given a PathSpec (pre-computed deterministic
 * parameters) and normalized time t (0..1), returns a normalized point.
 * The runtime maps normalized coordinates into the playfield.
 *
 * Parameter conventions per kind (all deterministic, from the seeded RNG):
 *  line:      [bow]           – slight upward/downward bow amount
 *  bezier:    [c1x,c1y,c2x,c2y]
 *  sine:      [amp,freq,phase]
 *  spiral:    [turns,radius]
 *  dive:      [diveStart, diveDepth]
 *  zigzag:    [segments, amp]
 *  hoverstop: [stopAt, stopDur]
 *  formation: handled via slot offsets; base path is 'line'
 *  depth:     [ease]          – speed easing for background/foreground moves
 *  climb:     [curl]
 */
export function pathPoint(spec: PathSpec, t: number): PathPoint {
  const p = Math.max(0, Math.min(1, t));
  const [p0 = 0, p1 = 0, p2 = 0, p3 = 0] = spec.params;
  const fx = (u: number) => {
    const ease = spec.kind === 'depth' ? 1 - Math.pow(1 - u, 1 + p0) : u;
    return {
      x: spec.from.x + (spec.to.x - spec.from.x) * ease,
      y: spec.from.y + (spec.to.y - spec.from.y) * ease,
    };
  };

  switch (spec.kind) {
    case 'line': {
      const base = {
        x: lerp(spec.from.x, spec.to.x, p),
        y: lerp(spec.from.y, spec.to.y, p) - Math.sin(p * Math.PI) * p0,
      };
      return { ...base, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'bezier': {
      const c1 = { x: p0, y: p1 };
      const c2 = { x: p2, y: p3 };
      const mt = 1 - p;
      const x =
        mt * mt * mt * spec.from.x +
        3 * mt * mt * p * c1.x +
        3 * mt * p * p * c2.x +
        p * p * p * spec.to.x;
      const y =
        mt * mt * mt * spec.from.y +
        3 * mt * mt * p * c1.y +
        3 * mt * p * p * c2.y +
        p * p * p * spec.to.y;
      return { x, y, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'sine': {
      const base = {
        x: lerp(spec.from.x, spec.to.x, p),
        y: lerp(spec.from.y, spec.to.y, p) + Math.sin(p * Math.PI * 2 * p1 + p2) * p0,
      };
      return { ...base, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'spiral': {
      const turns = p0;
      const radius = p1;
      const ang = p * Math.PI * 2 * turns;
      const cx = lerp(spec.from.x, spec.to.x, p);
      const cy = lerp(spec.from.y, spec.to.y, p) - Math.sin(ang) * radius * (0.3 + p * 0.7);
      return { x: cx, y: cy, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'dive': {
      const diveStart = p0;
      const depth = p1;
      let y = lerp(spec.from.y, spec.to.y, p);
      if (p > diveStart) {
        const d = (p - diveStart) / Math.max(0.001, 1 - diveStart);
        y += depth * d * d;
      }
      return { x: lerp(spec.from.x, spec.to.x, p), y, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'zigzag': {
      const segments = Math.max(1, Math.round(p0));
      const amp = p1;
      const phase = (p * segments) % 1;
      const tri = phase < 0.5 ? phase * 2 : (1 - phase) * 2;
      const base = {
        x: lerp(spec.from.x, spec.to.x, p),
        y: lerp(spec.from.y, spec.to.y, p) + (tri - 0.5) * 2 * amp,
      };
      return { ...base, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'hoverstop': {
      const stopAt = p0;
      const stopDur = p1;
      let u = p;
      if (p > stopAt && p < stopAt + stopDur) u = stopAt;
      else if (p >= stopAt + stopDur)
        u = stopAt + (p - stopAt - stopDur) * (1 / Math.max(0.001, 1 - stopDur));
      const base = fx(Math.min(1, u));
      return { ...base, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'depth': {
      const base = fx(p);
      return { ...base, z: lerp(spec.from.z, spec.to.z, easeInOut(p)) };
    }
    case 'climb': {
      const base = {
        x: lerp(spec.from.x, spec.to.x, p) + Math.sin(p * Math.PI * 2) * p0 * 0.3,
        y: lerp(spec.from.y, spec.to.y, p),
      };
      return { ...base, z: lerp(spec.from.z, spec.to.z, p) };
    }
    case 'formation': {
      const base = {
        x: lerp(spec.from.x, spec.to.x, p),
        y: lerp(spec.from.y, spec.to.y, p),
      };
      return { ...base, z: lerp(spec.from.z, spec.to.z, p) };
    }
  }
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}
function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}
