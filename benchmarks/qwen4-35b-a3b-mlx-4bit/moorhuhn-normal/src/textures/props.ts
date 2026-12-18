/**
 * Procedural prop textures — one instantly recognizable cartoon object per
 * PropDef (key = `prop_<id>`). Canvas size derives from the hitbox:
 * `2 * max(rx, ry) + 56`, minimum 72. Objects are centered; decorations
 * (windmill blades, glows, hats) may extend beyond the hitbox ellipse.
 *
 * All drawing is Canvas 2D with cel shading, dark outlines and texture
 * details (wood grain, stone speckles, rivets). No text, no blood.
 */

import type Phaser from 'phaser';
import { PROPS } from '../config/props';
import type { PropDef } from '../config/props';
import type { PropId } from '../core/types';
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
  strokeOutline,
} from './index';
import type { Ctx } from './index';

type PropDrawer = (ctx: Ctx, w: number, h: number, def: PropDef) => void;

const DRAWERS: Record<PropId, PropDrawer> = {
  // Nebelmoor
  windmill: drawWindmill,
  weathervane: drawWeathervane,
  lantern: drawLantern,
  bucket: drawBucket,
  bell: drawBell,
  scarecrow: drawScarecrow,
  cans: drawCans,
  sign: drawSign,
  cart: drawCart,
  pumpkin: drawPumpkin,
  mushroom: drawMushroom,
  bottle: drawBottle,
  water: drawWater,
  treehole: drawTreehole,
  reeds: drawReeds,
  fireflies: drawFireflies,
  wisp: drawWisp,
  // Sturmklippen
  lighthouse_lamp: drawLighthouseLamp,
  lens: drawLens,
  barrel: drawBarrel,
  anchor: drawAnchor,
  tidepool: drawTidepool,
  nest: drawNest,
  buoy_bell: drawBuoyBell,
  kelp: drawKelp,
  driftwood: drawDriftwood,
  ropecoil: drawRopeCoil,
  chart: drawChart,
  seabird: drawSeabird,
  // Mondbruch
  runestone_a: drawRunestoneA,
  runestone_b: drawRunestoneB,
  runestone_c: drawRunestoneC,
  glow_plant: drawGlowPlant,
  ghost_lantern: drawGhostLantern,
  mushroom_ring: drawMushroomRing,
  moon_totem: drawMoonTotem,
  owl_tree: drawOwlTree,
  wisp_cluster: drawWispCluster,
  crystal: drawCrystal,
  firefly_jar: drawFireflyJar,
  willow: drawWillow,
};

/** Builds all 41 prop textures. */
export function buildPropTextures(scene: Phaser.Scene): void {
  for (const def of PROPS) {
    const size = Math.max(72, 2 * Math.max(def.hitbox.rx, def.hitbox.ry) + 56);
    const tex = createTexture(scene, def.texture, size, size);
    if (!tex) continue;
    DRAWERS[def.id](tex.context, size, size, def);
    tex.refresh();
  }
}

// ------------------------------------------------------------- utilities

const OUTLINE = 0x241c14;

function rngFor(def: PropDef): Rng {
  return createRng(hashSeed(`prop:${def.id}`));
}

/** Soft ground shadow under an object. */
function shadow(ctx: Ctx, cx: number, cy: number, rx: number, alpha = 0.22): void {
  fillEllipse(ctx, cx, cy, rx, rx * 0.28, rgba(0x1a140e, alpha));
}

function woodGrad(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  light: number,
  dark: number,
): CanvasGradient {
  return linearGradient(ctx, x0, y0, x1, y1, [
    [0, rgba(mixHex(light, 0xffffff, 0.12))],
    [0.5, rgba(light)],
    [1, rgba(dark)],
  ]);
}

function metalGrad(
  ctx: Ctx,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  light: number,
  dark: number,
): CanvasGradient {
  return linearGradient(ctx, x0, y0, x1, y1, [
    [0, rgba(mixHex(light, 0xffffff, 0.3))],
    [0.45, rgba(light)],
    [1, rgba(dark)],
  ]);
}

/** Deterministic speckle texture (stone, bark, ground). */
function speckle(
  ctx: Ctx,
  rng: Rng,
  x: number,
  y: number,
  rx: number,
  ry: number,
  n: number,
  color: number,
  alpha: number,
): void {
  for (let i = 0; i < n; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = Math.sqrt(rng.next());
    fillCircle(
      ctx,
      x + Math.cos(a) * rx * d,
      y + Math.sin(a) * ry * d,
      rng.range(0.7, 1.8),
      rgba(color, alpha * rng.range(0.5, 1)),
    );
  }
}

/** Wobbly ellipse path (ponds, pools, organic blobs). */
function wavyEllipsePath(
  ctx: Ctx,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  jitter: number,
  rng: Rng,
): void {
  const n = 16;
  ctx.beginPath();
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const j = 1 + (i % 2 === 0 ? jitter : -jitter) * rng.range(0.4, 1);
    const px = cx + Math.cos(a) * rx * j;
    const py = cy + Math.sin(a) * ry * j;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** Small brass/iron rivet with a highlight. */
function rivet(ctx: Ctx, x: number, y: number, r: number, color: number): void {
  fillCircle(ctx, x, y, r, rgba(mixHex(color, 0xffffff, 0.45), 0.95));
  fillCircle(ctx, x, y, r * 0.55, rgba(shade(color, -0.45), 0.9));
}

/** Wooden plank with grain lines. */
function plank(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  vertical = false,
): void {
  roundRectPath(ctx, x, y, w, h, Math.min(3, h / 3));
  ctx.fillStyle = woodGrad(
    ctx,
    x,
    y,
    vertical ? x + w : x,
    vertical ? y : y + h,
    color,
    shade(color, -0.3),
  );
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.85));
  ctx.strokeStyle = rgba(shade(color, -0.45), 0.4);
  ctx.lineWidth = 1;
  const lines = Math.max(2, Math.floor((vertical ? w : h) / 7));
  for (let i = 1; i < lines; i++) {
    ctx.beginPath();
    if (vertical) {
      const gx = x + (w / lines) * i;
      ctx.moveTo(gx, y + 2);
      ctx.quadraticCurveTo(gx + 1.5, y + h / 2, gx, y + h - 2);
    } else {
      const gy = y + (h / lines) * i;
      ctx.moveTo(x + 2, gy);
      ctx.quadraticCurveTo(x + w / 2, gy + 1.5, x + w - 2, gy);
    }
    ctx.stroke();
  }
}

// ------------------------------------------------------------- Nebelmoor

function drawWindmill(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const wood = 0x8a7355;

  shadow(ctx, cx, cy + ry + 4, rx * 0.9);

  // Tower (tapered).
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.62, cy + ry);
  ctx.lineTo(cx - rx * 0.36, cy - ry * 0.5);
  ctx.lineTo(cx + rx * 0.36, cy - ry * 0.5);
  ctx.lineTo(cx + rx * 0.62, cy + ry);
  ctx.closePath();
  ctx.fillStyle = woodGrad(ctx, cx - rx * 0.6, cy, cx + rx * 0.6, cy, wood, shade(wood, -0.35));
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(OUTLINE, 0.9));
  // Plank seams.
  ctx.strokeStyle = rgba(shade(wood, -0.5), 0.45);
  ctx.lineWidth = 1.2;
  for (let i = 1; i < 5; i++) {
    const t = i / 5;
    const y = cy - ry * 0.5 + t * ry * 1.5;
    const halfW = rx * (0.36 + t * 0.26);
    ctx.beginPath();
    ctx.moveTo(cx - halfW, y);
    ctx.lineTo(cx + halfW, y);
    ctx.stroke();
  }
  // Door + warm window.
  roundRectPath(ctx, cx - rx * 0.16, cy + ry * 0.42, rx * 0.32, ry * 0.58, rx * 0.14);
  ctx.fillStyle = rgba(0x4a3a28, 0.95);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.8));
  fillCircle(ctx, cx + rx * 0.06, cy + ry * 0.72, 1.6, rgba(0xc9a86a, 0.9));
  roundRectPath(ctx, cx - rx * 0.12, cy - ry * 0.1, rx * 0.24, ry * 0.22, 2);
  ctx.fillStyle = rgba(0xffd98a, 0.9);
  ctx.fill();
  strokeOutline(ctx, 1.4, rgba(OUTLINE, 0.8));

  // Cap.
  ctx.beginPath();
  ctx.arc(cx, cy - ry * 0.5, rx * 0.42, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = rgba(0x5d4a33, 1);
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(OUTLINE, 0.9));

  // Blades (lattice sails) around the hub.
  const hubX = cx;
  const hubY = cy - ry * 0.52;
  const bladeLen = ry * 0.78;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(hubX, hubY);
    ctx.rotate(Math.PI / 4 + (i * Math.PI) / 2);
    roundRectPath(ctx, ry * 0.12, -ry * 0.13, bladeLen, ry * 0.26, 2);
    ctx.fillStyle = rgba(0xd8cdb4, 0.28);
    ctx.fill();
    strokeOutline(ctx, 2.6, rgba(0x3d2f20, 0.95));
    // Lattice rungs.
    ctx.strokeStyle = rgba(0x5d4a33, 0.9);
    ctx.lineWidth = 1.6;
    for (let r = 1; r < 5; r++) {
      const gx = ry * 0.12 + (bladeLen / 5) * r;
      ctx.beginPath();
      ctx.moveTo(gx, -ry * 0.13);
      ctx.lineTo(gx, ry * 0.13);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(ry * 0.12, 0);
    ctx.lineTo(ry * 0.12 + bladeLen, 0);
    ctx.stroke();
    ctx.restore();
  }
  // Hub.
  fillCircle(ctx, hubX, hubY, rx * 0.12, rgba(0x3d2f20, 1));
  fillCircle(ctx, hubX, hubY, rx * 0.05, rgba(0xc9a86a, 0.9));
}

function drawWeathervane(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const ry = def.hitbox.ry;
  const metal = 0x3a3f45;

  // Rod + base mount.
  ctx.strokeStyle = rgba(metal, 1);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy + ry);
  ctx.lineTo(cx, cy - ry * 0.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 8, cy + ry);
  ctx.lineTo(cx + 8, cy + ry);
  ctx.lineWidth = 4;
  ctx.stroke();
  // Direction cross with arrow tips (no text).
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - ry * 0.85, cy - ry * 0.1);
  ctx.lineTo(cx + ry * 0.85, cy - ry * 0.1);
  ctx.stroke();
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * ry * 0.85, cy - ry * 0.1);
    ctx.lineTo(cx + s * ry * 0.62, cy - ry * 0.28);
    ctx.lineTo(cx + s * ry * 0.62, cy + ry * 0.08);
    ctx.closePath();
    ctx.fillStyle = rgba(metal, 1);
    ctx.fill();
  }

  // Rooster silhouette on top.
  ctx.save();
  ctx.translate(cx + 2, cy - ry * 0.62);
  const body = 0x343a40;
  // Tail feathers sweeping up-back.
  ctx.strokeStyle = rgba(body, 1);
  ctx.lineWidth = 3.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-6, -2 + i * 2);
    ctx.quadraticCurveTo(-16 - i * 2, -10 - i * 3, -10 - i * 2, -16 - i * 2);
    ctx.stroke();
  }
  // Body.
  fillEllipse(ctx, 0, 0, 13, 8, rgba(body, 1));
  // Head + comb + beak.
  fillCircle(ctx, 12, -9, 5, rgba(body, 1));
  ctx.beginPath();
  ctx.moveTo(9, -13);
  ctx.quadraticCurveTo(11, -18, 13, -14);
  ctx.quadraticCurveTo(15, -18, 16, -12);
  ctx.closePath();
  ctx.fillStyle = rgba(0xc8763d, 1);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16.5, -9);
  ctx.lineTo(22, -7.5);
  ctx.lineTo(16.5, -6);
  ctx.closePath();
  ctx.fillStyle = rgba(0xc8763d, 1);
  ctx.fill();
  // Legs.
  ctx.strokeStyle = rgba(body, 1);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-2, 7);
  ctx.lineTo(-3, 13);
  ctx.moveTo(4, 7);
  ctx.lineTo(4, 13);
  ctx.stroke();
  // Highlight.
  fillEllipse(ctx, -2, -3, 7, 2.6, rgba(0x8a939c, 0.5));
  ctx.restore();
}

function drawLantern(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const ry = def.hitbox.ry;
  const metal = 0x4a4438;

  radialGlow(ctx, cx, cy - 2, ry * 1.15, 0xffb347, 0.4);

  // Hanging ring + cap.
  ctx.strokeStyle = rgba(metal, 1);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy - ry - 4, 4.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy - ry + 6);
  ctx.lineTo(cx + 13, cy - ry + 6);
  ctx.lineTo(cx + 7, cy - ry - 2);
  ctx.lineTo(cx - 7, cy - ry - 2);
  ctx.closePath();
  ctx.fillStyle = rgba(metal, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.9));

  // Glass (warm glow).
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy - ry + 8);
  ctx.lineTo(cx + 11, cy - ry + 8);
  ctx.lineTo(cx + 9, cy + ry - 12);
  ctx.lineTo(cx - 9, cy + ry - 12);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx, cy - ry, cx, cy + ry, [
    [0, rgba(0xffe9b0, 0.95)],
    [0.6, rgba(0xffc46a, 0.92)],
    [1, rgba(0xff9d3d, 0.9)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.85));
  // Flame.
  ctx.beginPath();
  ctx.moveTo(cx, cy - 10);
  ctx.quadraticCurveTo(cx + 5, cy - 2, cx, cy + 6);
  ctx.quadraticCurveTo(cx - 5, cy - 2, cx, cy - 10);
  ctx.closePath();
  ctx.fillStyle = rgba(0xfff6d8, 0.95);
  ctx.fill();
  fillCircle(ctx, cx, cy + 1, 2.4, rgba(0xffffff, 0.9));
  // Side rails.
  ctx.strokeStyle = rgba(metal, 0.95);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 10.5, cy - ry + 8);
  ctx.lineTo(cx - 8.5, cy + ry - 12);
  ctx.moveTo(cx + 10.5, cy - ry + 8);
  ctx.lineTo(cx + 8.5, cy + ry - 12);
  ctx.stroke();
  // Base.
  roundRectPath(ctx, cx - 12, cy + ry - 12, 24, 8, 2);
  ctx.fillStyle = rgba(metal, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.9));
  fillCircle(ctx, cx, cy + ry - 2, 3, rgba(shade(metal, -0.3), 1));
}

function drawBucket(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const steel = 0x8a9098;

  shadow(ctx, cx, cy + ry + 3, rx * 0.9);

  // Handle (behind body top).
  ctx.strokeStyle = rgba(0x4a4f54, 1);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy - ry * 0.55, rx * 0.92, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();

  // Tapered body.
  ctx.beginPath();
  ctx.moveTo(cx - rx, cy - ry * 0.75);
  ctx.lineTo(cx - rx * 0.72, cy + ry * 0.8);
  ctx.quadraticCurveTo(cx, cy + ry * 1.05, cx + rx * 0.72, cy + ry * 0.8);
  ctx.lineTo(cx + rx, cy - ry * 0.75);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, cx - rx, cy, cx + rx, cy, steel, shade(steel, -0.45));
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(OUTLINE, 0.9));
  // Ridges.
  ctx.strokeStyle = rgba(shade(steel, -0.4), 0.55);
  ctx.lineWidth = 1.6;
  for (const t of [-0.15, 0.3]) {
    ctx.beginPath();
    ctx.moveTo(cx - rx * (0.94 - t * 0.1), cy + ry * t);
    ctx.quadraticCurveTo(cx, cy + ry * (t + 0.12), cx + rx * (0.94 - t * 0.1), cy + ry * t);
    ctx.stroke();
  }
  // Rim.
  fillEllipse(ctx, cx, cy - ry * 0.75, rx, rx * 0.26, rgba(mixHex(steel, 0xffffff, 0.25), 1));
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.75, rx, rx * 0.26, 0, 0, Math.PI * 2);
  strokeOutline(ctx, 2.2, rgba(OUTLINE, 0.9));
  fillEllipse(ctx, cx, cy - ry * 0.75, rx * 0.82, rx * 0.18, rgba(0x2e3238, 0.85));
  // Rivets at handle mounts.
  rivet(ctx, cx - rx * 0.94, cy - ry * 0.6, 2.4, steel);
  rivet(ctx, cx + rx * 0.94, cy - ry * 0.6, 2.4, steel);
  // Highlight.
  fillEllipse(ctx, cx - rx * 0.45, cy + ry * 0.1, rx * 0.12, ry * 0.5, rgba(0xffffff, 0.22));
}

function drawBell(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const brass = 0xd8b04a;

  // Yoke mount.
  roundRectPath(ctx, cx - rx * 0.62, cy - ry - 2, rx * 1.24, 7, 3);
  ctx.fillStyle = rgba(0x4a4438, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.9));
  ctx.strokeStyle = rgba(0x4a4438, 1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy - ry - 6, 5, Math.PI, 0);
  ctx.stroke();

  // Bell body.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.3, cy - ry + 4);
  ctx.quadraticCurveTo(cx - rx * 0.34, cy - ry * 0.2, cx - rx * 0.78, cy + ry * 0.52);
  ctx.quadraticCurveTo(cx - rx * 0.92, cy + ry * 0.68, cx - rx * 0.95, cy + ry * 0.72);
  ctx.lineTo(cx + rx * 0.95, cy + ry * 0.72);
  ctx.quadraticCurveTo(cx + rx * 0.92, cy + ry * 0.68, cx + rx * 0.78, cy + ry * 0.52);
  ctx.quadraticCurveTo(cx + rx * 0.34, cy - ry * 0.2, cx + rx * 0.3, cy - ry + 4);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, cx - rx, cy, cx + rx, cy, brass, shade(brass, -0.45));
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(OUTLINE, 0.9));
  // Rim band.
  roundRectPath(ctx, cx - rx * 1.0, cy + ry * 0.62, rx * 2.0, ry * 0.24, 3);
  ctx.fillStyle = rgba(shade(brass, -0.25), 1);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.9));
  // Clapper.
  ctx.strokeStyle = rgba(0x3d3a30, 1);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy + ry * 0.7);
  ctx.lineTo(cx, cy + ry * 0.95);
  ctx.stroke();
  fillCircle(ctx, cx, cy + ry * 1.0, 4.5, rgba(0x4a4438, 1));
  // Highlight stripe + crown.
  fillEllipse(ctx, cx - rx * 0.42, cy + ry * 0.05, rx * 0.1, ry * 0.42, rgba(0xffffff, 0.35));
  fillCircle(ctx, cx, cy - ry + 2, 4, rgba(shade(brass, -0.2), 1));
}

function drawScarecrow(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  shadow(ctx, cx, cy + ry + 2, rx * 0.8);

  // Post + crossbar.
  plank(ctx, cx - 4, cy - ry * 0.4, 8, ry * 1.4, 0x6b5638, true);
  plank(ctx, cx - rx * 1.05, cy - ry * 0.42, rx * 2.1, 8, 0x6b5638);

  // Shirt with tattered hem.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.85, cy - ry * 0.3);
  ctx.lineTo(cx + rx * 0.85, cy - ry * 0.3);
  ctx.lineTo(cx + rx * 0.68, cy + ry * 0.42);
  const hemY = cy + ry * 0.42;
  for (let i = 0; i < 5; i++) {
    const x0 = cx + rx * 0.68 - (i * rx * 1.36) / 5;
    ctx.lineTo(x0 - rx * 0.136, hemY + ry * 0.14);
    ctx.lineTo(x0 - rx * 0.272, hemY);
  }
  ctx.lineTo(cx - rx * 0.68, cy + ry * 0.42);
  ctx.closePath();
  ctx.fillStyle = woodGrad(ctx, cx - rx, cy, cx + rx, cy, 0xa8894f, 0x7d6a45);
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(OUTLINE, 0.9));
  // Patch.
  roundRectPath(ctx, cx + rx * 0.18, cy - ry * 0.05, rx * 0.34, ry * 0.3, 2);
  ctx.fillStyle = rgba(0x8a6a42, 0.9);
  ctx.fill();
  ctx.strokeStyle = rgba(0x5d4a33, 0.8);
  ctx.setLineDash([3, 3]);
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.setLineDash([]);
  // Straw at cuffs + hem.
  ctx.strokeStyle = rgba(0xd8c06a, 0.95);
  ctx.lineWidth = 1.8;
  ctx.lineCap = 'round';
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + s * rx * 0.95, cy - ry * 0.36 + i * 3);
      ctx.lineTo(cx + s * rx * 1.14, cy - ry * 0.42 + i * 4);
      ctx.stroke();
    }
  }
  for (let i = 0; i < 5; i++) {
    const x = cx - rx * 0.5 + i * rx * 0.25;
    ctx.beginPath();
    ctx.moveTo(x, hemY);
    ctx.lineTo(x + 3, hemY + ry * 0.2);
    ctx.stroke();
  }
  // Rope belt.
  ctx.strokeStyle = rgba(0xc9a86a, 1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.8, cy - ry * 0.12);
  ctx.quadraticCurveTo(cx, cy - ry * 0.02, cx + rx * 0.8, cy - ry * 0.12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.1, cy - ry * 0.06);
  ctx.quadraticCurveTo(cx + rx * 0.16, cy + ry * 0.12, cx + rx * 0.08, cy + ry * 0.24);
  ctx.stroke();

  // Burlap head.
  const hy = cy - ry * 0.62;
  fillCircle(ctx, cx, hy, rx * 0.44, rgba(0xd8c08a, 1));
  ctx.beginPath();
  ctx.arc(cx, hy, rx * 0.44, 0, Math.PI * 2);
  strokeOutline(ctx, 2.2, rgba(OUTLINE, 0.9));
  // Stitched smile + button eyes + nose.
  ctx.strokeStyle = rgba(0x6b5638, 1);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, hy + rx * 0.1, rx * 0.22, Math.PI * 0.15, Math.PI * 0.85);
  ctx.stroke();
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * rx * 0.12, hy + rx * 0.26);
    ctx.lineTo(cx + i * rx * 0.12, hy + rx * 0.34);
    ctx.stroke();
  }
  for (const s of [-1, 1]) {
    fillCircle(ctx, cx + s * rx * 0.16, hy - rx * 0.06, 3, rgba(0x3d3226, 1));
    ctx.strokeStyle = rgba(0x8a7355, 0.9);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx + s * rx * 0.16 - 2, hy - rx * 0.06 - 2);
    ctx.lineTo(cx + s * rx * 0.16 + 2, hy - rx * 0.06 + 2);
    ctx.moveTo(cx + s * rx * 0.16 + 2, hy - rx * 0.06 - 2);
    ctx.lineTo(cx + s * rx * 0.16 - 2, hy - rx * 0.06 + 2);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(cx, hy + rx * 0.02);
  ctx.lineTo(cx + rx * 0.07, hy + rx * 0.12);
  ctx.lineTo(cx - rx * 0.05, hy + rx * 0.12);
  ctx.closePath();
  ctx.fillStyle = rgba(0xc98a5a, 1);
  ctx.fill();
  // Straw hat.
  fillEllipse(ctx, cx, hy - rx * 0.34, rx * 0.62, rx * 0.14, rgba(0xc9a86a, 1));
  ctx.beginPath();
  ctx.ellipse(cx, hy - rx * 0.34, rx * 0.62, rx * 0.14, 0, 0, Math.PI * 2);
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.85));
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.34, hy - rx * 0.36);
  ctx.quadraticCurveTo(cx - rx * 0.2, hy - rx * 0.86, cx + rx * 0.06, hy - rx * 0.8);
  ctx.quadraticCurveTo(cx + rx * 0.26, hy - rx * 0.6, cx + rx * 0.34, hy - rx * 0.36);
  ctx.closePath();
  ctx.fillStyle = rgba(0xd8b878, 1);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.85));
  ctx.strokeStyle = rgba(0x8a6a42, 0.9);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.32, hy - rx * 0.42);
  ctx.quadraticCurveTo(cx, hy - rx * 0.34, cx + rx * 0.32, hy - rx * 0.42);
  ctx.stroke();
}

function drawCans(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;

  shadow(ctx, cx, cy + def.hitbox.ry + 6, rx * 0.95);

  const canW = rx * 0.72;
  const canH = def.hitbox.ry * 1.5;
  const labels = [0xc8503c, 0x3d6d94, 0xd8b04a];
  const spots: ReadonlyArray<[number, number]> = [
    [-canW * 0.62, def.hitbox.ry * 0.45],
    [canW * 0.62, def.hitbox.ry * 0.45],
    [0, -def.hitbox.ry * 0.55],
  ];
  spots.forEach(([ox, oy], i) => {
    const x = cx + ox - canW / 2;
    const y = cy + oy - canH / 2;
    const label = labels[i % labels.length] ?? 0xc8503c;
    roundRectPath(ctx, x, y, canW, canH, 3);
    ctx.fillStyle = metalGrad(ctx, x, y, x + canW, y, 0xb8bcc2, 0x6b7076);
    ctx.fill();
    strokeOutline(ctx, 2, rgba(OUTLINE, 0.9));
    // Label band.
    ctx.fillStyle = rgba(label, 0.95);
    ctx.fillRect(x + 1, y + canH * 0.28, canW - 2, canH * 0.44);
    ctx.strokeStyle = rgba(shade(label, -0.4), 0.6);
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 1, y + canH * 0.28, canW - 2, canH * 0.44);
    // Top rim.
    fillEllipse(ctx, x + canW / 2, y + 2, canW / 2, canW * 0.16, rgba(0xd8dce0, 1));
    ctx.beginPath();
    ctx.ellipse(x + canW / 2, y + 2, canW / 2, canW * 0.16, 0, 0, Math.PI * 2);
    strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.8));
    // Highlight.
    fillEllipse(ctx, x + canW * 0.28, y + canH * 0.5, canW * 0.08, canH * 0.3, rgba(0xffffff, 0.3));
  });
}

function drawSign(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const ry = def.hitbox.ry;

  shadow(ctx, cx, cy + ry + 12, def.hitbox.rx * 0.5);
  // Post.
  plank(ctx, cx - 5, cy - ry * 0.2, 10, ry * 1.35, 0x6b5638, true);

  ctx.save();
  ctx.translate(cx, cy - ry * 0.35);
  ctx.rotate(-0.05);
  // Board.
  roundRectPath(ctx, -def.hitbox.rx * 1.12, -ry * 0.85, def.hitbox.rx * 2.24, ry * 1.7, 4);
  ctx.fillStyle = woodGrad(ctx, 0, -ry, 0, ry, 0x9a7b52, 0x7a5c3a);
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(OUTLINE, 0.9));
  // Inner border + plank seam.
  ctx.strokeStyle = rgba(0x5d4a33, 0.7);
  ctx.lineWidth = 1.6;
  roundRectPath(ctx, -def.hitbox.rx * 0.98, -ry * 0.66, def.hitbox.rx * 1.96, ry * 1.32, 3);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-def.hitbox.rx * 1.1, 0);
  ctx.lineTo(def.hitbox.rx * 1.1, 0);
  ctx.strokeStyle = rgba(0x5d4a33, 0.4);
  ctx.stroke();
  // Grain.
  ctx.strokeStyle = rgba(0x5d4a33, 0.3);
  ctx.lineWidth = 1;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-def.hitbox.rx * 0.9, -ry * 0.4 + i * ry * 0.42);
    ctx.quadraticCurveTo(
      0,
      -ry * 0.32 + i * ry * 0.42,
      def.hitbox.rx * 0.9,
      -ry * 0.42 + i * ry * 0.42,
    );
    ctx.stroke();
  }
  // Nails.
  for (const [nx, ny] of [
    [-def.hitbox.rx * 0.98, -ry * 0.6],
    [def.hitbox.rx * 0.98, -ry * 0.6],
    [-def.hitbox.rx * 0.98, ry * 0.6],
    [def.hitbox.rx * 0.98, ry * 0.6],
  ] as const) {
    rivet(ctx, nx, ny, 2.2, 0x8a8578);
  }
  ctx.restore();
}

function drawCart(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const wood = 0x7a5c3a;

  shadow(ctx, cx, cy + ry + 4, rx * 0.95);

  // Handle bar (pointing left).
  ctx.strokeStyle = rgba(shade(wood, -0.15), 1);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.7, cy - ry * 0.1);
  ctx.lineTo(cx - rx * 1.28, cy - ry * 0.42);
  ctx.stroke();

  // Bed + side rail.
  plank(ctx, cx - rx * 0.95, cy - ry * 0.18, rx * 1.9, ry * 0.3, wood);
  plank(ctx, cx - rx * 0.85, cy - ry * 0.62, rx * 1.7, ry * 0.2, shade(wood, 0.08));
  // Rail posts.
  for (const s of [-0.7, 0, 0.7]) {
    plank(ctx, cx + rx * s - 3, cy - ry * 0.62, 6, ry * 0.5, shade(wood, -0.12), true);
  }
  // Wheels.
  for (const s of [-0.52, 0.52]) {
    const wx = cx + rx * s;
    const wy = cy + ry * 0.52;
    const wr = ry * 0.52;
    fillCircle(ctx, wx, wy, wr, rgba(0x5d4a33, 0.25));
    ctx.beginPath();
    ctx.arc(wx, wy, wr, 0, Math.PI * 2);
    strokeOutline(ctx, 4.5, rgba(0x4a3a28, 1));
    ctx.strokeStyle = rgba(0x6b5638, 1);
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.lineTo(wx + Math.cos(a) * wr * 0.92, wy + Math.sin(a) * wr * 0.92);
      ctx.stroke();
    }
    fillCircle(ctx, wx, wy, wr * 0.22, rgba(0x3d2f20, 1));
    fillCircle(ctx, wx, wy, wr * 0.08, rgba(0xc9a86a, 0.9));
  }
}

function drawPumpkin(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2 + def.hitbox.ry * 0.1;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  shadow(ctx, cx, cy + ry + 2, rx * 0.9);

  // Body.
  fillEllipse(ctx, cx, cy, rx, ry, rgba(0xe8862e, 1));
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = linearGradient(ctx, cx - rx, cy - ry, cx + rx * 0.6, cy + ry, [
    [0, rgba(0xf0a04a, 1)],
    [0.55, rgba(0xe8862e, 1)],
    [1, rgba(0xb55f18, 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(0x6b3a10, 0.9));
  // Ribs.
  ctx.strokeStyle = rgba(0xa85416, 0.55);
  ctx.lineWidth = 2;
  for (const k of [-2, -1, 0, 1, 2]) {
    ctx.beginPath();
    ctx.moveTo(cx + k * rx * 0.14, cy - ry * 0.92);
    ctx.quadraticCurveTo(cx + k * rx * 0.42, cy, cx + k * rx * 0.14, cy + ry * 0.92);
    ctx.stroke();
  }
  // Stem + vine.
  ctx.beginPath();
  ctx.moveTo(cx - 3.5, cy - ry * 0.9);
  ctx.quadraticCurveTo(cx - 2, cy - ry * 1.25, cx + 3, cy - ry * 1.3);
  ctx.lineTo(cx + 5, cy - ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = rgba(0x6b7a3a, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(0x3d4a20, 0.9));
  ctx.strokeStyle = rgba(0x7a8a44, 0.9);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy - ry * 1.2);
  ctx.quadraticCurveTo(cx + 12, cy - ry * 1.4, cx + 10, cy - ry * 0.9);
  ctx.stroke();
  // Highlight.
  fillEllipse(ctx, cx - rx * 0.4, cy - ry * 0.35, rx * 0.22, ry * 0.3, rgba(0xffd9a0, 0.3));
}

function drawMushroom(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  shadow(ctx, cx, cy + ry + 2, rx * 0.7);

  // Stem.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.28, cy - ry * 0.1);
  ctx.quadraticCurveTo(cx - rx * 0.4, cy + ry * 0.6, cx - rx * 0.34, cy + ry * 0.85);
  ctx.quadraticCurveTo(cx, cy + ry * 1.0, cx + rx * 0.34, cy + ry * 0.85);
  ctx.quadraticCurveTo(cx + rx * 0.4, cy + ry * 0.6, cx + rx * 0.28, cy - ry * 0.1);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx * 0.3, cy, cx + rx * 0.3, cy, [
    [0, rgba(0xf0e6cc, 1)],
    [1, rgba(0xc9b98a, 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.85));
  // Gills under the cap.
  ctx.strokeStyle = rgba(0xa89468, 0.8);
  ctx.lineWidth = 1.2;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + i * rx * 0.12, cy - ry * 0.05);
    ctx.lineTo(cx + i * rx * 0.16, cy + ry * 0.16);
    ctx.stroke();
  }
  // Cap.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.02, cy + ry * 0.02);
  ctx.quadraticCurveTo(cx - rx * 0.95, cy - ry * 0.95, cx, cy - ry * 1.0);
  ctx.quadraticCurveTo(cx + rx * 0.95, cy - ry * 0.95, cx + rx * 1.02, cy + ry * 0.02);
  ctx.quadraticCurveTo(cx, cy + ry * 0.28, cx - rx * 1.02, cy + ry * 0.02);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx, cy - ry, cx, cy + ry * 0.2, [
    [0, rgba(0xe85a48, 1)],
    [1, rgba(0xb03828, 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(0x5d1f14, 0.9));
  // Spots.
  const spots: ReadonlyArray<readonly [number, number, number]> = [
    [-0.5, -0.45, 0.16],
    [0.1, -0.68, 0.13],
    [0.55, -0.3, 0.15],
    [-0.15, -0.25, 0.1],
    [0.35, -0.62, 0.08],
  ];
  for (const [fx, fy, fr] of spots) {
    fillEllipse(ctx, cx + rx * fx, cy + ry * fy, rx * fr, ry * fr * 0.8, rgba(0xf4ead8, 0.95));
  }
  // Cap highlight.
  fillEllipse(ctx, cx - rx * 0.35, cy - ry * 0.62, rx * 0.24, ry * 0.12, rgba(0xffffff, 0.28));
}

function drawBottle(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const ry = def.hitbox.ry;
  const glass = 0x4a7a52;

  shadow(ctx, cx, cy + ry + 2, def.hitbox.rx * 1.1);

  // Body + neck silhouette.
  ctx.beginPath();
  ctx.moveTo(cx - 13, cy + ry * 0.95);
  ctx.lineTo(cx - 13, cy - ry * 0.1);
  ctx.quadraticCurveTo(cx - 13, cy - ry * 0.38, cx - 4.5, cy - ry * 0.5);
  ctx.lineTo(cx - 4.5, cy - ry * 0.92);
  ctx.lineTo(cx + 4.5, cy - ry * 0.92);
  ctx.lineTo(cx + 4.5, cy - ry * 0.5);
  ctx.quadraticCurveTo(cx + 13, cy - ry * 0.38, cx + 13, cy - ry * 0.1);
  ctx.lineTo(cx + 13, cy + ry * 0.95);
  ctx.quadraticCurveTo(cx, cy + ry * 1.08, cx - 13, cy + ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - 13, cy, cx + 13, cy, [
    [0, rgba(mixHex(glass, 0xffffff, 0.25), 0.95)],
    [0.45, rgba(glass, 0.95)],
    [1, rgba(shade(glass, -0.4), 0.95)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(0x1e3322, 0.9));
  // Cork.
  roundRectPath(ctx, cx - 5.5, cy - ry * 1.12, 11, ry * 0.24, 2);
  ctx.fillStyle = rgba(0xb08d5a, 1);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.8));
  // Label (blank, with abstract lines — no text).
  roundRectPath(ctx, cx - 9.5, cy + ry * 0.05, 19, ry * 0.5, 2);
  ctx.fillStyle = rgba(0xe8dcc0, 0.95);
  ctx.fill();
  ctx.strokeStyle = rgba(0x8a7a5a, 0.7);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cx - 6, cy + ry * 0.2);
  ctx.lineTo(cx + 6, cy + ry * 0.2);
  ctx.moveTo(cx - 6, cy + ry * 0.34);
  ctx.lineTo(cx + 3, cy + ry * 0.34);
  ctx.stroke();
  // Highlight.
  fillEllipse(ctx, cx - 7, cy + ry * 0.1, 2.2, ry * 0.55, rgba(0xffffff, 0.35));
  fillEllipse(ctx, cx - 2.5, cy - ry * 0.7, 1.4, ry * 0.16, rgba(0xffffff, 0.4));
}

function drawWater(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  // Pond patch.
  wavyEllipsePath(ctx, cx, cy, rx * 0.96, ry * 0.95, 0.06, rng);
  ctx.fillStyle = linearGradient(ctx, cx, cy - ry, cx, cy + ry, [
    [0, rgba(0x7dabc9, 0.95)],
    [0.5, rgba(0x5d8fb5, 0.95)],
    [1, rgba(0x3d6d94, 0.95)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(0x2c5270, 0.8));
  // Muddy edge.
  ctx.strokeStyle = rgba(0x6b5f4c, 0.5);
  ctx.lineWidth = 3;
  wavyEllipsePath(ctx, cx, cy, rx * 1.0, ry * 1.02, 0.05, rng);
  ctx.stroke();
  // Ripples + gleam.
  ctx.strokeStyle = rgba(0xcfe4f0, 0.55);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(
      cx - rx * 0.2 + i * rx * 0.3,
      cy + (i - 1) * ry * 0.25,
      rx * (0.22 - i * 0.04),
      ry * 0.16,
      0,
      Math.PI * 0.15,
      Math.PI * 0.85,
    );
    ctx.stroke();
  }
  fillEllipse(ctx, cx + rx * 0.35, cy - ry * 0.3, rx * 0.18, ry * 0.14, rgba(0xffffff, 0.3));
  // Reeds at the right edge.
  ctx.strokeStyle = rgba(0x5d7a3a, 1);
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    const bx = cx + rx * (0.72 + i * 0.09);
    const by = cy - ry * 0.2;
    ctx.beginPath();
    ctx.moveTo(bx, by + ry * 0.5);
    ctx.quadraticCurveTo(bx + 3, by - ry * 0.6, bx + 1 + i * 2, by - ry * 1.5 - i * 4);
    ctx.stroke();
    if (i < 2) {
      roundRectPath(ctx, bx - 0.5 + i * 2, by - ry * 1.9 - i * 4, 5, ry * 0.55, 2.5);
      ctx.fillStyle = rgba(0x7a5c3a, 1);
      ctx.fill();
    }
  }
  // Grass tuft at the left edge.
  ctx.strokeStyle = rgba(0x4a6b30, 0.95);
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.85 + i * 3, cy + ry * 0.1);
    ctx.quadraticCurveTo(
      cx - rx * 0.9 + i * 3,
      cy - ry * 0.5,
      cx - rx * 0.95 + i * 4,
      cy - ry * 0.9,
    );
    ctx.stroke();
  }
}

function drawTreehole(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  const bark = 0x7a5c3a;

  shadow(ctx, cx, cy + ry + 2, rx * 1.0);

  // Trunk.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.92, cy + ry);
  ctx.quadraticCurveTo(cx - rx * 0.78, cy - ry * 0.4, cx - rx * 0.6, cy - ry * 0.95);
  ctx.quadraticCurveTo(cx, cy - ry * 1.18, cx + rx * 0.6, cy - ry * 0.95);
  ctx.quadraticCurveTo(cx + rx * 0.78, cy - ry * 0.4, cx + rx * 0.92, cy + ry);
  // Root flares.
  ctx.quadraticCurveTo(cx + rx * 0.5, cy + ry * 1.06, cx + rx * 0.2, cy + ry);
  ctx.quadraticCurveTo(cx, cy + ry * 1.08, cx - rx * 0.2, cy + ry);
  ctx.quadraticCurveTo(cx - rx * 0.5, cy + ry * 1.06, cx - rx * 0.92, cy + ry);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx, cy, cx + rx, cy, [
    [0, rgba(mixHex(bark, 0xffffff, 0.18), 1)],
    [0.5, rgba(bark, 1)],
    [1, rgba(shade(bark, -0.4), 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.6, rgba(0x33241a, 0.9));
  // Bark lines.
  ctx.strokeStyle = rgba(shade(bark, -0.45), 0.55);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const bx = cx - rx * 0.7 + i * rx * 0.28 + rng.range(-2, 2);
    ctx.beginPath();
    ctx.moveTo(bx, cy - ry * 0.85);
    ctx.quadraticCurveTo(bx + rng.range(-4, 4), cy, bx + rng.range(-3, 3), cy + ry * 0.9);
    ctx.stroke();
  }
  speckle(ctx, rng, cx, cy, rx * 0.8, ry * 0.9, 10, shade(bark, -0.5), 0.4);
  // Branch stub.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.62, cy - ry * 0.5);
  ctx.quadraticCurveTo(cx - rx * 1.0, cy - ry * 0.62, cx - rx * 1.02, cy - ry * 0.82);
  ctx.lineTo(cx - rx * 0.82, cy - ry * 0.86);
  ctx.quadraticCurveTo(cx - rx * 0.72, cy - ry * 0.66, cx - rx * 0.55, cy - ry * 0.62);
  ctx.closePath();
  ctx.fillStyle = rgba(shade(bark, -0.15), 1);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(0x33241a, 0.9));
  // The hole.
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.06, cy - ry * 0.05, rx * 0.44, ry * 0.52, 0.06, 0, Math.PI * 2);
  const hole = ctx.createRadialGradient(
    cx + rx * 0.06,
    cy - ry * 0.12,
    2,
    cx + rx * 0.06,
    cy - ry * 0.05,
    ry * 0.55,
  );
  hole.addColorStop(0, rgba(0x0d0906, 1));
  hole.addColorStop(0.75, rgba(0x1a120c, 1));
  hole.addColorStop(1, rgba(0x3d2c1e, 1));
  ctx.fillStyle = hole;
  ctx.fill();
  strokeOutline(ctx, 2.6, rgba(0x241a12, 0.95));
  // Shelf fungus.
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.72, cy + ry * 0.42, rx * 0.26, ry * 0.12, -0.25, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = rgba(0xc98a4a, 1);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.8));
}

function drawReeds(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  shadow(ctx, cx, cy + ry * 0.95, rx * 0.8, 0.18);

  const greens = [0x5d7a3a, 0x6b8a44, 0x4a6b30];
  for (let i = 0; i < 8; i++) {
    const t = i / 7;
    const bx = cx + (t - 0.5) * rx * 1.5 + rng.range(-3, 3);
    const topY = cy - ry * rng.range(0.7, 1.15);
    const bend = rng.range(-8, 8);
    ctx.strokeStyle = rgba(greens[i % greens.length] ?? 0x5d7a3a, 1);
    ctx.lineWidth = rng.range(2.2, 3.4);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, cy + ry * 0.9);
    ctx.quadraticCurveTo(bx + bend * 0.4, (cy + topY) / 2, bx + bend, topY);
    ctx.stroke();
    // Cattail head on alternating stems.
    if (i % 2 === 0) {
      ctx.save();
      ctx.translate(bx + bend, topY);
      ctx.rotate(bend * 0.02);
      roundRectPath(ctx, -3, -ry * 0.42, 6, ry * 0.42, 3);
      ctx.fillStyle = rgba(0x7a5c3a, 1);
      ctx.fill();
      strokeOutline(ctx, 1.4, rgba(0x4a3a28, 0.9));
      ctx.beginPath();
      ctx.moveTo(0, -ry * 0.42);
      ctx.lineTo(0.5, -ry * 0.56);
      ctx.strokeStyle = rgba(0x8a6a42, 1);
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
    }
  }
  // Broad leaves from the base.
  ctx.strokeStyle = rgba(0x4a6b30, 0.9);
  ctx.lineWidth = 3;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx + s * rx * 0.2, cy + ry * 0.9);
    ctx.quadraticCurveTo(cx + s * rx * 0.7, cy + ry * 0.3, cx + s * rx * 0.95, cy - ry * 0.15);
    ctx.stroke();
  }
}

function drawFireflies(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  for (let i = 0; i < 9; i++) {
    const a = rng.next() * Math.PI * 2;
    const d = Math.sqrt(rng.next()) * 0.9;
    const x = cx + Math.cos(a) * rx * d;
    const y = cy + Math.sin(a) * ry * d;
    const r = rng.range(7, 13);
    radialGlow(ctx, x, y, r, 0xd8f08a, 0.65);
    fillCircle(ctx, x, y, rng.range(1.4, 2.4), rgba(0xf4ffd0, 0.95));
  }
  // Two faint drift trails.
  ctx.strokeStyle = rgba(0xd8f08a, 0.25);
  ctx.lineWidth = 1.4;
  ctx.setLineDash([2, 5]);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.7, cy + ry * 0.3);
  ctx.quadraticCurveTo(cx - rx * 0.2, cy - ry * 0.1, cx + rx * 0.3, cy - ry * 0.5);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawWisp(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const ry = def.hitbox.ry;

  radialGlow(ctx, cx, cy + 2, ry * 1.5, 0x7ec8f0, 0.55);

  // Flame teardrop with a curling tip.
  ctx.beginPath();
  ctx.moveTo(cx + 3, cy - ry * 1.35);
  ctx.quadraticCurveTo(cx + ry * 0.75, cy - ry * 0.35, cx + ry * 0.62, cy + ry * 0.3);
  ctx.quadraticCurveTo(cx + ry * 0.5, cy + ry * 0.85, cx, cy + ry * 0.85);
  ctx.quadraticCurveTo(cx - ry * 0.55, cy + ry * 0.85, cx - ry * 0.62, cy + ry * 0.25);
  ctx.quadraticCurveTo(cx - ry * 0.7, cy - ry * 0.5, cx + 3, cy - ry * 1.35);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx, cy - ry * 1.3, cx, cy + ry * 0.85, [
    [0, rgba(0xd8f0ff, 0.9)],
    [0.5, rgba(0x7ec8f0, 0.85)],
    [1, rgba(0x4a90c0, 0.55)],
  ]);
  ctx.fill();
  // Bright inner core.
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy - ry * 0.7);
  ctx.quadraticCurveTo(cx + ry * 0.38, cy + ry * 0.05, cx, cy + ry * 0.55);
  ctx.quadraticCurveTo(cx - ry * 0.38, cy + ry * 0.05, cx + 1, cy - ry * 0.7);
  ctx.closePath();
  ctx.fillStyle = rgba(0xf0faff, 0.95);
  ctx.fill();
  // Trailing curl.
  ctx.strokeStyle = rgba(0x9fd8f0, 0.6);
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 2, cy + ry * 0.8);
  ctx.quadraticCurveTo(cx - ry * 0.5, cy + ry * 1.15, cx - ry * 0.15, cy + ry * 1.3);
  ctx.stroke();
}

// ---------------------------------------------------------- Sturmklippen

function drawLighthouseLamp(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const iron = 0x3a3f45;

  // Light rays.
  ctx.fillStyle = rgba(0xfff2c0, 0.16);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.5, cy - ry * 0.15);
  ctx.lineTo(cx - rx * 1.45, cy - ry * 0.75);
  ctx.lineTo(cx - rx * 1.45, cy + ry * 0.45);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.5, cy - ry * 0.15);
  ctx.lineTo(cx + rx * 1.45, cy - ry * 0.75);
  ctx.lineTo(cx + rx * 1.45, cy + ry * 0.45);
  ctx.closePath();
  ctx.fill();

  radialGlow(ctx, cx, cy - ry * 0.1, ry * 1.05, 0xffe9a0, 0.5);

  // Lamp room glass.
  roundRectPath(ctx, cx - rx * 0.52, cy - ry * 0.52, rx * 1.04, ry * 0.92, 3);
  ctx.fillStyle = linearGradient(ctx, cx, cy - ry * 0.5, cx, cy + ry * 0.4, [
    [0, rgba(0xfff6d0, 0.95)],
    [1, rgba(0xffce6a, 0.92)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(OUTLINE, 0.9));
  // Frame bars.
  ctx.strokeStyle = rgba(iron, 0.95);
  ctx.lineWidth = 2;
  for (const t of [-0.26, 0, 0.26]) {
    ctx.beginPath();
    ctx.moveTo(cx + rx * t, cy - ry * 0.52);
    ctx.lineTo(cx + rx * t, cy + ry * 0.4);
    ctx.stroke();
  }
  // Lamp core.
  fillCircle(ctx, cx, cy - ry * 0.08, rx * 0.2, rgba(0xffffff, 0.9));
  // Gallery + base.
  roundRectPath(ctx, cx - rx * 0.72, cy + ry * 0.4, rx * 1.44, ry * 0.2, 2);
  ctx.fillStyle = rgba(iron, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.9));
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.5, cy + ry * 0.6);
  ctx.lineTo(cx + rx * 0.5, cy + ry * 0.6);
  ctx.lineTo(cx + rx * 0.62, cy + ry * 0.95);
  ctx.lineTo(cx - rx * 0.62, cy + ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = rgba(shade(iron, -0.2), 1);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.9));
  // Roof dome + finial.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.62, cy - ry * 0.52);
  ctx.quadraticCurveTo(cx - rx * 0.4, cy - ry * 0.95, cx, cy - ry * 1.0);
  ctx.quadraticCurveTo(cx + rx * 0.4, cy - ry * 0.95, cx + rx * 0.62, cy - ry * 0.52);
  ctx.closePath();
  ctx.fillStyle = rgba(0x5d4a33, 1);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.9));
  ctx.strokeStyle = rgba(iron, 1);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry * 0.98);
  ctx.lineTo(cx, cy - ry * 1.2);
  ctx.stroke();
  fillCircle(ctx, cx, cy - ry * 1.24, 2.6, rgba(0xc8503c, 1));
}

function drawLens(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;

  // Handle.
  ctx.strokeStyle = rgba(0x4a3a28, 1);
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.5, cy + rx * 0.5);
  ctx.lineTo(cx + rx * 1.15, cy + rx * 1.15);
  ctx.stroke();
  ctx.strokeStyle = rgba(0x6b5638, 1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.72, cy + rx * 0.62);
  ctx.lineTo(cx + rx * 0.95, cy + rx * 0.85);
  ctx.stroke();

  // Glass.
  const gx = cx - rx * 0.12;
  const gy = cy - rx * 0.12;
  fillCircle(ctx, gx, gy, rx * 0.82, rgba(0xcfe8f0, 0.3));
  ctx.beginPath();
  ctx.arc(gx, gy, rx * 0.82, 0, Math.PI * 2);
  const glass = ctx.createRadialGradient(gx - rx * 0.3, gy - rx * 0.3, rx * 0.1, gx, gy, rx * 0.85);
  glass.addColorStop(0, rgba(0xeaf6fa, 0.4));
  glass.addColorStop(0.7, rgba(0x9fc4d8, 0.35));
  glass.addColorStop(1, rgba(0x6d94ac, 0.5));
  ctx.fillStyle = glass;
  ctx.fill();
  // Magnified hint: enlarged arc strokes inside.
  ctx.strokeStyle = rgba(0xffffff, 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(gx + rx * 0.1, gy + rx * 0.1, rx * 0.45, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
  // Rim.
  ctx.beginPath();
  ctx.arc(gx, gy, rx * 0.86, 0, Math.PI * 2);
  strokeOutline(ctx, 5, rgba(0x8a8578, 1));
  ctx.beginPath();
  ctx.arc(gx, gy, rx * 0.95, 0, Math.PI * 2);
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.85));
  // Gleam.
  ctx.strokeStyle = rgba(0xffffff, 0.75);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(gx, gy, rx * 0.62, Math.PI * 1.15, Math.PI * 1.45);
  ctx.stroke();
}

function drawBarrel(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const wood = 0x8a6a42;

  shadow(ctx, cx, cy + ry + 2, rx * 0.95);

  // Bulging body.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.7, cy - ry * 0.92);
  ctx.quadraticCurveTo(cx - rx * 1.06, cy, cx - rx * 0.7, cy + ry * 0.92);
  ctx.quadraticCurveTo(cx, cy + ry * 1.1, cx + rx * 0.7, cy + ry * 0.92);
  ctx.quadraticCurveTo(cx + rx * 1.06, cy, cx + rx * 0.7, cy - ry * 0.92);
  ctx.quadraticCurveTo(cx, cy - ry * 1.1, cx - rx * 0.7, cy - ry * 0.92);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx, cy, cx + rx, cy, [
    [0, rgba(mixHex(wood, 0xffffff, 0.2), 1)],
    [0.5, rgba(wood, 1)],
    [1, rgba(shade(wood, -0.4), 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(0x3d2c1e, 0.9));
  // Stave seams following the bulge.
  ctx.strokeStyle = rgba(shade(wood, -0.45), 0.5);
  ctx.lineWidth = 1.3;
  for (const t of [-0.45, -0.15, 0.15, 0.45]) {
    ctx.beginPath();
    ctx.moveTo(cx + rx * t * 0.8, cy - ry * 0.94);
    ctx.quadraticCurveTo(cx + rx * t * 1.16, cy, cx + rx * t * 0.8, cy + ry * 0.94);
    ctx.stroke();
  }
  // Hoops.
  ctx.strokeStyle = rgba(0x4a4f54, 1);
  ctx.lineWidth = 5;
  for (const t of [-0.55, 0, 0.55]) {
    const halfW = rx * (1.02 - Math.abs(t) * 0.28);
    ctx.beginPath();
    ctx.moveTo(cx - halfW, cy + ry * t);
    ctx.quadraticCurveTo(cx, cy + ry * (t + 0.14), cx + halfW, cy + ry * t);
    ctx.stroke();
  }
  // Top.
  fillEllipse(ctx, cx, cy - ry * 0.92, rx * 0.7, rx * 0.18, rgba(mixHex(wood, 0xffffff, 0.28), 1));
  ctx.beginPath();
  ctx.ellipse(cx, cy - ry * 0.92, rx * 0.7, rx * 0.18, 0, 0, Math.PI * 2);
  strokeOutline(ctx, 2.2, rgba(0x3d2c1e, 0.9));
  fillEllipse(ctx, cx, cy - ry * 0.92, rx * 0.45, rx * 0.1, rgba(shade(wood, -0.25), 0.9));
  // Bung.
  fillCircle(ctx, cx + rx * 0.2, cy - ry * 0.9, 3, rgba(0x5d4a33, 1));
}

function drawAnchor(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const iron = 0x5d6268;

  // Ring.
  ctx.beginPath();
  ctx.arc(cx, cy - ry * 0.86, rx * 0.2, 0, Math.PI * 2);
  strokeOutline(ctx, 4.5, rgba(iron, 1));
  // Shank.
  roundRectPath(ctx, cx - rx * 0.11, cy - ry * 0.7, rx * 0.22, ry * 1.5, rx * 0.1);
  ctx.fillStyle = metalGrad(ctx, cx - rx * 0.11, cy, cx + rx * 0.11, cy, iron, shade(iron, -0.45));
  ctx.fill();
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.9));
  // Stock (crossbar with ball ends).
  roundRectPath(ctx, cx - rx * 0.78, cy - ry * 0.52, rx * 1.56, ry * 0.16, ry * 0.08);
  ctx.fillStyle = rgba(shade(iron, -0.1), 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.85));
  for (const s of [-1, 1]) {
    fillCircle(ctx, cx + s * rx * 0.78, cy - ry * 0.44, rx * 0.12, rgba(shade(iron, 0.15), 1));
  }
  // Arms + flukes.
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy + ry * 0.62);
    ctx.quadraticCurveTo(cx + s * rx * 0.72, cy + ry * 0.86, cx + s * rx * 0.86, cy + ry * 0.34);
    ctx.lineWidth = rx * 0.2;
    ctx.strokeStyle = rgba(iron, 1);
    ctx.lineCap = 'round';
    ctx.stroke();
    // Fluke triangle.
    ctx.beginPath();
    ctx.moveTo(cx + s * rx * 0.86, cy + ry * 0.3);
    ctx.lineTo(cx + s * rx * 1.06, cy + ry * 0.52);
    ctx.lineTo(cx + s * rx * 0.62, cy + ry * 0.56);
    ctx.closePath();
    ctx.fillStyle = rgba(shade(iron, 0.1), 1);
    ctx.fill();
    strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.85));
  }
  // Crown.
  fillEllipse(ctx, cx, cy + ry * 0.72, rx * 0.2, ry * 0.12, rgba(shade(iron, -0.2), 1));
  // Highlight.
  ctx.strokeStyle = rgba(0xffffff, 0.3);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.05, cy - ry * 0.6);
  ctx.lineTo(cx - rx * 0.05, cy + ry * 0.5);
  ctx.stroke();
}

function drawTidepool(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  // Rocky rim.
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rng.range(-0.15, 0.15);
    const rockX = cx + Math.cos(a) * rx * 1.02;
    const rockY = cy + Math.sin(a) * ry * 1.1;
    const rr = rng.range(6, 10);
    fillEllipse(ctx, rockX, rockY, rr, rr * 0.66, rgba(0x8a8578, 1));
    ctx.beginPath();
    ctx.ellipse(rockX, rockY, rr, rr * 0.66, 0, 0, Math.PI * 2);
    strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.7));
    fillEllipse(ctx, rockX - rr * 0.2, rockY - rr * 0.2, rr * 0.4, rr * 0.22, rgba(0xc9c4b8, 0.5));
  }
  // Water.
  wavyEllipsePath(ctx, cx, cy, rx * 0.94, ry * 0.92, 0.05, rng);
  ctx.fillStyle = linearGradient(ctx, cx, cy - ry, cx, cy + ry, [
    [0, rgba(0x6dada8, 0.95)],
    [1, rgba(0x3d7a80, 0.95)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(0x2c5a60, 0.7));
  // Ripples.
  ctx.strokeStyle = rgba(0xd8f0ee, 0.45);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.ellipse(
      cx + rx * (0.1 + i * 0.4),
      cy + ry * (i === 0 ? -0.2 : 0.3),
      rx * 0.18,
      ry * 0.2,
      0,
      Math.PI * 0.2,
      Math.PI * 0.9,
    );
    ctx.stroke();
  }
  // Starfish.
  ctx.save();
  ctx.translate(cx - rx * 0.3, cy + ry * 0.05);
  ctx.rotate(0.3);
  starPath(ctx, 0, 0, 5, rx * 0.2, rx * 0.085, -Math.PI / 2);
  ctx.fillStyle = rgba(0xe8862e, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(0x8a4a10, 0.9));
  for (let i = 0; i < 5; i++) {
    const a = -Math.PI / 2 + (i / 5) * Math.PI * 2;
    fillCircle(ctx, Math.cos(a) * rx * 0.1, Math.sin(a) * rx * 0.1, 1.2, rgba(0xffc48a, 0.9));
  }
  fillCircle(ctx, 0, 0, rx * 0.05, rgba(0xffd9a0, 0.9));
  ctx.restore();
  // Shell.
  ctx.save();
  ctx.translate(cx + rx * 0.42, cy - ry * 0.15);
  ctx.beginPath();
  ctx.arc(0, 0, rx * 0.11, Math.PI, 0);
  ctx.closePath();
  ctx.fillStyle = rgba(0xe8dcc0, 1);
  ctx.fill();
  strokeOutline(ctx, 1.4, rgba(0x8a7a5a, 0.9));
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(
      Math.cos(Math.PI + (i / 4) * Math.PI) * rx * 0.11,
      Math.sin(Math.PI + (i / 4) * Math.PI) * rx * 0.11,
    );
    ctx.stroke();
  }
  ctx.restore();
}

function drawNest(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  shadow(ctx, cx, cy + ry * 0.9, rx * 0.9, 0.18);

  // Eggs (behind the front rim).
  const eggs: ReadonlyArray<readonly [number, number]> = [
    [-rx * 0.32, -ry * 0.15],
    [rx * 0.05, -ry * 0.3],
    [rx * 0.36, -ry * 0.1],
  ];
  for (const [ex, ey] of eggs) {
    fillEllipse(ctx, cx + ex, cy + ey, rx * 0.24, ry * 0.34, rgba(0xe8e0cc, 1));
    ctx.beginPath();
    ctx.ellipse(cx + ex, cy + ey, rx * 0.24, ry * 0.34, 0, 0, Math.PI * 2);
    strokeOutline(ctx, 1.6, rgba(0x8a7a5a, 0.8));
    for (let i = 0; i < 4; i++) {
      fillCircle(
        ctx,
        cx + ex + rng.range(-rx * 0.12, rx * 0.12),
        cy + ey + rng.range(-ry * 0.15, ry * 0.15),
        1.3,
        rgba(0xa8894f, 0.7),
      );
    }
    fillEllipse(
      ctx,
      cx + ex - rx * 0.07,
      cy + ey - ry * 0.12,
      rx * 0.06,
      ry * 0.08,
      rgba(0xffffff, 0.5),
    );
  }
  // Woven bowl: layered arcs.
  const layers: ReadonlyArray<readonly [number, number]> = [
    [0x7a5c3a, 0.55],
    [0x8a6a42, 0.72],
    [0x5d4a33, 0.88],
  ];
  for (const [color, t] of layers) {
    ctx.strokeStyle = rgba(color ?? 0x7a5c3a, 1);
    ctx.lineWidth = ry * 0.3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx - rx * (0.98 - t * 0.1), cy - ry * 0.25);
    ctx.quadraticCurveTo(
      cx,
      cy + ry * (0.5 + t * 0.75),
      cx + rx * (0.98 - t * 0.1),
      cy - ry * 0.25,
    );
    ctx.stroke();
  }
  // Twig ends sticking out.
  ctx.strokeStyle = rgba(0x5d4a33, 1);
  ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * (0.15 + rng.next() * 0.7);
    const bx = cx + Math.cos(a) * rx * 0.95 * (rng.next() > 0.5 ? 1 : -1);
    const by = cy - ry * 0.2 + rng.range(-4, 8);
    ctx.beginPath();
    ctx.moveTo(bx, by);
    ctx.lineTo(bx + rng.range(-8, 8), by + rng.range(-6, 2));
    ctx.stroke();
  }
}

function drawBuoyBell(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  // Buoy body (cone with rounded bottom).
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.42, cy - ry * 0.25);
  ctx.lineTo(cx + rx * 0.42, cy - ry * 0.25);
  ctx.lineTo(cx + rx * 0.85, cy + ry * 0.72);
  ctx.quadraticCurveTo(cx, cy + ry * 1.05, cx - rx * 0.85, cy + ry * 0.72);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx, cy, cx + rx, cy, [
    [0, rgba(0xd86a52, 1)],
    [0.5, rgba(0xc8503c, 1)],
    [1, rgba(0x94382a, 1)],
  ]);
  ctx.fill();
  ctx.save();
  ctx.clip();
  // White band.
  ctx.fillStyle = rgba(0xece6d8, 1);
  ctx.fillRect(cx - rx, cy + ry * 0.05, rx * 2, ry * 0.36);
  ctx.restore();
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.42, cy - ry * 0.25);
  ctx.lineTo(cx + rx * 0.42, cy - ry * 0.25);
  ctx.lineTo(cx + rx * 0.85, cy + ry * 0.72);
  ctx.quadraticCurveTo(cx, cy + ry * 1.05, cx - rx * 0.85, cy + ry * 0.72);
  ctx.closePath();
  strokeOutline(ctx, 2.4, rgba(0x4a1f16, 0.9));
  // Waterline.
  ctx.strokeStyle = rgba(0x3d7a80, 0.5);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.95, cy + ry * 0.62);
  ctx.quadraticCurveTo(cx, cy + ry * 0.78, cx + rx * 0.95, cy + ry * 0.62);
  ctx.stroke();

  // Cage posts + crossbar.
  const iron = 0x3a3f45;
  ctx.strokeStyle = rgba(iron, 1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.3, cy - ry * 0.25);
  ctx.lineTo(cx - rx * 0.3, cy - ry * 0.95);
  ctx.moveTo(cx + rx * 0.3, cy - ry * 0.25);
  ctx.lineTo(cx + rx * 0.3, cy - ry * 0.95);
  ctx.stroke();
  roundRectPath(ctx, cx - rx * 0.5, cy - ry * 1.05, rx, ry * 0.18, 2);
  ctx.fillStyle = rgba(iron, 1);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.85));
  // Bell hanging inside the cage.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.16, cy - ry * 0.72);
  ctx.quadraticCurveTo(cx - rx * 0.2, cy - ry * 0.44, cx - rx * 0.26, cy - ry * 0.38);
  ctx.lineTo(cx + rx * 0.26, cy - ry * 0.38);
  ctx.quadraticCurveTo(cx + rx * 0.2, cy - ry * 0.44, cx + rx * 0.16, cy - ry * 0.72);
  ctx.closePath();
  ctx.fillStyle = metalGrad(ctx, cx - rx * 0.26, cy, cx + rx * 0.26, cy, 0xd8b04a, 0x8a6a20);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.9));
  fillCircle(ctx, cx, cy - ry * 0.32, 2.6, rgba(0x4a4438, 1));
  // Highlight.
  fillEllipse(ctx, cx - rx * 0.4, cy + ry * 0.15, rx * 0.1, ry * 0.3, rgba(0xffffff, 0.25));
}

function drawKelp(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  // Holdfast.
  fillEllipse(ctx, cx, cy + ry * 0.95, rx * 0.5, ry * 0.14, rgba(0x2c3a22, 0.9));

  const greens = [0x5d7a3a, 0x4a6b30, 0x6b8a44];
  for (let i = 0; i < 4; i++) {
    const bx = cx + (i - 1.5) * rx * 0.42;
    const sway = rng.range(-10, 10);
    const topY = cy - ry * rng.range(0.8, 1.12);
    ctx.strokeStyle = rgba(greens[i % greens.length] ?? 0x5d7a3a, 1);
    ctx.lineWidth = rx * 0.16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, cy + ry * 0.9);
    ctx.bezierCurveTo(bx + sway, cy + ry * 0.3, bx - sway, cy - ry * 0.3, bx + sway * 0.6, topY);
    ctx.stroke();
    // Blades.
    ctx.fillStyle = rgba(shade(greens[i % greens.length] ?? 0x5d7a3a, 0.12), 0.9);
    for (let j = 0; j < 4; j++) {
      const t = 0.2 + j * 0.22;
      const lx = bx + Math.sin(t * 5 + i) * sway * 0.5 + (j % 2 === 0 ? -1 : 1) * rx * 0.12;
      const ly = cy + ry * 0.9 + (topY - (cy + ry * 0.9)) * t;
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate((j % 2 === 0 ? -0.7 : 0.7) + sway * 0.01);
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.2, rx * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
  // Bubbles.
  ctx.strokeStyle = rgba(0xcfe4f0, 0.5);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    fillCircle(
      ctx,
      cx + rx * rng.range(0.5, 0.9),
      cy - ry * rng.range(0.2, 0.9),
      rng.range(1.5, 3),
      rgba(0xcfe4f0, 0.35),
    );
  }
}

function drawDriftwood(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  shadow(ctx, cx, cy + ry * 0.8, rx * 0.95, 0.18);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.14);
  // Main log.
  roundRectPath(ctx, -rx * 1.15, -ry * 0.5, rx * 2.3, ry, ry * 0.4);
  ctx.fillStyle = linearGradient(ctx, 0, -ry * 0.5, 0, ry * 0.5, [
    [0, rgba(0xa89a82, 1)],
    [0.5, rgba(0x9a8a72, 1)],
    [1, rgba(0x6b5f4c, 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.2, rgba(0x3d362c, 0.9));
  // Grain.
  ctx.strokeStyle = rgba(0x5d5344, 0.45);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 4; i++) {
    const gy = -ry * 0.3 + i * ry * 0.22;
    ctx.beginPath();
    ctx.moveTo(-rx * 1.05, gy);
    ctx.quadraticCurveTo(0, gy + rng.range(-2.5, 2.5), rx * 1.05, gy);
    ctx.stroke();
  }
  // Cracked ends.
  ctx.strokeStyle = rgba(0x4a4238, 0.8);
  ctx.lineWidth = 1.6;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(s * rx * 1.15, -ry * 0.3);
    ctx.lineTo(s * rx * 0.95, -ry * 0.05);
    ctx.lineTo(s * rx * 1.1, ry * 0.2);
    ctx.stroke();
  }
  // Knots.
  for (const [kx, ky] of [
    [-rx * 0.4, ry * 0.05],
    [rx * 0.55, -ry * 0.1],
  ] as const) {
    fillEllipse(ctx, kx, ky, rx * 0.09, ry * 0.16, rgba(0x6b5f4c, 0.9));
    fillEllipse(ctx, kx, ky, rx * 0.04, ry * 0.07, rgba(0x4a4238, 0.9));
  }
  // Branch stub.
  ctx.beginPath();
  ctx.moveTo(rx * 0.15, -ry * 0.45);
  ctx.quadraticCurveTo(rx * 0.22, -ry * 0.95, rx * 0.42, -ry * 1.05);
  ctx.lineTo(rx * 0.5, -ry * 0.85);
  ctx.quadraticCurveTo(rx * 0.34, -ry * 0.75, rx * 0.3, -ry * 0.45);
  ctx.closePath();
  ctx.fillStyle = rgba(0x8a7c66, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(0x3d362c, 0.9));
  ctx.restore();
}

function drawRopeCoil(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2 + def.hitbox.ry * 0.15;
  const rx = def.hitbox.rx;

  shadow(ctx, cx, cy + rx * 0.75, rx * 1.0, 0.18);

  const rope = 0xc9a86a;
  const rings: ReadonlyArray<number> = [rx * 0.85, rx * 0.58, rx * 0.32];
  for (const r of rings) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(rope, 1);
    ctx.lineWidth = rx * 0.24;
    ctx.stroke();
    // Twist dashes.
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(0x8a6a42, 0.8);
    ctx.lineWidth = rx * 0.24;
    ctx.setLineDash([2.5, 5]);
    ctx.stroke();
    ctx.setLineDash([]);
    // Outline edges.
    ctx.beginPath();
    ctx.arc(cx, cy, r + rx * 0.12, 0, Math.PI * 2);
    strokeOutline(ctx, 1.4, rgba(OUTLINE, 0.75));
    ctx.beginPath();
    ctx.arc(cx, cy, r - rx * 0.12, 0, Math.PI * 2);
    strokeOutline(ctx, 1.4, rgba(OUTLINE, 0.75));
  }
  // Loose end trailing off with a frayed tip.
  ctx.strokeStyle = rgba(rope, 1);
  ctx.lineWidth = rx * 0.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.85, cy + rx * 0.1);
  ctx.quadraticCurveTo(cx + rx * 1.25, cy + rx * 0.45, cx + rx * 1.15, cy + rx * 0.75);
  ctx.stroke();
  ctx.strokeStyle = rgba(0x8a6a42, 0.9);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx + rx * 1.15, cy + rx * 0.75);
    ctx.lineTo(cx + rx * (1.1 + i * 0.06), cy + rx * (0.88 + i * 0.03));
    ctx.stroke();
  }
  // Highlight.
  ctx.strokeStyle = rgba(0xffffff, 0.25);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, rx * 0.85, Math.PI * 1.15, Math.PI * 1.55);
  ctx.stroke();
}

function drawChart(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(0.06);
  // Paper with folded corner.
  ctx.beginPath();
  ctx.moveTo(-rx * 1.1, -ry * 0.95);
  ctx.lineTo(rx * 0.85, -ry * 0.95);
  ctx.lineTo(rx * 1.1, -ry * 0.7);
  ctx.lineTo(rx * 1.1, ry * 0.95);
  ctx.lineTo(-rx * 1.1, ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -rx, -ry, rx, ry, [
    [0, rgba(0xf0e6cc, 1)],
    [1, rgba(0xd8c9a4, 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2, rgba(0x6b5f4c, 0.9));
  // Fold.
  ctx.beginPath();
  ctx.moveTo(rx * 0.85, -ry * 0.95);
  ctx.lineTo(rx * 0.85, -ry * 0.7);
  ctx.lineTo(rx * 1.1, -ry * 0.7);
  ctx.closePath();
  ctx.fillStyle = rgba(0xb8a880, 1);
  ctx.fill();
  strokeOutline(ctx, 1.4, rgba(0x6b5f4c, 0.8));
  // Coastline.
  ctx.strokeStyle = rgba(0x8a7a5a, 0.75);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-rx * 0.95, -ry * 0.5);
  ctx.quadraticCurveTo(-rx * 0.5, -ry * 0.1, -rx * 0.75, ry * 0.35);
  ctx.quadraticCurveTo(-rx * 0.9, ry * 0.7, -rx * 0.55, ry * 0.85);
  ctx.stroke();
  // Dashed route + X marks the spot.
  ctx.strokeStyle = rgba(0xb05a3c, 0.9);
  ctx.lineWidth = 1.6;
  ctx.setLineDash([4, 4]);
  ctx.beginPath();
  ctx.moveTo(-rx * 0.55, ry * 0.55);
  ctx.quadraticCurveTo(rx * 0.1, ry * 0.1, rx * 0.45, -ry * 0.3);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = rgba(0xb05a3c, 1);
  ctx.lineWidth = 2.2;
  for (const a of [Math.PI / 4, -Math.PI / 4]) {
    ctx.beginPath();
    ctx.moveTo(rx * 0.45 - Math.cos(a) * 5, -ry * 0.3 - Math.sin(a) * 5);
    ctx.lineTo(rx * 0.45 + Math.cos(a) * 5, -ry * 0.3 + Math.sin(a) * 5);
    ctx.stroke();
  }
  // Compass rose.
  const compX = rx * 0.55;
  const compY = ry * 0.45;
  ctx.strokeStyle = rgba(0x6b5f4c, 0.9);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(compX, compY, rx * 0.2, 0, Math.PI * 2);
  ctx.stroke();
  starPath(ctx, compX, compY, 4, rx * 0.18, rx * 0.05, -Math.PI / 2);
  ctx.fillStyle = rgba(0x8a7a5a, 0.85);
  ctx.fill();
  fillCircle(ctx, compX, compY, 1.6, rgba(0xb05a3c, 0.9));
  ctx.restore();
}

function drawSeabird(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  // Perch rock.
  fillEllipse(ctx, cx, cy + ry * 0.95, rx * 0.62, ry * 0.22, rgba(0x7a7668, 1));
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.95, rx * 0.62, ry * 0.22, 0, 0, Math.PI * 2);
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.75));
  fillEllipse(ctx, cx - rx * 0.15, cy + ry * 0.88, rx * 0.25, ry * 0.07, rgba(0xa8a494, 0.6));

  // Tail.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.5, cy + ry * 0.1);
  ctx.lineTo(cx - rx * 1.0, cy + ry * 0.55);
  ctx.lineTo(cx - rx * 0.85, cy + ry * 0.15);
  ctx.closePath();
  ctx.fillStyle = rgba(0xb8bcc0, 1);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.8));
  // Body.
  fillEllipse(ctx, cx - rx * 0.05, cy + ry * 0.05, rx * 0.62, ry * 0.52, rgba(0xeceae2, 1));
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.05, cy + ry * 0.05, rx * 0.62, ry * 0.52, -0.15, 0, Math.PI * 2);
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.85));
  // Folded wing.
  fillEllipse(ctx, cx - rx * 0.15, cy + ry * 0.08, rx * 0.42, ry * 0.3, rgba(0xb8bcc0, 1));
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.15, cy + ry * 0.08, rx * 0.42, ry * 0.3, -0.15, 0, Math.PI * 2);
  strokeOutline(ctx, 1.6, rgba(OUTLINE, 0.7));
  ctx.strokeStyle = rgba(0x8a8e94, 0.8);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.45 + i * rx * 0.12, cy + ry * 0.22);
    ctx.lineTo(cx - rx * 0.3 + i * rx * 0.12, cy + ry * 0.34);
    ctx.stroke();
  }
  // Head.
  fillCircle(ctx, cx + rx * 0.42, cy - ry * 0.5, rx * 0.32, rgba(0xf4f2ea, 1));
  ctx.beginPath();
  ctx.arc(cx + rx * 0.42, cy - ry * 0.5, rx * 0.32, 0, Math.PI * 2);
  strokeOutline(ctx, 2, rgba(OUTLINE, 0.85));
  // Beak.
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.68, cy - ry * 0.55);
  ctx.lineTo(cx + rx * 1.02, cy - ry * 0.44);
  ctx.lineTo(cx + rx * 0.68, cy - ry * 0.36);
  ctx.closePath();
  ctx.fillStyle = rgba(0xe8a33d, 1);
  ctx.fill();
  strokeOutline(ctx, 1.4, rgba(0x8a5a10, 0.9));
  fillCircle(ctx, cx + rx * 0.85, cy - ry * 0.47, 1.2, rgba(0xc8503c, 1));
  // Eye.
  fillCircle(ctx, cx + rx * 0.5, cy - ry * 0.56, 2.4, rgba(0x26262e, 1));
  fillCircle(ctx, cx + rx * 0.52, cy - ry * 0.58, 0.9, rgba(0xffffff, 0.9));
  // Legs.
  ctx.strokeStyle = rgba(0xe8a33d, 1);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + ry * 0.5);
  ctx.lineTo(cx - rx * 0.02, cy + ry * 0.78);
  ctx.moveTo(cx + rx * 0.18, cy + ry * 0.48);
  ctx.lineTo(cx + rx * 0.2, cy + ry * 0.76);
  ctx.stroke();
}

// ------------------------------------------------------------ Mondbruch

const RUNE_GLOW = 0x7de8c8;

function stoneSlab(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, rng: Rng): void {
  shadow(ctx, cx, cy + ry * 0.98, rx * 0.95);
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.85, cy + ry * 0.95);
  ctx.lineTo(cx - rx * 0.68, cy - ry * 0.55);
  ctx.quadraticCurveTo(cx - rx * 0.6, cy - ry * 0.98, cx, cy - ry * 0.98);
  ctx.quadraticCurveTo(cx + rx * 0.6, cy - ry * 0.98, cx + rx * 0.68, cy - ry * 0.55);
  ctx.lineTo(cx + rx * 0.85, cy + ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx, cy, cx + rx, cy, [
    [0, rgba(0x9a9da4, 1)],
    [0.5, rgba(0x7d8087, 1)],
    [1, rgba(0x54575e, 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(0x2c2e34, 0.9));
  speckle(ctx, rng, cx, cy, rx * 0.7, ry * 0.85, 14, 0x3d4046, 0.5);
  speckle(ctx, rng, cx, cy, rx * 0.7, ry * 0.85, 8, 0xb8bcc2, 0.35);
  // Left edge highlight.
  ctx.strokeStyle = rgba(0xc9ccd2, 0.35);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.62, cy + ry * 0.8);
  ctx.lineTo(cx - rx * 0.5, cy - ry * 0.6);
  ctx.stroke();
  // Base mound.
  fillEllipse(ctx, cx, cy + ry * 0.98, rx * 0.9, ry * 0.14, rgba(0x2c3a2e, 0.9));
}

function runeCarve(ctx: Ctx, cx: number, cy: number, scale: number): void {
  radialGlow(ctx, cx, cy, scale * 2.2, RUNE_GLOW, 0.28);
  ctx.strokeStyle = rgba(RUNE_GLOW, 0.95);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
}

function drawRunestoneA(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  stoneSlab(ctx, cx, cy, rx, ry, rng);
  // Carving: vertical stave with two upward branches (guardian rune).
  runeCarve(ctx, cx, cy - ry * 0.05, rx * 0.5);
  ctx.beginPath();
  ctx.moveTo(cx, cy + ry * 0.55);
  ctx.lineTo(cx, cy - ry * 0.6);
  ctx.moveTo(cx, cy - ry * 0.1);
  ctx.lineTo(cx - rx * 0.38, cy - ry * 0.48);
  ctx.moveTo(cx, cy - ry * 0.1);
  ctx.lineTo(cx + rx * 0.38, cy - ry * 0.48);
  ctx.stroke();
}

function drawRunestoneB(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  stoneSlab(ctx, cx, cy, rx, ry, rng);
  // Carving: diamond with a crossbar (binding rune).
  runeCarve(ctx, cx, cy - ry * 0.05, rx * 0.5);
  ctx.beginPath();
  ctx.moveTo(cx, cy - ry * 0.6);
  ctx.lineTo(cx + rx * 0.42, cy - ry * 0.05);
  ctx.lineTo(cx, cy + ry * 0.5);
  ctx.lineTo(cx - rx * 0.42, cy - ry * 0.05);
  ctx.closePath();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.42, cy - ry * 0.05);
  ctx.lineTo(cx + rx * 0.42, cy - ry * 0.05);
  ctx.stroke();
}

function drawRunestoneC(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  stoneSlab(ctx, cx, cy, rx, ry, rng);
  // Carving: zigzag lightning (storm rune).
  runeCarve(ctx, cx, cy - ry * 0.05, rx * 0.5);
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.3, cy - ry * 0.6);
  ctx.lineTo(cx - rx * 0.22, cy - ry * 0.12);
  ctx.lineTo(cx + rx * 0.18, cy + ry * 0.08);
  ctx.lineTo(cx - rx * 0.3, cy + ry * 0.55);
  ctx.stroke();
}

function drawGlowPlant(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  fillEllipse(ctx, cx, cy + ry * 0.9, rx * 0.6, ry * 0.16, rgba(0x223028, 0.9));

  const stems = 4;
  for (let i = 0; i < stems; i++) {
    const t = i / (stems - 1) - 0.5;
    const bx = cx + t * rx * 0.5;
    const tipX = cx + t * rx * 1.5 + rng.range(-3, 3);
    const tipY = cy - ry * rng.range(0.55, 1.0);
    ctx.strokeStyle = rgba(0x4a7a6a, 1);
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(bx, cy + ry * 0.85);
    ctx.quadraticCurveTo(bx + t * rx * 0.4, (cy + tipY) / 2, tipX, tipY);
    ctx.stroke();
    // Leaf midway.
    ctx.fillStyle = rgba(0x3d6b5c, 0.9);
    ctx.save();
    ctx.translate((bx + tipX) / 2, (cy + ry * 0.85 + tipY) / 2);
    ctx.rotate(t * 1.2);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx * 0.22, rx * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Glowing bulb.
    radialGlow(ctx, tipX, tipY, rx * 0.42, RUNE_GLOW, 0.75);
    fillCircle(ctx, tipX, tipY, rx * 0.11, rgba(0xd8fff0, 0.95));
  }
}

function drawGhostLantern(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const ry = def.hitbox.ry;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-0.1);

  radialGlow(ctx, 0, -ry * 0.05, ry * 1.1, 0xbfe8ff, 0.45);

  // Ring + cap.
  ctx.strokeStyle = rgba(0xcfe0ea, 0.85);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -ry * 1.18, 4, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-10, -ry * 0.92);
  ctx.lineTo(10, -ry * 0.92);
  ctx.lineTo(5, -ry * 1.08);
  ctx.lineTo(-5, -ry * 1.08);
  ctx.closePath();
  ctx.fillStyle = rgba(0xcfe0ea, 0.75);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(0x5d7a8a, 0.8));

  // Glass.
  roundRectPath(ctx, -11, -ry * 0.88, 22, ry * 1.05, 4);
  ctx.fillStyle = linearGradient(ctx, 0, -ry * 0.88, 0, ry * 0.17, [
    [0, rgba(0xe8f4ff, 0.5)],
    [1, rgba(0x9fc4d8, 0.62)],
  ]);
  ctx.fill();
  radialGlow(ctx, 0, -ry * 0.3, ry * 0.5, 0xbfe8ff, 0.65);
  // Pale flame.
  fillEllipse(ctx, 0, -ry * 0.3, 3.4, 6.5, rgba(0xf4fbff, 0.95));
  roundRectPath(ctx, -11, -ry * 0.88, 22, ry * 1.05, 4);
  strokeOutline(ctx, 2, rgba(0x5d7a8a, 0.85));
  // Frame bars.
  ctx.strokeStyle = rgba(0xcfe0ea, 0.7);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5.5, -ry * 0.88);
  ctx.lineTo(-5.5, ry * 0.17);
  ctx.moveTo(5.5, -ry * 0.88);
  ctx.lineTo(5.5, ry * 0.17);
  ctx.stroke();
  // Base plate.
  roundRectPath(ctx, -12, ry * 0.17, 24, 5, 2);
  ctx.fillStyle = rgba(0xcfe0ea, 0.8);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(0x5d7a8a, 0.8));

  // Wisp tail trailing below.
  ctx.strokeStyle = rgba(0xbfe8ff, 0.5);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-2, ry * 0.3);
  ctx.quadraticCurveTo(-8, ry * 0.75, -3, ry * 1.15);
  ctx.stroke();
  ctx.strokeStyle = rgba(0xbfe8ff, 0.28);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, ry * 0.3);
  ctx.quadraticCurveTo(10, ry * 0.6, 6, ry * 0.95);
  ctx.stroke();
  ctx.restore();
}

function drawMushroomRing(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  // Faint ring on the ground.
  ctx.strokeStyle = rgba(0x3d5a4a, 0.5);
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.ellipse(cx, cy + ry * 0.2, rx * 0.85, ry * 0.55, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  const cap = 0x9fd8e8;
  const spots: ReadonlyArray<readonly [number, number, number]> = [
    [-0.75, -0.25, 0.72],
    [-0.3, 0.35, 0.9],
    [0.25, 0.4, 0.85],
    [0.72, -0.2, 0.7],
    [0.02, -0.45, 0.62],
  ];
  for (const [fx, fy, sc] of spots) {
    const mx = cx + rx * fx;
    const my = cy + ry * fy;
    const s = sc * (rx / 40);
    // Glow under the cap.
    radialGlow(ctx, mx, my - 6 * s, 12 * s, RUNE_GLOW, 0.3);
    // Stem.
    roundRectPath(ctx, mx - 2.6 * s, my - 8 * s, 5.2 * s, 10 * s, 2 * s);
    ctx.fillStyle = rgba(0xd8e4dc, 1);
    ctx.fill();
    strokeOutline(ctx, 1.2, rgba(0x4a5a52, 0.8));
    // Cap dome.
    ctx.beginPath();
    ctx.moveTo(mx - 8 * s, my - 7 * s);
    ctx.quadraticCurveTo(mx - 7 * s, my - 16 * s, mx, my - 16.5 * s);
    ctx.quadraticCurveTo(mx + 7 * s, my - 16 * s, mx + 8 * s, my - 7 * s);
    ctx.quadraticCurveTo(mx, my - 4.5 * s, mx - 8 * s, my - 7 * s);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, mx, my - 16 * s, mx, my - 5 * s, [
      [0, rgba(mixHex(cap, 0xffffff, 0.3), 1)],
      [1, rgba(shade(cap, -0.25), 1)],
    ]);
    ctx.fill();
    strokeOutline(ctx, 1.4, rgba(0x3d5a68, 0.85));
    fillCircle(ctx, mx - 2.5 * s, my - 12 * s, 1.4 * s, rgba(0xf0faff, 0.85));
    fillCircle(ctx, mx + 3 * s, my - 10 * s, 1.1 * s, rgba(0xf0faff, 0.7));
  }
  // A few grass blades.
  ctx.strokeStyle = rgba(0x3d5a4a, 0.8);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    const gx = cx + rng.range(-rx * 0.8, rx * 0.8);
    const gy = cy + ry * rng.range(-0.3, 0.5);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.quadraticCurveTo(gx + 2, gy - 5, gx + 4, gy - 8);
    ctx.stroke();
  }
}

function drawMoonTotem(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  const stone = 0x6b6258;

  shadow(ctx, cx, cy + ry * 0.98, rx * 0.95);
  fillEllipse(ctx, cx, cy + ry * 0.95, rx * 0.95, ry * 0.14, rgba(0x2c3a2e, 0.9));

  // Three stacked blocks.
  const blocks: ReadonlyArray<readonly [number, number, number, number]> = [
    [-rx * 0.78, ry * 0.28, rx * 1.56, ry * 0.62],
    [-rx * 0.68, -ry * 0.24, rx * 1.36, ry * 0.56],
    [-rx * 0.85, -ry * 0.92, rx * 1.7, ry * 0.72],
  ];
  blocks.forEach(([bx, by, bw, bh], i) => {
    roundRectPath(ctx, cx + bx, cy + by, bw, bh, 5);
    ctx.fillStyle = linearGradient(ctx, cx + bx, cy + by, cx + bx + bw, cy + by + bh, [
      [0, rgba(mixHex(stone, 0xffffff, 0.18), 1)],
      [1, rgba(shade(stone, -0.35), 1)],
    ]);
    ctx.fill();
    strokeOutline(ctx, 2.2, rgba(0x2c2820, 0.9));
    speckle(ctx, rng, cx + bx + bw / 2, cy + by + bh / 2, bw * 0.4, bh * 0.35, 6, 0x3d382e, 0.45);
    if (i === 1) {
      // Grooves + dots on the middle block.
      ctx.strokeStyle = rgba(0x3d382e, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + bx + 5, cy + by + bh * 0.3);
      ctx.lineTo(cx + bx + bw - 5, cy + by + bh * 0.3);
      ctx.moveTo(cx + bx + 5, cy + by + bh * 0.7);
      ctx.lineTo(cx + bx + bw - 5, cy + by + bh * 0.7);
      ctx.stroke();
    }
  });

  // Moon face carved on the top block, glowing.
  const faceY = cy - ry * 0.56;
  radialGlow(ctx, cx, faceY, rx * 0.85, 0xbfe8ff, 0.35);
  ctx.strokeStyle = rgba(0xbfe8ff, 0.9);
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  // Crescent.
  ctx.beginPath();
  ctx.arc(cx, faceY, rx * 0.34, Math.PI * 0.35, Math.PI * 1.65);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + rx * 0.16, faceY, rx * 0.28, Math.PI * 0.45, Math.PI * 1.55);
  ctx.strokeStyle = rgba(0xbfe8ff, 0.55);
  ctx.stroke();
  // Closed eyes + smile.
  ctx.strokeStyle = rgba(0xbfe8ff, 0.85);
  ctx.lineWidth = 2;
  for (const s of [-1, 1]) {
    ctx.beginPath();
    ctx.arc(cx + s * rx * 0.42, faceY - rx * 0.1, rx * 0.1, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(cx, faceY + rx * 0.22, rx * 0.14, Math.PI * 0.2, Math.PI * 0.8);
  ctx.stroke();
}

function drawOwlTree(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  const bark = 0x5a4a38;

  shadow(ctx, cx, cy + ry * 0.98, rx * 0.95);

  // Trunk with root flares.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.85, cy + ry * 0.95);
  ctx.quadraticCurveTo(cx - rx * 0.62, cy + ry * 0.7, cx - rx * 0.55, cy - ry * 0.2);
  ctx.quadraticCurveTo(cx - rx * 0.5, cy - ry * 0.8, cx - rx * 0.25, cy - ry * 0.92);
  ctx.quadraticCurveTo(cx + rx * 0.1, cy - ry * 1.02, cx + rx * 0.35, cy - ry * 0.8);
  ctx.quadraticCurveTo(cx + rx * 0.55, cy - ry * 0.5, cx + rx * 0.55, cy - ry * 0.1);
  ctx.quadraticCurveTo(cx + rx * 0.62, cy + ry * 0.7, cx + rx * 0.85, cy + ry * 0.95);
  ctx.quadraticCurveTo(cx + rx * 0.4, cy + ry * 1.02, cx, cy + ry * 0.95);
  ctx.quadraticCurveTo(cx - rx * 0.4, cy + ry * 1.02, cx - rx * 0.85, cy + ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx, cy, cx + rx, cy, [
    [0, rgba(mixHex(bark, 0xffffff, 0.15), 1)],
    [0.55, rgba(bark, 1)],
    [1, rgba(shade(bark, -0.45), 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.6, rgba(0x241c14, 0.9));
  // Bark lines.
  ctx.strokeStyle = rgba(shade(bark, -0.45), 0.5);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const bx = cx - rx * 0.5 + i * rx * 0.2 + rng.range(-2, 2);
    ctx.beginPath();
    ctx.moveTo(bx, cy - ry * 0.7);
    ctx.quadraticCurveTo(bx + rng.range(-4, 4), cy, bx + rng.range(-3, 3), cy + ry * 0.85);
    ctx.stroke();
  }
  // Branch with leaf clusters.
  ctx.strokeStyle = rgba(shade(bark, -0.1), 1);
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.2, cy - ry * 0.75);
  ctx.quadraticCurveTo(cx + rx * 0.6, cy - ry * 0.95, cx + rx * 0.82, cy - ry * 0.88);
  ctx.stroke();
  for (const [lx, ly, lr] of [
    [rx * 0.85, -ry * 0.92, rx * 0.2],
    [rx * 0.68, -ry * 1.0, rx * 0.16],
    [rx * 0.95, -ry * 0.78, rx * 0.13],
  ] as const) {
    fillCircle(ctx, cx + lx, cy + ly, lr, rgba(0x3d5a4a, 0.95));
    fillCircle(ctx, cx + lx - lr * 0.3, cy + ly - lr * 0.3, lr * 0.5, rgba(0x4d6b58, 0.8));
  }
  // Hollow with glowing owl eyes.
  ctx.beginPath();
  ctx.ellipse(cx - rx * 0.02, cy + ry * 0.02, rx * 0.36, ry * 0.4, 0, 0, Math.PI * 2);
  const hollow = ctx.createRadialGradient(
    cx - rx * 0.02,
    cy - ry * 0.08,
    2,
    cx - rx * 0.02,
    cy + ry * 0.02,
    ry * 0.42,
  );
  hollow.addColorStop(0, rgba(0x0a0806, 1));
  hollow.addColorStop(0.8, rgba(0x171009, 1));
  hollow.addColorStop(1, rgba(0x2e2116, 1));
  ctx.fillStyle = hollow;
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(0x1a120c, 0.95));
  for (const s of [-1, 1]) {
    const ex = cx - rx * 0.02 + s * rx * 0.14;
    const ey = cy - ry * 0.02;
    radialGlow(ctx, ex, ey, rx * 0.16, 0xffb347, 0.55);
    fillCircle(ctx, ex, ey, rx * 0.075, rgba(0xffb347, 0.95));
    fillEllipse(ctx, ex, ey, rx * 0.02, rx * 0.055, rgba(0x241c14, 1));
  }
}

function drawWispCluster(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  const wisps: ReadonlyArray<readonly [number, number, number]> = [
    [-0.1, 0.15, 1.0],
    [-0.62, 0.42, 0.62],
    [0.55, -0.12, 0.7],
    [0.18, -0.55, 0.48],
  ];
  for (const [fx, fy, s] of wisps) {
    const x = cx + rx * fx;
    const y = cy + ry * fy;
    const r = ry * 0.55 * s;
    radialGlow(ctx, x, y, r * 1.8, 0x7ec8f0, 0.5);
    // Teardrop core.
    ctx.beginPath();
    ctx.moveTo(x + r * 0.15, y - r * 1.2);
    ctx.quadraticCurveTo(x + r * 0.7, y - r * 0.2, x + r * 0.55, y + r * 0.35);
    ctx.quadraticCurveTo(x + r * 0.4, y + r * 0.8, x, y + r * 0.8);
    ctx.quadraticCurveTo(x - r * 0.45, y + r * 0.8, x - r * 0.55, y + r * 0.3);
    ctx.quadraticCurveTo(x - r * 0.65, y - r * 0.35, x + r * 0.15, y - r * 1.2);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, x, y - r * 1.2, x, y + r * 0.8, [
      [0, rgba(0xf0faff, 0.9)],
      [1, rgba(0x7ec8f0, 0.6)],
    ]);
    ctx.fill();
    fillCircle(ctx, x, y + r * 0.1, r * 0.28, rgba(0xffffff, 0.85));
  }
}

function drawCrystal(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;

  radialGlow(ctx, cx, cy, ry * 0.95, RUNE_GLOW, 0.32);

  // Base rocks.
  for (const [ox, orr] of [
    [-rx * 0.55, rx * 0.3],
    [rx * 0.5, rx * 0.26],
    [0, rx * 0.34],
  ] as const) {
    fillEllipse(ctx, cx + ox, cy + ry * 0.92, orr, orr * 0.5, rgba(0x4a4f58, 1));
    ctx.beginPath();
    ctx.ellipse(cx + ox, cy + ry * 0.92, orr, orr * 0.5, 0, 0, Math.PI * 2);
    strokeOutline(ctx, 1.4, rgba(OUTLINE, 0.7));
  }

  // Main shard: hexagonal prism.
  const top = cy - ry * 0.98;
  const bot = cy + ry * 0.88;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + rx * 0.6, cy - ry * 0.42);
  ctx.lineTo(cx + rx * 0.5, bot);
  ctx.lineTo(cx, bot + ry * 0.1);
  ctx.lineTo(cx - rx * 0.5, bot);
  ctx.lineTo(cx - rx * 0.6, cy - ry * 0.42);
  ctx.closePath();
  ctx.fillStyle = rgba(0x9fd8e0, 0.55);
  ctx.fill();
  // Right (lit) facet.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + rx * 0.6, cy - ry * 0.42);
  ctx.lineTo(cx + rx * 0.5, bot);
  ctx.lineTo(cx, bot + ry * 0.1);
  ctx.closePath();
  ctx.fillStyle = rgba(0xcfeef2, 0.75);
  ctx.fill();
  // Left (dark) facet.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx - rx * 0.6, cy - ry * 0.42);
  ctx.lineTo(cx - rx * 0.5, bot);
  ctx.lineTo(cx, bot + ry * 0.1);
  ctx.closePath();
  ctx.fillStyle = rgba(0x6dadb8, 0.6);
  ctx.fill();
  // Outline + ridge + inner gleam.
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx + rx * 0.6, cy - ry * 0.42);
  ctx.lineTo(cx + rx * 0.5, bot);
  ctx.lineTo(cx, bot + ry * 0.1);
  ctx.lineTo(cx - rx * 0.5, bot);
  ctx.lineTo(cx - rx * 0.6, cy - ry * 0.42);
  ctx.closePath();
  strokeOutline(ctx, 2.2, rgba(0x2c5a68, 0.9));
  ctx.strokeStyle = rgba(0xffffff, 0.6);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx, top);
  ctx.lineTo(cx, bot + ry * 0.1);
  ctx.stroke();
  ctx.strokeStyle = rgba(0xffffff, 0.45);
  ctx.beginPath();
  ctx.moveTo(cx + rx * 0.28, cy - ry * 0.5);
  ctx.lineTo(cx + rx * 0.2, cy + ry * 0.3);
  ctx.stroke();

  // Small side shard.
  ctx.save();
  ctx.translate(cx + rx * 0.62, cy + ry * 0.55);
  ctx.rotate(0.35);
  ctx.beginPath();
  ctx.moveTo(0, -ry * 0.42);
  ctx.lineTo(rx * 0.24, -ry * 0.05);
  ctx.lineTo(rx * 0.18, ry * 0.32);
  ctx.lineTo(-rx * 0.18, ry * 0.32);
  ctx.lineTo(-rx * 0.24, -ry * 0.05);
  ctx.closePath();
  ctx.fillStyle = rgba(0x9fd8e0, 0.7);
  ctx.fill();
  strokeOutline(ctx, 1.6, rgba(0x2c5a68, 0.85));
  ctx.restore();
}

function drawFireflyJar(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);

  shadow(ctx, cx, cy + ry * 0.95, rx * 0.8, 0.18);

  // Inner glow + fireflies.
  radialGlow(ctx, cx, cy + ry * 0.15, rx * 0.9, 0xd8f08a, 0.45);
  for (let i = 0; i < 6; i++) {
    const fx = cx + rng.range(-rx * 0.55, rx * 0.55);
    const fy = cy + ry * 0.15 + rng.range(-ry * 0.45, ry * 0.4);
    radialGlow(ctx, fx, fy, 5.5, 0xd8f08a, 0.8);
    fillCircle(ctx, fx, fy, 1.7, rgba(0xf4ffd0, 0.95));
  }
  // Glass body.
  roundRectPath(ctx, cx - rx * 0.82, cy - ry * 0.62, rx * 1.64, ry * 1.5, rx * 0.4);
  ctx.fillStyle = rgba(0xcfe4ea, 0.22);
  ctx.fill();
  ctx.strokeStyle = rgba(0xe8f4f8, 0.65);
  ctx.lineWidth = 2.2;
  ctx.stroke();
  // Glass highlight.
  ctx.strokeStyle = rgba(0xffffff, 0.5);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.55, cy - ry * 0.35);
  ctx.quadraticCurveTo(cx - rx * 0.68, cy + ry * 0.1, cx - rx * 0.55, cy + ry * 0.6);
  ctx.stroke();
  // Neck + lid.
  roundRectPath(ctx, cx - rx * 0.5, cy - ry * 0.82, rx, ry * 0.24, 2);
  ctx.fillStyle = rgba(0xcfe4ea, 0.35);
  ctx.fill();
  strokeOutline(ctx, 1.4, rgba(0x8aa4b0, 0.7));
  roundRectPath(ctx, cx - rx * 0.62, cy - ry * 1.02, rx * 1.24, ry * 0.24, 3);
  ctx.fillStyle = metalGrad(
    ctx,
    cx - rx * 0.6,
    cy - ry,
    cx + rx * 0.6,
    cy - ry,
    0x9a9488,
    0x5d584e,
  );
  ctx.fill();
  strokeOutline(ctx, 1.8, rgba(OUTLINE, 0.85));
  fillCircle(ctx, cx, cy - ry * 1.06, 2.6, rgba(0xc9c4b8, 1));
}

function drawWillow(ctx: Ctx, w: number, h: number, def: PropDef): void {
  const cx = w / 2;
  const cy = h / 2;
  const rx = def.hitbox.rx;
  const ry = def.hitbox.ry;
  const rng = rngFor(def);
  const bark = 0x4a3f30;
  const leaf = 0x4a6b52;

  shadow(ctx, cx, cy + ry * 0.98, rx * 0.9);

  // Trunk.
  ctx.beginPath();
  ctx.moveTo(cx - rx * 0.28, cy + ry * 0.95);
  ctx.quadraticCurveTo(cx - rx * 0.16, cy + ry * 0.2, cx - rx * 0.14, cy - ry * 0.35);
  ctx.lineTo(cx + rx * 0.14, cy - ry * 0.35);
  ctx.quadraticCurveTo(cx + rx * 0.16, cy + ry * 0.2, cx + rx * 0.28, cy + ry * 0.95);
  ctx.quadraticCurveTo(cx, cy + ry * 1.02, cx - rx * 0.28, cy + ry * 0.95);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, cx - rx * 0.3, cy, cx + rx * 0.3, cy, [
    [0, rgba(mixHex(bark, 0xffffff, 0.15), 1)],
    [1, rgba(shade(bark, -0.4), 1)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.4, rgba(0x241c14, 0.9));
  ctx.strokeStyle = rgba(shade(bark, -0.45), 0.55);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 3; i++) {
    const bx = cx - rx * 0.1 + i * rx * 0.1;
    ctx.beginPath();
    ctx.moveTo(bx, cy - ry * 0.25);
    ctx.quadraticCurveTo(
      bx + rng.range(-3, 3),
      cy + ry * 0.3,
      bx + rng.range(-2, 2),
      cy + ry * 0.9,
    );
    ctx.stroke();
  }

  // Canopy: layered moonlit blobs.
  const canopy: ReadonlyArray<readonly [number, number, number, number, number]> = [
    [-rx * 0.45, -ry * 0.62, rx * 0.55, ry * 0.24, 0x33503f],
    [rx * 0.45, -ry * 0.6, rx * 0.55, ry * 0.24, 0x33503f],
    [0, -ry * 0.75, rx * 0.72, ry * 0.28, leaf],
  ];
  for (const [ox, oy, crx, cry, color] of canopy) {
    fillEllipse(ctx, cx + ox, cy + oy, crx, cry, rgba(color, 0.95));
  }
  // Canopy highlight (moonlight).
  fillEllipse(ctx, cx - rx * 0.2, cy - ry * 0.85, rx * 0.4, ry * 0.12, rgba(0x7de8c8, 0.18));

  // Drooping strands with leaf dashes.
  ctx.lineCap = 'round';
  for (let i = 0; i < 11; i++) {
    const t = i / 10;
    const sx = cx + (t - 0.5) * rx * 1.7;
    const sy = cy - ry * 0.55 + Math.abs(t - 0.5) * ry * 0.35;
    const endY = cy + ry * rng.range(0.25, 0.75);
    const sway = rng.range(-6, 6);
    ctx.strokeStyle = rgba(shade(leaf, rng.range(-0.15, 0.1)), 0.9);
    ctx.lineWidth = rng.range(1.8, 2.8);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + sway, (sy + endY) / 2, sx + sway * 0.4, endY);
    ctx.stroke();
    // Leaf dashes along the strand.
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = rgba(shade(leaf, 0.18), 0.8);
    ctx.setLineDash([2, 6]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.quadraticCurveTo(sx + sway, (sy + endY) / 2, sx + sway * 0.4, endY);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}
