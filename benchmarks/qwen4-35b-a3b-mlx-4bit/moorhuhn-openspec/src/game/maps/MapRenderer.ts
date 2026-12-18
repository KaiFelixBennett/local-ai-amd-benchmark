import Phaser from 'phaser';
import { createRng, type Rng } from '../../core/rng/seeded-rng';
import { parallaxOffset } from '../../core/maps/parallax';
import type {
  ForegroundSpec,
  MapDefinition,
  ParallaxLayerSpec,
  WeatherSpec,
} from '../../core/maps/map-definitions';

export interface MapRendererOptions {
  scene: Phaser.Scene;
  map: MapDefinition;
}

interface LayerEntry {
  container: Phaser.GameObjects.Container;
  factor: number;
}

interface SwayEntry {
  object: Phaser.GameObjects.Graphics;
  phase: number;
  amplitude: number;
}

interface FogBank {
  object: Phaser.GameObjects.Graphics;
  speed: number;
  radiusX: number;
}

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface Firefly {
  baseX: number;
  baseY: number;
  phaseX: number;
  phaseY: number;
  speedX: number;
  speedY: number;
  radius: number;
}

const RAIN_FALL_SPEED = 420;
const HORIZON_FRACTION = 0.66;

/**
 * Renders one map: sky, seeded parallax layers, animated vegetation, the
 * per-map weather and foreground occluders. Everything is procedural and
 * deterministic per map seed; `dispose()` removes all created objects.
 */
export class MapRenderer {
  private readonly scene: Phaser.Scene;
  private readonly map: MapDefinition;
  private readonly layers: LayerEntry[] = [];
  private readonly sway: SwayEntry[] = [];
  private readonly fog: FogBank[] = [];
  private readonly rain: RainDrop[] = [];
  private readonly fireflies: Firefly[] = [];
  private readonly runtimeRng: Rng = createRng(99991);
  private skyRect: Phaser.GameObjects.Rectangle | null = null;
  private horizonRect: Phaser.GameObjects.Rectangle | null = null;
  private rainGraphics: Phaser.GameObjects.Graphics | null = null;
  private fireflyGraphics: Phaser.GameObjects.Graphics | null = null;
  private weatherContainer: Phaser.GameObjects.Container | null = null;
  private foreground: Phaser.GameObjects.Container | null = null;
  private disposed = false;

  constructor(options: MapRendererOptions) {
    this.scene = options.scene;
    this.map = options.map;
    this.buildSky();
    this.map.layers.forEach((spec, index) => this.buildLayer(spec, index));
    this.buildWeather();
    this.buildForeground();
  }

  private get width(): number {
    return this.scene.scale.width;
  }

  private get height(): number {
    return this.scene.scale.height;
  }

  /** Tint for a layer by depth order: far, mid, near. */
  private tint(index: number): number {
    const tints = [this.map.palette.far, this.map.palette.mid, this.map.palette.near];
    return tints[Math.min(index, tints.length - 1)] ?? this.map.palette.far;
  }

  private buildSky(): void {
    const { width, height } = this;
    this.skyRect = this.scene.add
      .rectangle(width / 2, height / 2, width, height, this.map.palette.sky)
      .setDepth(-100);
    this.horizonRect = this.scene.add
      .rectangle(width / 2, height * HORIZON_FRACTION, width, 90, this.map.palette.horizon, 0.5)
      .setDepth(-95);
  }

  private buildLayer(spec: ParallaxLayerSpec, index: number): void {
    const container = this.scene.add.container(0, 0).setDepth(spec.depth);
    const rng = createRng(spec.seed * 7919 + index);
    const tint = this.tint(index);

    switch (spec.kind) {
      case 'moon':
        this.drawMoon(container, rng);
        break;
      case 'hills':
        this.drawHills(container, rng, tint, spec.count);
        break;
      case 'forest':
        this.drawForest(container, rng, tint, spec.count);
        break;
      case 'reeds':
        this.drawReeds(container, rng, tint, 3, 0.05, spec.count);
        break;
      case 'cliffs':
        this.drawCliffs(container, rng, tint);
        break;
      case 'waves':
        this.drawWaves(container, rng, tint, spec.count);
        break;
      case 'dunes':
        this.drawDunes(container, rng, tint, spec.count);
        break;
    }

    this.layers.push({ container, factor: spec.factor });
  }

  private drawMoon(container: Phaser.GameObjects.Container, rng: Rng): void {
    const x = this.width * rng.range(0.15, 0.85);
    const y = this.height * rng.range(0.1, 0.25);
    const glow = this.scene.add.graphics();
    glow.fillStyle(this.map.palette.accent, 0.12);
    glow.fillCircle(x, y, 90);
    glow.fillStyle(this.map.palette.accent, 0.2);
    glow.fillCircle(x, y, 55);
    const disc = this.scene.add.graphics();
    disc.fillStyle(this.map.palette.accent, 0.9);
    disc.fillCircle(x, y, 34);
    container.add([glow, disc]);
  }

  private drawHills(
    container: Phaser.GameObjects.Container,
    rng: Rng,
    tint: number,
    count: number,
  ): void {
    const g = this.scene.add.graphics();
    g.fillStyle(tint, 1);
    for (let i = 0; i < count; i++) {
      const cx = this.width * rng.range(-0.05, 1.05);
      const rx = rng.range(220, 460);
      const ry = rng.range(70, 150);
      g.fillEllipse(cx, this.height - ry * 0.35 + rng.range(-20, 20), rx * 2, ry * 2);
    }
    container.add(g);
  }

  private drawForest(
    container: Phaser.GameObjects.Container,
    rng: Rng,
    tint: number,
    count: number,
  ): void {
    const g = this.scene.add.graphics();
    g.fillStyle(tint, 1);
    const baseY = this.height * 0.98;
    for (let i = 0; i < count; i++) {
      const x = this.width * ((i + rng.range(0.1, 0.9)) / count);
      const h = rng.range(90, 190);
      const half = rng.range(24, 46);
      g.fillTriangle(x - half, baseY, x + half, baseY, x, baseY - h);
    }
    container.add(g);
  }

  /** Thin strokes that sway; each reed is its own Graphics so it can rotate. */
  private drawReeds(
    container: Phaser.GameObjects.Container,
    rng: Rng,
    tint: number,
    strokeWidth: number,
    swayAmplitude: number,
    count: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const x = this.width * rng.range(0.02, 0.98);
      const h = rng.range(50, 130);
      const lean = rng.range(-10, 10);
      const g = this.scene.add.graphics();
      g.lineStyle(strokeWidth, tint, 0.9);
      g.lineBetween(0, 0, lean, -h);
      g.setPosition(x, this.height * rng.range(0.94, 1.0));
      container.add(g);
      this.sway.push({ object: g, phase: rng.range(0, Math.PI * 2), amplitude: swayAmplitude });
    }
  }

  private drawCliffs(container: Phaser.GameObjects.Container, rng: Rng, tint: number): void {
    const g = this.scene.add.graphics();
    g.fillStyle(tint, 1);
    const fromLeft = rng.chance(0.5);
    const edge = fromLeft ? 0 : this.width;
    const reach = this.width * rng.range(0.12, 0.3);
    const top = this.height * rng.range(0.25, 0.5);
    const points: [number, number][] = [[edge, this.height], [edge, top]];
    let x = edge;
    for (let i = 0; i < 4; i++) {
      x += (fromLeft ? 1 : -1) * (reach / 4) * rng.range(0.5, 1.2);
      points.push([x, top + rng.range(-40, 120)]);
    }
    points.push([x, this.height]);
    g.fillPoints(points.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
    container.add(g);
  }

  private drawWaves(
    container: Phaser.GameObjects.Container,
    rng: Rng,
    tint: number,
    count: number,
  ): void {
    const g = this.scene.add.graphics();
    g.lineStyle(3, tint, 0.7);
    for (let band = 0; band < count; band++) {
      const y = this.height * (0.72 + band * 0.06);
      const amp = rng.range(4, 10);
      const freq = rng.range(0.01, 0.02);
      const phase = rng.range(0, Math.PI * 2);
      const pts: Phaser.Geom.Point[] = [];
      for (let px = 0; px <= this.width; px += 16) {
        pts.push(new Phaser.Geom.Point(px, y + Math.sin(px * freq + phase) * amp));
      }
      g.strokePoints(pts, false);
    }
    container.add(g);
  }

  private drawDunes(
    container: Phaser.GameObjects.Container,
    rng: Rng,
    tint: number,
    count: number,
  ): void {
    const g = this.scene.add.graphics();
    g.fillStyle(tint, 1);
    for (let i = 0; i < count; i++) {
      const cx = this.width * rng.range(-0.1, 1.1);
      const rx = rng.range(260, 520);
      const ry = rng.range(30, 70);
      g.fillEllipse(cx, this.height + ry * 0.4, rx * 2, ry * 2);
    }
    container.add(g);
  }

  private buildWeather(): void {
    const spec = this.map.weather;
    const container = this.scene.add.container(0, 0);
    this.weatherContainer = container;

    if (spec.kind === 'fog') {
      container.setDepth(30);
      this.buildFog(container, spec);
    } else if (spec.kind === 'rain') {
      container.setDepth(62);
      this.buildRain(container, spec);
    } else {
      container.setDepth(35);
      this.buildFireflies(container, spec);
    }
  }

  private buildFog(container: Phaser.GameObjects.Container, spec: WeatherSpec): void {
    const rng = createRng(1013);
    const banks = Math.round(2 + spec.intensity * 3);
    for (let i = 0; i < banks; i++) {
      const g = this.scene.add.graphics();
      g.fillStyle(this.map.palette.ambient, 0.08 + spec.intensity * 0.05);
      const rx = rng.range(240, 420);
      const ry = rng.range(40, 80);
      g.fillEllipse(0, 0, rx * 2, ry * 2);
      g.setPosition(this.width * rng.range(0, 1), this.height * rng.range(0.55, 0.9));
      container.add(g);
      this.fog.push({ object: g, speed: spec.windX * rng.range(0.6, 1.4), radiusX: rx });
    }
  }

  private buildRain(container: Phaser.GameObjects.Container, spec: WeatherSpec): void {
    const rng = createRng(2027);
    const drops = Math.round(20 + spec.intensity * 45);
    for (let i = 0; i < drops; i++) {
      this.rain.push({
        x: rng.range(-100, this.width + 100),
        y: rng.range(-this.height, this.height),
        len: rng.range(10, 22),
        speed: RAIN_FALL_SPEED * rng.range(0.8, 1.3),
      });
    }
    const g = this.scene.add.graphics();
    g.lineStyle(2, this.map.palette.horizon, 0.45);
    this.rainGraphics = g;
    container.add(g);
  }

  private buildFireflies(container: Phaser.GameObjects.Container, spec: WeatherSpec): void {
    const rng = createRng(3041);
    const count = Math.round(8 + spec.intensity * 20);
    for (let i = 0; i < count; i++) {
      this.fireflies.push({
        baseX: this.width * rng.range(0.05, 0.95),
        baseY: this.height * rng.range(0.4, 0.95),
        phaseX: rng.range(0, Math.PI * 2),
        phaseY: rng.range(0, Math.PI * 2),
        speedX: rng.range(0.3, 0.9),
        speedY: rng.range(0.4, 1.1),
        radius: rng.range(1.5, 3.5),
      });
    }
    const g = this.scene.add.graphics();
    this.fireflyGraphics = g;
    container.add(g);
  }

  private buildForeground(): void {
    const container = this.scene.add.container(0, 0).setDepth(70);
    this.foreground = container;
    for (const spec of this.map.foreground) {
      this.buildForegroundSpec(container, spec);
    }
  }

  private buildForegroundSpec(container: Phaser.GameObjects.Container, spec: ForegroundSpec): void {
    const rng = createRng(spec.seed * 104729);
    const dark = this.map.palette.near;

    switch (spec.kind) {
      case 'reeds': {
        for (let i = 0; i < spec.count; i++) {
          const x = this.width * rng.range(0.01, 0.99);
          const h = rng.range(70, 160);
          const lean = rng.range(-16, 16);
          const g = this.scene.add.graphics();
          g.lineStyle(6, dark, 0.95);
          g.lineBetween(0, 0, lean, -h);
          g.setPosition(x, this.height + 4);
          container.add(g);
          this.sway.push({ object: g, phase: rng.range(0, Math.PI * 2), amplitude: 0.03 });
        }
        break;
      }
      case 'grass': {
        for (let i = 0; i < spec.count; i++) {
          const x = this.width * rng.range(0, 1);
          const h = rng.range(24, 60);
          const lean = rng.range(-8, 8);
          const g = this.scene.add.graphics();
          g.lineStyle(4, dark, 0.9);
          g.lineBetween(0, 0, lean, -h);
          g.setPosition(x, this.height + 2);
          container.add(g);
          this.sway.push({ object: g, phase: rng.range(0, Math.PI * 2), amplitude: 0.05 });
        }
        break;
      }
      case 'cliff': {
        const g = this.scene.add.graphics();
        g.fillStyle(dark, 1);
        for (let side = 0; side < spec.count; side++) {
          const fromLeft = side === 0;
          const edge = fromLeft ? 0 : this.width;
          const reach = this.width * rng.range(0.06, 0.12);
          const top = this.height * rng.range(0.55, 0.8);
          const pts: [number, number][] = [[edge, this.height], [edge, top]];
          let x = edge;
          for (let i = 0; i < 3; i++) {
            x += (fromLeft ? 1 : -1) * (reach / 3) * rng.range(0.6, 1.3);
            pts.push([x, top + rng.range(-30, 90)]);
          }
          pts.push([x, this.height]);
          g.fillPoints(pts.map(([px, py]) => new Phaser.Geom.Point(px, py)), true);
        }
        container.add(g);
        break;
      }
      case 'plants': {
        for (let i = 0; i < spec.count; i++) {
          const x = this.width * rng.range(0.02, 0.98);
          const h = rng.range(40, 110);
          const g = this.scene.add.graphics();
          g.lineStyle(3, dark, 0.95);
          g.lineBetween(0, 0, 0, -h);
          g.fillStyle(this.map.palette.accent, 0.9);
          g.fillCircle(0, -h, rng.range(3, 6));
          g.setPosition(x, this.height + 2);
          container.add(g);
          this.sway.push({ object: g, phase: rng.range(0, Math.PI * 2), amplitude: 0.04 });
        }
        break;
      }
    }
  }

  /** Advances parallax, vegetation sway and weather. Called from the scene update. */
  update(deltaMs: number, pointerX: number, pointerY: number): void {
    if (this.disposed) return;
    const { width, height } = this;
    const dt = Math.min(deltaMs, 100) / 1000;

    for (const layer of this.layers) {
      const offset = parallaxOffset(pointerX, pointerY, width, height, layer.factor);
      layer.container.x = offset.x;
      layer.container.y = offset.y;
    }

    const now = this.scene.time.now;
    for (const entry of this.sway) {
      entry.object.rotation = Math.sin(now * 0.001 + entry.phase) * entry.amplitude;
    }

    this.animateWeather(dt, now);
  }

  private animateWeather(dt: number, now: number): void {
    const spec = this.map.weather;
    const { width, height } = this;

    if (spec.kind === 'fog') {
      for (const bank of this.fog) {
        bank.object.x += bank.speed * dt;
        const margin = bank.radiusX + 60;
        if (bank.object.x < -margin) bank.object.x = width + margin;
        if (bank.object.x > width + margin) bank.object.x = -margin;
      }
    } else if (spec.kind === 'rain' && this.rainGraphics) {
      const g = this.rainGraphics;
      g.clear();
      const shear = spec.windX * 0.06;
      for (const drop of this.rain) {
        drop.y += drop.speed * dt;
        drop.x += spec.windX * dt;
        if (drop.y > height + 20) {
          drop.y = -20;
          drop.x = this.runtimeRng.range(-100, width + 100);
        }
        if (drop.x < -100) drop.x = width + 50;
        if (drop.x > width + 100) drop.x = -50;
        g.lineBetween(drop.x, drop.y, drop.x + shear * drop.len, drop.y + drop.len);
      }
    } else if (spec.kind === 'fireflies' && this.fireflyGraphics) {
      const g = this.fireflyGraphics;
      g.clear();
      for (const fly of this.fireflies) {
        const x = fly.baseX + Math.sin(now * 0.001 * fly.speedX + fly.phaseX) * 40;
        const y = fly.baseY + Math.sin(now * 0.001 * fly.speedY + fly.phaseY) * 24;
        const blink = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(now * 0.004 * fly.speedY + fly.phaseX));
        g.fillStyle(this.map.palette.accent, blink);
        g.fillCircle(x, y, fly.radius);
      }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const layer of this.layers) layer.container.destroy();
    this.layers.length = 0;
    this.sway.length = 0;
    this.fog.length = 0;
    this.rain.length = 0;
    this.fireflies.length = 0;
    this.rainGraphics = null;
    this.fireflyGraphics = null;
    this.weatherContainer?.destroy();
    this.weatherContainer = null;
    this.foreground?.destroy();
    this.foreground = null;
    this.skyRect?.destroy();
    this.skyRect = null;
    this.horizonRect?.destroy();
    this.horizonRect = null;
  }
}