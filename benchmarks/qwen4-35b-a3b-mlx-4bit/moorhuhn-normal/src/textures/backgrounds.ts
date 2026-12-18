/**
 * Procedural background textures — one set per map, driven by MapDef:
 *  - `bg_<map>_sky`      1280x720 gradient sky with time-of-day dressing
 *  - `bg_<map>_far/mid/near` 1280x320 horizontally seamless silhouette
 *    bands (transparent above the ridge, bottom-anchored)
 *  - `fg_<map>_*`        1280x220 seamless near-black foreground silhouettes
 *
 * Seamlessness: ridge height profiles are sums of integer-frequency sines
 * over the canvas width, and every placed element is drawn wrapped at
 * x-W, x and x+W. Deterministic layout via createRng(hashSeed(...)).
 */

import type Phaser from 'phaser';
import { MAPS } from '../config/maps';
import type { MapDef } from '../config/maps';
import { createRng, hashSeed } from '../core/rng';
import type { Rng } from '../core/rng';
import {
  createTexture,
  fillCircle,
  fillEllipse,
  linearGradient,
  mixHex,
  radialGlow,
  rgba,
  roundRectPath,
  shade,
  starPath,
} from './index';
import type { Ctx } from './index';

const W = 1280;
const SKY_H = 720;
const LAYER_H = 320;
const FG_H = 220;

type LayerKind = 'far' | 'mid' | 'near';

/** Builds all background + foreground textures for all three maps. */
export function buildBackgroundTextures(scene: Phaser.Scene): void {
  for (const map of MAPS) {
    for (const layer of map.parallax) {
      const key = layer.texture;
      if (key.endsWith('_sky')) {
        buildSky(scene, map);
      } else if (key.endsWith('_far')) {
        buildSilhouetteLayer(scene, map, 'far');
      } else if (key.endsWith('_mid')) {
        buildSilhouetteLayer(scene, map, 'mid');
      } else if (key.endsWith('_near')) {
        buildSilhouetteLayer(scene, map, 'near');
      }
    }
    for (const key of map.foreground) {
      buildForeground(scene, map, key);
    }
  }
}

// --------------------------------------------------------------- helpers

function rngFor(map: MapDef, key: string): Rng {
  return createRng(hashSeed(`tex:${map.id}:${key}`));
}

/** Periodic height profile: sum of integer-harmonic sines (seamless). */
function makeRidge(rng: Rng, harmonics: number, baseAmp: number): (x: number) => number {
  const terms: Array<{ k: number; amp: number; phase: number }> = [];
  for (let i = 0; i < harmonics; i++) {
    terms.push({
      k: i + 1,
      amp: (baseAmp / Math.pow(i + 1, 1.15)) * rng.range(0.6, 1.4),
      phase: rng.next() * Math.PI * 2,
    });
  }
  return (x: number): number => {
    let y = 0;
    for (const t of terms) {
      y += t.amp * Math.sin((2 * Math.PI * t.k * x) / W + t.phase);
    }
    return y;
  };
}

/** Fills a ridge silhouette from its top profile down to the canvas bottom. */
function fillRidge(
  ctx: Ctx,
  profile: (x: number) => number,
  baseY: number,
  color: number,
  h: number,
): void {
  ctx.beginPath();
  ctx.moveTo(0, baseY + profile(0));
  for (let x = 8; x <= W; x += 8) {
    ctx.lineTo(x, baseY + profile(x));
  }
  ctx.lineTo(W, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = rgba(color, 1);
  ctx.fill();
  // Soft top highlight.
  ctx.strokeStyle = rgba(mixHex(color, 0xffffff, 0.22), 0.3);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, baseY + profile(0));
  for (let x = 8; x <= W; x += 8) {
    ctx.lineTo(x, baseY + profile(x));
  }
  ctx.stroke();
}

/** Wavy bottom strip in a ground tone (periodic top edge = seamless). */
function fillGroundStrip(
  ctx: Ctx,
  rng: Rng,
  color: number,
  h: number,
  topY: number,
  amp: number,
): void {
  const profile = makeRidge(rng, 3, amp);
  ctx.beginPath();
  ctx.moveTo(0, topY + profile(0));
  for (let x = 16; x <= W; x += 16) {
    ctx.lineTo(x, topY + profile(x));
  }
  ctx.lineTo(W, h);
  ctx.lineTo(0, h);
  ctx.closePath();
  ctx.fillStyle = rgba(color, 1);
  ctx.fill();
}

/** Runs a draw callback at x-W, x and x+W for seamless wrapping. */
function wrapped(x: number, draw: (px: number) => void): void {
  draw(x - W);
  draw(x);
  draw(x + W);
}

// ------------------------------------------------------------------- sky

function buildSky(scene: Phaser.Scene, map: MapDef): void {
  const key = `bg_${map.id}_sky`;
  const tex = createTexture(scene, key, W, SKY_H);
  if (!tex) return;
  const ctx = tex.context;
  const p = map.palette;
  const rng = rngFor(map, key);

  // Base gradient.
  ctx.fillStyle = linearGradient(ctx, 0, 0, 0, SKY_H, [
    [0, rgba(p.skyTop)],
    [0.55, rgba(mixHex(p.skyTop, p.skyBottom, 0.55))],
    [1, rgba(p.skyBottom)],
  ]);
  ctx.fillRect(0, 0, W, SKY_H);

  if (map.timeOfDay === 'dusk') {
    drawDuskSky(ctx, map, rng);
  } else if (map.timeOfDay === 'day') {
    drawDaySky(ctx, map, rng);
  } else {
    drawNightSky(ctx, map, rng);
  }
}

function drawDuskSky(ctx: Ctx, map: MapDef, rng: Rng): void {
  const p = map.palette;
  // Low warm sun over the horizon.
  const sunX = W * 0.26;
  const sunY = SKY_H * 0.76;
  radialGlow(ctx, sunX, sunY, 300, p.accent, 0.5);
  radialGlow(ctx, sunX, sunY, 130, p.light, 0.65);
  fillCircle(ctx, sunX, sunY, 52, rgba(mixHex(p.light, 0xffffff, 0.35), 0.95));
  fillCircle(ctx, sunX, sunY, 38, rgba(0xfff2d0, 0.9));
  // Cloud bands (stretched, wind-torn).
  for (let i = 0; i < 9; i++) {
    const cx = rng.range(0, W);
    const cy = rng.range(60, SKY_H * 0.62);
    const rx = rng.range(140, 340);
    const ry = rng.range(9, 22);
    const tone = mixHex(p.skyTop, p.skyBottom, rng.range(0.25, 0.7));
    fillEllipse(ctx, cx, cy, rx, ry, rgba(tone, rng.range(0.3, 0.55)));
    fillEllipse(
      ctx,
      cx + rx * 0.2,
      cy - ry * 0.5,
      rx * 0.6,
      ry * 0.55,
      rgba(mixHex(tone, p.light, 0.25), 0.3),
    );
  }
  // Mist bands near the horizon.
  for (let i = 0; i < 4; i++) {
    const cy = SKY_H * (0.7 + i * 0.07);
    fillEllipse(
      ctx,
      rng.range(0, W),
      cy,
      rng.range(300, 560),
      rng.range(10, 20),
      rgba(p.fog, 0.14),
    );
  }
}

function drawDaySky(ctx: Ctx, map: MapDef, rng: Rng): void {
  const p = map.palette;
  // Bright sun glow, high and soft.
  radialGlow(ctx, W * 0.72, SKY_H * 0.16, 260, p.light, 0.4);
  fillCircle(ctx, W * 0.72, SKY_H * 0.16, 44, rgba(0xfffdf2, 0.9));
  // Puffy clouds: clusters of white ellipses.
  for (let i = 0; i < 7; i++) {
    const cx = rng.range(0, W);
    const cy = rng.range(70, SKY_H * 0.5);
    const s = rng.range(0.7, 1.5);
    const puffs: ReadonlyArray<readonly [number, number, number]> = [
      [0, 0, 60],
      [-52, 12, 40],
      [50, 10, 44],
      [-20, -22, 38],
      [26, -18, 34],
    ];
    for (const [ox, oy, pr] of puffs) {
      fillEllipse(
        ctx,
        cx + ox * s,
        cy + oy * s,
        pr * s,
        pr * s * 0.62,
        rgba(0xfdfefe, rng.range(0.55, 0.8)),
      );
    }
    fillEllipse(ctx, cx, cy + 22 * s, 80 * s, 12 * s, rgba(mixHex(0xfdfefe, p.far, 0.25), 0.35));
  }
  // Gull silhouettes.
  ctx.strokeStyle = rgba(shade(p.far, -0.35), 0.6);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  for (let i = 0; i < 8; i++) {
    const gx = rng.range(60, W - 60);
    const gy = rng.range(SKY_H * 0.2, SKY_H * 0.55);
    const s = rng.range(0.7, 1.3);
    ctx.beginPath();
    ctx.moveTo(gx - 9 * s, gy);
    ctx.quadraticCurveTo(gx - 4.5 * s, gy - 6 * s, gx, gy);
    ctx.quadraticCurveTo(gx + 4.5 * s, gy - 6 * s, gx + 9 * s, gy);
    ctx.stroke();
  }
  // Sea haze near the bottom.
  ctx.fillStyle = linearGradient(ctx, 0, SKY_H * 0.8, 0, SKY_H, [
    [0, rgba(p.fog, 0)],
    [1, rgba(p.fog, 0.35)],
  ]);
  ctx.fillRect(0, SKY_H * 0.8, W, SKY_H * 0.2);
}

function drawNightSky(ctx: Ctx, map: MapDef, rng: Rng): void {
  const p = map.palette;
  // Stars.
  for (let i = 0; i < 110; i++) {
    const x = rng.range(0, W);
    const y = rng.range(0, SKY_H * 0.85);
    const r = rng.range(0.6, 1.9);
    fillCircle(ctx, x, y, r, rgba(0xe8f2ff, rng.range(0.3, 0.9)));
  }
  // A few sparkle stars.
  for (let i = 0; i < 7; i++) {
    const x = rng.range(40, W - 40);
    const y = rng.range(30, SKY_H * 0.5);
    starPath(ctx, x, y, 4, rng.range(4, 7), 1.2, rng.range(0, Math.PI));
    ctx.fillStyle = rgba(0xf4faff, 0.85);
    ctx.fill();
  }
  // Big moon.
  const mx = W * 0.74;
  const my = SKY_H * 0.2;
  radialGlow(ctx, mx, my, 230, 0xbfe8ff, 0.3);
  fillCircle(ctx, mx, my, 66, rgba(0xe9f1ff, 0.98));
  fillCircle(ctx, mx - 20, my - 14, 12, rgba(0xc9d6ea, 0.55));
  fillCircle(ctx, mx + 16, my + 10, 9, rgba(0xc9d6ea, 0.5));
  fillCircle(ctx, mx + 2, my + 28, 6, rgba(0xc9d6ea, 0.45));
  fillCircle(ctx, mx - 26, my + 22, 5, rgba(0xc9d6ea, 0.4));
  // Aurora ribbons.
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const x0 = W * (0.12 + i * 0.22) + rng.range(-40, 40);
    ctx.strokeStyle = rgba(p.accent, rng.range(0.08, 0.15));
    ctx.lineWidth = rng.range(34, 58);
    ctx.beginPath();
    ctx.moveTo(x0, SKY_H * 0.06);
    ctx.bezierCurveTo(x0 + 70, SKY_H * 0.24, x0 - 50, SKY_H * 0.4, x0 + 40, SKY_H * 0.58);
    ctx.stroke();
  }
  // Low mist.
  for (let i = 0; i < 4; i++) {
    fillEllipse(
      ctx,
      rng.range(0, W),
      SKY_H * rng.range(0.72, 0.92),
      rng.range(280, 520),
      rng.range(12, 22),
      rgba(p.fog, 0.1),
    );
  }
}

// -------------------------------------------------------- silhouette layers

function buildSilhouetteLayer(scene: Phaser.Scene, map: MapDef, kind: LayerKind): void {
  const key = `bg_${map.id}_${kind}`;
  const tex = createTexture(scene, key, W, LAYER_H);
  if (!tex) return;
  const ctx = tex.context;
  const rng = rngFor(map, key);

  if (kind === 'far') {
    buildFarLayer(ctx, map, rng);
  } else if (kind === 'mid') {
    buildMidLayer(ctx, map, rng);
  } else {
    buildNearLayer(ctx, map, rng);
  }
  tex.refresh();
}

function buildFarLayer(ctx: Ctx, map: MapDef, rng: Rng): void {
  const p = map.palette;
  // Two low-contrast distant ridges.
  const back = makeRidge(rng, 3, 26);
  fillRidge(ctx, back, LAYER_H * 0.42, mixHex(p.far, 0xffffff, 0.14), LAYER_H);
  const front = makeRidge(rng, 4, 30);
  fillRidge(ctx, front, LAYER_H * 0.58, p.far, LAYER_H);
  // Faint atmospheric haze over the base.
  ctx.fillStyle = linearGradient(ctx, 0, LAYER_H * 0.6, 0, LAYER_H, [
    [0, rgba(p.fog, 0)],
    [1, rgba(p.fog, 0.12)],
  ]);
  ctx.fillRect(0, LAYER_H * 0.6, W, LAYER_H * 0.4);
  // Very bottom ground hint.
  fillGroundStrip(ctx, rng, mixHex(p.far, p.ground, 0.35), LAYER_H, LAYER_H - 14, 5);
}

function buildMidLayer(ctx: Ctx, map: MapDef, rng: Rng): void {
  const p = map.palette;
  const back = makeRidge(rng, 3, 34);
  const backY = LAYER_H * 0.4;
  fillRidge(ctx, back, backY, mixHex(p.mid, 0xffffff, 0.1), LAYER_H);
  const front = makeRidge(rng, 4, 42);
  const frontY = LAYER_H * 0.6;
  fillRidge(ctx, front, frontY, p.mid, LAYER_H);

  // Sparse decorations on the front ridge (wrapped for seamlessness).
  const dark = shade(p.mid, -0.35);
  const count = 9;
  for (let i = 0; i < count; i++) {
    const x = ((i + 0.5) / count) * W + rng.range(-40, 40);
    const y = frontY + front(x);
    const s = rng.range(0.8, 1.3);
    wrapped(x, (px) => {
      if (map.id === 'nebelmoor') {
        if (rng.next() < 0.6) drawRoundTree(ctx, px, y, s, dark, mixHex(p.mid, p.accent, 0.15));
        else drawRock(ctx, px, y, s, dark);
      } else if (map.id === 'sturmklippen') {
        if (rng.next() < 0.5) drawCliffBump(ctx, px, y, s, dark);
        else drawRock(ctx, px, y, s, dark);
      } else {
        if (rng.next() < 0.55) drawDeadTree(ctx, px, y, s, dark);
        else drawStandingStone(ctx, px, y, s, dark);
      }
    });
  }
  fillGroundStrip(ctx, rng, mixHex(p.mid, p.ground, 0.5), LAYER_H, LAYER_H - 16, 6);
}

function buildNearLayer(ctx: Ctx, map: MapDef, rng: Rng): void {
  const p = map.palette;
  const ridge = makeRidge(rng, 4, 30);
  const ridgeY = LAYER_H * 0.52;
  fillRidge(ctx, ridge, ridgeY, p.near, LAYER_H);
  const second = makeRidge(rng, 3, 22);
  fillRidge(ctx, second, LAYER_H * 0.72, shade(p.near, -0.18), LAYER_H);

  // Tufts along the ridge: heather dots, grass fans, reeds.
  const tuftColor = mixHex(p.near, p.accent, 0.22);
  const blade = shade(p.near, -0.3);
  for (let i = 0; i < 26; i++) {
    const x = ((i + 0.5) / 26) * W + rng.range(-22, 22);
    const y = ridgeY + ridge(x) + rng.range(2, 26);
    const s = rng.range(0.7, 1.25);
    const kindRoll = rng.next();
    // Pre-compute heather dot offsets so wrapped copies match exactly.
    const dots: Array<{ ox: number; oy: number; r: number }> = [];
    for (let j = 0; j < 5; j++) {
      dots.push({ ox: rng.range(-6, 6) * s, oy: rng.range(0, 8) * s, r: rng.range(1.4, 2.6) * s });
    }
    wrapped(x, (px) => {
      if (kindRoll < 0.4) {
        // Heather: cluster of tiny dots.
        for (const dot of dots) {
          fillCircle(ctx, px + dot.ox, y - dot.oy, dot.r, rgba(tuftColor, 0.85));
        }
      } else if (kindRoll < 0.75) {
        // Grass fan.
        ctx.strokeStyle = rgba(blade, 0.9);
        ctx.lineWidth = 1.6 * s;
        ctx.lineCap = 'round';
        for (let j = -2; j <= 2; j++) {
          ctx.beginPath();
          ctx.moveTo(px, y);
          ctx.quadraticCurveTo(
            px + j * 2.5 * s,
            y - 7 * s,
            px + j * 4.5 * s,
            y - 12 * s - Math.abs(j),
          );
          ctx.stroke();
        }
      } else {
        // Reed with a small head.
        ctx.strokeStyle = rgba(blade, 0.9);
        ctx.lineWidth = 1.8 * s;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(px, y);
        ctx.quadraticCurveTo(px + 2 * s, y - 12 * s, px + 4 * s, y - 22 * s);
        ctx.stroke();
        fillEllipse(ctx, px + 4 * s, y - 24 * s, 2.2 * s, 5 * s, rgba(shade(p.near, -0.45), 0.95));
      }
    });
  }
  fillGroundStrip(ctx, rng, p.ground, LAYER_H, LAYER_H - 20, 7);
}

// ------------------------------------------------- layer decoration pieces

function drawRoundTree(
  ctx: Ctx,
  x: number,
  y: number,
  s: number,
  dark: number,
  light: number,
): void {
  ctx.strokeStyle = rgba(dark, 1);
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x, y - 14 * s);
  ctx.stroke();
  fillCircle(ctx, x, y - 22 * s, 11 * s, rgba(dark, 1));
  fillCircle(ctx, x - 6 * s, y - 18 * s, 8 * s, rgba(dark, 1));
  fillCircle(ctx, x + 6 * s, y - 19 * s, 8 * s, rgba(dark, 1));
  fillCircle(ctx, x - 3 * s, y - 26 * s, 4 * s, rgba(light, 0.5));
}

function drawDeadTree(ctx: Ctx, x: number, y: number, s: number, dark: number): void {
  ctx.strokeStyle = rgba(dark, 1);
  ctx.lineWidth = 3.2 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + 2 * s, y - 16 * s, x - 1 * s, y - 30 * s);
  ctx.stroke();
  ctx.lineWidth = 2 * s;
  ctx.beginPath();
  ctx.moveTo(x, y - 16 * s);
  ctx.lineTo(x - 9 * s, y - 26 * s);
  ctx.moveTo(x + 1 * s, y - 22 * s);
  ctx.lineTo(x + 9 * s, y - 30 * s);
  ctx.moveTo(x - 1 * s, y - 30 * s);
  ctx.lineTo(x + 5 * s, y - 38 * s);
  ctx.stroke();
}

function drawRock(ctx: Ctx, x: number, y: number, s: number, dark: number): void {
  fillEllipse(ctx, x, y - 4 * s, 13 * s, 8 * s, rgba(dark, 1));
  fillEllipse(ctx, x - 3 * s, y - 7 * s, 6 * s, 3.5 * s, rgba(mixHex(dark, 0xffffff, 0.3), 0.5));
}

function drawCliffBump(ctx: Ctx, x: number, y: number, s: number, dark: number): void {
  ctx.beginPath();
  ctx.moveTo(x - 18 * s, y);
  ctx.lineTo(x - 10 * s, y - 20 * s);
  ctx.lineTo(x - 2 * s, y - 12 * s);
  ctx.lineTo(x + 6 * s, y - 26 * s);
  ctx.lineTo(x + 16 * s, y);
  ctx.closePath();
  ctx.fillStyle = rgba(dark, 1);
  ctx.fill();
  ctx.strokeStyle = rgba(mixHex(dark, 0xffffff, 0.25), 0.4);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x - 10 * s, y - 20 * s);
  ctx.lineTo(x - 2 * s, y - 12 * s);
  ctx.lineTo(x + 6 * s, y - 26 * s);
  ctx.stroke();
}

function drawStandingStone(ctx: Ctx, x: number, y: number, s: number, dark: number): void {
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y);
  ctx.lineTo(x - 5 * s, y - 20 * s);
  ctx.quadraticCurveTo(x, y - 26 * s, x + 5 * s, y - 20 * s);
  ctx.lineTo(x + 6 * s, y);
  ctx.closePath();
  ctx.fillStyle = rgba(dark, 1);
  ctx.fill();
  fillEllipse(ctx, x - 2 * s, y - 16 * s, 2 * s, 5 * s, rgba(mixHex(dark, 0xffffff, 0.3), 0.4));
}

// ------------------------------------------------------------- foreground

function buildForeground(scene: Phaser.Scene, map: MapDef, key: string): void {
  const tex = createTexture(scene, key, W, FG_H);
  if (!tex) return;
  const ctx = tex.context;
  const rng = rngFor(map, key);
  const silhouette = shade(map.palette.near, -0.62);

  if (key.endsWith('_reeds')) {
    drawFgReeds(ctx, rng, silhouette, null);
  } else if (key.endsWith('_grass')) {
    drawFgGrass(ctx, rng, silhouette);
  } else if (key.endsWith('_rocks')) {
    drawFgRocks(ctx, rng, silhouette, map);
  } else if (key.endsWith('_glow')) {
    // Glowing variant: reeds plus accent glow dots.
    drawFgReeds(ctx, rng, silhouette, map);
  }
  tex.refresh();
}

function drawFgReeds(ctx: Ctx, rng: Rng, silhouette: number, glowMap: MapDef | null): void {
  ctx.lineCap = 'round';
  const stems = 46;
  for (let i = 0; i < stems; i++) {
    const x = rng.range(0, W);
    const hgt = rng.range(FG_H * 0.35, FG_H * 0.92);
    const bend = rng.range(-18, 18);
    const lw = rng.range(2.4, 4.2);
    const cattail = rng.next() < 0.3;
    wrapped(x, (px) => {
      ctx.strokeStyle = rgba(silhouette, 0.96);
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(px, FG_H);
      ctx.quadraticCurveTo(px + bend * 0.4, FG_H - hgt * 0.6, px + bend, FG_H - hgt);
      ctx.stroke();
      if (cattail) {
        ctx.save();
        ctx.translate(px + bend, FG_H - hgt);
        ctx.rotate(bend * 0.012);
        roundRectPath(ctx, -lw * 0.9, -hgt * 0.16, lw * 1.8, hgt * 0.16, lw);
        ctx.fillStyle = rgba(silhouette, 0.96);
        ctx.fill();
        ctx.restore();
      }
    });
  }
  // Broad leaves at the base.
  ctx.strokeStyle = rgba(silhouette, 0.9);
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const x = rng.range(0, W);
    const s = rng.next() < 0.5 ? -1 : 1;
    const drop = rng.range(0, 20);
    wrapped(x, (px) => {
      ctx.beginPath();
      ctx.moveTo(px, FG_H);
      ctx.quadraticCurveTo(px + s * 20, FG_H - 30, px + s * 42, FG_H - 52 - drop);
      ctx.stroke();
    });
  }
  // Glowing dots for the mondbruch foreground.
  if (glowMap) {
    const accent = glowMap.palette.accent;
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, W);
      const y = rng.range(FG_H * 0.15, FG_H * 0.95);
      const r = rng.range(5, 11);
      wrapped(x, (px) => {
        radialGlow(ctx, px, y, r * 2, accent, 0.55);
        fillCircle(ctx, px, y, r * 0.35, rgba(mixHex(accent, 0xffffff, 0.5), 0.95));
      });
    }
  }
}

function drawFgGrass(ctx: Ctx, rng: Rng, silhouette: number): void {
  ctx.lineCap = 'round';
  const tufts = 64;
  for (let i = 0; i < tufts; i++) {
    const x = rng.range(0, W);
    const blades = Math.floor(rng.range(4, 7));
    const base = rng.range(24, 62);
    // Pre-compute blade shapes so every wrapped copy is identical.
    const bladeSpecs: Array<{ s: number; hgt: number; lw: number }> = [];
    for (let b = 0; b < blades; b++) {
      bladeSpecs.push({
        s: (b / (blades - 1) - 0.5) * 2,
        hgt: base * rng.range(0.7, 1.15),
        lw: rng.range(2, 3.4),
      });
    }
    wrapped(x, (px) => {
      ctx.strokeStyle = rgba(silhouette, 0.95);
      for (const blade of bladeSpecs) {
        ctx.lineWidth = blade.lw;
        ctx.beginPath();
        ctx.moveTo(px + blade.s * 4, FG_H);
        ctx.quadraticCurveTo(
          px + blade.s * 10,
          FG_H - blade.hgt * 0.6,
          px + blade.s * 20,
          FG_H - blade.hgt,
        );
        ctx.stroke();
      }
    });
  }
}

function drawFgRocks(ctx: Ctx, rng: Rng, silhouette: number, map: MapDef): void {
  const highlight = mixHex(silhouette, map.palette.light, 0.16);
  const mounds = 9;
  for (let i = 0; i < mounds; i++) {
    const x = ((i + 0.5) / mounds) * W + rng.range(-50, 50);
    const rx = rng.range(55, 130);
    const ry = rng.range(28, 66);
    const jag = rng.next() < 0.5;
    wrapped(x, (px) => {
      ctx.beginPath();
      if (jag) {
        // Angular rock silhouette.
        ctx.moveTo(px - rx, FG_H);
        ctx.lineTo(px - rx * 0.7, FG_H - ry * 0.7);
        ctx.lineTo(px - rx * 0.35, FG_H - ry * 0.55);
        ctx.lineTo(px - rx * 0.05, FG_H - ry);
        ctx.lineTo(px + rx * 0.4, FG_H - ry * 0.6);
        ctx.lineTo(px + rx * 0.75, FG_H - ry * 0.8);
        ctx.lineTo(px + rx, FG_H);
      } else {
        ctx.ellipse(px, FG_H, rx, ry, 0, Math.PI, 0);
        ctx.closePath();
      }
      ctx.closePath();
      ctx.fillStyle = rgba(silhouette, 0.97);
      ctx.fill();
      // Top facet highlight.
      ctx.strokeStyle = rgba(highlight, 0.35);
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      if (jag) {
        ctx.moveTo(px - rx * 0.7, FG_H - ry * 0.7);
        ctx.lineTo(px - rx * 0.35, FG_H - ry * 0.55);
        ctx.lineTo(px - rx * 0.05, FG_H - ry);
      } else {
        ctx.ellipse(px, FG_H, rx * 0.92, ry * 0.92, 0, Math.PI * 1.15, Math.PI * 1.85);
      }
      ctx.stroke();
    });
  }
}
