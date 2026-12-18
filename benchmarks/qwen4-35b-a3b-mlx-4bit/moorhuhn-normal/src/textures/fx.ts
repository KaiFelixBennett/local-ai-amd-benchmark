/**
 * Procedural FX + weapon textures.
 *
 * FX textures are white / light-gray on a transparent background so the game
 * can tint them freely (particles, splashes, fog, muzzle flash, ...).
 * The gun textures form a stylized cartoon double-barrel hunting shotgun in
 * first-person view, held from the bottom-right with the barrels pointing
 * up-left toward the screen center. Neutral gray-brown colors, no text.
 */

import type Phaser from 'phaser';
import {
  createTexture,
  fillCircle,
  fillEllipse,
  linearGradient,
  radialGlow,
  rgba,
  roundRectPath,
  starPath,
  strokeOutline,
} from './index';
import type { Ctx } from './index';

type DrawFn = (ctx: Ctx, w: number, h: number) => void;

function make(scene: Phaser.Scene, key: string, w: number, h: number, draw: DrawFn): void {
  const tex = createTexture(scene, key, w, h);
  if (!tex) return;
  draw(tex.context, w, h);
  tex.refresh();
}

/** Builds all particle/FX textures (white, tint-ready). */
export function buildFxTextures(scene: Phaser.Scene): void {
  // Soft radial blob — generic particle base.
  make(scene, 'fx_soft', 32, 32, (ctx) => {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
    g.addColorStop(0, rgba(0xffffff, 0.95));
    g.addColorStop(0.55, rgba(0xf2f2f2, 0.55));
    g.addColorStop(1, rgba(0xe8e8e8, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  });

  // Feather with barb lines.
  make(scene, 'fx_feather', 28, 16, (ctx) => {
    // Vane.
    ctx.beginPath();
    ctx.moveTo(2, 8);
    ctx.bezierCurveTo(8, 1, 20, 1, 26, 6);
    ctx.bezierCurveTo(20, 13, 8, 14, 2, 8);
    ctx.closePath();
    ctx.fillStyle = rgba(0xf6f6f6, 0.92);
    ctx.fill();
    // Shaft.
    ctx.strokeStyle = rgba(0xcfcfcf, 0.95);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(1, 8.5);
    ctx.quadraticCurveTo(14, 6, 27, 6.5);
    ctx.stroke();
    // Barbs.
    ctx.strokeStyle = rgba(0xdcdcdc, 0.7);
    ctx.lineWidth = 0.9;
    for (let i = 0; i < 6; i++) {
      const bx = 5 + i * 3.4;
      ctx.beginPath();
      ctx.moveTo(bx, 7.6);
      ctx.lineTo(bx + 2.5, 2.6 + Math.abs(i - 2.5));
      ctx.moveTo(bx, 7.8);
      ctx.lineTo(bx + 2.5, 12.6 - Math.abs(i - 2.5));
      ctx.stroke();
    }
  });

  // Four-point spark.
  make(scene, 'fx_spark', 16, 16, (ctx) => {
    starPath(ctx, 8, 8, 4, 7.4, 1.7, -Math.PI / 2);
    ctx.fillStyle = rgba(0xffffff, 0.95);
    ctx.fill();
    fillCircle(ctx, 8, 8, 2, rgba(0xffffff, 1));
  });

  // Rain streak with alpha gradient.
  make(scene, 'fx_rain', 6, 22, (ctx) => {
    const g = linearGradient(ctx, 3, 0, 3, 22, [
      [0, rgba(0xe8f0ff, 0)],
      [0.6, rgba(0xe8f0ff, 0.45)],
      [1, rgba(0xffffff, 0.9)],
    ]);
    ctx.beginPath();
    ctx.moveTo(3, 0);
    ctx.lineTo(4.6, 6);
    ctx.lineTo(4.2, 22);
    ctx.lineTo(1.8, 22);
    ctx.lineTo(1.4, 6);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  });

  // Leaf.
  make(scene, 'fx_leaf', 20, 14, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(1, 7);
    ctx.quadraticCurveTo(6, 0, 19, 5);
    ctx.quadraticCurveTo(8, 14, 1, 7);
    ctx.closePath();
    ctx.fillStyle = rgba(0xf4f4f4, 0.92);
    ctx.fill();
    ctx.strokeStyle = rgba(0xcfcfcf, 0.85);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(1, 7);
    ctx.quadraticCurveTo(10, 6, 19, 5);
    ctx.stroke();
    for (const t of [0.35, 0.6]) {
      ctx.beginPath();
      ctx.moveTo(1 + t * 18, 7 - t * 2);
      ctx.lineTo(1 + t * 18 + 3, 2.5);
      ctx.moveTo(1 + t * 18, 7 - t * 2);
      ctx.lineTo(1 + t * 18 + 2, 11);
      ctx.stroke();
    }
  });

  // Irregular smoke blob.
  make(scene, 'fx_smoke', 48, 48, (ctx) => {
    const puffs: ReadonlyArray<readonly [number, number, number]> = [
      [24, 26, 15],
      [15, 20, 11],
      [33, 18, 10],
      [22, 13, 9],
      [30, 30, 9],
      [14, 31, 8],
    ];
    for (const [px, py, pr] of puffs) {
      const g = ctx.createRadialGradient(px, py, pr * 0.2, px, py, pr);
      g.addColorStop(0, rgba(0xf0f0f0, 0.5));
      g.addColorStop(1, rgba(0xe4e4e4, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  });

  // Water splash crown with droplets.
  make(scene, 'fx_splash', 32, 32, (ctx) => {
    ctx.strokeStyle = rgba(0xffffff, 0.9);
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    // Crown arc with three spikes.
    ctx.beginPath();
    ctx.moveTo(5, 27);
    ctx.quadraticCurveTo(6, 16, 9, 12);
    ctx.lineTo(11, 18);
    ctx.lineTo(15, 8);
    ctx.lineTo(17, 17);
    ctx.lineTo(22, 10);
    ctx.lineTo(23, 18);
    ctx.lineTo(27, 14);
    ctx.quadraticCurveTo(27, 22, 27, 27);
    ctx.stroke();
    // Base pool.
    ctx.beginPath();
    ctx.ellipse(16, 27, 12, 3.4, 0, 0, Math.PI * 2);
    ctx.fillStyle = rgba(0xf2f6fa, 0.75);
    ctx.fill();
    // Droplets.
    fillCircle(ctx, 4, 10, 2, rgba(0xffffff, 0.9));
    fillCircle(ctx, 16, 3, 2.4, rgba(0xffffff, 0.95));
    fillCircle(ctx, 28, 9, 1.8, rgba(0xffffff, 0.85));
  });

  // Confetti piece.
  make(scene, 'fx_confetti', 10, 14, (ctx) => {
    roundRectPath(ctx, 1, 1, 8, 12, 2.5);
    ctx.fillStyle = linearGradient(ctx, 1, 1, 9, 13, [
      [0, rgba(0xffffff, 0.98)],
      [1, rgba(0xdedede, 0.92)],
    ]);
    ctx.fill();
  });

  // Elongated fog blob.
  make(scene, 'fx_fog', 320, 160, (ctx) => {
    const puffs: ReadonlyArray<readonly [number, number, number, number, number]> = [
      [85, 92, 105, 42, 0.3],
      [170, 72, 120, 46, 0.34],
      [245, 96, 95, 38, 0.28],
      [160, 105, 130, 40, 0.24],
    ];
    for (const [px, py, rx, ry, alpha] of puffs) {
      ctx.save();
      ctx.translate(px, py);
      ctx.scale(1, ry / rx);
      const g = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
      g.addColorStop(0, rgba(0xf4f6f8, alpha));
      g.addColorStop(1, rgba(0xeef0f4, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  });

  // Radial flash.
  make(scene, 'fx_flash', 96, 96, (ctx) => {
    const g = ctx.createRadialGradient(48, 48, 2, 48, 48, 48);
    g.addColorStop(0, rgba(0xffffff, 0.95));
    g.addColorStop(0.4, rgba(0xffffff, 0.5));
    g.addColorStop(1, rgba(0xffffff, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 96, 96);
  });

  // Muzzle starburst with hot core.
  make(scene, 'fx_muzzle', 64, 64, (ctx) => {
    radialGlow(ctx, 32, 32, 30, 0xfff2c8, 0.55);
    // Long spikes.
    starPath(ctx, 32, 32, 8, 30, 9, -Math.PI / 2);
    ctx.fillStyle = rgba(0xffffff, 0.92);
    ctx.fill();
    // Short diagonal spikes.
    starPath(ctx, 32, 32, 8, 18, 6, -Math.PI / 2 + Math.PI / 8);
    ctx.fillStyle = rgba(0xfff6dc, 0.8);
    ctx.fill();
    // White-hot core.
    fillCircle(ctx, 32, 32, 9, rgba(0xffffff, 1));
    fillCircle(ctx, 32, 32, 13, rgba(0xffffff, 0.45));
  });

  // Ring outline (shockwave).
  make(scene, 'fx_ring', 96, 96, (ctx) => {
    ctx.beginPath();
    ctx.arc(48, 48, 42, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(0xffffff, 0.95);
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(48, 48, 33, 0, Math.PI * 2);
    ctx.strokeStyle = rgba(0xffffff, 0.3);
    ctx.lineWidth = 2;
    ctx.stroke();
  });

  // Small four-point sparkle.
  make(scene, 'fx_star', 20, 20, (ctx) => {
    starPath(ctx, 10, 10, 4, 9, 2.1, -Math.PI / 2);
    ctx.fillStyle = rgba(0xffffff, 0.95);
    ctx.fill();
    fillCircle(ctx, 10, 10, 2.4, rgba(0xffffff, 1));
  });

  // Party balloon with knot and string (mostly white for tinting).
  make(scene, 'balloon', 56, 76, (ctx) => {
    // String.
    ctx.strokeStyle = rgba(0xbdbdbd, 0.9);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(28, 53);
    ctx.quadraticCurveTo(24, 62, 28, 68);
    ctx.quadraticCurveTo(31, 72, 27, 75);
    ctx.stroke();
    // Knot.
    ctx.beginPath();
    ctx.moveTo(24, 50);
    ctx.lineTo(32, 50);
    ctx.lineTo(28, 55);
    ctx.closePath();
    ctx.fillStyle = rgba(0xe6e6e6, 0.95);
    ctx.fill();
    // Body.
    ctx.beginPath();
    ctx.ellipse(28, 27, 20, 24, 0, 0, Math.PI * 2);
    ctx.fillStyle = linearGradient(ctx, 12, 6, 44, 48, [
      [0, rgba(0xffffff, 0.98)],
      [0.7, rgba(0xf6f6f6, 0.95)],
      [1, rgba(0xd8d8d8, 0.9)],
    ]);
    ctx.fill();
    // Highlight.
    fillEllipse(ctx, 20, 16, 5.5, 8.5, rgba(0xffffff, 0.9));
  });
}

// ------------------------------------------------------------------- gun

const GUN_W = 360;
const GUN_H = 240;

const WOOD_LIGHT = 0x8a6a44;
const WOOD_DARK = 0x5a4026;
const METAL_LIGHT = 0x6b675f;
const METAL_DARK = 0x38342f;
const GUN_OUTLINE = '#241f1a';

/** Draws the shotgun in local space: anchor bottom-right, barrels up-left. */
function drawGun(ctx: Ctx): void {
  ctx.save();
  ctx.translate(298, 198);
  ctx.rotate(-2.5);

  // Stock (extends off the bottom-right corner).
  ctx.beginPath();
  ctx.moveTo(-40, -14);
  ctx.quadraticCurveTo(-70, -16, -92, -8);
  ctx.quadraticCurveTo(-118, 2, -122, 22);
  ctx.quadraticCurveTo(-118, 40, -96, 42);
  ctx.quadraticCurveTo(-70, 42, -52, 30);
  ctx.quadraticCurveTo(-42, 24, -40, 16);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -40, -16, -40, 42, [
    [0, rgba(WOOD_LIGHT)],
    [1, rgba(WOOD_DARK)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.6, GUN_OUTLINE);
  // Butt plate.
  ctx.beginPath();
  ctx.moveTo(-118, 4);
  ctx.quadraticCurveTo(-126, 20, -116, 38);
  ctx.strokeStyle = rgba(0x2e2a24, 1);
  ctx.lineWidth = 4;
  ctx.stroke();
  // Wood grain on the stock.
  ctx.strokeStyle = rgba(WOOD_DARK, 0.5);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-48, -6 + i * 12);
    ctx.quadraticCurveTo(-80, -10 + i * 14, -108, 6 + i * 10);
    ctx.stroke();
  }

  // Receiver.
  roundRectPath(ctx, -46, -17, 62, 34, 6);
  ctx.fillStyle = linearGradient(ctx, 0, -17, 0, 17, [
    [0, rgba(METAL_LIGHT)],
    [0.5, rgba(0x57534c)],
    [1, rgba(METAL_DARK)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.6, GUN_OUTLINE);
  // Engraving lines on the receiver.
  ctx.strokeStyle = rgba(0x8a857a, 0.5);
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(-38, -8);
  ctx.lineTo(8, -8);
  ctx.moveTo(-38, 8);
  ctx.lineTo(8, 8);
  ctx.stroke();
  // Side nail (pivot).
  fillCircle(ctx, -14, 0, 3.4, rgba(0x8a857a, 0.9));
  fillCircle(ctx, -14, 0, 1.4, rgba(METAL_DARK, 1));

  // Trigger guard + trigger.
  ctx.strokeStyle = rgba(METAL_DARK, 1);
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(-30, 24, 11, Math.PI * 0.1, Math.PI * 0.95);
  ctx.stroke();
  ctx.strokeStyle = rgba(0x2e2a24, 1);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-30, 18);
  ctx.quadraticCurveTo(-28, 24, -31, 28);
  ctx.stroke();

  // Forend (wood under the barrels).
  roundRectPath(ctx, 14, 6, 92, 16, 6);
  ctx.fillStyle = linearGradient(ctx, 0, 6, 0, 22, [
    [0, rgba(WOOD_LIGHT)],
    [1, rgba(WOOD_DARK)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.4, GUN_OUTLINE);
  ctx.strokeStyle = rgba(WOOD_DARK, 0.55);
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(20, 12);
  ctx.lineTo(100, 12);
  ctx.moveTo(20, 17);
  ctx.lineTo(100, 17);
  ctx.stroke();
  // Forend pin.
  fillCircle(ctx, 60, 14, 2.2, rgba(0x8a857a, 0.85));

  // Barrels (double: silhouette with center rib).
  roundRectPath(ctx, 12, -14, 240, 26, 8);
  ctx.fillStyle = linearGradient(ctx, 0, -14, 0, 12, [
    [0, rgba(0x7a766c)],
    [0.45, rgba(METAL_LIGHT)],
    [1, rgba(METAL_DARK)],
  ]);
  ctx.fill();
  strokeOutline(ctx, 2.6, GUN_OUTLINE);
  // Center rib between the two bores.
  ctx.strokeStyle = rgba(0x2e2a24, 0.85);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(16, -1);
  ctx.lineTo(248, -1);
  ctx.stroke();
  // Bore highlights.
  ctx.strokeStyle = rgba(0x9a968a, 0.55);
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(20, -8);
  ctx.lineTo(244, -8);
  ctx.moveTo(20, 6);
  ctx.lineTo(244, 6);
  ctx.stroke();
  // Barrel band + muzzle.
  roundRectPath(ctx, 226, -15, 10, 28, 3);
  ctx.fillStyle = rgba(0x4a463e, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, GUN_OUTLINE);
  ctx.beginPath();
  ctx.ellipse(252, -1, 4.5, 12, 0, 0, Math.PI * 2);
  ctx.fillStyle = rgba(0x26221c, 1);
  ctx.fill();
  strokeOutline(ctx, 1.8, GUN_OUTLINE);
  // Front sight bead.
  fillCircle(ctx, 246, -16, 2.6, rgba(0xd8d2c4, 1));
  fillCircle(ctx, 245.4, -16.6, 1, rgba(0xffffff, 0.9));

  ctx.restore();
}

/** Builds gun_idle, gun_recoil and gun_muzzle textures. */
export function buildGunTextures(scene: Phaser.Scene): void {
  make(scene, 'gun_idle', GUN_W, GUN_H, (ctx) => {
    drawGun(ctx);
  });

  // Recoil: shifted down-right ~14px and rotated ~7 degrees.
  make(scene, 'gun_recoil', GUN_W, GUN_H, (ctx) => {
    ctx.save();
    ctx.translate(GUN_W / 2 + 14, GUN_H / 2 + 14);
    ctx.rotate(0.122);
    ctx.translate(-GUN_W / 2, -GUN_H / 2);
    drawGun(ctx);
    ctx.restore();
  });

  // Muzzle flash sprite: bright starburst with a white core.
  make(scene, 'gun_muzzle', 96, 96, (ctx) => {
    radialGlow(ctx, 48, 48, 46, 0xfff0c0, 0.6);
    starPath(ctx, 48, 48, 8, 44, 13, -Math.PI / 2);
    ctx.fillStyle = rgba(0xffffff, 0.95);
    ctx.fill();
    starPath(ctx, 48, 48, 8, 26, 9, -Math.PI / 2 + Math.PI / 8);
    ctx.fillStyle = rgba(0xfff8e0, 0.85);
    ctx.fill();
    fillCircle(ctx, 48, 48, 12, rgba(0xffffff, 1));
    // A few ejected sparks.
    for (const [sx, sy] of [
      [16, 22],
      [80, 18],
      [84, 74],
      [14, 70],
    ] as const) {
      fillCircle(ctx, sx, sy, 2, rgba(0xffe9a0, 0.9));
    }
  });
}
