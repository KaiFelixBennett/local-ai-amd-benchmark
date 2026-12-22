import type { WeaponSkinId } from '../../config/constants';
import { ellipse, hexToRgba, linearGradient, radialGradient, star } from './common';

export const WEAPON_TEXTURE_WIDTH = 420;
export const WEAPON_TEXTURE_HEIGHT = 200;

export function paintFeather(ctx: CanvasRenderingContext2D, w = 44, h = 44): void {
  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.rotate(-0.55);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = 'rgba(0,0,0,0.22)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-2, 17);
  ctx.quadraticCurveTo(-15, 6, -10, -12);
  ctx.quadraticCurveTo(-3, -21, 11, -18);
  ctx.quadraticCurveTo(17, -6, 8, 9);
  ctx.quadraticCurveTo(4, 15, -2, 17);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = 'rgba(80,50,30,0.35)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(-2, 17);
  ctx.quadraticCurveTo(1, 0, 8, -14);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, 5);
  ctx.lineTo(-6, 0);
  ctx.moveTo(1, 0);
  ctx.lineTo(8, -4);
  ctx.moveTo(3, -6);
  ctx.lineTo(-3, -10);
  ctx.stroke();
  ctx.restore();
}

export function paintSpark(ctx: CanvasRenderingContext2D, w = 36, h = 36): void {
  ctx.clearRect(0, 0, w, h);
  star(ctx, w / 2, h / 2, 4, w * 0.48, w * 0.14, '#ffffff', 0);
  star(ctx, w / 2, h / 2, 4, w * 0.32, w * 0.09, 'rgba(255,255,255,0.85)', Math.PI / 4);
}

export function paintSmoke(ctx: CanvasRenderingContext2D, w = 64, h = 64): void {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 2, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
  ctx.fill();
}

export function paintDot(ctx: CanvasRenderingContext2D, w = 16, h = 16): void {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2);
  ctx.fill();
}

export function paintConfetti(ctx: CanvasRenderingContext2D, w = 18, h = 26): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(2, 4, w - 4, h - 8, 3);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.16)';
  ctx.fillRect(4, 8, w - 8, 2);
}

export function paintDrop(ctx: CanvasRenderingContext2D, w = 16, h = 24): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(w / 2, 2);
  ctx.quadraticCurveTo(w - 2, h * 0.62, w / 2, h - 3);
  ctx.quadraticCurveTo(2, h * 0.62, w / 2, 2);
  ctx.fill();
}

export function paintRain(ctx: CanvasRenderingContext2D, w = 8, h = 48): void {
  ctx.clearRect(0, 0, w, h);
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.4, 'rgba(255,255,255,0.75)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(w / 2 - 1.4, 0, 2.8, h);
}

export function paintMote(ctx: CanvasRenderingContext2D, w = 24, h = 24): void {
  paintDot(ctx, w, h);
}

export function paintShell(ctx: CanvasRenderingContext2D, w = 14, h = 20): void {
  ctx.clearRect(0, 0, w, h);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.roundRect(2, 2, w - 4, h - 4, 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.fillRect(3, h - 6, w - 6, 2);
}

export function paintMuzzleFlash(ctx: CanvasRenderingContext2D, w = 160, h = 160): void {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, w * 0.48);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.28, 'rgba(255,238,160,0.95)');
  g.addColorStop(0.6, 'rgba(255,169,66,0.62)');
  g.addColorStop(1, 'rgba(255,120,36,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.48, 0, Math.PI * 2);
  ctx.fill();
  // Unregelmäßige Strahlen.
  const rays = 11;
  for (let i = 0; i < rays; i++) {
    const angle = (i / rays) * Math.PI * 2 + 0.2;
    const len = w * (0.31 + (i % 3) * 0.055);
    const width = 0.095;
    ctx.fillStyle = i % 2 === 0 ? '#fff4c0' : '#ffc65a';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle - width) * w * 0.08, cy + Math.sin(angle - width) * w * 0.08);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.lineTo(cx + Math.cos(angle + width) * w * 0.08, cy + Math.sin(angle + width) * w * 0.08);
    ctx.closePath();
    ctx.fill();
  }
  star(ctx, cx, cy, 5, w * 0.3, w * 0.11, 'rgba(255,255,255,0.72)', 0.1);
}

export function paintHitBurst(ctx: CanvasRenderingContext2D, w = 84, h = 84): void {
  ctx.clearRect(0, 0, w, h);
  const cx = w / 2;
  const cy = h / 2;
  const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, w * 0.46);
  g.addColorStop(0, 'rgba(255,255,255,0.95)');
  g.addColorStop(0.35, 'rgba(255,246,206,0.75)');
  g.addColorStop(1, 'rgba(255,210,120,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx, cy, w * 0.46, 0, Math.PI * 2);
  ctx.fill();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.15;
    const len = i % 2 === 0 ? w * 0.44 : w * 0.34;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.95)' : 'rgba(255,233,160,0.75)';
    ctx.lineWidth = i % 2 === 0 ? 5 : 3.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * w * 0.1, cy + Math.sin(angle) * w * 0.1);
    ctx.lineTo(cx + Math.cos(angle) * len, cy + Math.sin(angle) * len);
    ctx.stroke();
  }
}

export interface WeaponPalette {
  stock: string;
  stockDark: string;
  barrel: string;
  barrelDark: string;
  highlight: string;
  accent: string;
  wrap: string;
}

export const WEAPON_PALETTES: Record<WeaponSkinId, WeaponPalette> = {
  walnut: {
    stock: '#8a5535',
    stockDark: '#5a331f',
    barrel: '#7e828b',
    barrelDark: '#3f4249',
    highlight: '#d9dbe0',
    accent: '#e4b04f',
    wrap: '#b58b5a',
  },
  copper: {
    stock: '#96452b',
    stockDark: '#5f2a1c',
    barrel: '#c37a48',
    barrelDark: '#7a4228',
    highlight: '#ffe0b8',
    accent: '#ffd66b',
    wrap: '#d69a58',
  },
  moonsteel: {
    stock: '#29335d',
    stockDark: '#151b38',
    barrel: '#6d84b8',
    barrelDark: '#35446d',
    highlight: '#e0edff',
    accent: '#a9e5f2',
    wrap: '#7288b6',
  },
  ember: {
    stock: '#55251e',
    stockDark: '#2f120f',
    barrel: '#b84c38',
    barrelDark: '#6f251c',
    highlight: '#ffd08c',
    accent: '#ffe66f',
    wrap: '#d17046',
  },
};

/**
 * Zeichnet eine vollständig originale Cartoon-Moorflinte mit Trommelmagazin.
 * Zeigt nach rechts; der Ursprung der Waffe liegt im Spiel bei (72, 122).
 */
export function paintWeapon(ctx: CanvasRenderingContext2D, skin: WeaponSkinId, w = WEAPON_TEXTURE_WIDTH, h = WEAPON_TEXTURE_HEIGHT): void {
  ctx.clearRect(0, 0, w, h);
  const c = WEAPON_PALETTES[skin];
  const ink = '#23150e';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Schaft.
  ctx.fillStyle = linearGradient(ctx, 16, 108, 160, 110, [
    [0, c.stockDark],
    [0.45, c.stock],
    [0.7, c.stock],
    [1, c.stockDark],
  ]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(18, 96);
  ctx.quadraticCurveTo(32, 72, 70, 78);
  ctx.lineTo(126, 74);
  ctx.lineTo(160, 68);
  ctx.lineTo(168, 94);
  ctx.lineTo(150, 106);
  ctx.quadraticCurveTo(138, 104, 126, 116);
  ctx.quadraticCurveTo(110, 132, 100, 160);
  ctx.quadraticCurveTo(90, 180, 64, 176);
  ctx.quadraticCurveTo(44, 170, 58, 136);
  ctx.quadraticCurveTo(64, 122, 46, 118);
  ctx.quadraticCurveTo(24, 118, 18, 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Holzmaserung.
  ctx.strokeStyle = hexToRgba(c.stockDark, 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(36, 96);
  ctx.quadraticCurveTo(80, 88, 140, 86);
  ctx.moveTo(58, 114);
  ctx.quadraticCurveTo(84, 100, 124, 98);
  ctx.moveTo(72, 162);
  ctx.quadraticCurveTo(82, 148, 82, 130);
  ctx.stroke();
  // Schaftkappe.
  ctx.fillStyle = c.barrelDark;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(18, 96);
  ctx.quadraticCurveTo(8, 110, 22, 124);
  ctx.lineTo(38, 118);
  ctx.quadraticCurveTo(24, 104, 18, 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Lauf.
  ctx.fillStyle = linearGradient(ctx, 0, 64, 0, 108, [
    [0, c.highlight],
    [0.18, c.barrel],
    [0.55, c.barrel],
    [0.85, c.barrelDark],
    [1, '#191b20'],
  ]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(156, 64);
  ctx.quadraticCurveTo(280, 58, 394, 54);
  ctx.quadraticCurveTo(414, 64, 408, 80);
  ctx.quadraticCurveTo(406, 98, 392, 102);
  ctx.lineTo(178, 104);
  ctx.quadraticCurveTo(160, 100, 156, 64);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Lauf-Innenkante.
  ctx.strokeStyle = hexToRgba(c.highlight, 0.58);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(180, 68);
  ctx.quadraticCurveTo(284, 64, 386, 60);
  ctx.stroke();
  // Trommelmagazin mit sechs Kammern.
  ellipse(ctx, 218, 116, 39, 39, radialGradient(ctx, 204, 102, 4, 54, [[0, c.highlight], [0.35, c.barrel], [0.85, c.barrelDark], [1, '#14161a']]), ink, 8);
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + 0.3;
    ellipse(ctx, 218 + Math.cos(angle) * 21, 116 + Math.sin(angle) * 21, 6.2, 7.2, '#14161c', ink, 2.2);
    ellipse(ctx, 217 + Math.cos(angle) * 20, 115 + Math.sin(angle) * 20, 2.2, 2.8, c.accent);
  }
  ellipse(ctx, 218, 116, 7.5, 7.5, c.accent, ink, 2.8);
  // Abzugsbügel.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(156, 132, 22, 0.1, Math.PI * 0.92);
  ctx.stroke();
  ctx.strokeStyle = c.accent;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(156, 132, 22, 0.1, Math.PI * 0.92);
  ctx.stroke();
  ctx.strokeStyle = ink;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(154, 100);
  ctx.quadraticCurveTo(164, 112, 158, 122);
  ctx.stroke();
  // Vordergriff.
  ctx.fillStyle = linearGradient(ctx, 270, 100, 310, 140, [[0, c.stock], [1, c.stockDark]]);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(266, 102);
  ctx.lineTo(302, 102);
  ctx.quadraticCurveTo(310, 126, 286, 146);
  ctx.quadraticCurveTo(268, 138, 266, 102);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba(c.wrap, 0.85);
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(272 + i * 3, 108 + i * 8);
    ctx.lineTo(296 + i * 2, 106 + i * 8);
    ctx.stroke();
  }
  // Zierringe.
  ctx.fillStyle = c.accent;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.4;
  for (const [bx, bw] of [
    [308, 15],
    [386, 19],
    [174, 13],
  ] as Array<[number, number]>) {
    ctx.beginPath();
    ctx.roundRect(bx, 60, bw, 43, 5);
    ctx.fill();
    ctx.stroke();
  }
  // Mündung.
  ellipse(ctx, 403, 78, 13, 24, '#171a20', ink, 5);
  ellipse(ctx, 401, 78, 7.5, 17, '#07090c', ink, 2.2);
  // Korn.
  ctx.fillStyle = c.accent;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(352, 58);
  ctx.lineTo(360, 43);
  ctx.lineTo(368, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Feder-Anhänger.
  ctx.strokeStyle = ink;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(148, 106);
  ctx.quadraticCurveTo(148, 144, 138, 160);
  ctx.stroke();
  ctx.fillStyle = c.accent;
  ctx.strokeStyle = ink;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(138, 160);
  ctx.quadraticCurveTo(126, 148, 132, 134);
  ctx.quadraticCurveTo(142, 138, 146, 150);
  ctx.quadraticCurveTo(146, 158, 138, 160);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glanzkanten.
  ctx.strokeStyle = hexToRgba(c.highlight, 0.7);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(44, 87);
  ctx.quadraticCurveTo(88, 82, 132, 78);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#ffffff', 0.3);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(206, 104, 27, Math.PI * 1.05, Math.PI * 1.55);
  ctx.stroke();
  ctx.restore();
}
