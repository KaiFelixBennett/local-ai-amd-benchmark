/**
 * Eisenbart's iron: riveted body lames with a leather belt, the shoulder pauldron and the
 * phase-3 leftovers (a strap with one dented plate dangling from it).
 */
import type { Ctx2D } from '../contracts';
import type { PathFn } from '../creatures/kit';
import { INK, cel, ellipsePath, gloss, ink, pal, rgba } from '../creatures/kit';
import { DLW, crack, metal, rivet } from './bossKit';

export const IRON = metal('#8e98a9');
export const IRON_DARK = metal('#6c7588');
export const BRASS = pal('#d6a53f', 0.35, 0.5);
export const LEATHER = pal('#6e4128', 0.36, 0.28);

/** The subset of Eisenbart's frame state the armour pieces react to. */
export interface ArmourPose {
  variant: number;
  bob: number;
  sq: number;
  phase: number;
  /** 0..1 hurt flinch intensity. */
  t: number;
}

const TAU = Math.PI * 2;

/** Point on the (quadratic) top curve of an armour lame. */
function lameY(top: number, x: number): number {
  const t = (x + 170) / 345;
  const p0 = top - 12;
  const c = top + 34;
  const p2 = top - 22;
  return (1 - t) * (1 - t) * p0 + 2 * (1 - t) * t * c + t * t * p2;
}

const lamePath =
  (top: number, h: number): PathFn =>
  (c) => {
    c.beginPath();
    c.moveTo(-170, top - 12);
    c.quadraticCurveTo(0, top + 34, 175, top - 22);
    c.lineTo(175, top - 22 + h);
    c.quadraticCurveTo(0, top + 34 + h, -170, top - 12 + h);
    c.closePath();
  };

/** Overlapping iron lames + belt, clipped to the body silhouette. Variant 1 = battered. */
export function armour(ctx: Ctx2D, s: ArmourPose, body: PathFn): void {
  const y = s.bob;
  const broken = s.variant === 1;
  ctx.save();
  body(ctx);
  ctx.clip();
  // mail under the plates
  ctx.fillStyle = rgba('#3a3346', 0.35);
  ellipsePath(-10, 40 + y, 150, 90)(ctx);
  ctx.fill();
  const tops = [-58, -14, 30, 74];
  for (let i = tops.length - 1; i >= 0; i--) {
    const top = (tops[i] as number) + y;
    const belt = i === 3;
    const path = lamePath(top, belt ? 40 : 50);
    const jag: Array<[number, number]> = [
      [22, top - 20],
      [4, top + 2],
      [26, top + 14],
      [2, top + 30],
      [20, top + 52],
    ];
    ctx.save();
    if (broken && i === 1) {
      // front half of this lame has been knocked off
      ctx.beginPath();
      ctx.moveTo(-200, -200);
      ctx.lineTo(18, -200);
      for (const [jx, jy] of jag) ctx.lineTo(jx, jy);
      ctx.lineTo(10, top + 90);
      ctx.lineTo(-200, 300);
      ctx.closePath();
      ctx.clip();
    }
    cel(ctx, path, belt ? LEATHER : i % 2 === 0 ? IRON : IRON_DARK, {
      shadow: belt ? [4, 7] : [10, 12],
      rim: [3, 3.5],
      lw: DLW + 0.6,
    });
    if (!belt) {
      ctx.save();
      path(ctx);
      ctx.clip();
      ctx.beginPath();
      for (let x = -120; x <= 40; x += 10) {
        const yy = lameY(top, x) + 20;
        if (x === -120) ctx.moveTo(x, yy);
        else ctx.lineTo(x, yy);
      }
      ink(ctx, 5, 'rgba(255,255,255,0.32)');
      ctx.restore();
      for (let x = -130; x <= 150; x += 46) {
        if (broken && i === 2 && x === -38) {
          // popped rivet hole
          ctx.fillStyle = '#1d1520';
          ellipsePath(x, lameY(top, x) + 9, 4, 4)(ctx);
          ctx.fill();
          continue;
        }
        rivet(ctx, x, lameY(top, x) + 9, 5.5, IRON.base, broken ? 1 : 0);
      }
    }
    if (broken && i === 1) {
      ctx.beginPath();
      jag.forEach(([jx, jy], k) => (k === 0 ? ctx.moveTo(jx, jy) : ctx.lineTo(jx, jy)));
      ink(ctx, DLW);
    }
    ctx.restore();
    if (belt) {
      const bx = -28;
      const by = lameY(top, bx) + 20;
      const buckle: PathFn = (c) => {
        c.beginPath();
        c.roundRect(bx - 22, by - 20, 44, 40, 8);
      };
      cel(ctx, buckle, BRASS, { shadow: [4, 5], rim: [1.5, 1.5], lw: DLW });
      ctx.save();
      ctx.beginPath();
      ctx.roundRect(bx - 12, by - 10, 24, 20, 4);
      ctx.fillStyle = LEATHER.shadow;
      ctx.fill();
      ink(ctx, 2.6);
      ctx.beginPath();
      ctx.moveTo(bx - 4, by);
      ctx.lineTo(bx + 16, by);
      ink(ctx, 4);
      ctx.restore();
    }
  }
  if (broken) {
    crack(
      ctx,
      [
        [-96, lameY(30 + y, -96) + 16],
        [-84, 62 + y],
        [-100, 74 + y],
        [-88, 90 + y],
      ],
      3,
    );
    crack(
      ctx,
      [
        [60, lameY(-58 + y, 60) + 14],
        [74, -52 + y],
        [66, -40 + y],
      ],
      3,
    );
  }
  ctx.restore();
}

/** Domed shoulder plate that hides the near wing root. */
export function pauldron(ctx: Ctx2D, s: ArmourPose): void {
  const y = s.bob;
  ctx.save();
  ctx.translate(-44, -52 + y);
  ctx.rotate(-0.25 + s.sq * 2);
  const shell: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-52, 18);
    c.bezierCurveTo(-56, -30, 50, -40, 56, 12);
    c.quadraticCurveTo(0, 34, -52, 18);
    c.closePath();
  };
  const lip: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-58, 12);
    c.quadraticCurveTo(0, 36, 62, 6);
    c.lineTo(58, 26);
    c.quadraticCurveTo(0, 54, -54, 30);
    c.closePath();
  };
  cel(ctx, lip, IRON_DARK, { shadow: [5, 6], rim: [2, 2], lw: DLW + 0.6 });
  cel(ctx, shell, IRON, { shadow: [9, 10], rim: [3, 3], lw: DLW + 0.8 });
  gloss(ctx, -18, -8, 20, 6, -0.25, 0.5);
  const hot = s.variant === 1 ? 1 : 0;
  for (const [rx, ry] of [
    [-38, 22],
    [0, 31],
    [40, 22],
  ] as const)
    rivet(ctx, rx, ry, 5, IRON.base, hot);
  if (s.variant === 1)
    crack(
      ctx,
      [
        [12, -22],
        [4, -8],
        [16, 2],
        [8, 14],
      ],
      3,
    );
  ctx.restore();
}

/** Phase-3 leftovers: a diagonal leather strap with one dented plate swinging from it. */
export function strapAndPlate(ctx: Ctx2D, s: ArmourPose): void {
  const y = s.bob;
  const strapPath: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-96, -76 + y);
    c.quadraticCurveTo(10, -10 + y, 116, 104 + y);
    c.lineTo(100, 118 + y);
    c.quadraticCurveTo(-4, 8 + y, -110, -60 + y);
    c.closePath();
  };
  cel(ctx, strapPath, LEATHER, { shadow: [3, 4], rim: [1.5, 1.5], lw: DLW });
  ctx.save();
  ctx.setLineDash([5, 6]);
  ctx.beginPath();
  ctx.moveTo(-100, -68 + y);
  ctx.quadraticCurveTo(4, -2 + y, 108, 110 + y);
  ink(ctx, 1.6, rgba('#f0c98a', 0.7));
  ctx.restore();
  ctx.save();
  ctx.translate(-22, 8 + y);
  ctx.rotate(0.35 + Math.sin(s.phase * TAU - 0.8) * 0.14 + s.t * 0.3);
  const plate: PathFn = (c) => {
    c.beginPath();
    c.moveTo(-6, -4);
    c.bezierCurveTo(30, -12, 64, 10, 62, 44);
    c.bezierCurveTo(60, 74, 14, 84, -12, 64);
    c.bezierCurveTo(-34, 46, -30, 6, -6, -4);
    c.closePath();
  };
  cel(ctx, plate, IRON, { shadow: [9, 9], rim: [2.5, 2.5], lw: DLW + 0.6 });
  ctx.beginPath();
  ctx.arc(18, 36, 26, -2.4, 0.4);
  ink(ctx, 2.4, rgba(INK, 0.45));
  gloss(ctx, 4, 16, 14, 6, -0.6, 0.45);
  ctx.beginPath();
  ctx.arc(34, 48, 9, 0.3, 2.6);
  ink(ctx, 2.6, rgba(IRON.shadow, 0.9));
  crack(
    ctx,
    [
      [50, 20],
      [42, 32],
      [54, 40],
    ],
    2.6,
  );
  rivet(ctx, 40, 66, 4.5);
  rivet(ctx, -14, 44, 4.5);
  rivet(ctx, 0, 2, 6.5);
  ctx.restore();
}
