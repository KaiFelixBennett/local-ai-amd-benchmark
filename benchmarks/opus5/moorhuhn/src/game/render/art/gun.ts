/**
 * Player gun: a chunky cartoon "moor blunderbuss" pump shotgun pointing RIGHT.
 * The body and the sliding pump are separate sprites; the silhouette is shared by all skins
 * and GUN_MATERIALS (gunSkins.ts) supplies the per-skin palette and decorations.
 */
import type { Ctx2D, GunPaintRequest, GunSkinId } from './contracts';
import type { Pal, PathFn } from './creatures/kit';
import { INK, cel, ellipsePath, ink, mix, rgba, rng } from './creatures/kit';
import type { GunMaterial } from './gunSkins';
import { GUN_MATERIALS, metalStops, rrect, within } from './gunSkins';

export const GUN_SKINS: readonly GunSkinId[] = ['oak', 'brass', 'moss', 'storm', 'moon', 'royal'];

export const GUN_ART = {
  body: {
    w: 560,
    h: 180,
    pivot: { x: 166, y: 138 },
    muzzle: { x: 548, y: 67 },
    pumpRest: { x: 316, y: 72 },
  },
  pump: { w: 130, h: 44 },
};

const LWG = 4.5;

/* ---------------------------------------------------------------- geometry */

const stockPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(218, 54);
  c.bezierCurveTo(178, 56, 130, 68, 86, 64);
  c.bezierCurveTo(60, 62, 40, 56, 24, 48);
  c.bezierCurveTo(18, 82, 18, 118, 24, 152);
  c.bezierCurveTo(70, 148, 112, 132, 140, 122);
  c.bezierCurveTo(146, 132, 146, 146, 142, 155);
  c.bezierCurveTo(146, 165, 172, 166, 181, 158);
  c.bezierCurveTo(188, 144, 198, 128, 218, 116);
  c.closePath();
};

const buttPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(25, 47);
  c.bezierCurveTo(18, 82, 18, 118, 25, 153);
  c.lineTo(17, 154);
  c.quadraticCurveTo(10, 154, 10, 146);
  c.bezierCurveTo(7, 116, 7, 84, 11, 52);
  c.quadraticCurveTo(12, 45, 19, 45);
  c.closePath();
};

/** Region below the grip-cap seam (intersected with the stock when drawn). */
const gripCapRegion: PathFn = (c) => {
  c.beginPath();
  c.moveTo(120, 146);
  c.quadraticCurveTo(160, 160, 200, 144);
  c.lineTo(200, 180);
  c.lineTo(120, 180);
  c.closePath();
};

const checkerPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(152, 128);
  c.quadraticCurveTo(176, 118, 202, 124);
  c.quadraticCurveTo(184, 138, 174, 152);
  c.quadraticCurveTo(158, 152, 150, 146);
  c.quadraticCurveTo(154, 138, 152, 128);
  c.closePath();
};

const receiverPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(206, 60);
  c.quadraticCurveTo(206, 50, 218, 50);
  c.lineTo(292, 47);
  c.quadraticCurveTo(305, 47, 305, 60);
  c.lineTo(305, 104);
  c.quadraticCurveTo(305, 116, 292, 116);
  c.lineTo(228, 119);
  c.bezierCurveTo(212, 120, 206, 112, 206, 98);
  c.closePath();
};

const panelPath = rrect(220, 62, 72, 42, 10);

const barrelPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(290, 50);
  c.lineTo(494, 50);
  c.bezierCurveTo(514, 50, 528, 42, 544, 36);
  c.lineTo(544, 98);
  c.bezierCurveTo(528, 92, 514, 84, 494, 84);
  c.lineTo(290, 84);
  c.closePath();
};

const tubePath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(290, 84);
  c.lineTo(482, 84);
  c.quadraticCurveTo(492, 84, 492, 94);
  c.quadraticCurveTo(492, 104, 482, 104);
  c.lineTo(290, 104);
  c.closePath();
};

const hammerPath: PathFn = (c) => {
  c.beginPath();
  c.moveTo(222, 52);
  c.lineTo(216, 38);
  c.bezierCurveTo(212, 28, 200, 24, 192, 30);
  c.bezierCurveTo(186, 35, 190, 42, 197, 40);
  c.bezierCurveTo(201, 39, 204, 42, 205, 47);
  c.lineTo(208, 54);
  c.closePath();
};

/* ----------------------------------------------------------------- helpers */

/** Crisp two-band metal ramp (cel-style) with a thin specular line. */
function metal(ctx: Ctx2D, path: PathFn, y0: number, y1: number, p: Pal, spec = true): void {
  const [li, hi, base, sh] = metalStops(p);
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, li);
  g.addColorStop(0.2, li);
  g.addColorStop(0.2, hi);
  g.addColorStop(0.4, base);
  g.addColorStop(0.68, base);
  g.addColorStop(0.68, p.shadow);
  g.addColorStop(1, sh);
  path(ctx);
  ctx.fillStyle = g;
  ctx.fill();
  if (spec) {
    within(ctx, path, () => {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.fillRect(0, y0 + (y1 - y0) * 0.1, 600, Math.max(1.5, (y1 - y0) * 0.06));
    });
  }
}

function outline(ctx: Ctx2D, path: PathFn, lw = LWG): void {
  path(ctx);
  ink(ctx, lw);
}

function screw(ctx: Ctx2D, x: number, y: number, r: number, p: Pal, rot: number): void {
  cel(ctx, ellipsePath(x, y, r, r), p, { shadow: [r * 0.3, r * 0.35], rim: [0.5, 0.5], lw: 1.8 });
  ctx.beginPath();
  ctx.moveTo(x - Math.cos(rot) * r * 0.65, y - Math.sin(rot) * r * 0.65);
  ctx.lineTo(x + Math.cos(rot) * r * 0.65, y + Math.sin(rot) * r * 0.65);
  ink(ctx, 1.3);
}

function checkering(ctx: Ctx2D, p: Pal): void {
  within(ctx, checkerPath, () => {
    ctx.beginPath();
    for (let k = -80; k < 80; k += 4.2) {
      ctx.moveTo(170 + k - 40, 100);
      ctx.lineTo(170 + k + 40, 180);
      ctx.moveTo(170 + k + 40, 100);
      ctx.lineTo(170 + k - 40, 180);
    }
    ctx.strokeStyle = rgba(p.shadow, 0.75);
    ctx.lineWidth = 1.1;
    ctx.stroke();
  });
  checkerPath(ctx);
  ink(ctx, 1.4, rgba(INK, 0.55));
}

/* ---------------------------------------------------------------- painters */

function paintTriggerGuard(ctx: Ctx2D, m: GunMaterial): void {
  const guard = (): void => {
    ctx.beginPath();
    ctx.moveTo(226, 114);
    ctx.bezierCurveTo(222, 146, 238, 150, 254, 150);
    ctx.bezierCurveTo(274, 150, 282, 138, 284, 114);
  };
  guard();
  ink(ctx, 12);
  guard();
  ink(ctx, 6, m.trim.base);
  ctx.save();
  ctx.translate(-1.2, -1.2);
  ctx.beginPath();
  ctx.moveTo(228, 126);
  ctx.bezierCurveTo(226, 144, 238, 147, 252, 147);
  ink(ctx, 1.6, m.trim.light);
  ctx.restore();
  // trigger
  const trig = (): void => {
    ctx.beginPath();
    ctx.moveTo(252, 114);
    ctx.quadraticCurveTo(256, 130, 244, 138);
  };
  trig();
  ink(ctx, 8);
  trig();
  ink(ctx, 3.6, m.trim.base);
}

function paintStock(ctx: Ctx2D, m: GunMaterial, skin: GunSkinId): void {
  cel(ctx, stockPath, m.wood, { shadow: [7, 9], rim: [2.5, 3], noInk: true });
  within(ctx, stockPath, () => {
    m.stock(ctx, rng(`gun-${skin}`, 0, 1));
    if (m.checker) checkering(ctx, m.wood);
    if (m.wrap) m.wrap(ctx, rng(`gun-${skin}`, 0, 2));
    // comb highlight and belly shadow for volume
    ctx.beginPath();
    ctx.moveTo(40, 58);
    ctx.bezierCurveTo(80, 70, 140, 72, 206, 60);
    ctx.strokeStyle = 'rgba(255,245,220,0.28)';
    ctx.lineWidth = 3;
    ctx.stroke();
  });
  outline(ctx, stockPath);
  cel(ctx, buttPath, m.butt, { shadow: [3, 4], rim: [1.2, 1.5], lw: LWG * 0.85 });
  within(ctx, buttPath, () => {
    ctx.beginPath();
    for (let y = 60; y < 150; y += 10) {
      ctx.moveTo(8, y);
      ctx.lineTo(24, y + 1);
    }
    ctx.strokeStyle = rgba(m.butt.shadow, 0.9);
    ctx.lineWidth = 2;
    ctx.stroke();
  });
  outline(ctx, buttPath, LWG * 0.85);
  within(ctx, stockPath, () => {
    within(ctx, gripCapRegion, () => {
      ctx.fillStyle = m.trim.shadow;
      ctx.fillRect(120, 140, 80, 40);
      ctx.save();
      ctx.translate(-2, -2.5);
      stockPath(ctx);
      ctx.fillStyle = m.trim.base;
      ctx.fill();
      ctx.restore();
    });
    ctx.beginPath();
    ctx.moveTo(120, 146);
    ctx.quadraticCurveTo(160, 160, 200, 144);
    ink(ctx, 3);
    ctx.beginPath();
    ctx.moveTo(146, 154.5);
    ctx.quadraticCurveTo(160, 158.5, 176, 154);
    ink(ctx, 1.4, rgba(m.trim.light, 0.8));
  });
  outline(ctx, stockPath);
}

function paintBarrel(ctx: Ctx2D, m: GunMaterial, skin: GunSkinId): void {
  // magazine tube (the pump slides along it)
  metal(ctx, tubePath, 84, 104, m.steel);
  outline(ctx, tubePath, LWG * 0.9);
  // barrel with flared bell
  metal(ctx, barrelPath, 48, 86, m.steel);
  within(ctx, barrelPath, () => {
    // inner shading of the flare so the bell reads as a cone
    const g = ctx.createLinearGradient(494, 0, 544, 0);
    g.addColorStop(0, rgba(m.steel.shadow, 0));
    g.addColorStop(1, rgba(m.steel.shadow, 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(494, 30, 52, 72);
    m.barrelDeco(ctx, rng(`gun-${skin}`, 0, 3));
  });
  outline(ctx, barrelPath);
  // ventilated rib + bead sight
  const rib = rrect(306, 42, 178, 8, 3);
  metal(ctx, rib, 42, 50, m.trim, false);
  within(ctx, rib, () => {
    ctx.fillStyle = rgba(INK, 0.55);
    for (let x = 318; x < 480; x += 16) ctx.fillRect(x, 45, 7, 3);
  });
  outline(ctx, rib, 3);
  cel(ctx, ellipsePath(490, 44, 4.6, 4.6), m.trim, { shadow: [1.2, 1.4], rim: [0.5, 0.5], lw: 2.6 });
  // barrel band clamping tube + barrel
  const band = rrect(458, 46, 15, 62, 5);
  metal(ctx, band, 46, 108, m.trim);
  within(ctx, band, () => {
    ctx.fillStyle = rgba(m.trim.shadow, 0.9);
    ctx.fillRect(468, 40, 6, 80);
  });
  outline(ctx, band, 3.4);
  // tube cap
  const cap = rrect(480, 84, 14, 20, 6);
  metal(ctx, cap, 84, 104, m.trim, false);
  outline(ctx, cap, 3);
  // bell lip and bore
  const lip = ellipsePath(544, 67, 8.5, 32);
  cel(ctx, lip, m.trim, { shadow: [2.5, 3], rim: [1, 1.2], lw: LWG * 0.9 });
  const bore = ellipsePath(546, 67, 4.2, 23);
  bore(ctx);
  ctx.fillStyle = m.bore;
  ctx.fill();
  within(ctx, bore, () => {
    ctx.fillStyle = rgba('#ffffff', 0.12);
    ellipsePath(543, 60, 2.4, 16)(ctx);
    ctx.fill();
  });
  bore(ctx);
  ink(ctx, 2);
}

function paintReceiver(ctx: Ctx2D, m: GunMaterial, skin: GunSkinId): void {
  cel(ctx, hammerPath, m.trim, { shadow: [2.5, 3], rim: [1, 1.2], lw: 3.6 });
  cel(ctx, receiverPath, m.frame, { shadow: [6, 7], rim: [2.2, 2.6], noInk: true });
  within(ctx, receiverPath, () => {
    // bevelled side panel
    ctx.save();
    ctx.translate(1.5, 1.8);
    panelPath(ctx);
    ctx.strokeStyle = rgba(m.frame.light, 0.7);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    panelPath(ctx);
    ctx.strokeStyle = rgba(m.frame.shadow, 0.95);
    ctx.lineWidth = 2;
    ctx.stroke();
    within(ctx, panelPath, () => m.frameDeco(ctx, rng(`gun-${skin}`, 0, 4)));
    // ejection port
    const port = rrect(248, 51, 40, 8, 3);
    port(ctx);
    ctx.fillStyle = mix(m.frame.shadow, INK, 0.55);
    ctx.fill();
    ink(ctx, 1.6);
  });
  outline(ctx, receiverPath);
  screw(ctx, 214, 62, 3.6, m.trim, 0.6);
  screw(ctx, 296, 108, 3.6, m.trim, -0.4);
  screw(ctx, 296, 58, 3, m.trim, 1.2);
}

export function paintGunBody(ctx: Ctx2D, req: GunPaintRequest): void {
  const m = GUN_MATERIALS[req.skin];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  paintTriggerGuard(ctx, m);
  paintStock(ctx, m, req.skin);
  paintBarrel(ctx, m, req.skin);
  paintReceiver(ctx, m, req.skin);
  if (m.finish) m.finish(ctx, rng(`gun-${req.skin}`, 0, 5));
  ctx.restore();
}

/* -------------------------------------------------------------------- pump */

export function paintGunPump(ctx: Ctx2D, req: GunPaintRequest): void {
  const m = GUN_MATERIALS[req.skin];
  const w = GUN_ART.pump.w;
  const h = GUN_ART.pump.h;
  ctx.save();
  ctx.scale(req.w / w, req.h / h);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const body: PathFn = (c) => {
    c.beginPath();
    c.moveTo(13, 6);
    c.bezierCurveTo(44, 4.6, 86, 4.6, 117, 6);
    c.quadraticCurveTo(125.5, 6.5, 125.5, 14);
    c.lineTo(125.5, 30);
    c.quadraticCurveTo(125.5, 37.5, 117, 38.2);
    c.bezierCurveTo(86, 39.6, 44, 39.6, 13, 38.2);
    c.quadraticCurveTo(4.5, 37.5, 4.5, 30);
    c.lineTo(4.5, 14);
    c.quadraticCurveTo(4.5, 6.5, 13, 6);
    c.closePath();
  };
  cel(ctx, body, m.pump, { shadow: [4, 6], rim: [1.8, 2.2], noInk: true });
  within(ctx, body, () => {
    if (m.grooves) {
      for (let i = 0; i < 7; i++) {
        const x = 26 + i * 13;
        ctx.beginPath();
        ctx.moveTo(x, 10);
        ctx.lineTo(x, 35);
        ink(ctx, 3.2, rgba(m.pump.shadow, 0.95));
        ctx.beginPath();
        ctx.moveTo(x + 2.6, 11);
        ctx.lineTo(x + 2.6, 34);
        ink(ctx, 1.4, rgba(m.pump.light, 0.75));
      }
    }
    m.pumpDeco(ctx, w, h, rng(`pump-${req.skin}`));
    // cylindrical volume: top sheen + bottom shade
    const g = ctx.createLinearGradient(0, 3, 0, 42);
    g.addColorStop(0, 'rgba(255,245,220,0.35)');
    g.addColorStop(0.22, 'rgba(255,245,220,0)');
    g.addColorStop(0.7, 'rgba(58,33,82,0)');
    g.addColorStop(1, 'rgba(58,33,82,0.35)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    // collars
    for (const [x, edge] of [
      [0, 16],
      [114, 114],
    ] as const) {
      metal(ctx, rrect(x, 0, 16, h, 0), 5, 39, m.trim);
      ctx.beginPath();
      ctx.moveTo(edge, 0);
      ctx.lineTo(edge, h);
      ink(ctx, 2.4);
    }
  });
  outline(ctx, body, LWG * 0.9);
  // tiny sheen dot for charm
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ellipsePath(30, 10, 8, 1.5, 0)(ctx);
  ctx.fill();
  ctx.restore();
}
