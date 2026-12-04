/** Paints the interactive scenery props (and their chain-reaction parts). */

import Phaser from 'phaser';
import { ENV_OBJECTS, type EnvArtKind } from '../config/envObjects';
import { MAPS } from '../config/maps';
import type { MapId } from '../core/types';
import { Rng } from '../core/rng';
import {
  cloudPuff,
  glowDisc,
  hillSilhouette,
  makeCanvas,
  reedCluster,
  registerTexture,
  roundedRect,
  wrappedCloudPuff,
} from './canvasKit';
import { mix, withAlpha, type ArtPalette } from './palette';

const TAU2 = Math.PI * 2;
type Ctx = CanvasRenderingContext2D;

export interface PropColors {
  wood: string;
  woodDark: string;
  stone: string;
  reed: string;
  reedDark: string;
  metal: string;
  metalDark: string;
}

export function propColorsFor(mapId: MapId): PropColors {
  const p = MAPS[mapId].palette;
  return {
    wood: p.wood,
    woodDark: p.woodDark,
    stone: p.stone,
    reed: p.reed,
    reedDark: p.reedDark,
    metal: '#9aa7b3',
    metalDark: '#3f4a55',
  };
}

function outline(ctx: Ctx, color: string, w = 2): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function plank(ctx: Ctx, x: number, y: number, w: number, h: number, base: string, dark: string): void {
  ctx.fillStyle = base;
  ctx.fillRect(x, y, w, h);
  outline(ctx, dark, 1.6);
  ctx.strokeStyle = withAlpha(dark, 0.5);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x, y + h * 0.5);
  ctx.lineTo(x + w, y + h * 0.5);
  ctx.stroke();
}

export function envTextureKey(art: EnvArtKind): string {
  return `tex.env.${art}`;
}

function drawProp(
  ctx: Ctx,
  art: EnvArtKind,
  w: number,
  h: number,
  rng: Rng,
  palette: ArtPalette,
  colors: PropColors,
): void {
  const P = palette.color.bind(palette);
  const cx = w / 2;
  const base = h;
  const wood = P(colors.wood);
  const woodDark = P(colors.woodDark);
  const stone = P(colors.stone);
  const metal = P(colors.metal);
  const metalDark = P(colors.metalDark);

  switch (art) {
    case 'windmill': {
      const towerH = h * 0.72;
      const towerTop = base - towerH;
      // tapered stone tower with soft shading
      const towerGrad = ctx.createLinearGradient(cx - w * 0.24, 0, cx + w * 0.26, 0);
      towerGrad.addColorStop(0, P('#6f5f49'));
      towerGrad.addColorStop(0.42, P('#c9b795'));
      towerGrad.addColorStop(1, P('#8c7a5e'));
      ctx.fillStyle = towerGrad;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.24, base);
      ctx.lineTo(cx - w * 0.135, towerTop);
      ctx.lineTo(cx + w * 0.135, towerTop);
      ctx.lineTo(cx + w * 0.24, base);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#4c3d2a'), 2.5);
      ctx.strokeStyle = withAlpha(P('#4c3d2a'), 0.45);
      ctx.lineWidth = 1.4;
      for (let i = 1; i < 6; i++) {
        const y = base - (towerH * i) / 6;
        const halfW = w * (0.24 - (0.105 * i) / 6);
        ctx.beginPath();
        ctx.moveTo(cx - halfW, y);
        ctx.lineTo(cx + halfW, y);
        ctx.stroke();
      }
      // gallery balcony
      ctx.fillStyle = P('#6b543a');
      roundedRect(ctx, cx - w * 0.2, base - towerH * 0.42, w * 0.4, h * 0.035, 3);
      ctx.fill();
      outline(ctx, P('#3c2e1e'), 1.8);
      // door + window
      ctx.fillStyle = P('#3a2c1e');
      roundedRect(ctx, cx - w * 0.075, base - h * 0.24, w * 0.15, h * 0.24, 5);
      ctx.fill();
      outline(ctx, P('#241a10'), 2);
      ctx.fillStyle = P('#ffd98a');
      roundedRect(ctx, cx - w * 0.05, towerTop + towerH * 0.28, w * 0.1, h * 0.06, 3);
      ctx.fill();
      outline(ctx, P('#5c4a30'), 1.8);
      // cap (dome), where the blades mount
      const capGrad = ctx.createLinearGradient(cx - w * 0.16, towerTop - h * 0.14, cx + w * 0.16, towerTop);
      capGrad.addColorStop(0, P('#7c4a2e'));
      capGrad.addColorStop(1, P('#4a2c18'));
      ctx.fillStyle = capGrad;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.155, towerTop + 2);
      ctx.quadraticCurveTo(cx, towerTop - h * 0.16, cx + w * 0.155, towerTop + 2);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#2c1c0f'), 2.2);
      break;
    }

    case 'lantern': {
      ctx.strokeStyle = P('#4c4437');
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, h * 0.42);
      ctx.stroke();
      glowDisc(ctx, cx, h * 0.3, w * 0.4, '#ffcf6b', 0.5);
      ctx.fillStyle = P('#ffdd8c');
      roundedRect(ctx, cx - w * 0.16, h * 0.18, w * 0.32, h * 0.24, 4);
      ctx.fill();
      outline(ctx, P('#6a5a33'), 2.4);
      ctx.fillStyle = P('#8a7a4a');
      roundedRect(ctx, cx - w * 0.2, h * 0.14, w * 0.4, h * 0.06, 3);
      ctx.fill();
      outline(ctx, P('#4c4437'), 2);
      ctx.fillStyle = P('#fff6d6');
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.3, w * 0.05, h * 0.07, 0, 0, TAU2);
      ctx.fill();
      break;
    }

    case 'cans': {
      const canW = w * 0.3;
      const stack: [number, number][] = [
        [0, 0],
        [1, 0],
        [0.5, 1],
      ];
      for (const [col, row] of stack) {
        const x = cx - canW * 1.05 + col * canW;
        const y = base - h * 0.24 - row * h * 0.28;
        ctx.fillStyle = metal;
        roundedRect(ctx, x, y - h * 0.26, canW * 0.92, h * 0.26, 3);
        ctx.fill();
        outline(ctx, metalDark, 2);
        ctx.fillStyle = P('#c8564b');
        ctx.fillRect(x + 2, y - h * 0.18, canW * 0.92 - 4, h * 0.09);
        ctx.fillStyle = P('#e6ebf1');
        ctx.beginPath();
        ctx.ellipse(x + canW * 0.46, y - h * 0.26, canW * 0.4, h * 0.032, 0, 0, TAU2);
        ctx.fill();
        outline(ctx, metalDark, 1.6);
      }
      break;
    }

    case 'sign': {
      ctx.fillStyle = wood;
      ctx.fillRect(cx - w * 0.05, base - h * 0.92, w * 0.1, h * 0.92);
      outline(ctx, woodDark, 2);
      ctx.save();
      ctx.translate(cx, base - h * 0.6);
      ctx.rotate(-0.08);
      ctx.fillStyle = P('#d8c49a');
      roundedRect(ctx, -w * 0.42, -h * 0.15, w * 0.84, h * 0.28, 4);
      ctx.fill();
      outline(ctx, woodDark, 2.4);
      ctx.fillStyle = P('#6b4a2a');
      ctx.beginPath();
      ctx.moveTo(w * 0.14, -h * 0.05);
      ctx.lineTo(w * 0.34, 0);
      ctx.lineTo(w * 0.14, h * 0.05);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P('#8a7350');
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-w * 0.32, 0);
      ctx.lineTo(w * 0.08, 0);
      ctx.stroke();
      ctx.restore();
      break;
    }

    case 'bell': {
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.3, base);
      ctx.lineTo(cx - w * 0.2, base - h * 0.74);
      ctx.moveTo(cx + w * 0.3, base);
      ctx.lineTo(cx + w * 0.2, base - h * 0.74);
      ctx.moveTo(cx - w * 0.22, base - h * 0.46);
      ctx.lineTo(cx + w * 0.22, base - h * 0.46);
      ctx.stroke();
      ctx.fillStyle = wood;
      roundedRect(ctx, cx - w * 0.24, base - h * 0.86, w * 0.48, h * 0.12, 4);
      ctx.fill();
      outline(ctx, P('#443120'), 2);
      ctx.fillStyle = P('#c9a13f');
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.1, base - h * 0.58);
      ctx.quadraticCurveTo(cx, base - h * 0.74, cx + w * 0.1, base - h * 0.58);
      ctx.lineTo(cx + w * 0.12, base - h * 0.46);
      ctx.lineTo(cx - w * 0.12, base - h * 0.46);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#6d5316'), 2);
      glowDisc(ctx, cx, base - h * 0.52, w * 0.2, '#ffd76b', 0.16);
      break;
    }

    case 'bucket': {
      ctx.fillStyle = metal;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.3, base - h * 0.64);
      ctx.lineTo(cx + w * 0.3, base - h * 0.64);
      ctx.lineTo(cx + w * 0.22, base - h * 0.06);
      ctx.lineTo(cx - w * 0.22, base - h * 0.06);
      ctx.closePath();
      ctx.fill();
      outline(ctx, metalDark, 2.4);
      ctx.strokeStyle = P('#6f7c88');
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(cx, base - h * 0.66, w * 0.26, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
      ctx.fillStyle = P('#4c7f92');
      ctx.beginPath();
      ctx.ellipse(cx, base - h * 0.6, w * 0.25, h * 0.05, 0, 0, TAU2);
      ctx.fill();
      break;
    }

    case 'mushrooms': {
      const caps: [number, number, number][] = [
        [-0.22, 0.5, 0.2],
        [0.06, 0.7, 0.26],
        [0.3, 0.42, 0.16],
      ];
      for (const [dx, hh, rr] of caps) {
        const x = cx + dx * w;
        const top = base - h * hh * 0.6;
        ctx.fillStyle = P('#efe3c8');
        roundedRect(ctx, x - w * 0.04, top, w * 0.08, h * hh * 0.6, 3);
        ctx.fill();
        outline(ctx, P('#9c8f6f'), 1.6);
        ctx.fillStyle = P('#c8483d');
        ctx.beginPath();
        ctx.ellipse(x, top, w * rr, w * rr * 0.66, 0, Math.PI, TAU2);
        ctx.fill();
        outline(ctx, P('#6d241d'), 2);
        ctx.fillStyle = P('#f6ecd8');
        for (let i = 0; i < 3; i++) {
          ctx.beginPath();
          ctx.arc(x - w * rr * 0.5 + i * w * rr * 0.5, top - w * rr * 0.22, w * 0.02, 0, TAU2);
          ctx.fill();
        }
      }
      break;
    }

    case 'water': {
      // a pond, not a blue rectangle: soft ellipse with a muddy bank
      const cxp = w / 2;
      const cy = h * 0.55;
      const rx = w * 0.46;
      const ry = h * 0.36;
      ctx.fillStyle = withAlpha(P('#3f4a33'), 0.85);
      ctx.beginPath();
      ctx.ellipse(cxp, cy + ry * 0.12, rx * 1.08, ry * 1.16, 0, 0, TAU2);
      ctx.fill();
      const grad = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
      grad.addColorStop(0, P('#5b93a8'));
      grad.addColorStop(1, P('#1d3f55'));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(cxp, cy, rx, ry, 0, 0, TAU2);
      ctx.fill();
      ctx.strokeStyle = withAlpha('#ffffff', 0.26);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 8; i++) {
        const yy = cy - ry * 0.6 + (i / 8) * ry * 1.4;
        const half = rx * Math.sqrt(Math.max(0, 1 - ((yy - cy) / ry) ** 2)) * 0.8;
        if (half < 6) continue;
        const x0 = cxp - half + rng.float(0, half * 0.3);
        ctx.beginPath();
        ctx.moveTo(x0, yy);
        ctx.lineTo(x0 + rng.float(half * 0.3, half * 0.9), yy);
        ctx.stroke();
      }
      // lily pads
      for (let i = 0; i < 3; i++) {
        const px2 = cxp + rng.float(-rx * 0.6, rx * 0.6);
        const py2 = cy + rng.float(-ry * 0.3, ry * 0.5);
        ctx.fillStyle = withAlpha(P('#4f7a3a'), 0.9);
        ctx.beginPath();
        ctx.ellipse(px2, py2, w * 0.06, h * 0.045, 0, 0.35, TAU2 + 0.35);
        ctx.fill();
      }
      break;
    }

    case 'wagon': {
      const bw = w * 0.74;
      plank(ctx, cx - bw / 2, base - h * 0.4, bw, h * 0.2, wood, woodDark);
      plank(ctx, cx - bw / 2, base - h * 0.6, bw, h * 0.2, P('#8a6238'), woodDark);
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - bw * 0.45, base - h * 0.6);
      ctx.lineTo(cx - bw * 0.45, base - h * 0.14);
      ctx.moveTo(cx + bw * 0.45, base - h * 0.6);
      ctx.lineTo(cx + bw * 0.45, base - h * 0.14);
      ctx.stroke();
      for (const wx of [-bw * 0.3, bw * 0.3]) {
        ctx.fillStyle = P('#5a3a20');
        ctx.beginPath();
        ctx.arc(cx + wx, base - h * 0.1, h * 0.1, 0, TAU2);
        ctx.fill();
        outline(ctx, P('#2f1e10'), 2);
        ctx.strokeStyle = P('#2f1e10');
        for (let s = 0; s < 4; s++) {
          const a = (s / 4) * Math.PI;
          ctx.beginPath();
          ctx.moveTo(cx + wx - Math.cos(a) * h * 0.09, base - h * 0.1 - Math.sin(a) * h * 0.09);
          ctx.lineTo(cx + wx + Math.cos(a) * h * 0.09, base - h * 0.1 + Math.sin(a) * h * 0.09);
          ctx.stroke();
        }
      }
      plank(ctx, cx - bw * 0.2, base - h * 0.84, bw * 0.4, h * 0.22, P('#a9743f'), P('#583a1d'));
      break;
    }

    case 'treehollow': {
      // canopy first so the trunk reads as a tree, not a pole
      const canopyY = h * 0.24;
      const canopyR = w * 0.3;
      const leafRng = new Rng(4407);
      const lobes = (scale: number): { x: number; y: number }[] => {
        const pts: { x: number; y: number }[] = [];
        const n = 11;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * TAU2;
          const rr = canopyR * scale * (0.78 + leafRng.float(0, 0.26));
          pts.push({ x: cx + Math.cos(a) * rr, y: canopyY + Math.sin(a) * rr * 0.86 });
        }
        return pts;
      };
      const traceLobes = (pts: { x: number; y: number }[]): void => {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length; i++) {
          const a = pts[i];
          const b = pts[(i + 1) % pts.length];
          ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
        }
        ctx.closePath();
      };
      // dark silhouette edge, then a lit body, then a warm rim from the low sun
      ctx.fillStyle = P('#1e3219');
      traceLobes(lobes(1.08));
      ctx.fill();
      const canopyGrad = ctx.createLinearGradient(cx, canopyY - canopyR, cx, canopyY + canopyR);
      canopyGrad.addColorStop(0, P('#4c6f31'));
      canopyGrad.addColorStop(0.55, P('#375426'));
      canopyGrad.addColorStop(1, P('#263d1c'));
      ctx.fillStyle = canopyGrad;
      traceLobes(lobes(1));
      ctx.fill();
      ctx.fillStyle = withAlpha(P('#8fae5a'), 0.5);
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI * (0.15 + 0.3 * i) - 0.35;
        const rr = canopyR * (0.34 + leafRng.float(0, 0.16));
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * canopyR * 0.52, canopyY + Math.sin(a) * canopyR * 0.44, rr, rr * 0.72, a, 0, TAU2);
        ctx.fill();
      }
      ctx.strokeStyle = withAlpha(P('#c9d98f'), 0.35);
      ctx.lineWidth = 2.2;
      traceLobes(lobes(0.98));
      ctx.stroke();
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = Math.max(6, w * 0.13);
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx - w * 0.02, h * 0.3);
      ctx.stroke();
      // two short drooping limbs - a full branch fan reads as an antler
      ctx.lineWidth = Math.max(3, w * 0.05);
      for (const dir of [-1, 1]) {
        const y = h * 0.42;
        ctx.beginPath();
        ctx.moveTo(cx, y);
        ctx.quadraticCurveTo(cx + dir * w * 0.16, y - h * 0.02, cx + dir * w * 0.26, y - h * 0.09);
        ctx.stroke();
      }
      // bark grain
      ctx.strokeStyle = withAlpha(P('#0f0b06'), 0.35);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 3; i++) {
        const x0 = cx - w * 0.04 + i * w * 0.035;
        ctx.beginPath();
        ctx.moveTo(x0, base - h * 0.06);
        ctx.lineTo(x0 + w * 0.006, h * 0.44);
        ctx.stroke();
      }
      // the hollow itself stays inside the trunk silhouette
      ctx.fillStyle = P('#1a130b');
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.005, base - h * 0.3, w * 0.055, h * 0.075, 0, 0, TAU2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(P('#6d5233'), 0.8);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx - w * 0.005, base - h * 0.3, w * 0.055, h * 0.075, 0, 0, TAU2);
      ctx.stroke();
      outline(ctx, woodDark, 2.4);
      glowDisc(ctx, cx - w * 0.005, base - h * 0.3, w * 0.1, '#ffe9a8', 0.14);
      break;
    }

    case 'reeds':
      reedCluster(ctx, cx - w * 0.32, base - 2, h * 0.86, P(colors.reed), rng, 9);
      reedCluster(ctx, cx + w * 0.08, base - 2, h * 0.62, P(colors.reedDark), rng, 6);
      ctx.fillStyle = P('#6b4a2a');
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.ellipse(cx - w * 0.18 + i * 12, base - h * 0.6 - i * 3, 3.2, 9, 0, 0, TAU2);
        ctx.fill();
      }
      break;

    case 'kelp': {
      ctx.strokeStyle = P('#2f6b5a');
      ctx.lineWidth = 3.4;
      for (let i = 0; i < 6; i++) {
        const x = cx - w * 0.35 + i * w * 0.14;
        ctx.beginPath();
        ctx.moveTo(x, base);
        ctx.quadraticCurveTo(x + w * 0.07, base - h * 0.5, x - w * 0.05, base - h * 0.92);
        ctx.stroke();
        ctx.fillStyle = withAlpha(P('#4f9c82'), 0.8);
        for (let b = 1; b < 4; b++) {
          ctx.beginPath();
          ctx.ellipse(x + w * 0.03 * b, base - (h * 0.9 * b) / 4, w * 0.035, h * 0.03, 0.4, 0, TAU2);
          ctx.fill();
        }
      }
      break;
    }

    case 'scarecrow': {
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, h * 0.24);
      ctx.moveTo(cx - w * 0.32, h * 0.44);
      ctx.lineTo(cx + w * 0.32, h * 0.44);
      ctx.stroke();
      ctx.fillStyle = P('#8f5f3c');
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.26, h * 0.44);
      ctx.lineTo(cx + w * 0.26, h * 0.44);
      ctx.lineTo(cx + w * 0.18, base - h * 0.24);
      ctx.lineTo(cx - w * 0.18, base - h * 0.24);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#4b3016'), 2);
      ctx.fillStyle = P('#c9b48a');
      ctx.beginPath();
      ctx.arc(cx, h * 0.2, w * 0.14, 0, TAU2);
      ctx.fill();
      outline(ctx, P('#6b5a3a'), 2);
      ctx.fillStyle = P('#3b3126');
      for (const dx of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(cx + dx * w * 0.05, h * 0.19, w * 0.02, 0, TAU2);
        ctx.fill();
      }
      ctx.fillStyle = P('#a8443a');
      roundedRect(ctx, cx - w * 0.15, h * 0.05, w * 0.3, h * 0.06, 3);
      ctx.fill();
      outline(ctx, P('#5c231c'), 2);
      ctx.strokeStyle = P('#d8bb74');
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(cx - w * 0.28 + i * w * 0.14, h * 0.44);
        ctx.lineTo(cx - w * 0.24 + i * w * 0.14, h * 0.6);
        ctx.stroke();
      }
      break;
    }

    case 'pumpkins': {
      const list: [number, number][] = [
        [-0.24, 0.85],
        [0.2, 1],
      ];
      for (const [dx, s] of list) {
        const x = cx + dx * w;
        const ry = h * 0.3 * s;
        ctx.fillStyle = P('#d8722f');
        ctx.beginPath();
        ctx.ellipse(x, base - ry, w * 0.27 * s, ry, 0, 0, TAU2);
        ctx.fill();
        outline(ctx, P('#7a3a12'), 2.4);
        ctx.strokeStyle = P('#a9521c');
        ctx.lineWidth = 2;
        for (let i = -1; i <= 1; i++) {
          ctx.beginPath();
          ctx.ellipse(x + i * w * 0.09 * s, base - ry, w * 0.09 * s, ry * 0.92, 0, 0, TAU2);
          ctx.stroke();
        }
        ctx.fillStyle = P('#4f7a35');
        ctx.beginPath();
        ctx.moveTo(x, base - ry * 1.95);
        ctx.quadraticCurveTo(x + w * 0.06, base - ry * 2.25, x + w * 0.1, base - ry * 2.1);
        ctx.lineTo(x + w * 0.02, base - ry * 1.9);
        ctx.closePath();
        ctx.fill();
      }
      break;
    }

    case 'fireflies':
    case 'ghostlights':
    case 'glowplants': {
      const hue = art === 'fireflies' ? '#ffe066' : art === 'ghostlights' ? '#a8e6ff' : '#9fffb0';
      const count = art === 'fireflies' ? 9 : 6;
      if (art === 'glowplants') {
        ctx.strokeStyle = P('#2f6b4a');
        ctx.lineWidth = 3;
        for (let i = 0; i < 6; i++) {
          const x = cx - w * 0.36 + i * w * 0.14;
          ctx.beginPath();
          ctx.moveTo(x, base);
          ctx.quadraticCurveTo(x + w * 0.06, base - h * 0.4, x - w * 0.02, base - h * 0.62);
          ctx.stroke();
        }
      }
      if (art === 'ghostlights') {
        ctx.fillStyle = withAlpha('#dff2ff', 0.14);
        ctx.beginPath();
        ctx.ellipse(cx, h * 0.6, w * 0.45, h * 0.32, 0, 0, TAU2);
        ctx.fill();
      }
      for (let i = 0; i < count; i++) {
        const x = cx + rng.float(-w * 0.4, w * 0.4);
        const y = art === 'glowplants' ? base - rng.float(6, h * 0.55) : rng.float(h * 0.15, h * 0.85);
        glowDisc(ctx, x, y, w * 0.1, hue, 0.7);
        ctx.fillStyle = P(hue);
        ctx.beginPath();
        ctx.arc(x, y, Math.max(1.6, w * 0.02), 0, TAU2);
        ctx.fill();
      }
      break;
    }

    case 'stones': {
      const list: [number, number, number][] = [
        [0, 0.34, 0.3],
        [-0.24, 0.24, 0.22],
        [0.1, 0.62, 0.24],
      ];
      for (const [dx, hh, rr] of list) {
        ctx.fillStyle = stone;
        ctx.beginPath();
        ctx.ellipse(cx + dx * w, base - h * hh * 0.5, w * rr, h * hh * 0.42, 0.1, 0, TAU2);
        ctx.fill();
        outline(ctx, P('#4a4f57'), 2.4);
        ctx.fillStyle = withAlpha('#ffffff', 0.2);
        ctx.beginPath();
        ctx.ellipse(cx + dx * w - w * rr * 0.3, base - h * hh * 0.62, w * rr * 0.4, h * hh * 0.15, 0.1, 0, TAU2);
        ctx.fill();
      }
      break;
    }

    case 'lighthouse': {
      const th = h * 0.84;
      ctx.fillStyle = P('#e8e4dc');
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.22, base);
      ctx.lineTo(cx - w * 0.13, base - th);
      ctx.lineTo(cx + w * 0.13, base - th);
      ctx.lineTo(cx + w * 0.22, base);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#4b4740'), 2.5);
      ctx.fillStyle = P('#c8483d');
      for (let i = 0; i < 3; i++) {
        const t = 0.15 + i * 0.26;
        const yTop = base - th * (t + 0.12);
        const yBot = base - th * t;
        const wTop = w * (0.13 + 0.09 * (1 - t));
        const wBot = w * (0.13 + 0.09 * (1 - t - 0.12));
        ctx.beginPath();
        ctx.moveTo(cx - wTop, yTop);
        ctx.lineTo(cx + wTop, yTop);
        ctx.lineTo(cx + wBot, yBot);
        ctx.lineTo(cx - wBot, yBot);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = P('#2f3a44');
      roundedRect(ctx, cx - w * 0.14, base - th - h * 0.09, w * 0.28, h * 0.09, 3);
      ctx.fill();
      outline(ctx, P('#1b2229'), 2);
      // lamp room glass glows, and a soft double beam sells the coastal beacon
      const lampY = base - th - h * 0.045;
      const lamp = ctx.createLinearGradient(cx, lampY - h * 0.04, cx, lampY + h * 0.04);
      lamp.addColorStop(0, P('#fff3c4'));
      lamp.addColorStop(1, P('#e8b95a'));
      ctx.fillStyle = lamp;
      roundedRect(ctx, cx - w * 0.1, lampY - h * 0.032, w * 0.2, h * 0.062, 2);
      ctx.fill();
      ctx.strokeStyle = withAlpha(P('#1b2229'), 0.9);
      ctx.lineWidth = 1.4;
      for (const bar of [-0.05, 0, 0.05]) {
        ctx.beginPath();
        ctx.moveTo(cx + bar * w, lampY - h * 0.032);
        ctx.lineTo(cx + bar * w, lampY + h * 0.03);
        ctx.stroke();
      }
      for (const dir of [-1, 1]) {
        const from = cx + dir * w * 0.1;
        const far = cx + dir * w * 0.72;
        const beam = ctx.createLinearGradient(from, lampY, far, lampY);
        beam.addColorStop(0, withAlpha('#ffe9a8', 0.34));
        beam.addColorStop(1, withAlpha('#ffe9a8', 0));
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(from, lampY - h * 0.016);
        ctx.lineTo(far, lampY - h * 0.075);
        ctx.lineTo(far, lampY + h * 0.065);
        ctx.lineTo(from, lampY + h * 0.016);
        ctx.closePath();
        ctx.fill();
      }
      // gallery railing under the lamp
      ctx.strokeStyle = withAlpha(P('#1b2229'), 0.85);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.17, base - th - h * 0.09);
      ctx.lineTo(cx + w * 0.17, base - th - h * 0.09);
      ctx.stroke();
      glowDisc(ctx, cx, lampY, w * 0.34, '#ffe9a8', 0.5);
      break;
    }

    case 'weathervane': {
      ctx.strokeStyle = P('#4c4437');
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, base);
      ctx.lineTo(cx, h * 0.32);
      ctx.moveTo(cx - w * 0.2, h * 0.44);
      ctx.lineTo(cx + w * 0.2, h * 0.44);
      ctx.stroke();
      ctx.fillStyle = P('#2f3238');
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.16, h * 0.24);
      ctx.quadraticCurveTo(cx, h * 0.08, cx + w * 0.16, h * 0.22);
      ctx.quadraticCurveTo(cx + w * 0.04, h * 0.32, cx - w * 0.16, h * 0.32);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#171a1e'), 2);
      ctx.fillStyle = P('#c8483d');
      ctx.beginPath();
      ctx.moveTo(cx + w * 0.16, h * 0.18);
      ctx.lineTo(cx + w * 0.3, h * 0.12);
      ctx.lineTo(cx + w * 0.3, h * 0.28);
      ctx.lineTo(cx + w * 0.16, h * 0.26);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = P('#3f4a55');
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.26, h * 0.36);
      ctx.lineTo(cx + w * 0.26, h * 0.36);
      ctx.stroke();
      break;
    }

    case 'crate': {
      const cw = w * 0.82;
      const ch = h * 0.82;
      plank(ctx, cx - cw / 2, base - ch, cw, ch, wood, woodDark);
      ctx.strokeStyle = woodDark;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx - cw / 2, base - ch);
      ctx.lineTo(cx + cw / 2, base);
      ctx.moveTo(cx + cw / 2, base - ch);
      ctx.lineTo(cx - cw / 2, base);
      ctx.stroke();
      ctx.fillStyle = withAlpha('#ffffff', 0.12);
      ctx.fillRect(cx - cw / 2 + 3, base - ch + 3, cw - 6, ch * 0.16);
      break;
    }

    case 'buoy': {
      ctx.fillStyle = P('#c8483d');
      ctx.beginPath();
      ctx.moveTo(cx, base - h * 0.86);
      ctx.quadraticCurveTo(cx + w * 0.3, base - h * 0.48, cx + w * 0.22, base - h * 0.1);
      ctx.lineTo(cx - w * 0.22, base - h * 0.1);
      ctx.quadraticCurveTo(cx - w * 0.3, base - h * 0.48, cx, base - h * 0.86);
      ctx.closePath();
      ctx.fill();
      outline(ctx, P('#5f1f18'), 2.4);
      ctx.fillStyle = P('#f0ece2');
      ctx.beginPath();
      ctx.ellipse(cx, base - h * 0.42, w * 0.26, h * 0.09, 0, 0, TAU2);
      ctx.fill();
      ctx.strokeStyle = P('#3f4a55');
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, base - h * 0.86);
      ctx.lineTo(cx, base - h * 0.96);
      ctx.stroke();
      glowDisc(ctx, cx, base - h * 0.96, w * 0.16, '#ffd76b', 0.45);
      break;
    }

    case 'rope': {
      // hanging supply crate: rope from above, knot, braced crate below
      const ropeTop = 0;
      const knotY = h * 0.42;
      const cw = w * 0.34;
      const ch = h * 0.34;
      const crateY = h * 0.56;
      ctx.strokeStyle = withAlpha(P('#6d5233'), 0.95);
      ctx.lineWidth = 3.4;
      ctx.beginPath();
      ctx.moveTo(cx, ropeTop);
      ctx.lineTo(cx, knotY);
      ctx.stroke();
      ctx.strokeStyle = withAlpha(P('#a8875c'), 0.7);
      ctx.lineWidth = 1.2;
      for (let y = 6; y < knotY; y += 9) {
        ctx.beginPath();
        ctx.moveTo(cx - 3.4, y);
        ctx.lineTo(cx + 3.4, y + 5);
        ctx.stroke();
      }
      // knot + hook
      ctx.fillStyle = P('#7c5f3a');
      ctx.beginPath();
      ctx.arc(cx, knotY, 5.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = P('#c9b58c');
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(cx, ropeTop + 6, 5.5, Math.PI * 0.15, Math.PI * 0.95);
      ctx.stroke();
      // sling ropes to the crate corners
      ctx.strokeStyle = withAlpha(P('#6d5233'), 0.95);
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(cx, knotY);
      ctx.lineTo(cx - cw * 0.5, crateY + ch * 0.22);
      ctx.moveTo(cx, knotY);
      ctx.lineTo(cx + cw * 0.5, crateY + ch * 0.22);
      ctx.stroke();
      // crate
      ctx.fillStyle = wood;
      roundedRect(ctx, cx - cw * 0.5, crateY, cw, ch, 4);
      ctx.fill();
      outline(ctx, woodDark, 2.4);
      ctx.strokeStyle = withAlpha(woodDark, 0.85);
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.5, crateY + ch * 0.3);
      ctx.lineTo(cx + cw * 0.5, crateY + ch * 0.3);
      ctx.moveTo(cx - cw * 0.5, crateY + ch * 0.7);
      ctx.lineTo(cx + cw * 0.5, crateY + ch * 0.7);
      ctx.moveTo(cx - cw * 0.42, crateY + ch * 0.06);
      ctx.lineTo(cx + cw * 0.42, crateY + ch * 0.94);
      ctx.moveTo(cx + cw * 0.42, crateY + ch * 0.06);
      ctx.lineTo(cx - cw * 0.42, crateY + ch * 0.94);
      ctx.stroke();
      ctx.fillStyle = withAlpha('#f0e2c0', 0.16);
      roundedRect(ctx, cx - cw * 0.44, crateY + ch * 0.08, cw * 0.28, ch * 0.18, 2);
      ctx.fill();
      break;
    }
  }
}

export function buildEnvTextures(
  scene: Phaser.Scene,
  palette: ArtPalette,
  colors: PropColors,
  stats: { textures: number },
): void {
  for (const def of Object.values(ENV_OBJECTS)) {
    const key = envTextureKey(def.art);
    if (scene.textures.exists(key)) continue;
    const [w, h] = def.size;
    const surface = makeCanvas(w, h);
    const rng = new Rng(def.id.length * 7919 + w * 131 + h);
    drawProp(surface.ctx, def.art, w, h, rng, palette, colors);
    registerTexture(scene, key, surface);
    stats.textures += 1;
  }

  // windmill blades rotate independently
  const bladeKey = 'tex.env.windmill.blades';
  if (!scene.textures.exists(bladeKey)) {
    const size = 240;
    const surface = makeCanvas(size, size);
    const ctx = surface.ctx;
    ctx.translate(size / 2, size / 2);
    const armLen = size * 0.45;
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i / 4) * TAU2 + 0.14);
      // canvas sail stretched between two wooden rails
      ctx.fillStyle = withAlpha(palette.color('#cfbd97'), 0.92);
      roundedRect(ctx, 4, -armLen, 19, armLen - 16, 3);
      ctx.fill();
      outline(ctx, palette.color('#4d3d27'), 1.6);
      ctx.strokeStyle = palette.color('#5c4a30');
      ctx.lineWidth = 3.2;
      for (const rx of [2, 24]) {
        ctx.beginPath();
        ctx.moveTo(rx, -armLen - 3);
        ctx.lineTo(rx, -10);
        ctx.stroke();
      }
      ctx.lineWidth = 1.5;
      for (let b = 0; b < 5; b++) {
        const by = -armLen + 6 + (b * (armLen - 22)) / 4;
        ctx.beginPath();
        ctx.moveTo(2, by);
        ctx.lineTo(24, by);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = palette.color('#3f3021');
    ctx.beginPath();
    ctx.arc(0, 0, 9, 0, TAU2);
    ctx.fill();
    ctx.strokeStyle = palette.color('#241a10');
    ctx.lineWidth = 2.5;
    ctx.stroke();
    registerTexture(scene, bladeKey, surface);
    stats.textures += 1;
  }

  // lighthouse beam wedge
  if (!scene.textures.exists('tex.beam')) {
    const bw = 900;
    const bh = 260;
    const surface = makeCanvas(bw, bh);
    const ctx = surface.ctx;
    const grad = ctx.createLinearGradient(0, 0, bw, 0);
    grad.addColorStop(0, withAlpha('#ffe9a8', 0.5));
    grad.addColorStop(1, withAlpha('#ffe9a8', 0));
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, bh / 2);
    ctx.lineTo(bw, bh * 0.08);
    ctx.lineTo(bw, bh * 0.92);
    ctx.closePath();
    ctx.fill();
    registerTexture(scene, 'tex.beam', surface);
    stats.textures += 1;
  }

  for (const [key, color] of [
    ['tex.puff.smoke', '#c9c4bb'],
    ['tex.puff.fire', '#ff9d3c'],
    ['tex.puff.splash', '#bfe6f5'],
    ['tex.puff.dust', '#d8cbb2'],
  ] as const) {
    if (scene.textures.exists(key)) continue;
    const size = 96;
    const surface = makeCanvas(size, size);
    cloudPuff(surface.ctx, size / 2, size / 2, size * 0.36, color, new Rng(size + color.length));
    registerTexture(scene, key, surface);
    stats.textures += 1;
  }

  if (!scene.textures.exists('tex.shard')) {
    const surface = makeCanvas(28, 12);
    const ctx = surface.ctx;
    ctx.fillStyle = palette.color('#a37a48');
    ctx.beginPath();
    ctx.moveTo(1, 6);
    ctx.lineTo(8, 1);
    ctx.lineTo(26, 4);
    ctx.lineTo(24, 10);
    ctx.lineTo(6, 11);
    ctx.closePath();
    ctx.fill();
    outline(ctx, palette.color('#4a3418'), 1.4);
    registerTexture(scene, 'tex.shard', surface);
    stats.textures += 1;
  }
}

/** Parallax bands (hills, clouds, water) shared by all maps but recoloured per map. */
export function buildBackdropTextures(
  scene: Phaser.Scene,
  mapId: MapId,
  palette: ArtPalette,
  stats: { textures: number },
): void {
  const map = MAPS[mapId];
  const fadeTop = (surface: ReturnType<typeof makeCanvas>, width: number, height: number, fraction: number): void => {
    const ctx = surface.ctx;
    ctx.globalCompositeOperation = 'destination-out';
    const grad = ctx.createLinearGradient(0, 0, 0, height * fraction);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height * fraction);
    ctx.globalCompositeOperation = 'source-over';
  };
  const hillKey = `tex.hills.${mapId}`;
  if (!scene.textures.exists(hillKey)) {
    const w = 1600;
    const h = 360;
    const surface = makeCanvas(w, h);
    const rng = new Rng(mapId.length * 2026);
    hillSilhouette(surface.ctx, w, h * 0.62, h * 0.34, palette.color(map.palette.silhouetteFar), rng, 32);
    hillSilhouette(surface.ctx, w, h * 0.82, h * 0.26, palette.color(map.palette.silhouetteMid), rng, 26);
    hillSilhouette(surface.ctx, w, h * 0.99, h * 0.2, palette.color(map.palette.silhouetteNear), rng, 20);
    fadeTop(surface, w, h, 0.3);
    registerTexture(scene, hillKey, surface);
    stats.textures += 1;
  }

  const cloudKey = `tex.clouds.${mapId}`;
  if (!scene.textures.exists(cloudKey)) {
    const w = 1400;
    const h = 420;
    const surface = makeCanvas(w, h);
    const rng = new Rng(mapId.length * 777);
    for (let i = 0; i < map.sky.clouds.count; i++) {
      wrappedCloudPuff(
        surface.ctx,
        rng.float(60, w - 60),
        rng.float(50, h - 90),
        rng.float(46, 112),
        palette.color(map.sky.clouds.color),
        rng,
        w,
      );
    }
    registerTexture(scene, cloudKey, surface);
    stats.textures += 1;
  }

  if (map.water.enabled) {
    const waterKey = `tex.water.${mapId}`;
    if (!scene.textures.exists(waterKey)) {
      const w = 1600;
      const h = 170;
      const surface = makeCanvas(w, h);
      const ctx = surface.ctx;
      const rng = new Rng(w + mapId.length);
      const shore = (x: number): number => {
        // periodic shoreline so the tiled band never shows a seam
        const u = (x / w) * Math.PI * 2;
        return 26 + Math.sin(u * 2) * 9 + Math.sin(u * 5 + 1.2) * 5 + Math.sin(u * 9 + 0.4) * 3;
      };
      // wet mud bank covers the straight grass edge and grounds the water band
      const mud = palette.color('#4b3b2a');
      ctx.fillStyle = mud;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, shore(x));
      ctx.lineTo(w, 0);
      ctx.closePath();
      ctx.fill();

      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, palette.color(map.palette.water));
      grad.addColorStop(0.35, mix(palette.color(map.palette.water), palette.color(map.palette.waterLight), 0.35));
      grad.addColorStop(1, mix(palette.color(map.palette.water), palette.color(map.palette.waterLight), 0.62));
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, shore(0));
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, shore(x));
      ctx.lineTo(w, h);
      ctx.lineTo(0, h);
      ctx.closePath();
      ctx.fill();

      // sky sheen near the far shore
      const sheen = ctx.createLinearGradient(0, 0, 0, h * 0.35);
      sheen.addColorStop(0, withAlpha('#dff0f7', 0.2));
      sheen.addColorStop(1, withAlpha('#dff0f7', 0));
      ctx.fillStyle = sheen;
      ctx.fillRect(0, 0, w, h * 0.35);

      // sparse glints rather than dense scratchy strokes
      ctx.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const y = rng.float(h * 0.16, h - 10);
        const x = rng.float(0, w);
        const len = rng.float(18, 92);
        ctx.strokeStyle = withAlpha(palette.color(map.water.rippleColor), rng.float(0.12, 0.4));
        ctx.lineWidth = rng.float(1, 2.4);
        for (const dx of [-w, 0, w]) {
          ctx.beginPath();
          ctx.moveTo(x + dx, y);
          ctx.lineTo(x + dx + len, y + rng.float(-1.5, 1.5));
          ctx.stroke();
        }
      }
      // foam dashes riding the shoreline
      ctx.strokeStyle = withAlpha('#ffffff', 0.34);
      ctx.lineWidth = 1.8;
      for (let x = 0; x < w; x += 46) {
        const y = shore(x) + rng.float(1, 6);
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + rng.float(10, 30), y);
        ctx.stroke();
      }
      // wet band right at the waterline plus a few pebbles on the bank
      ctx.strokeStyle = withAlpha('#0d1a20', 0.4);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, shore(0));
      for (let x = 0; x <= w; x += 12) ctx.lineTo(x, shore(x));
      ctx.stroke();
      for (let i = 0; i < 26; i++) {
        const x = rng.float(0, w);
        const y = rng.float(6, shore(x) - 6);
        ctx.fillStyle = withAlpha(palette.color('#8b7a63'), rng.float(0.25, 0.6));
        ctx.beginPath();
        ctx.ellipse(x, y, rng.float(2, 5), rng.float(1.2, 2.6), 0, 0, TAU2);
        ctx.fill();
      }
      // sparse bank grass tufts so the bank does not read as a painted strip
      ctx.strokeStyle = withAlpha(palette.color('#6f7f45'), 0.7);
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 16; i++) {
        const x = rng.float(0, w);
        const y = shore(x) - rng.float(4, 14);
        for (let b = 0; b < 3; b++) {
          ctx.beginPath();
          ctx.moveTo(x + b * 2.4, y);
          ctx.lineTo(x + b * 2.4 + rng.float(-2.5, 2.5), y - rng.float(5, 11));
          ctx.stroke();
        }
      }
      registerTexture(scene, waterKey, surface);
      stats.textures += 1;
    }
  }
}
