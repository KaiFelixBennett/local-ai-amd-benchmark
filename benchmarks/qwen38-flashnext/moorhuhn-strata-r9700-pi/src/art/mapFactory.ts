/** Sky, ground and weather textures for the three maps. */

import Phaser from 'phaser';
import { MAPS, type MapDef } from '../config/maps';
import { Rng } from '../core/rng';
import { cloudPuff, glowDisc, hillSilhouette, makeCanvas, reedCluster, registerTexture } from './canvasKit';
import { withAlpha, mix, type ArtPalette } from './palette';

export function mapSkyKey(map: MapDef): string {
  return `tex.sky.${map.id}`;
}
export function mapGroundKey(map: MapDef): string {
  return `tex.ground.${map.id}`;
}

export function buildMapTextures(
  scene: Phaser.Scene,
  map: MapDef,
  palette: ArtPalette,
  stats: { textures: number },
): void {
  const W = 1280;
  const H = 720;

  const skyKey = mapSkyKey(map);
  if (!scene.textures.exists(skyKey)) {
    const surface = makeCanvas(W, H);
    const ctx = surface.ctx;
    const rng = new Rng(map.id.length * 3301);
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    for (const stop of map.sky.stops) grad.addColorStop(stop.at, palette.color(stop.color));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // horizon haze
    const haze = ctx.createLinearGradient(0, H * 0.42, 0, H * 0.8);
    haze.addColorStop(0, withAlpha(palette.color(map.palette.haze), 0));
    haze.addColorStop(1, withAlpha(palette.color(map.palette.haze), 0.5));
    ctx.fillStyle = haze;
    ctx.fillRect(0, H * 0.42, W, H * 0.4);

    // sun or moon
    const orb = map.sky.orb;
    const cx = W * orb.x;
    const cy = H * orb.y;
    glowDisc(ctx, cx, cy, orb.r * 3.4, orb.glow, 0.45);
    ctx.fillStyle = withAlpha(palette.color(orb.color), 0.92);
    ctx.beginPath();
    ctx.arc(cx, cy, orb.r, 0, Math.PI * 2);
    ctx.fill();
    if (orb.kind === 'moon') {
      ctx.fillStyle = withAlpha('#c6cfe0', 0.5);
      for (let i = 0; i < 6; i++) {
        const a = rng.float(0, Math.PI * 2);
        const d = rng.float(3, orb.r * 0.7);
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d, rng.float(3, orb.r * 0.18), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    for (let i = 0; i < map.sky.stars; i++) {
      const x = rng.float(0, W);
      const y = rng.float(0, H * 0.62);
      const r = rng.chance(0.12) ? rng.float(1.4, 2.2) : rng.float(0.5, 1.2);
      ctx.globalAlpha = rng.float(0.25, 0.95);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // drifting cloud puffs baked into the sky for depth
    for (let i = 0; i < Math.min(6, map.sky.clouds.count); i++) {
      cloudPuff(ctx, rng.float(80, W - 80), rng.float(40, H * 0.42), rng.float(38, 86), palette.color(map.sky.clouds.color), rng);
    }
    registerTexture(scene, skyKey, surface);
    stats.textures += 1;
  }

  const groundKey = mapGroundKey(map);
  if (!scene.textures.exists(groundKey)) {
    const w = 1600;
    const h = 300;
    const surface = makeCanvas(w, h);
    const ctx = surface.ctx;
    const rng = new Rng(map.id.length * 811 + 3);
    const grad = ctx.createLinearGradient(0, 0, 0, h);
    grad.addColorStop(0, palette.color(map.palette.grass));
    grad.addColorStop(1, palette.color(map.palette.groundDark));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
    hillSilhouette(ctx, w, h * 0.2, h * 0.16, withAlpha(palette.color(map.palette.grassDark), 0.9), rng, 40);
    // mottled soil and dry patches so the field is not a flat slab
    for (let i = 0; i < 26; i++) {
      const x = rng.float(0, w);
      const y = rng.float(h * 0.24, h);
      const rx = rng.float(60, 240);
      const light = rng.float(0, 1) > 0.55;
      const tint = light
        ? palette.color(mix(map.palette.grass, '#c8d18a', 0.35))
        : palette.color(mix(map.palette.grassDark, '#141c10', 0.3));
      glowDisc(ctx, x, y, rx, tint, light ? 0.1 : 0.16);
    }
    for (let i = 0; i < 8; i++) {
      const x = rng.float(0, w);
      const y = rng.float(h * 0.5, h * 0.98);
      ctx.fillStyle = withAlpha(palette.color(mix(map.palette.groundDark, '#0e130b', 0.4)), 0.22);
      ctx.beginPath();
      ctx.ellipse(x, y, rng.float(90, 260), rng.float(10, 26), 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = withAlpha(palette.color(map.palette.grassDark), 0.5);
    ctx.lineWidth = 2;
    for (let i = 0; i < 110; i++) {
      const x = rng.float(0, w);
      const y = rng.float(h * 0.3, h);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rng.float(-9, 9), y - rng.float(6, 22));
      ctx.stroke();
    }
    // lighter blades catch the low light and give the field texture at night
    ctx.strokeStyle = withAlpha(palette.color(mix(map.palette.grass, '#e8f0c0', 0.4)), 0.32);
    for (let i = 0; i < 60; i++) {
      const x = rng.float(0, w);
      const y = rng.float(h * 0.45, h);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + rng.float(-7, 7), y - rng.float(8, 20));
      ctx.stroke();
    }
    reedCluster(ctx, w * 0.12, h * 0.92, h * 0.5, palette.color(map.palette.reed), rng, 8);
    reedCluster(ctx, w * 0.72, h * 0.95, h * 0.42, palette.color(map.palette.reedDark), rng, 7);
    // blend the horizon: fade the top of the meadow into the hill silhouettes
    ctx.globalCompositeOperation = 'destination-out';
    const fade = ctx.createLinearGradient(0, 0, 0, h * 0.55);
    fade.addColorStop(0, 'rgba(0,0,0,1)');
    fade.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h * 0.55);
    ctx.globalCompositeOperation = 'source-over';
    registerTexture(scene, groundKey, surface);
    stats.textures += 1;
  }
}

export function buildWeatherTextures(scene: Phaser.Scene, stats: { textures: number }): void {
  // rain sheets: sparse wind-slanted streaks on wrap-safe 512px tiles, one per
  // map so tiling never reads as a striped CRT pattern
  for (const map of Object.values(MAPS)) {
    const key = `tex.rain.${map.id}`;
    if (scene.textures.exists(key)) continue;
    const size = 512;
    const surface = makeCanvas(size, size);
    const ctx = surface.ctx;
    const rng = new Rng(90210 + map.id.length * 977);
    const slant = Math.min(30, map.weather.wind * 0.16);
    const count = map.weather.rain === 'heavy' ? 30 : 18;
    ctx.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const x = rng.float(0, size);
      const y = rng.float(0, size);
      const len = rng.float(46, 110);
      const alpha = rng.float(0.1, 0.42);
      const dx = slant * (len / 90);
      const grad = ctx.createLinearGradient(x, y, x - dx, y + len);
      grad.addColorStop(0, 'rgba(205,230,248,0)');
      grad.addColorStop(0.35, `rgba(214,236,250,${alpha})`);
      grad.addColorStop(1, 'rgba(228,244,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = rng.float(1, 2.1);
      for (const off of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(x + off, y);
        ctx.lineTo(x + off - dx, y + len);
        ctx.stroke();
      }
    }
    registerTexture(scene, key, surface);
    stats.textures += 1;
  }
  // snow / spore flake
  if (!scene.textures.exists('tex.flake')) {
    const surface = makeCanvas(16, 16);
    glowDisc(surface.ctx, 8, 8, 8, '#ffffff', 0.85);
    registerTexture(scene, 'tex.flake', surface);
    stats.textures += 1;
  }
  // soft fog puff (seamless: wrapped puffs + radial falloff so no rectangle edges)
  if (!scene.textures.exists('tex.fog')) {
    const size = 512;
    const surface = makeCanvas(size, size);
    const rng = new Rng(31337);
    for (let i = 0; i < 12; i++) {
      const x = rng.float(0, size);
      const y = rng.float(size * 0.3, size * 0.72);
      const r = rng.float(size * 0.13, size * 0.23);
      for (const dx of [-size, 0, size]) {
        cloudPuff(surface.ctx, x + dx, y, r, '#eef3f6', rng);
      }
    }
    const ctx = surface.ctx;
    ctx.globalCompositeOperation = 'destination-in';
    const mask = ctx.createRadialGradient(size / 2, size / 2, size * 0.12, size / 2, size / 2, size * 0.52);
    mask.addColorStop(0, 'rgba(255,255,255,1)');
    mask.addColorStop(0.72, 'rgba(255,255,255,0.85)');
    mask.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'source-over';
    registerTexture(scene, 'tex.fog', surface);
    stats.textures += 1;
  }
  // dust mote
  if (!scene.textures.exists('tex.mote')) {
    const surface = makeCanvas(12, 12);
    glowDisc(surface.ctx, 6, 6, 6, '#ffe6b8', 0.6);
    registerTexture(scene, 'tex.mote', surface);
    stats.textures += 1;
  }
  // lightning bolt (used by thunder event)
  if (!scene.textures.exists('tex.bolt')) {
    const w = 220;
    const h = 700;
    const surface = makeCanvas(w, h);
    const ctx = surface.ctx;
    ctx.strokeStyle = 'rgba(230,246,255,0.95)';
    ctx.lineWidth = 8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(w * 0.6, 0);
    ctx.lineTo(w * 0.35, h * 0.32);
    ctx.lineTo(w * 0.62, h * 0.36);
    ctx.lineTo(w * 0.3, h * 0.72);
    ctx.lineTo(w * 0.55, h * 0.74);
    ctx.lineTo(w * 0.38, h);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(150,210,255,0.5)';
    ctx.lineWidth = 22;
    ctx.stroke();
    registerTexture(scene, 'tex.bolt', surface);
    stats.textures += 1;
  }
  // firefly dot
  if (!scene.textures.exists('tex.firefly')) {
    const surface = makeCanvas(18, 18);
    glowDisc(surface.ctx, 9, 9, 9, '#ffe066', 0.9);
    registerTexture(scene, 'tex.firefly', surface);
    stats.textures += 1;
  }
}
