import type { PathKind } from '../config/targetTypes';
import { Rng } from '../core/rng';
import { WORLD_W, WORLD_H } from '../art/backgrounds';

/**
 * Parametrische Flugbahnen: alle Bahnen laufen von A nach B mit u 0..1,
 * überlagert durch seitliche Modulation. Wind & Flucht-Boost werden addiert.
 */

export interface FlightInit {
  kind: PathKind;
  speed: number; // px/s
  rng: Rng;
  fromEdge?: 'left' | 'right' | 'top' | 'bottom';
}

export interface FlightState {
  x: number;
  y: number;
  scale: number;
  angle: number; // Neigung in Kurven
}

export class FlightPath {
  private ax = 0;
  private ay = 0;
  private bx = 0;
  private by = 0;
  private cx = 0;
  private cy = 0;
  private u = 0;
  private durSec = 1;
  private amp = 0;
  private freq = 1;
  private phase = 0;
  private spiralTurns = 2;
  private spiralR = 60;
  private depthStart = 1;
  private depthEnd = 1;
  private zigN = 0;
  private pausePhase = 0;
  private dir = 1; // 1 = nach rechts, -1 = nach links (für flipX)

  kind: PathKind;
  speedMul = 1;
  fleeBoost = 0; // zerfällt
  done = false;
  ageMs = 0;

  constructor(init: FlightInit) {
    this.kind = init.kind;
    const r = init.rng;
    const speed = Math.max(40, init.speed);

    const edge = init.fromEdge ?? r.pick(['left', 'left', 'right', 'right', 'top'] as const);
    const margin = 60;
    if (this.kind === 'depthSwoop') {
      const fromLeft = r.chance(0.5);
      this.ax = fromLeft ? -margin : WORLD_W + margin;
      this.ay = WORLD_H * r.range(0.15, 0.4);
      this.bx = fromLeft ? WORLD_W + margin : -margin;
      this.by = WORLD_H * r.range(0.55, 0.8);
      this.depthStart = r.range(0.5, 0.62);
      this.depthEnd = r.range(1.25, 1.45);
    } else if (this.kind === 'dive') {
      this.ax = r.range(WORLD_W * 0.15, WORLD_W * 0.85);
      this.ay = -margin;
      this.bx = this.ax + r.range(-260, 260);
      this.by = WORLD_H + margin;
    } else if (edge === 'top' || edge === 'bottom') {
      this.ax = r.range(WORLD_W * 0.1, WORLD_W * 0.9);
      this.ay = edge === 'top' ? -margin : WORLD_H + margin;
      this.bx = this.ax + r.range(-300, 300);
      this.by = edge === 'top' ? WORLD_H + margin : -margin;
    } else {
      this.ax = edge === 'left' ? -margin : WORLD_W + margin;
      this.ay = r.range(WORLD_H * 0.12, WORLD_H * 0.72);
      this.bx = edge === 'left' ? WORLD_W + margin : -margin;
      this.by = r.range(WORLD_H * 0.12, WORLD_H * 0.72);
    }

    const dist = Math.hypot(this.bx - this.ax, this.by - this.ay);
    this.durSec = Math.max(0.8, dist / speed);
    this.dir = this.bx >= this.ax ? 1 : -1;

    this.cx = (this.ax + this.bx) / 2 + r.range(-180, 180);
    this.cy = (this.ay + this.by) / 2 + r.range(-140, 140);
    this.amp = r.range(30, 110);
    this.freq = r.range(1.5, 3.2);
    this.phase = r.range(0, Math.PI * 2);
    this.spiralTurns = r.range(1.6, 2.6);
    this.spiralR = r.range(46, 86);
    this.zigN = r.int(3, 5);
    this.pausePhase = r.range(0, Math.PI * 2);
  }

  get facing(): number {
    return this.dir;
  }

  /** Fortschritt; Wind wird als zusätzlicher Versatz integriert. */
  advance(dtMs: number, windX: number): FlightState {
    const dt = dtMs / 1000;
    this.ageMs += dtMs;
    const boost = 1 + this.fleeBoost;
    let uSpeed = (dt * boost) / this.durSec;
    if (this.kind === 'hover') {
      // kurzes In-der-Luft-Stehenbleiben
      uSpeed *= 0.55 + 0.55 * Math.abs(Math.sin(3 * Math.PI * this.u + this.pausePhase));
    }
    this.u = Math.min(1, this.u + uSpeed);
    this.fleeBoost = Math.max(0, this.fleeBoost - dt * 0.5);

    const u = this.u;
    let prevX = 0;
    let prevY = 0;

    if (u > 0) {
      [prevX, prevY] = this.raw(Math.max(0, u - uSpeed));
    }

    const scale =
      this.kind === 'depthSwoop'
        ? this.depthStart + (this.depthEnd - this.depthStart) * u
        : 1;

    const [rawX, py] = this.raw(u);
    let px = rawX;

    // Wind: kumulative Auslenkung proportional zur Flugzeit
    const windOff = windX * this.durSec * u * 0.9;
    px += windOff;

    let angle = 0;
    if (u > 0.001) {
      const vx = px - prevX;
      const vy = py - prevY;
      if (Math.abs(vx) > 0.0001 || Math.abs(vy) > 0.0001) {
        angle = Math.atan2(vy, Math.abs(vx) + 0.0001) * 0.55;
      }
    }

    if (u >= 1) this.done = true;
    return { x: px, y: py, scale, angle: this.dir === 1 ? angle : -angle };
  }

  private raw(u: number): [number, number] {
    const lerp = (a: number, b: number) => a + (b - a) * u;
    let px = lerp(this.ax, this.bx);
    let py = lerp(this.ay, this.by);
    const perpX = -(this.by - this.ay);
    const perpY = this.bx - this.ax;
    const plen = Math.hypot(perpX, perpY) || 1;
    const nx = perpX / plen;
    const ny = perpY / plen;

    switch (this.kind) {
      case 'sine': {
        const off = Math.sin(u * Math.PI * this.freq * 2 + this.phase) * this.amp;
        px += nx * off;
        py += ny * off;
        break;
      }
      case 'bezier': {
        const mt = 1 - u;
        px = mt * mt * this.ax + 2 * mt * u * this.cx + u * u * this.bx;
        py = mt * mt * this.ay + 2 * mt * u * this.cy + u * u * this.by;
        break;
      }
      case 'spiral': {
        const off = this.spiralR * (1 - 0.55 * u);
        const a = u * Math.PI * 2 * this.spiralTurns + this.phase;
        px += nx * Math.cos(a) * off - ny * Math.sin(a) * off * 0.6;
        py += ny * Math.cos(a) * off + nx * Math.sin(a) * off * 0.6;
        break;
      }
      case 'dive': {
        py = this.ay + (this.by - this.ay) * Math.pow(u, 1.7);
        px = this.ax + (this.bx - this.ax) * u + Math.sin(u * Math.PI * 2) * 40 * (1 - u);
        break;
      }
      case 'zigzag': {
        const tri = Math.abs(((u * this.zigN * 2) % 2) - 1) * 2 - 1; // -1..1 dreieck
        const off = tri * this.amp * 0.9;
        px += nx * off;
        py += ny * off;
        break;
      }
      case 'hover':
      case 'straight':
      case 'formation':
      default:
        break;
    }
    return [px, py];
  }
}
