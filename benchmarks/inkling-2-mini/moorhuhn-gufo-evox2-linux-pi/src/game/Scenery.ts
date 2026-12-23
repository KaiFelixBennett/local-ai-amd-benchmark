/**
 * Parallax scenery: sky, sun/moon, hills, water, ground, fog banks, stars.
 * Draws into a container with depth 0..8; crosshair-follow parallax via camera.
 */
import * as Phaser from 'phaser';
import type { MapConfig } from '../core/config';
import { fogBankTexture } from './textures';
import type { Rng } from '../core/rng';

export const LOGICAL_W = 1280;
export const LOGICAL_H = 720;

export interface SceneryHandles {
  container: Phaser.GameObjects.Container;
  water: Phaser.GameObjects.Graphics;
  waterShimmer: Phaser.GameObjects.Image[];
  fogBanks: Phaser.GameObjects.Image[];
  stars: Phaser.GameObjects.Image[];
  windmillBlades: Phaser.GameObjects.Image | null;
  moonGlow: Phaser.GameObjects.Image | null;
  fireflies: Phaser.GameObjects.Image[];
  time: number;
}

function hillPathCanvas(w: number, h: number, peaks: number, rng: Rng, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(0, h);
  const step = w / (peaks - 1);
  for (let i = 0; i < peaks; i++) {
    const x = i * step;
    const y = h * (0.35 + rng.next() * 0.5);
    if (i === 0) g.lineTo(x, y);
    else {
      const px = (i - 1) * step;
      g.quadraticCurveTo((px + x) / 2, Math.min(y, h * (0.4 + rng.next() * 0.3)), x, y);
    }
  }
  g.lineTo(w, h);
  g.closePath();
  g.fill();
  return c;
}

export function buildScenery(scene: Phaser.Scene, map: MapConfig, rng: Rng): SceneryHandles {
  const container = scene.add.container(0, 0).setDepth(0);

  // sky
  const skyKey = `sky_${map.id}`;
  if (!scene.textures.exists(skyKey)) {
    const c = document.createElement('canvas');
    c.width = 2; c.height = 720;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, map.palette.skyTop);
    grad.addColorStop(0.55, map.palette.haze);
    grad.addColorStop(1, map.palette.skyBottom);
    g.fillStyle = grad;
    g.fillRect(0, 0, 2, 720);
    scene.textures.addCanvas(skyKey, c);
  }
  const sky = scene.add.image(LOGICAL_W / 2, LOGICAL_H / 2, skyKey).setScale(LOGICAL_W / 2, LOGICAL_H / 720).setDepth(1).setOrigin(0.5, 0.5);
  sky.setDisplaySize(LOGICAL_W, LOGICAL_H);
  container.add(sky);

  // stars (moon map)
  const stars: Phaser.GameObjects.Image[] = [];
  if (map.id === 'moon') {
    if (!scene.textures.exists('starDot')) {
      const sc = document.createElement('canvas'); sc.width = 8; sc.height = 8;
      const sg = sc.getContext('2d')!;
      sg.fillStyle = '#ffffff'; sg.beginPath(); sg.arc(4, 4, 3, 0, Math.PI * 2); sg.fill();
      scene.textures.addCanvas('starDot', sc);
    }
    for (let i = 0; i < 46; i++) {
      const x = rng.range(0, LOGICAL_W);
      const y = rng.range(0, 360);
      const s = scene.add.image(x, y, 'starDot').setScale(rng.range(0.4, 1.1)).setDepth(2).setAlpha(rng.range(0.3, 0.9));
      stars.push(s); container.add(s);
    }
  }

  // moon (moon map) / sun (others)
  let moonGlow: Phaser.GameObjects.Image | null = null;
  const celestial = scene.add.container(map.id === 'moon' ? 980 : map.id === 'moor' ? 880 : 200, 150).setDepth(2);
  if (!scene.textures.exists('glowSoft')) scene.textures.addCanvas('glowSoft', glowCanvas('#ffffff'));
  if (map.id === 'moon') {
    const glow = scene.add.image(0, 0, 'glowSoft').setTint(0xe8e4d8).setScale(6).setAlpha(0.75).setDepth(1);
    const disc = scene.add.image(0, 0, 'glowSoft').setTint(0xf7f0d8).setScale(3.4).setDepth(2);
    // craters via small dark circles
    const craters = scene.add.container(0, 0).setDepth(3);
    for (const [dx, dy, s] of [[-22, -8, 0.24], [18, 14, 0.32], [6, -28, 0.18], [-14, 26, 0.16]] as const) {
      const cr = scene.add.circle(dx ?? 0, dy ?? 0, 22 * (s ?? 1) * 2, 0xd8cfb4, 0.9).setAlpha(0.5);
      craters.add(cr);
    }
    celestial.add([glow, disc, craters]);
    moonGlow = glow;
  } else {
    const glow = scene.add.image(0, 0, 'glowSoft').setTint(Phaser.Display.Color.HexStringToColor(map.palette.sun).color as number).setScale(7).setAlpha(0.9).setDepth(1);
    const disc = scene.add.circle(0, 0, 46, Phaser.Display.Color.HexStringToColor(map.palette.sun).color as number, 1).setDepth(2);
    celestial.add([glow, disc]);
  }
  container.add(celestial);

  // far hills
  const farKey = `hills_far_${map.id}`;
  if (!scene.textures.exists(farKey)) {
    const c = hillPathCanvas(1600, 220, 7, rng, map.palette.farHills);
    scene.textures.addCanvas(farKey, c);
  }
  const far = scene.add.image(LOGICAL_W / 2, 430, farKey).setOrigin(0.5, 1).setDepth(3).setScrollFactor(0.35, 0.35).setDisplaySize(1760, 250);
  container.add(far);

  // mid hills
  const midKey = `hills_mid_${map.id}`;
  if (!scene.textures.exists(midKey)) {
    const c = hillPathCanvas(1600, 180, 6, rng, map.palette.midHills);
    scene.textures.addCanvas(midKey, c);
  }
  const mid = scene.add.image(LOGICAL_W / 2, 520, midKey).setOrigin(0.5, 1).setDepth(4).setScrollFactor(0.6, 0.6).setDisplaySize(1760, 220);
  container.add(mid);

  // water strip (bottom area, above ground)
  const water = scene.add.graphics().setDepth(5);
  water.fillStyle(Phaser.Display.Color.HexStringToColor(map.palette.waterDeep).color, 1);
  water.fillRect(0, 560, LOGICAL_W, 60);
  water.fillStyle(Phaser.Display.Color.HexStringToColor(map.palette.water).color, 1);
  water.fillRect(0, 560, LOGICAL_W, 18);
  container.add(water);

  // water shimmer (animated highlight strips)
  const waterShimmer: Phaser.GameObjects.Image[] = [];
  if (!scene.textures.exists('shimmerStrip')) {
    const c = document.createElement('canvas'); c.width = 56; c.height = 8;
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 56, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.9)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grad; g.fillRect(0, 0, 56, 8);
    scene.textures.addCanvas('shimmerStrip', c);
  }
  for (let i = 0; i < 7; i++) {
    const x = rng.range(-40, LOGICAL_W);
    const y = 566 + rng.range(0, 48);
    const s = scene.add.image(x, y, 'shimmerStrip').setDepth(6).setAlpha(0.35 + rng.range(0, 0.4)).setScale(rng.range(0.7, 1.9), 1);
    waterShimmer.push(s); container.add(s);
  }

  // ground
  const ground = scene.add.graphics().setDepth(7);
  ground.fillStyle(Phaser.Display.Color.HexStringToColor(map.palette.ground).color, 1);
  ground.fillRect(0, 616, LOGICAL_W, 104);
  ground.fillStyle(Phaser.Display.Color.HexStringToColor(map.palette.groundDark).color, 1);
  ground.fillRect(0, 690, LOGICAL_W, 30);
  // grass tufts along the bottom edge
  for (let i = 0; i < 40; i++) {
    const x = rng.range(0, LOGICAL_W);
    const h = rng.range(10, 26);
    ground.lineStyle(2, Phaser.Display.Color.HexStringToColor(map.palette.groundDark).color, 1);
    ground.beginPath();
    ground.moveTo(x, 616);
    ground.lineTo(x, 616 - h);
    ground.strokePath();
  }
  container.add(ground);

  // fog banks
  const fogKey = `fog_${map.id}`;
  if (!scene.textures.exists(fogKey)) {
    scene.textures.addCanvas(fogKey, fogBankTexture(1024, 220, map.palette.fog));
  }
  const fogBanks: Phaser.GameObjects.Image[] = [];
  const fogCount = map.id === 'cliffs' ? 4 : 3;
  for (let i = 0; i < fogCount; i++) {
    const y = 560 + rng.range(-20, 40);
    const bank = scene.add.image(rng.range(0, LOGICAL_W), y, fogKey).setDepth(7.5).setAlpha(0.2 + rng.range(0, 0.22)).setDisplaySize(900 + rng.range(0, 260), 150 + rng.range(0, 60));
    fogBanks.push(bank); container.add(bank);
  }

  // fireflies (moon/moor)
  const fireflies: Phaser.GameObjects.Image[] = [];
  if (map.id === 'moon' || map.id === 'moor') {
    const ffKey = map.id === 'moon' ? 'fireflyGlow' : 'fireflyGlow';
    if (!scene.textures.exists(ffKey)) {
      const sc = document.createElement('canvas'); sc.width = 32; sc.height = 32;
      const sg = sc.getContext('2d')!;
      const grad = sg.createRadialGradient(16, 16, 1, 16, 16, 15);
      grad.addColorStop(0, '#eaffb0'); grad.addColorStop(0.5, '#c9d06b'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      sg.fillStyle = grad; sg.beginPath(); sg.arc(16, 16, 15, 0, Math.PI * 2); sg.fill();
      scene.textures.addCanvas(ffKey, sc);
    }
    for (let i = 0; i < 14; i++) {
      const f = scene.add.image(rng.range(80, 1200), rng.range(300, 620), ffKey).setDepth(7.8).setScale(rng.range(0.4, 0.9)).setAlpha(0.4 + rng.range(0, 0.5));
      fireflies.push(f); container.add(f);
    }
  }

  return { container, water, waterShimmer, fogBanks, stars, windmillBlades: null, moonGlow, fireflies, time: 0 };
}

function glowCanvas(color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = 128; c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 2, 64, 64, 63);
  grad.addColorStop(0, color);
  grad.addColorStop(0.4, color + '88');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  return c;
}

export function updateScenery(handles: SceneryHandles, dt: number, time: number): void {
  handles.time += dt;
  // drift fog banks slowly
  for (let i = 0; i < handles.fogBanks.length; i++) {
    const bank = handles.fogBanks[i]!;
    bank.x += dt * (6 + i * 2);
    if (bank.x > LOGICAL_W + 300) bank.x = -520;
  }
  // shimmer
  for (let i = 0; i < handles.waterShimmer.length; i++) {
    const s = handles.waterShimmer[i]!;
    s.x += dt * (10 + i * 3);
    s.alpha = 0.22 + 0.3 * (0.5 + 0.5 * Math.sin(time * 1.6 + i * 1.7));
    if (s.x > LOGICAL_W + 60) s.x = -60;
  }
  // stars twinkle
  for (let i = 0; i < handles.stars.length; i++) {
    const st = handles.stars[i]!;
    st.alpha = 0.3 + 0.6 * (0.5 + 0.5 * Math.sin(time * 1.3 + i * 0.9));
  }
  // moon glow pulse
  if (handles.moonGlow) {
    handles.moonGlow.alpha = 0.62 + 0.14 * Math.sin(time * 0.8);
  }
  // fireflies wander
  for (let i = 0; i < handles.fireflies.length; i++) {
    const f = handles.fireflies[i]!;
    f.x += Math.sin(time * (0.5 + i * 0.07) + i) * dt * 14;
    f.y += Math.cos(time * (0.4 + i * 0.05) + i * 2) * dt * 18;
    f.alpha = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(time * (1.1 + (i % 3) * 0.4) + i));
  }
}
