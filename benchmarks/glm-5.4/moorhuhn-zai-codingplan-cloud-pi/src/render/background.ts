/**
 * Parallax-Hintergrund einer Karte: Himmel, Fern-/Mittelgrund, Boden, Vordergrund,
 * dynamischer Nebel, Regen, Blitz, Wolken und Glühwürmchen. Alles prozedural.
 */
import Phaser from 'phaser';
import { Rng } from '../core/rng';
import { GAME_HEIGHT, GAME_WIDTH, type QualityLevel } from '../core/types';
import { makeCanvas } from './textures';
import type { MapDef, Palette } from './maps';

type Ctx = CanvasRenderingContext2D;

type Ridge = {
  points: { x: number; y: number }[];
};

function ridge(rng: Rng, w: number, baseY: number, amp: number, segments: number): Ridge {
  const points: { x: number; y: number }[] = [];
  for (let i = 0; i <= segments; i++) {
    points.push({ x: (i / segments) * w, y: baseY - rng.range(0.2, 1) * amp });
  }
  return { points };
}

function fillRidge(ctx: Ctx, r: Ridge, bottom: number, color: string): void {
  ctx.beginPath();
  ctx.moveTo(-20, bottom);
  const first = r.points[0];
  if (!first) return;
  ctx.lineTo(first.x, first.y);
  for (let i = 1; i < r.points.length; i++) {
    const p = r.points[i] as { x: number; y: number };
    const prev = r.points[i - 1] as { x: number; y: number };
    const mx = (prev.x + p.x) / 2;
    ctx.quadraticCurveTo(prev.x, prev.y, mx, (prev.y + p.y) / 2);
  }
  const last = r.points[r.points.length - 1];
  if (last) ctx.lineTo(last.x + 40, last.y);
  ctx.lineTo(GAME_WIDTH + 20, bottom);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function speckle(
  ctx: Ctx,
  rng: Rng,
  x: number,
  y: number,
  w: number,
  h: number,
  count: number,
  color: string,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  for (let i = 0; i < count; i++) {
    const px = x + rng.range(0, w);
    const py = y + rng.range(0, h);
    ctx.beginPath();
    ctx.moveTo(px, py);
    ctx.lineTo(px + rng.range(-10, 10), py + rng.range(-3, 3));
    ctx.stroke();
  }
  ctx.restore();
}

function drawSky(rng: Rng, p: Palette): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(GAME_WIDTH, GAME_HEIGHT);
  const g = ctx.createLinearGradient(0, 0, 0, GAME_HEIGHT * 0.75);
  g.addColorStop(0, p.skyTop);
  g.addColorStop(0.55, mix(p.skyTop, p.skyBottom, 0.45));
  g.addColorStop(1, p.skyBottom);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  if (p.night) {
    for (let i = 0; i < 220; i++) {
      const x = rng.range(0, GAME_WIDTH);
      const y = rng.range(0, GAME_HEIGHT * 0.6);
      const r = rng.range(0.6, 2.2);
      ctx.fillStyle = `rgba(255,255,255,${rng.range(0.3, 0.95)})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Gestirn
  const sx = p.night ? 1480 : 1500;
  const sy = p.night ? 170 : 250;
  const sr = p.night ? 90 : 70;
  const glow = ctx.createRadialGradient(sx, sy, sr * 0.6, sx, sy, sr * 4);
  glow.addColorStop(0, p.sunGlow);
  glow.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  ctx.fillStyle = p.sun;
  ctx.beginPath();
  ctx.arc(sx, sy, sr, 0, Math.PI * 2);
  ctx.fill();
  if (p.night) {
    ctx.fillStyle = 'rgba(120,120,160,0.35)';
    for (const [dx, dy, r] of [
      [-28, -10, 14],
      [18, 22, 10],
      [10, -30, 7],
    ] as [number, number, number][]) {
      ctx.beginPath();
      ctx.arc(sx + dx, sy + dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return canvas;
}

function mix(a: string, b: string, t: number): string {
  const pa = parseInt(a.slice(1), 16);
  const pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawFar(rng: Rng, p: Palette, map: MapDef): HTMLCanvasElement {
  const H = 520;
  const { canvas, ctx } = makeCanvas(GAME_WIDTH, H);
  const base = H - 10;
  if (map.id === 'stormcliffs') {
    // Ferne Klippen und Meer
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 120, 160, 9), base, mix(p.farHill, p.fog, 0.35));
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 60, 120, 7), base, p.farHill);
    const sea = ctx.createLinearGradient(0, base - 30, 0, base + 30);
    sea.addColorStop(0, mix(p.water, p.fog, 0.4));
    sea.addColorStop(1, p.water);
    ctx.fillStyle = sea;
  } else {
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 200, 150, 8), base, mix(p.farHill, p.fog, 0.45));
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 110, 130, 10), base, p.farHill);
    // Baumgruppen am Horizont
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, GAME_WIDTH);
      const y = base - rng.range(60, 110);
      const r = rng.range(18, 42);
      ctx.fillStyle = mix(p.farHill, p.skyBottom, 0.08);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(x - 3, y, 6, 40);
    }
  }
  // Dunst am Horizont
  const haze = ctx.createLinearGradient(0, base - 140, 0, base + 40);
  haze.addColorStop(0, 'rgba(255,255,255,0)');
  haze.addColorStop(1, rgba(p.fog, 0.55));
  ctx.fillStyle = haze;
  ctx.fillRect(0, base - 140, GAME_WIDTH, 180);
  return canvas;
}

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

function drawMid(rng: Rng, p: Palette, map: MapDef): HTMLCanvasElement {
  const H = 520;
  const { canvas, ctx } = makeCanvas(GAME_WIDTH, H);
  const base = H - 10;
  if (map.id === 'stormcliffs') {
    // Klippenkante mit Hütten-Silhouetten
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 90, 70, 6), base, p.midHill);
    for (let i = 0; i < 5; i++) {
      const x = rng.range(100, GAME_WIDTH - 100);
      const w = rng.range(50, 90);
      ctx.fillStyle = p.nearHill;
      ctx.fillRect(x, base - 130, w, 50);
      ctx.beginPath();
      ctx.moveTo(x - 8, base - 130);
      ctx.lineTo(x + w / 2, base - 165);
      ctx.lineTo(x + w + 8, base - 130);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba(p.windowLight, 0.7);
      ctx.fillRect(x + w * 0.3, base - 115, 10, 12);
    }
  } else if (map.id === 'frostmoor') {
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 150, 110, 9), base, p.midHill);
    // Verschneite Nadelbäume
    for (let i = 0; i < 22; i++) {
      const x = rng.range(0, GAME_WIDTH);
      const y = base - rng.range(70, 150);
      const h = rng.range(90, 170);
      ctx.fillStyle = p.foliageDark;
      for (let tier = 0; tier < 3; tier++) {
        const ty = y - tier * h * 0.28;
        const tw = h * (0.55 - tier * 0.12);
        ctx.beginPath();
        ctx.moveTo(x, ty - h * 0.5);
        ctx.lineTo(x - tw, ty);
        ctx.lineTo(x + tw, ty);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath();
      ctx.moveTo(x, y - h * 1.05);
      ctx.lineTo(x - h * 0.2, y - h * 0.7);
      ctx.lineTo(x + h * 0.2, y - h * 0.7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.trunk;
      ctx.fillRect(x - 4, y, 8, 40);
    }
  } else {
    fillRidge(ctx, ridge(rng, GAME_WIDTH, base - 150, 110, 9), base, p.midHill);
    for (let i = 0; i < 14; i++) {
      const x = rng.range(0, GAME_WIDTH);
      const y = base - rng.range(100, 150);
      const r = rng.range(36, 70);
      ctx.fillStyle = p.foliageDark;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.arc(x + r * 0.7, y + 10, r * 0.7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = p.trunk;
      ctx.fillRect(x - 6, y, 12, 90);
    }
    if (map.id === 'mistmoor') {
      // Ferne Windmühle
      ctx.fillStyle = p.nearHill;
      ctx.beginPath();
      ctx.moveTo(980, base);
      ctx.lineTo(995, base - 110);
      ctx.lineTo(1035, base - 110);
      ctx.lineTo(1050, base);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = p.nearHill;
      ctx.lineWidth = 5;
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.4;
        ctx.beginPath();
        ctx.moveTo(1015, base - 112);
        ctx.lineTo(1015 + Math.cos(a) * 70, base - 112 + Math.sin(a) * 70);
        ctx.stroke();
      }
    }
  }
  speckle(ctx, rng, 0, base - 160, GAME_WIDTH, 160, 120, p.fog, 0.08);
  return canvas;
}

function drawGround(rng: Rng, p: Palette, map: MapDef): HTMLCanvasElement {
  const H = GAME_HEIGHT - map.horizonY + 40;
  const { canvas, ctx } = makeCanvas(GAME_WIDTH, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p.ground);
  g.addColorStop(1, p.groundDark);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, GAME_WIDTH, H);
  // Grasbüschel (in Frostmoor: Schneehäufchen)
  const snowy = map.id === 'frostmoor';
  for (let i = 0; i < 260; i++) {
    if (snowy) {
      const x = rng.range(0, GAME_WIDTH);
      const y = rng.range(0, Math.min(H, map.waterTop - map.horizonY));
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.ellipse(x, y, rng.range(8, 22), rng.range(3, 6), 0, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }
    const x = rng.range(0, GAME_WIDTH);
    const y = rng.range(0, Math.min(H, map.waterTop - map.horizonY));
    ctx.strokeStyle = i % 3 ? p.foliageDark : p.foliage;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y + 10);
    ctx.lineTo(x + rng.range(-6, 6), y - rng.range(4, 14));
    ctx.stroke();
  }
  // Wasser
  const waterY = map.waterTop - map.horizonY;
  if (map.id === 'stormcliffs') {
    // Meer zwischen Horizont und Klippen: Hier ist "Wasser" die See oben
    const sea = ctx.createLinearGradient(0, 0, 0, 60);
    sea.addColorStop(0, p.water);
    sea.addColorStop(1, p.waterDeep);
  }
  if (waterY > 0 && waterY < H) {
    const wg = ctx.createLinearGradient(0, waterY, 0, H);
    wg.addColorStop(0, p.water);
    wg.addColorStop(1, p.waterDeep);
    ctx.fillStyle = wg;
    ctx.fillRect(0, waterY, GAME_WIDTH, H - waterY);
    // Uferlinie
    ctx.fillStyle = p.groundDark;
    ctx.beginPath();
    ctx.moveTo(0, waterY + 6);
    for (let x = 0; x <= GAME_WIDTH; x += 120) {
      ctx.quadraticCurveTo(x + 60, waterY + rng.range(-10, 12), x + 120, waterY + 6);
    }
    ctx.lineTo(GAME_WIDTH, waterY + 30);
    ctx.lineTo(0, waterY + 30);
    ctx.closePath();
    ctx.fill();
    // Schimmer
    for (let i = 0; i < 90; i++) {
      const x = rng.range(0, GAME_WIDTH);
      const y = waterY + 20 + rng.range(0, H - waterY - 20);
      ctx.strokeStyle = `rgba(255,255,255,${rng.range(0.05, 0.22)})`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rng.range(20, 120), y);
      ctx.stroke();
    }
    // Spiegelung des Gestirns
    const refl = ctx.createLinearGradient(0, waterY, 0, H);
    refl.addColorStop(0, rgba(p.sun, 0.35));
    refl.addColorStop(1, rgba(p.sun, 0));
    ctx.fillStyle = refl;
    ctx.beginPath();
    ctx.moveTo(1380, waterY);
    ctx.lineTo(1620, waterY);
    ctx.lineTo(1750, H);
    ctx.lineTo(1250, H);
    ctx.closePath();
    ctx.fill();
  }
  speckle(ctx, rng, 0, 0, GAME_WIDTH, Math.min(H, Math.max(0, waterY)), 400, p.groundDark, 0.25);
  return canvas;
}

function drawForeground(rng: Rng, p: Palette, map: MapDef): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(GAME_WIDTH, GAME_HEIGHT);
  // Schilf/Gras unten (Silhouette, dunkler)
  const clumps = map.id === 'stormcliffs' ? [80, 1840] : [60, 380, 1880, 1500];
  for (const cx of clumps) {
    for (let i = 0; i < 26; i++) {
      const x = cx + rng.range(-90, 90);
      const h = rng.range(120, 260);
      const lean = rng.range(-40, 40);
      ctx.strokeStyle = p.nearHill;
      ctx.lineWidth = rng.range(5, 9);
      ctx.beginPath();
      ctx.moveTo(x, GAME_HEIGHT);
      ctx.quadraticCurveTo(x + lean * 0.4, GAME_HEIGHT - h * 0.6, x + lean, GAME_HEIGHT - h);
      ctx.stroke();
    }
  }
  // Ast oben links
  ctx.strokeStyle = p.trunk;
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(-10, 40);
  ctx.bezierCurveTo(120, 60, 220, 20, 360, 110);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(200, 48);
  ctx.quadraticCurveTo(260, 120, 330, 150);
  ctx.stroke();
  ctx.fillStyle = p.foliageDark;
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 30 + rng.range(-10, 10);
    const y = 60 + rng.range(-20, 40);
    ctx.beginPath();
    ctx.arc(x, y, rng.range(26, 44), 0, Math.PI * 2);
    ctx.fill();
  }
  return canvas;
}

function drawCloud(rng: Rng, w: number, h: number, color: string): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(w, h);
  ctx.fillStyle = color;
  const n = 7;
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * (w - 120) + 60;
    const y = h / 2 + rng.range(-h * 0.12, h * 0.12);
    const r = rng.range(h * 0.22, h * 0.38);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillRect(60, h / 2, w - 120, h * 0.2);
  return canvas;
}

function drawFogBlob(rng: Rng): HTMLCanvasElement {
  const w = 900;
  const h = 260;
  const { canvas, ctx } = makeCanvas(w, h);
  for (let i = 0; i < 9; i++) {
    const x = rng.range(120, w - 120);
    const y = rng.range(60, h - 60);
    const r = rng.range(70, 150);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  return canvas;
}

export class Backdrop {
  private scene: Phaser.Scene;
  private map: MapDef;
  private quality: QualityLevel;
  private far!: Phaser.GameObjects.Image;
  private mid!: Phaser.GameObjects.Image;
  private ground!: Phaser.GameObjects.Image;
  private fg!: Phaser.GameObjects.Image;
  private clouds: Phaser.GameObjects.Image[] = [];
  private fogBlobs: Phaser.GameObjects.Image[] = [];
  private fireflies: Phaser.GameObjects.Image[] = [];
  private rain: Phaser.GameObjects.Particles.ParticleEmitter | null = null;
  private lightning: Phaser.GameObjects.Rectangle;
  private tintOverlay: Phaser.GameObjects.Rectangle;
  private moonGlow: Phaser.GameObjects.Image;
  private fogTarget: number;
  private fogCurrent: number;
  private wind = 0;
  private windTarget = 0;
  private elapsed = 0;
  private px = 0;
  private py = 0;
  private rainOn = false;
  private rng = new Rng(1234);

  constructor(scene: Phaser.Scene, map: MapDef, quality: QualityLevel) {
    this.scene = scene;
    this.map = map;
    this.quality = quality;
    this.fogTarget = map.fogBase;
    this.fogCurrent = map.fogBase;
    this.wind = map.windBase;
    this.windTarget = map.windBase;
    const rng = new Rng(777);
    const p = map.palette;
    const tex = scene.textures;
    const add = (key: string, canvas: HTMLCanvasElement): void => {
      if (!tex.exists(key)) tex.addCanvas(key, canvas);
    };
    add(`bg_sky_${map.id}`, drawSky(rng, p));
    add(`bg_far_${map.id}`, drawFar(rng, p, map));
    add(`bg_mid_${map.id}`, drawMid(rng, p, map));
    add(`bg_ground_${map.id}`, drawGround(rng, p, map));
    add(`bg_fg_${map.id}`, drawForeground(rng, p, map));
    add('bg_fog', drawFogBlob(rng));
    for (let i = 0; i < 3; i++)
      add(
        `bg_cloud_${i}`,
        drawCloud(
          rng,
          420 + i * 80,
          160 + i * 20,
          p.night ? 'rgba(120,130,180,0.35)' : 'rgba(255,255,255,0.75)',
        ),
      );

    scene.add.image(0, 0, `bg_sky_${map.id}`).setOrigin(0).setDepth(-1000);
    this.far = scene.add
      .image(0, map.horizonY - 500, `bg_far_${map.id}`)
      .setOrigin(0)
      .setDepth(-900);
    this.mid = scene.add
      .image(0, map.horizonY - 500, `bg_mid_${map.id}`)
      .setOrigin(0)
      .setDepth(-800);
    this.ground = scene.add
      .image(0, map.horizonY - 20, `bg_ground_${map.id}`)
      .setOrigin(0)
      .setDepth(-700);
    this.fg = scene.add.image(0, 0, `bg_fg_${map.id}`).setOrigin(0).setDepth(190).setAlpha(0.92);

    this.moonGlow = scene.add
      .image(p.night ? 1480 : 1500, p.night ? 170 : 250, 'glow_white')
      .setDepth(-950)
      .setScale(p.night ? 9 : 7)
      .setAlpha(p.night ? 0.5 : 0.35)
      .setTint(p.night ? 0xbfd0ff : 0xffd9a0);

    // Wolken
    const cloudCount = quality === 'low' ? 2 : 4;
    for (let i = 0; i < cloudCount; i++) {
      this.clouds.push(
        scene.add
          .image(rng.range(0, GAME_WIDTH), rng.range(60, 360), `bg_cloud_${i % 3}`)
          .setDepth(-850)
          .setAlpha(p.night ? 0.5 : 0.85)
          .setScale(rng.range(0.8, 1.6)),
      );
    }
    // Nebel
    const fogCount = quality === 'low' ? 3 : quality === 'medium' ? 5 : 7;
    for (let i = 0; i < fogCount; i++) {
      const f = scene.add
        .image(
          rng.range(0, GAME_WIDTH),
          rng.range(map.horizonY - 120, map.horizonY + 200),
          'bg_fog',
        )
        .setDepth(150)
        .setTint(Phaser.Display.Color.HexStringToColor(p.fog).color)
        .setAlpha(0)
        .setScale(rng.range(1.2, 2.4), rng.range(0.8, 1.4));
      f.setData('speed', rng.range(8, 26) * (rng.chance(0.5) ? 1 : -1));
      this.fogBlobs.push(f);
    }
    // Glühwürmchen (Mondbruch immer, sonst bei FireflyNight)
    this.lightning = scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0xffffff)
      .setOrigin(0)
      .setDepth(250)
      .setAlpha(0);
    this.tintOverlay = scene.add
      .rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x9df5ff)
      .setOrigin(0)
      .setDepth(240)
      .setAlpha(0);

    if (p.night) this.setFireflies(quality === 'low' ? 8 : 16);
  }

  /** Qualitätsstufe wechseln (wirkt live auf Niederschlagsdichte und Glühwürmchen). */
  setQuality(quality: QualityLevel): void {
    if (quality === this.quality) return;
    this.quality = quality;
    if (this.rain) {
      // Niederschlag-Emitter neu aufbauen, damit die Dichte zur Stufe passt.
      const wasOn = this.rainOn;
      this.rain.destroy();
      this.rain = null;
      this.rainOn = false;
      this.setRain(wasOn);
    }
  }

  setFireflies(count: number): void {
    while (this.fireflies.length < count) {
      const f = this.scene.add
        .image(this.rng.range(100, GAME_WIDTH - 100), this.rng.range(300, 900), 'firefly')
        .setDepth(160)
        .setScale(this.rng.range(0.8, 1.6));
      f.setData('phase', this.rng.range(0, Math.PI * 2));
      f.setData('baseX', f.x);
      f.setData('baseY', f.y);
      this.fireflies.push(f);
    }
    while (this.fireflies.length > count) {
      const f = this.fireflies.pop();
      if (f) f.destroy();
    }
  }

  setFog(amount: number): void {
    this.fogTarget = Math.max(0, Math.min(1, amount));
  }

  setRain(on: boolean): void {
    if (on === this.rainOn) return;
    this.rainOn = on;
    if (on) {
      if (!this.rain) {
        const density = this.quality === 'low' ? 1 : this.quality === 'medium' ? 2 : 3;
        const snow = this.map.precipitation === 'snow';
        this.rain = this.scene.add.particles(0, 0, snow ? 'p_snow' : 'p_drop', {
          x: { min: -300, max: GAME_WIDTH + 300 },
          y: -40,
          lifespan: snow ? 2600 : 900,
          speedY: snow ? { min: 180, max: 320 } : { min: 1100, max: 1500 },
          speedX: { min: -200, max: -120 },
          scale: snow ? { start: 0.9, end: 0.4 } : { start: 1.1, end: 0.6 },
          alpha: { start: snow ? 0.9 : 0.55, end: 0.2 },
          tint: 0xcfe6ff,
          quantity: snow ? density * 2 : density,
          frequency: 16,
          blendMode: Phaser.BlendModes.ADD,
        });
        this.rain.setDepth(170);
      }
      this.rain.start();
    } else if (this.rain) {
      this.rain.stop();
    }
  }

  setWind(pxPerSec: number): void {
    this.windTarget = pxPerSec;
  }

  flash(intensity = 1): void {
    const i = Math.max(0, Math.min(1, intensity));
    this.lightning.setAlpha(0.7 * i);
    this.scene.tweens.add({
      targets: this.lightning,
      alpha: 0,
      duration: 220,
      ease: 'Quad.easeOut',
    });
  }

  setMoonBoost(on: boolean): void {
    this.scene.tweens.add({
      targets: this.moonGlow,
      scale: on ? 14 : this.map.palette.night ? 9 : 7,
      alpha: on ? 0.85 : this.map.palette.night ? 0.5 : 0.35,
      duration: 900,
      ease: 'Sine.easeInOut',
    });
    if (on) this.setFireflies(this.quality === 'low' ? 14 : 30);
  }

  /** Zeitriss: cyanfarbener Schleier. */
  setTimeRift(on: boolean): void {
    this.scene.tweens.add({ targets: this.tintOverlay, alpha: on ? 0.14 : 0, duration: 600 });
  }

  update(dtMs: number, pointerX: number, pointerY: number): void {
    const dt = dtMs / 1000;
    this.elapsed += dt;
    // Parallax aus Zeigerposition (sanf)
    const tx = (pointerX / GAME_WIDTH - 0.5) * 2;
    const ty = (pointerY / GAME_HEIGHT - 0.5) * 2;
    this.px += (tx - this.px) * Math.min(1, dt * 3);
    this.py += (ty - this.py) * Math.min(1, dt * 3);
    this.far.setPosition(-this.px * 8, this.map.horizonY - 500 - this.py * 4);
    this.mid.setPosition(-this.px * 16, this.map.horizonY - 500 - this.py * 8);
    this.ground.setPosition(-this.px * 24, this.map.horizonY - 20 - this.py * 12);
    this.fg.setPosition(-this.px * 40, -this.py * 20);
    // Nebel
    this.fogCurrent += (this.fogTarget - this.fogCurrent) * Math.min(1, dt * 0.8);
    for (const f of this.fogBlobs) {
      const sp = f.getData('speed') as number;
      f.x += (sp + this.wind * 0.6) * dt;
      if (f.x > GAME_WIDTH + 700) f.x = -700;
      if (f.x < -700) f.x = GAME_WIDTH + 700;
      const target = this.fogCurrent * 0.75;
      f.setAlpha(Phaser.Math.Linear(f.alpha, target, Math.min(1, dt * 1.5)));
    }
    // Wolken
    this.wind += (this.windTarget - this.wind) * Math.min(1, dt * 0.6);
    for (const c of this.clouds) {
      c.x += (12 + this.wind * 0.9) * dt;
      if (c.x > GAME_WIDTH + 500) c.x = -500;
      if (c.x < -600) c.x = GAME_WIDTH + 500;
    }
    if (this.rain)
      this.rain.setParticleSpeed(this.wind - 160, this.map.precipitation === 'snow' ? 260 : 1300);
    // Glühwürmchen
    for (const f of this.fireflies) {
      const ph = (f.getData('phase') as number) + this.elapsed * 1.3;
      f.x = (f.getData('baseX') as number) + Math.sin(ph) * 40 + Math.sin(ph * 2.7) * 14;
      f.y = (f.getData('baseY') as number) + Math.cos(ph * 0.8) * 26;
      f.setAlpha(0.45 + 0.55 * (0.5 + 0.5 * Math.sin(ph * 3)));
    }
  }

  destroy(): void {
    this.rain?.destroy();
    for (const f of this.fireflies) f.destroy();
    this.fireflies = [];
  }
}
