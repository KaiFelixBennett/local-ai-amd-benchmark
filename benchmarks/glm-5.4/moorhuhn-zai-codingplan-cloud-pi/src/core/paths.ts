/**
 * Datengetriebene Flugbahnen. Jede Bahn ist eine parametrische Kurve über t in [0, 1],
 * die Position, Blickwinkel, Tiefenskala und Rollwinkel liefert. Rein mathematisch,
 * damit sie ohne Phaser getestet werden können.
 */
import type { Rng } from './rng';
import type { Edge, PathKind, Vec2 } from './types';
import { at } from './safe';

export type PathSample = {
  x: number;
  y: number;
  angle: number;
  depth: number;
  roll: number;
};

export type PathOptions = {
  width: number;
  height: number;
  speed: number;
  depth: number;
  depthEnd?: number;
  rng: Rng;
  formationOffset?: Vec2;
  fromEdge?: Edge;
  /** When true, prevents bottom (reed) entries. */
  noBottomEntry?: boolean;
  /** Fester Startpunkt (z. B. Vögel, die aus einem Objekt aufflattern). */
  startPoint?: Vec2;
};

export type FlightPath = {
  kind: PathKind;
  durationSec: number;
  sample(t: number): PathSample;
  startEdge: Edge;
  endEdge: Edge;
  lengthPx: number;
};

const OFF = 80;

function edgePoint(rng: Rng, edge: Edge, w: number, h: number): Vec2 {
  switch (edge) {
    case 'left':
      return { x: -OFF, y: rng.range(h * 0.08, h * 0.62) };
    case 'right':
      return { x: w + OFF, y: rng.range(h * 0.08, h * 0.62) };
    case 'top':
      return { x: rng.range(w * 0.1, w * 0.9), y: -OFF };
    case 'bottom':
      return { x: rng.range(w * 0.08, w * 0.92), y: h + 30 };
  }
}

function pickEntry(rng: Rng, noBottom: boolean): Edge {
  const r = rng.next();
  if (noBottom) return r < 0.4 ? 'left' : r < 0.8 ? 'right' : 'top';
  return r < 0.36 ? 'left' : r < 0.72 ? 'right' : r < 0.9 ? 'top' : 'bottom';
}

function pickExit(rng: Rng, from: Edge, w: number, h: number): { edge: Edge; p: Vec2 } {
  const horizontal = rng.chance(0.8);
  let edge: Edge;
  if (from === 'left' || from === 'right') {
    edge = horizontal ? (from === 'left' ? 'right' : 'left') : 'top';
  } else {
    edge = rng.chance(0.5) ? 'left' : 'right';
  }
  return { edge, p: exitPoint(rng, edge, w, h) };
}

function exitPoint(rng: Rng, edge: Edge, w: number, h: number): Vec2 {
  switch (edge) {
    case 'left':
      return { x: -OFF * 1.5, y: rng.range(h * 0.1, h * 0.6) };
    case 'right':
      return { x: w + OFF * 1.5, y: rng.range(h * 0.1, h * 0.6) };
    case 'top':
      return { x: rng.range(w * 0.15, w * 0.85), y: -OFF * 1.5 };
    case 'bottom':
      return { x: rng.range(w * 0.1, w * 0.9), y: h + 60 };
  }
}

function lengthOf(sample: (t: number) => PathSample, steps = 24): number {
  let len = 0;
  let prev = sample(0);
  for (let i = 1; i <= steps; i++) {
    const p = sample(i / steps);
    len += Math.hypot(p.x - prev.x, p.y - prev.y);
    prev = p;
  }
  return len;
}

function finish(
  kind: PathKind,
  sample: (t: number) => PathSample,
  speed: number,
  startEdge: Edge,
  endEdge: Edge,
): FlightPath {
  const lengthPx = lengthOf(sample);
  const durationSec = Math.max(0.6, lengthPx / Math.max(40, speed));
  return {
    kind,
    durationSec,
    lengthPx,
    startEdge,
    endEdge,
    sample: (t) => sample(Math.min(1, Math.max(0, t))),
  };
}

function tangentAngle(fn: (t: number) => Vec2, t: number): number {
  const e = 0.002;
  const a = fn(Math.max(0, t - e));
  const b = fn(Math.min(1, t + e));
  return Math.atan2(b.y - a.y, b.x - a.x);
}

function cubicBezier(p0: Vec2, p1: Vec2, p2: Vec2, p3: Vec2, t: number): Vec2 {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return {
    x: a * p0.x + b * p1.x + c * p2.x + d * p3.x,
    y: a * p0.y + b * p1.y + c * p2.y + d * p3.y,
  };
}

function applyDepth(
  fn: (t: number) => Vec2,
  depth: (t: number) => number,
  roll: (t: number) => number,
) {
  return (t: number): PathSample => {
    const p = fn(t);
    return { x: p.x, y: p.y, angle: tangentAngle(fn, t), depth: depth(t), roll: roll(t) };
  };
}

function applyFormation(
  base: (t: number) => PathSample,
  offset: Vec2 | undefined,
): (t: number) => PathSample {
  if (!offset) return base;
  return (t) => {
    const s = base(t);
    const c = Math.cos(s.angle);
    const sn = Math.sin(s.angle);
    // Offset im lokalen Raum des Vogels (x = zurück, y = seitlich).
    return {
      x: s.x + offset.x * c - offset.y * sn,
      y: s.y + offset.x * sn + offset.y * c,
      angle: s.angle,
      depth: s.depth,
      roll: s.roll,
    };
  };
}

export function createPath(kind: PathKind, o: PathOptions): FlightPath {
  const { width: w, height: h, rng } = o;
  const from = o.fromEdge ?? pickEntry(rng, o.noBottomEntry ?? false);
  const p0 = o.startPoint ?? edgePoint(rng, from, w, h);
  const { edge: endEdge, p: p3 } = pickExit(rng, from, w, h);
  const depthEnd = o.depthEnd ?? o.depth;

  const depthFn = (t: number): number => {
    if (Math.abs(depthEnd - o.depth) < 1e-6) return o.depth;
    const s = t * t * (3 - 2 * t);
    return o.depth + (depthEnd - o.depth) * s;
  };
  const noRoll = (): number => 0;

  switch (kind) {
    case 'linear': {
      const fn = (t: number): Vec2 => ({
        x: p0.x + (p3.x - p0.x) * t,
        y: p0.y + (p3.y - p0.y) * t,
      });
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, noRoll), o.formationOffset),
        o.speed,
        from,
        endEdge,
      );
    }
    case 'bezier': {
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const j1 = rng.range(-0.35, 0.35) * h;
      const j2 = rng.range(-0.35, 0.35) * h;
      const c1 = { x: p0.x + dx * 0.33 + nx * j1, y: p0.y + dy * 0.33 + ny * j1 };
      const c2 = { x: p0.x + dx * 0.66 + nx * j2, y: p0.y + dy * 0.66 + ny * j2 };
      const fn = (t: number): Vec2 => cubicBezier(p0, c1, c2, p3, t);
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, noRoll), o.formationOffset),
        o.speed,
        from,
        endEdge,
      );
    }
    case 'sine': {
      const amp = rng.range(50, 140);
      const cycles = rng.range(1.5, 3);
      const phase = rng.range(0, Math.PI * 2);
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const base = (t: number): Vec2 => ({ x: p0.x + dx * t, y: p0.y + dy * t });
      const fn = (t: number): Vec2 => {
        const off = Math.sin(phase + t * cycles * Math.PI * 2) * amp;
        return { x: base(t).x + nx * off, y: base(t).y + ny * off };
      };
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, noRoll), o.formationOffset),
        o.speed,
        from,
        endEdge,
      );
    }
    case 'spiral': {
      const r = rng.range(28, 60);
      const cycles = rng.range(2, 3.5);
      const dir = rng.chance(0.5) ? 1 : -1;
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      const fn = (t: number): Vec2 => {
        const a = dir * t * cycles * Math.PI * 2;
        return { x: p0.x + dx * t + Math.cos(a) * r, y: p0.y + dy * t + Math.sin(a) * r };
      };
      const roll = (t: number): number => dir * t * cycles * Math.PI * 2 * 0.35;
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, roll), o.formationOffset),
        o.speed,
        from,
        endEdge,
      );
    }
    case 'dive': {
      // Sturzflug von oben, dann Bogen nach oben/horizontal zum Austritt.
      const startTop = from === 'top' ? p0 : { x: p0.x, y: -OFF };
      const lowY = h * rng.range(0.62, 0.78);
      const c1 = { x: startTop.x + rng.range(-80, 80), y: lowY + 120 };
      const c2 = { x: p3.x + (p3.x < 0 ? 260 : -260), y: h * rng.range(0.2, 0.4) };
      const fn = (t: number): Vec2 => cubicBezier(startTop, c1, c2, p3, t);
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, noRoll), o.formationOffset),
        o.speed * 1.15,
        'top',
        endEdge,
      );
    }
    case 'zigzag': {
      const turns = rng.int(3, 5);
      const amp = rng.range(60, 170);
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const pts: Vec2[] = [p0];
      let side = rng.chance(0.5) ? 1 : -1;
      for (let i = 1; i <= turns; i++) {
        const t = i / (turns + 1);
        const a = amp * rng.range(0.6, 1.1) * side;
        pts.push({ x: p0.x + dx * t + nx * a, y: p0.y + dy * t + ny * a });
        side = -side;
      }
      pts.push(p3);
      const segs: number[] = [];
      let total = 0;
      for (let i = 1; i < pts.length; i++) {
        const a = at(pts, i - 1);
        const b = at(pts, i);
        const l = Math.hypot(b.x - a.x, b.y - a.y);
        segs.push(l);
        total += l;
      }
      const fn = (t: number): Vec2 => {
        let d = t * total;
        for (let i = 0; i < segs.length; i++) {
          const l = at(segs, i);
          if (d <= l || i === segs.length - 1) {
            const a = at(pts, i);
            const b = at(pts, i + 1);
            const u = l > 0 ? Math.min(1, d / l) : 0;
            return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
          }
          d -= l;
        }
        return p3;
      };
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, noRoll), o.formationOffset),
        o.speed * 1.1,
        from,
        endEdge,
      );
    }
    case 'hover': {
      const stops = rng.int(1, 2);
      const stopAt: [number, number][] = [];
      for (let i = 0; i < stops; i++) {
        const s = rng.range(0.2 + i * 0.3, 0.42 + i * 0.3);
        stopAt.push([s, s + rng.range(0.08, 0.14)]);
      }
      const progress = (t: number): number => {
        // Entfernt die Stop-Fenster aus dem Fortschritt (weich).
        let removed = 0;
        let u = t;
        for (const [a, b] of stopAt) {
          const soft = 0.03;
          if (t < a - soft) continue;
          if (t > b + soft) {
            removed += b - a;
            continue;
          }
          const k = Math.min(1, Math.max(0, (t - (a - soft)) / (b - a + 2 * soft)));
          removed += (b - a) * k * k * (3 - 2 * k);
        }
        u = (t - removed) / Math.max(0.2, 1 - stops * 0.1);
        return Math.min(1, Math.max(0, u));
      };
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      const fnRaw = (t: number): Vec2 => {
        const u = progress(t);
        return { x: p0.x + dx * u, y: p0.y + dy * u };
      };
      const bobPhase = rng.range(0, Math.PI * 2);
      const fn = (t: number): Vec2 => {
        const p = fnRaw(t);
        return { x: p.x, y: p.y + Math.sin(bobPhase + t * 9) * 10 };
      };
      const path = finish(
        kind,
        applyFormation(applyDepth(fn, depthFn, noRoll), o.formationOffset),
        o.speed * 0.9,
        from,
        endEdge,
      );
      // Bei Stops bleibt der Winkel zur Bewegungsrichtung stabil (kein Zittern).
      return {
        ...path,
        sample: (t) => {
          const s = path.sample(t);
          const a = tangentAngle(fnRaw, t);
          return { ...s, angle: a };
        },
      };
    }
    case 'depth': {
      const farFirst = rng.chance(0.5);
      const d0 = farFirst ? 0.55 : 1.3;
      const d1 = farFirst ? 1.3 : 0.55;
      const dx = p3.x - p0.x;
      const dy = p3.y - p0.y;
      // Weiter hinten = höher im Bild; die Bahn wandert entsprechend in der Höhe.
      const j1 = rng.range(-0.2, 0.2) * h;
      const j2 = rng.range(-0.2, 0.2) * h;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const c1 = { x: p0.x + dx * 0.4 + nx * j1, y: p0.y + dy * 0.4 + ny * j1 };
      const c2 = { x: p0.x + dx * 0.7 + nx * j2, y: p0.y + dy * 0.7 + ny * j2 };
      const base = (t: number): Vec2 => cubicBezier(p0, c1, c2, p3, t);
      const s0 = p0.y;
      const s3 = p3.y;
      const depthCurve = (t: number): number => {
        const u = t * t * (3 - 2 * t);
        return d0 + (d1 - d0) * u;
      };
      const fn = (t: number): Vec2 => {
        const b = base(t);
        const depthOffset = (1 - depthCurve(t)) * 260;
        const straight = { x: b.x, y: s0 + (s3 - s0) * t };
        return { x: b.x, y: straight.y * 0.6 + b.y * 0.4 - depthOffset };
      };
      return finish(
        kind,
        applyFormation(applyDepth(fn, depthCurve, noRoll), o.formationOffset),
        o.speed,
        from,
        endEdge,
      );
    }
    case 'formation': {
      const inner = rng.chance(0.5) ? 'sine' : 'linear';
      return createPath(inner, { ...o, formationOffset: o.formationOffset, fromEdge: from });
    }
  }
}

/** Erzeugt Offsets für eine V-Formation (Index 0 = Anführer). */
export function formationOffsets(count: number, spacing = 58): Vec2[] {
  const out: Vec2[] = [{ x: 0, y: 0 }];
  for (let i = 1; i < count; i++) {
    const rank = Math.ceil(i / 2);
    const side = i % 2 === 1 ? -1 : 1;
    out.push({ x: -rank * spacing, y: side * rank * spacing * 0.7 });
  }
  return out;
}

/** Fluchtantwort: Geschwindigkeit und Richtung weg vom Schusspunkt. */
export function fleeVelocity(from: Vec2, shot: Vec2, speed: number): Vec2 {
  let dx = from.x - shot.x;
  let dy = from.y - shot.y;
  let len = Math.hypot(dx, dy);
  if (len < 1) {
    dx = 1;
    dy = -0.5;
    len = Math.hypot(dx, dy);
  }
  return { x: (dx / len) * speed, y: (dy / len) * speed };
}
