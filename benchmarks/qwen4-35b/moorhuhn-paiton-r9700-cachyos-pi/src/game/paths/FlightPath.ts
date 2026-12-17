/**
 * Flight path mathematics. A path owns its start/end points and produces a
 * position + velocity for any moment in time. Patterns cover straight runs,
 * bézier arcs, sine waves, corkscrew loops, dives, darts, hovering, depth
 * changes and wind-blown flight. Deterministic: same config + same dt
 * sequence => same trajectory.
 */

import type { FlightPattern } from "../../config/birds";

export interface PathConfig {
  pattern: FlightPattern;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  /** Sine amplitude / frequency. */
  amp: number;
  freq: number;
  /** Bézier control point offsets (set by the spawner). */
  cp1x: number;
  cp1y: number;
  cp2x: number;
  cp2y: number;
  /** Dart interval seconds. */
  dartInterval: number;
  /** Hover duration seconds. */
  hoverTime: number;
  /** Wind acceleration px/s² (events). */
  windPush: number;
  /** Depth lane target scale for "depth" pattern. */
  depthScaleFrom: number;
  depthScaleTo: number;
}

export interface PathState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  scale: number;
  done: boolean;
}

export function defaultPathConfig(): PathConfig {
  return {
    pattern: "straight",
    startX: 0,
    startY: 300,
    endX: 1280,
    endY: 300,
    speed: 120,
    amp: 40,
    freq: 2,
    cp1x: 0,
    cp1y: 0,
    cp2x: 0,
    cp2y: 0,
    dartInterval: 0.5,
    hoverTime: 0.8,
    windPush: 0,
    depthScaleFrom: 0.6,
    depthScaleTo: 1.4,
  };
}

function bezier(
  p0: number,
  p1: number,
  p2: number,
  p3: number,
  t: number,
): number {
  const u = 1 - t;
  return u * u * u * p0 + 3 * u * u * t * p1 + 3 * u * t * t * p2 + t * t * t * p3;
}

export class FlightPath {
  private cfg: PathConfig;
  private t = 0;
  private duration: number;
  private dartTimer = 0;
  private dartVx = 0;
  private dartVy = 0;
  private dartX = 0;
  private dartY = 0;
  private dartInit = false;
  private hoverLeft = 0;
  private hoverUsed = 0;
  private hoverDone = false;
  private windVx = 0;
  private windVy = 0;
  private done = false;
  private rand: () => number;

  constructor(cfg: PathConfig, rand: () => number = Math.random) {
    this.cfg = cfg;
    this.rand = rand;
    const dx = cfg.endX - cfg.startX;
    const dy = cfg.endY - cfg.startY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    this.duration = Math.max(dist / Math.max(cfg.speed, 20), 1.2);
  }

  /** Advance and compute the current state. */
  update(dt: number): PathState {
    if (this.done) {
      return { x: 0, y: 0, vx: 0, vy: 0, scale: 1, done: true };
    }
    this.t += dt;
    const cfg = this.cfg;
    const progress = Math.min(1, this.t / this.duration);

    // Wind accumulates as a drift velocity.
    if (cfg.windPush !== 0) {
      this.windVx += cfg.windPush * dt;
      this.windVx *= 0.985;
      this.windVy += cfg.windPush * 0.12 * Math.sin(this.t * 1.7) * dt;
    }

    let x = 0;
    let y = 0;
    let vx = 0;
    let vy = 0;
    let scale = 1;

    switch (cfg.pattern) {
      case "straight": {
        x = cfg.startX + (cfg.endX - cfg.startX) * progress;
        y = cfg.startY + (cfg.endY - cfg.startY) * progress +
          Math.sin(this.t * cfg.freq) * cfg.amp * 0.25;
        vx = (cfg.endX - cfg.startX) / this.duration;
        vy = Math.cos(this.t * cfg.freq) * cfg.amp * 0.25 * cfg.freq;
        break;
      }
      case "bezier": {
        x = bezier(
          cfg.startX,
          cfg.startX + cfg.cp1x,
          cfg.endX + cfg.cp2x,
          cfg.endX,
          progress,
        );
        y = bezier(
          cfg.startY,
          cfg.startY + cfg.cp1y,
          cfg.endY + cfg.cp2y,
          cfg.endY,
          progress,
        );
        const dt2 = 0.016;
        const p2 = Math.min(1, (this.t + dt2) / this.duration);
        vx = (bezier(cfg.startX, cfg.startX + cfg.cp1x, cfg.endX + cfg.cp2x, cfg.endX, p2) - x) / dt2;
        vy = (bezier(cfg.startY, cfg.startY + cfg.cp1y, cfg.endY + cfg.cp2y, cfg.endY, p2) - y) / dt2;
        break;
      }
      case "sine": {
        x = cfg.startX + (cfg.endX - cfg.startX) * progress;
        y = cfg.startY + Math.sin(this.t * cfg.freq) * cfg.amp;
        vx = (cfg.endX - cfg.startX) / this.duration;
        vy = Math.cos(this.t * cfg.freq) * cfg.amp * cfg.freq;
        break;
      }
      case "spiral": {
        // Corkscrew: steady advance + rotating loop offset.
        const loopR = cfg.amp;
        x =
          cfg.startX + (cfg.endX - cfg.startX) * progress +
          Math.sin(this.t * cfg.freq) * loopR * 0.55;
        y =
          cfg.startY +
          (cfg.endY - cfg.startY) * progress +
          Math.cos(this.t * cfg.freq) * loopR;
        vx = (cfg.endX - cfg.startX) / this.duration + Math.cos(this.t * cfg.freq) * loopR * 0.55 * cfg.freq;
        vy = -Math.sin(this.t * cfg.freq) * loopR * cfg.freq;
        break;
      }
      case "dive": {
        // Shallow glide down, then level out near the end.
        const divePhase = Math.min(1, progress * 1.6);
        x = cfg.startX + (cfg.endX - cfg.startX) * progress;
        y =
          cfg.startY +
          (cfg.endY - cfg.startY) * (divePhase * divePhase * (3 - 2 * divePhase)) +
          Math.sin(this.t * cfg.freq) * cfg.amp * 0.2;
        vx = (cfg.endX - cfg.startX) / this.duration;
        vy =
          (cfg.endY - cfg.startY) * 6 * divePhase * (1 - divePhase) * 1.6 / this.duration;
        break;
      }
      case "dart": {
        if (!this.dartInit) {
          this.dartInit = true;
          this.dartX = cfg.startX;
          this.dartY = cfg.startY;
          const dirX = cfg.endX > cfg.startX ? 1 : -1;
          this.dartVx = dirX * cfg.speed;
          this.dartVy = (this.rand() - 0.5) * cfg.speed * 0.6;
        }
        this.dartTimer -= dt;
        if (this.dartTimer <= 0) {
          this.dartTimer = cfg.dartInterval;
          const dirX = cfg.endX > cfg.startX ? 1 : -1;
          this.dartVx = dirX * cfg.speed * (0.7 + this.rand() * 0.9);
          this.dartVy = (this.rand() - 0.5) * cfg.speed * 1.4;
        }
        this.dartX += this.dartVx * dt;
        this.dartY += this.dartVy * dt;
        x = this.dartX;
        y = this.dartY + Math.sin(this.t * 6) * 5;
        vx = this.dartVx;
        vy = this.dartVy;
        break;
      }
      case "hover": {
        // Fly to a hover point, pause (freezing progress), then continue.
        const progressRaw = Math.min(1, this.t / this.duration);
        if (!this.hoverDone && progressRaw > 0.35) {
          this.hoverDone = true;
          this.hoverLeft = cfg.hoverTime;
        }
        if (this.hoverLeft > 0) {
          this.hoverLeft -= dt;
          this.hoverUsed += dt;
          const hoverX = (cfg.startX + cfg.endX) / 2;
          const hoverY = (cfg.startY + cfg.endY) / 2;
          x = hoverX + Math.sin(this.t * 3) * 8;
          y = hoverY + Math.sin(this.t * 2.2) * 12;
          vx = Math.cos(this.t * 3) * 24;
          vy = Math.cos(this.t * 2.2) * 26;
        } else {
          const p = Math.min(1, Math.max(0, (this.t - this.hoverUsed) / this.duration));
          x = cfg.startX + (cfg.endX - cfg.startX) * p;
          y = cfg.startY + (cfg.endY - cfg.startY) * p;
          vx = (cfg.endX - cfg.startX) / this.duration;
          vy = (cfg.endY - cfg.startY) / this.duration;
        }
        break;
      }
      case "formation": {
        // Slot offsets are baked into start/end by the spawner.
        x = cfg.startX + (cfg.endX - cfg.startX) * progress;
        y = cfg.startY + (cfg.endY - cfg.startY) * progress +
          Math.sin(this.t * cfg.freq + cfg.cp1x) * cfg.amp * 0.4;
        vx = (cfg.endX - cfg.startX) / this.duration;
        vy = Math.cos(this.t * cfg.freq + cfg.cp1x) * cfg.amp * 0.4 * cfg.freq;
        break;
      }
      case "depth": {
        // Crosses from background to foreground (or vice versa).
        x = cfg.startX + (cfg.endX - cfg.startX) * progress;
        y = cfg.startY + (cfg.endY - cfg.startY) * progress +
          Math.sin(this.t * cfg.freq) * cfg.amp * 0.3;
        const laneT = Math.min(1, progress);
        scale = cfg.depthScaleFrom + (cfg.depthScaleTo - cfg.depthScaleFrom) * laneT;
        vx = ((cfg.endX - cfg.startX) / this.duration) * (0.7 + laneT * 0.6);
        vy = Math.cos(this.t * cfg.freq) * cfg.amp * 0.3 * cfg.freq;
        break;
      }
      case "wind": {
        // Blown along by gusts; base drift plus turbulence.
        x =
          cfg.startX + (cfg.endX - cfg.startX) * progress +
          this.windVx * this.t * 0.35 +
          Math.sin(this.t * cfg.freq * 1.3) * cfg.amp * 0.5;
        y =
          cfg.startY + (cfg.endY - cfg.startY) * progress +
          this.windVy * this.t * 0.3 +
          Math.cos(this.t * cfg.freq) * cfg.amp * 0.6;
        vx = (cfg.endX - cfg.startX) / this.duration + this.windVx * 0.35;
        vy = (cfg.endY - cfg.startY) / this.duration + this.windVy * 0.3;
        break;
      }
    }

    x += this.windVx * dt * 0.4;
    y += this.windVy * dt * 0.4;

    const margin = 160;
    const minX = Math.min(cfg.startX, cfg.endX) - margin;
    const maxX = Math.max(cfg.startX, cfg.endX) + margin;
    const out = x < minX || x > maxX || y < -margin || y > 900 || this.t > 25;
    if (progress >= 1 && this.t > this.duration + 0.4) this.done = true;
    if (out && this.t > 0.5) this.done = true;

    return { x, y, vx, vy, scale, done: this.done };
  }

  get elapsed(): number {
    return this.t;
  }

  /** Live wind acceleration (events can push birds around). */
  setWindPush(v: number): void {
    this.cfg.windPush = v;
  }

  /** Spooked: fly faster, higher and more erratically. */
  spook(): void {
    this.cfg.endY = Math.max(40, this.cfg.endY - 120);
    this.cfg.speed *= 1.35;
    this.cfg.amp *= 1.4;
  }
}