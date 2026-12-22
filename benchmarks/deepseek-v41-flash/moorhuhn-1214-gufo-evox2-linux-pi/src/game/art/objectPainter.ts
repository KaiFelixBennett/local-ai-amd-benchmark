import type { MapId } from '../../config/maps';
import type { EnvObjectKind } from '../../config/maps';
import { MAP_PALETTES, ellipse, hexToRgba, linearGradient, radialGradient, star } from './common';

export const ENV_TEXTURE_SIZES: Record<EnvObjectKind, { w: number; h: number }> = {
  windmill: { w: 180, h: 220 },
  lantern: { w: 82, h: 142 },
  cans: { w: 112, h: 92 },
  sign: { w: 132, h: 108 },
  bell: { w: 100, h: 120 },
  scarecrow: { w: 164, h: 202 },
  pumpkin: { w: 110, h: 100 },
  mushroom: { w: 100, h: 112 },
  water: { w: 184, h: 84 },
  bucket: { w: 78, h: 96 },
  treehollow: { w: 122, h: 170 },
  reeds: { w: 164, h: 192 },
  wagon: { w: 204, h: 144 },
  weathervane: { w: 120, h: 184 },
  bottle: { w: 66, h: 102 },
  firefly: { w: 84, h: 84 },
  ghostlight: { w: 84, h: 100 },
  rope: { w: 102, h: 94 },
  lighthouse: { w: 158, h: 300 },
  net: { w: 154, h: 166 },
  balloon: { w: 94, h: 142 },
};

const ENV_FRAMES: Partial<Record<EnvObjectKind, number>> = {
  windmill: 4,
  firefly: 2,
  ghostlight: 2,
  water: 2,
  balloon: 2,
};

export function envFrameCount(kind: EnvObjectKind): number {
  return ENV_FRAMES[kind] ?? 1;
}

const INK = '#2b1a12';

function woodGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, dark = '#5b3521', light = '#a76a3b'): CanvasGradient {
  return linearGradient(ctx, x0, y0, x1, y1, [
    [0, light],
    [0.55, dark],
    [1, '#3b2418'],
  ]);
}

function metalGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, top = '#d9d4c4', bottom = '#64625a'): CanvasGradient {
  return linearGradient(ctx, x0, y0, x1, y1, [
    [0, top],
    [0.45, '#a8a497'],
    [1, bottom],
  ]);
}

function drawWindmill(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number, accent: string): void {
  const cx = w / 2;
  // Mühlenkörper.
  ctx.beginPath();
  ctx.moveTo(cx - 24, h - 8);
  ctx.lineTo(cx - 20, 128);
  ctx.lineTo(cx + 20, 128);
  ctx.lineTo(cx + 28, h - 8);
  ctx.closePath();
  ctx.fillStyle = woodGradient(ctx, cx - 30, 120, cx + 30, h);
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Holzplanken.
  ctx.strokeStyle = hexToRgba('#2d1a10', 0.42);
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    const y = 142 + i * 14;
    ctx.beginPath();
    ctx.moveTo(cx - 20, y);
    ctx.lineTo(cx + 21, y + 2);
    ctx.stroke();
  }
  // Tor und Fenster.
  ctx.fillStyle = '#2a1b14';
  ctx.beginPath();
  ctx.moveTo(cx - 8, h - 8);
  ctx.lineTo(cx - 8, h - 42);
  ctx.quadraticCurveTo(cx, h - 54, cx + 8, h - 42);
  ctx.lineTo(cx + 8, h - 8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = hexToRgba(accent, 0.95);
  ctx.fillRect(cx - 7, 150, 14, 13);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.4;
  ctx.strokeRect(cx - 7, 150, 14, 13);
  // Dach.
  ctx.beginPath();
  ctx.moveTo(cx - 30, 128);
  ctx.lineTo(cx, 98);
  ctx.lineTo(cx + 30, 128);
  ctx.closePath();
  ctx.fillStyle = '#4a2d1f';
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Flügelkreuz.
  const hubY = 102;
  const rotation = (frame * Math.PI) / 8;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(cx, hubY);
    ctx.rotate(rotation + (i * Math.PI) / 2);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -78);
    ctx.stroke();
    ctx.strokeStyle = '#c79054';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -76);
    ctx.stroke();
    // Segel.
    ctx.fillStyle = linearGradient(ctx, 0, -76, 18, -24, [[0, '#f7e7c2'], [1, '#cbb58d']]);
    ctx.strokeStyle = '#4d3926';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(2, -74);
    ctx.lineTo(18, -68);
    ctx.lineTo(14, -28);
    ctx.lineTo(2, -24);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = hexToRgba('#5a402a', 0.55);
    ctx.lineWidth = 1.5;
    for (let k = 0; k < 4; k++) {
      const yy = -66 + k * 10;
      ctx.beginPath();
      ctx.moveTo(3, yy);
      ctx.lineTo(16 - k * 0.8, yy + 3);
      ctx.stroke();
    }
    ctx.restore();
  }
  ellipse(ctx, cx, hubY, 8, 8, '#d6a75e', INK, 3);
  ellipse(ctx, cx, hubY, 3, 3, '#412a1c');
  // Wetterfahne hinten.
  ctx.fillStyle = '#2f221a';
  ctx.beginPath();
  ctx.moveTo(cx + 22, 126);
  ctx.lineTo(cx + 46, 112);
  ctx.lineTo(cx + 38, 124);
  ctx.closePath();
  ctx.fill();
  // Warmes Moos.
  ellipse(ctx, cx - 24, h - 12, 15, 5, hexToRgba('#668a52', 0.8));
  ellipse(ctx, cx + 22, h - 10, 13, 4, hexToRgba('#567a47', 0.8));
  // Kleine Glanzkante.
  ctx.strokeStyle = hexToRgba(accent, 0.46);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 17, 130);
  ctx.lineTo(cx - 19, h - 20);
  ctx.stroke();
}

function drawLantern(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number, accent: string, moon: boolean): void {
  const cx = w / 2;
  const glowColor = moon ? '#9af2e0' : '#ffd377';
  const g = ctx.createRadialGradient(cx + 8, 38, 2, cx + 8, 38, 38);
  g.addColorStop(0, hexToRgba(glowColor, 0.38));
  g.addColorStop(1, hexToRgba(glowColor, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(cx + 8, 38, 38, 0, Math.PI * 2);
  ctx.fill();
  // Pfosten.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 10, h - 8);
  ctx.lineTo(cx - 8, 72);
  ctx.quadraticCurveTo(cx - 8, 28, cx + 22, 26);
  ctx.stroke();
  ctx.strokeStyle = woodGradient(ctx, cx - 18, 70, cx + 4, h);
  ctx.lineWidth = 9;
  ctx.stroke();
  // Halterung.
  ctx.strokeStyle = '#2a211a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + 18, 25);
  ctx.lineTo(cx + 24, 28);
  ctx.stroke();
  // Laternenkappe.
  ctx.fillStyle = '#3a3630';
  ctx.beginPath();
  ctx.moveTo(cx + 4, 40);
  ctx.lineTo(cx + 22, 16);
  ctx.lineTo(cx + 34, 28);
  ctx.lineTo(cx + 38, 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.stroke();
  // Glas.
  ctx.fillStyle = hexToRgba(glowColor, frame === 0 ? 0.92 : 0.76);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(cx + 7, 42);
  ctx.lineTo(cx + 35, 42);
  ctx.lineTo(cx + 31, 66);
  ctx.lineTo(cx + 11, 66);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Flamme.
  ctx.fillStyle = '#fff4c2';
  ctx.beginPath();
  ctx.moveTo(cx + 21, 45);
  ctx.quadraticCurveTo(cx + 28 + (frame === 0 ? 1 : -1), 54, cx + 21, 61);
  ctx.quadraticCurveTo(cx + 14, 54, cx + 21, 45);
  ctx.fill();
  // Gitter.
  ctx.strokeStyle = hexToRgba('#34251c', 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx + 21, 42);
  ctx.lineTo(cx + 21, 66);
  ctx.moveTo(cx + 8, 52);
  ctx.lineTo(cx + 34, 52);
  ctx.stroke();
  ctx.fillStyle = hexToRgba(accent, 0.55);
  ellipse(ctx, cx - 7, 48, 3, 7, hexToRgba(accent, 0.5));
  // Ranke.
  ctx.strokeStyle = '#3d6044';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 12, h - 10);
  ctx.quadraticCurveTo(cx - 26, h - 44, cx - 16, h - 74);
  ctx.stroke();
  ellipse(ctx, cx - 18, h - 52, 7, 4, '#507a52');
}

function drawCans(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  // Zaunlatte.
  ctx.fillStyle = woodGradient(ctx, 0, 40, w, h, '#5e3925', '#99603a');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, h - 10);
  ctx.lineTo(14, 46);
  ctx.lineTo(w - 12, 42);
  ctx.lineTo(w - 6, h - 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Drei Dosen.
  const colors: Array<[string, string, string]> = [
    ['#e05f46', '#f7c66b', '#7a2d22'],
    ['#4b9b9e', '#f3e4bb', '#1d5055'],
    ['#d79a39', '#f0d58a', '#7c5017'],
  ];
  for (let i = 0; i < 3; i++) {
    const cx = 25 + i * 30;
    const top = 20 + (i === 1 ? -4 : i === 2 ? 3 : 0);
    const [main, label, dark] = colors[i]!;
    ctx.fillStyle = linearGradient(ctx, cx - 11, top, cx + 11, top + 42, [
      [0, '#f0e6d0'],
      [0.18, main],
      [0.6, main],
      [0.82, '#f4ead4'],
      [1, dark],
    ]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(cx - 10, top, 20, 42, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hexToRgba(label, 0.95);
    ctx.fillRect(cx - 10, top + 13, 20, 14);
    ctx.strokeStyle = hexToRgba(dark, 0.7);
    ctx.lineWidth = 1.6;
    ctx.strokeRect(cx - 10, top + 13, 20, 14);
    ellipse(ctx, cx, top + 24, 4, 4, dark);
    // Deckel.
    ellipse(ctx, cx, top + 1, 9, 3, '#d9d4c2', INK, 1.8);
    // Delle.
    ellipse(ctx, cx + 3, top + 35, 3, 3.4, hexToRgba('#000000', 0.18));
  }
  // Glanzkante in Kartenfarbe.
  ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(13, 48);
  ctx.lineTo(10, h - 14);
  ctx.stroke();
}

function drawSign(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  // Schiefer Pfosten.
  ctx.fillStyle = woodGradient(ctx, 34, 54, 56, h, '#4e3423', '#82552f');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 8, 48);
  ctx.lineTo(w / 2 + 8, 50);
  ctx.lineTo(w / 2 + 13, h - 6);
  ctx.lineTo(w / 2 - 13, h - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Schiefes Schild.
  ctx.save();
  ctx.translate(w / 2, 44);
  ctx.rotate(-0.11);
  ctx.fillStyle = woodGradient(ctx, -52, -28, 52, 28, '#6d4429', '#b07645');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(-56, -22);
  ctx.lineTo(34, -28);
  ctx.lineTo(58, -2);
  ctx.lineTo(34, 26);
  ctx.lineTo(-52, 22);
  ctx.quadraticCurveTo(-60, 0, -56, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Pfeil / Feder-Emblem.
  ctx.strokeStyle = '#2e1d14';
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-34, 1);
  ctx.lineTo(28, 1);
  ctx.moveTo(12, -10);
  ctx.lineTo(30, 1);
  ctx.lineTo(12, 12);
  ctx.moveTo(-24, 10);
  ctx.quadraticCurveTo(-16, -12, -2, -8);
  ctx.stroke();
  ctx.fillStyle = hexToRgba(palette.accent, 0.64);
  ctx.beginPath();
  ctx.moveTo(-24, 10);
  ctx.quadraticCurveTo(-16, -12, -2, -8);
  ctx.quadraticCurveTo(-16, 5, -24, 12);
  ctx.fill();
  // Moos.
  ellipse(ctx, 20, 18, 12, 4.5, hexToRgba('#6f8f4d', 0.86));
  ellipse(ctx, -35, -20, 9, 4, hexToRgba('#759554', 0.82));
  // Nagel.
  ellipse(ctx, -3, 0, 3, 3, '#d8c38f', INK, 1.4);
  ctx.restore();
}

function drawBell(ctx: CanvasRenderingContext2D, w: number, _h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  // Balken.
  ctx.fillStyle = woodGradient(ctx, 0, 12, w, 30, '#4b2f1d', '#94603a');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(6, 7);
  ctx.lineTo(w - 6, 11);
  ctx.lineTo(w - 8, 29);
  ctx.lineTo(8, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Seil.
  ctx.strokeStyle = '#b89a5a';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2, 27);
  ctx.quadraticCurveTo(w / 2 - 2, 46, w / 2 + 4, 59);
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#4e3b20', 0.55);
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(w / 2 - 2, 32 + i * 5);
    ctx.lineTo(w / 2 + 3, 34 + i * 5);
    ctx.stroke();
  }
  // Bronzeglocke.
  const g = linearGradient(ctx, w / 2 - 24, 50, w / 2 + 26, 102, [
    [0, '#fff0a3'],
    [0.25, '#e6b242'],
    [0.6, '#b47a27'],
    [1, '#6a451b'],
  ]);
  ctx.fillStyle = g;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 10, 58);
  ctx.quadraticCurveTo(w / 2 - 22, 70, w / 2 - 25, 95);
  ctx.quadraticCurveTo(w / 2, 105, w / 2 + 25, 95);
  ctx.quadraticCurveTo(w / 2 + 22, 70, w / 2 + 10, 58);
  ctx.quadraticCurveTo(w / 2, 51, w / 2 - 10, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glockenzier.
  ctx.strokeStyle = '#7a4f18';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(w / 2 - 21, 88);
  ctx.quadraticCurveTo(w / 2, 95, w / 2 + 21, 88);
  ctx.stroke();
  ellipse(ctx, w / 2 - 11, 74, 4, 9, hexToRgba('#fff8cc', 0.45));
  // Klöppel.
  ctx.fillStyle = '#c89530';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(w / 2, 96);
  ctx.lineTo(w / 2 + 4, 107);
  ctx.lineTo(w / 2, 114);
  ctx.lineTo(w / 2 - 4, 107);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Schallwellen.
  ctx.strokeStyle = hexToRgba(palette.accent, 0.48);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(w / 2 + 30, 82, 9, -0.7, 0.7);
  ctx.arc(w / 2 + 30, 82, 16, -0.55, 0.55);
  ctx.stroke();
}

function drawScarecrow(ctx: CanvasRenderingContext2D, w: number, h: number, accent: string): void {
  const cx = w / 2;
  // Kreuzpfahl.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 15;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, 100);
  ctx.lineTo(cx, h - 12);
  ctx.moveTo(cx - 60, 128);
  ctx.lineTo(cx + 58, 116);
  ctx.stroke();
  ctx.strokeStyle = '#6d4529';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(cx, 100);
  ctx.lineTo(cx, h - 12);
  ctx.moveTo(cx - 58, 128);
  ctx.lineTo(cx + 56, 117);
  ctx.stroke();
  // Strohhandschuhe.
  for (const [hx, hy] of [
    [cx - 64, 128],
    [cx + 62, 116],
  ]) {
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = i % 2 === 0 ? '#e8c261' : '#cba33b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(hx!, hy!);
      ctx.lineTo(hx! + (hx! < cx ? -16 : 16), hy! + (i - 2) * 5 + (i % 2) * 4);
      ctx.stroke();
    }
  }
  // Jacke.
  ctx.fillStyle = linearGradient(ctx, cx - 48, 92, cx + 48, 166, [[0, '#4f6d70'], [0.5, '#38545a'], [1, '#263c41']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - 38, 96);
  ctx.quadraticCurveTo(cx - 58, 112, cx - 46, 142);
  ctx.lineTo(cx - 36, 162);
  ctx.quadraticCurveTo(cx - 18, 170, cx, 164);
  ctx.quadraticCurveTo(cx + 22, 172, cx + 40, 158);
  ctx.lineTo(cx + 48, 128);
  ctx.quadraticCurveTo(cx + 52, 104, cx + 36, 94);
  ctx.quadraticCurveTo(cx, 86, cx - 38, 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Flicken.
  ctx.fillStyle = '#d9b060';
  ctx.strokeStyle = hexToRgba('#5c4223', 0.8);
  ctx.lineWidth = 2;
  ctx.save();
  ctx.translate(cx - 19, 128);
  ctx.rotate(-0.14);
  ctx.fillRect(-10, -10, 20, 20);
  ctx.strokeRect(-10, -10, 20, 20);
  ctx.restore();
  ctx.strokeStyle = hexToRgba('#8c6a40', 0.7);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx - 31, 120);
  ctx.lineTo(cx - 23, 128);
  ctx.moveTo(cx - 23, 120);
  ctx.lineTo(cx - 31, 128);
  ctx.moveTo(cx - 8, 136);
  ctx.lineTo(cx + 2, 146);
  ctx.stroke();
  // Stroh am Saum.
  for (let i = 0; i < 8; i++) {
    ctx.strokeStyle = '#e3bc58';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx - 38 + i * 11, 160 + (i % 2) * 3);
    ctx.lineTo(cx - 43 + i * 11, 178 + (i % 3) * 2);
    ctx.stroke();
  }
  // Kürbiskopf.
  ctx.save();
  ctx.translate(cx, 80);
  ctx.rotate(0.06);
  ctx.fillStyle = radialGradient(ctx, -10, -12, 4, 36, [[0, '#ffb865'], [0.55, '#e98535'], [1, '#a8541f']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ellipse(ctx, 0, 0, 27, 27, radialGradient(ctx, -8, -10, 4, 36, [[0, '#ffc680'], [0.55, '#ec9140'], [1, '#b25d26']]), INK, 4.4);
  // Augen / Mund.
  ctx.fillStyle = '#31231a';
  ellipse(ctx, -10, -4, 5.2, 6, '#2a2119');
  ellipse(ctx, 10, -4, 5.2, 6, '#2a2119');
  ellipse(ctx, -11.4, -5.8, 1.7, 1.8, '#fff1c5');
  ellipse(ctx, 8.6, -5.8, 1.7, 1.8, '#fff1c5');
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-11, 9);
  ctx.quadraticCurveTo(0, 19, 12, 8);
  ctx.stroke();
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(-7 + i * 4.6, 11 + i * 1.1);
    ctx.lineTo(-7 + i * 4.6, 16 + i * 0.6);
    ctx.stroke();
  }
  // Strohhaar.
  for (let i = 0; i < 9; i++) {
    ctx.strokeStyle = i % 2 === 0 ? '#e5c05d' : '#c59c3e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-22 + i * 5, -23);
    ctx.lineTo(-27 + i * 6.4, -38 - (i % 2) * 4);
    ctx.stroke();
  }
  // Hut.
  ctx.fillStyle = linearGradient(ctx, -30, -38, 30, -18, [[0, '#8d6a3e'], [1, '#553a22']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(-36, -24);
  ctx.quadraticCurveTo(0, -36, 38, -24);
  ctx.quadraticCurveTo(22, -17, 22, -17);
  ctx.lineTo(31, -22);
  ctx.quadraticCurveTo(0, -32, -33, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, -29);
  ctx.quadraticCurveTo(-12, -46, 0, -48);
  ctx.quadraticCurveTo(14, -47, 18, -29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = '#e3b455';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-16, -31);
  ctx.quadraticCurveTo(0, -26, 18, -31);
  ctx.stroke();
  ctx.restore();
  // Kleiner Krähenvogel auf dem Hut.
  ctx.fillStyle = '#1f1e22';
  ellipse(ctx, cx + 22, 42, 10, 7, '#1f1e22');
  ellipse(ctx, cx + 30, 36, 5.5, 5.5, '#24232a');
  ctx.fillStyle = '#e2ad3d';
  ctx.beginPath();
  ctx.moveTo(cx + 25, 42);
  ctx.lineTo(cx + 31, 53);
  ctx.lineTo(cx + 32, 39);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#d9a531';
  ctx.beginPath();
  ctx.moveTo(cx + 35, 35);
  ctx.lineTo(cx + 43, 38);
  ctx.lineTo(cx + 35, 40);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = hexToRgba(accent, 0.5);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 48, 108);
  ctx.quadraticCurveTo(cx - 30, 94, cx - 8, 95);
  ctx.stroke();
}

function drawPumpkin(ctx: CanvasRenderingContext2D, w: number, h: number, frame?: number, mapId?: MapId): void {
  const moon = mapId === 'mondbruch';
  const cx = w / 2;
  const cy = h / 2 + 6;
  const hue = moon ? ['#b16fe6', '#7a43b4', '#4c2a83'] : ['#ffbe5e', '#ef7e2f', '#a64b1a'];
  ctx.save();
  ellipse(ctx, cx, cy, 42, 32, radialGradient(ctx, cx - 12, cy - 12, 8, 58, [[0, hue[0]!], [0.55, hue[1]!], [1, hue[2]!]]), INK, 4.4);
  // Rippen.
  ctx.strokeStyle = hexToRgba(hue[2]!, 0.75);
  ctx.lineWidth = 3;
  for (const off of [-25, -9, 10, 25]) {
    ctx.beginPath();
    ctx.moveTo(cx + off, cy - 25);
    ctx.quadraticCurveTo(cx + off * 1.5, cy, cx + off * 0.85, cy + 26);
    ctx.stroke();
  }
  // Stiel.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 27);
  ctx.quadraticCurveTo(cx + 8, cy - 39, cx + 18, cy - 35);
  ctx.stroke();
  ctx.strokeStyle = '#6f9048';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx + 2, cy - 27);
  ctx.quadraticCurveTo(cx + 8, cy - 39, cx + 18, cy - 35);
  ctx.stroke();
  // Gruselgesicht.
  ctx.fillStyle = moon ? '#d6fff4' : '#fff3a1';
  ctx.beginPath();
  ctx.moveTo(cx - 24, cy - 8);
  ctx.lineTo(cx - 10, cy - 18);
  ctx.lineTo(cx - 13, cy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx + 24, cy - 8);
  ctx.lineTo(cx + 10, cy - 18);
  ctx.lineTo(cx + 13, cy - 4);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(cx - 23, cy + 7);
  ctx.lineTo(cx - 11, cy + 5);
  ctx.lineTo(cx - 6, cy + 15);
  ctx.lineTo(cx + 2, cy + 6);
  ctx.lineTo(cx + 10, cy + 15);
  ctx.lineTo(cx + 15, cy + 5);
  ctx.lineTo(cx + 25, cy + 6);
  ctx.quadraticCurveTo(cx, cy + 22, cx - 23, cy + 7);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, cx - 9, cy - 19, 9, 4, hexToRgba('#ffffff', 0.18));
  ctx.restore();
  if (frame === 1) {
    star(ctx, cx + 46, cy - 34, 4, 7, 2, hexToRgba(moon ? '#b8fff0' : '#ffe2a0', 0.8), 0.3);
  }
}

function drawMushroom(ctx: CanvasRenderingContext2D, w: number, _h: number, mapId: MapId): void {
  const moon = mapId === 'mondbruch';
  const cliffs = mapId === 'sturmklippen';
  const capColors = moon
    ? ['#8ce9dc', '#4da7b8', '#256a85']
    : cliffs
      ? ['#efc16a', '#c78639', '#855221']
      : ['#eb7860', '#b6483e', '#712b2c'];
  const glowColor = moon ? '#a8fff0' : '#ffd37a';
  const cx = w / 2;
  // Sporenwolke.
  for (let i = 0; i < 5; i++) {
    const gx = cx - 30 + i * 15;
    const gy = 18 + (i % 2) * 13;
    ellipse(ctx, gx, gy, 6, 6, hexToRgba(glowColor, 0.17));
    ellipse(ctx, gx, gy, 2.2, 2.2, hexToRgba(glowColor, 0.72));
  }
  // Stiel.
  ctx.fillStyle = linearGradient(ctx, cx - 14, 48, cx + 18, 98, [[0, '#f8e7c3'], [0.55, '#d6c096'], [1, '#a58c62']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 12, 48);
  ctx.quadraticCurveTo(cx - 20, 78, cx - 17, 98);
  ctx.quadraticCurveTo(cx, 103, cx + 18, 98);
  ctx.quadraticCurveTo(cx + 18, 72, cx + 12, 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#6b573a', 0.4);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 5, 64);
  ctx.quadraticCurveTo(cx - 7, 82, cx - 3, 94);
  ctx.stroke();
  // Lamellen.
  ctx.fillStyle = hexToRgba('#e7d5aa', 0.9);
  ellipse(ctx, cx, 52, 30, 7, hexToRgba('#e7d5aa', 0.88), INK, 2.2);
  // Hut.
  ctx.fillStyle = radialGradient(ctx, cx - 14, 24, 4, 58, [[0, capColors[0]!], [0.55, capColors[1]!], [1, capColors[2]!]]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - 42, 46);
  ctx.quadraticCurveTo(cx - 46, 12, cx, 6);
  ctx.quadraticCurveTo(cx + 46, 12, cx + 42, 46);
  ctx.quadraticCurveTo(cx, 58, cx - 42, 46);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Flecken.
  const spots: Array<[number, number, number, number]> = [
    [-20, 26, 7, 5],
    [5, 18, 8, 5],
    [24, 30, 6, 4],
    [-4, 38, 4.5, 3],
    [-33, 38, 3.5, 2.6],
  ];
  for (const [dx, dy, rx, ry] of spots) ellipse(ctx, cx + dx, 34 + dy - 18, rx, ry, hexToRgba('#fff6da', 0.72));
  // Glühkante.
  ctx.strokeStyle = hexToRgba(glowColor, 0.72);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 8, 11);
  ctx.quadraticCurveTo(cx + 12, 10, cx + 28, 22);
  ctx.stroke();
  // Glühpilz am Fuß.
  ellipse(ctx, cx - 29, 94, 10, 6, hexToRgba(glowColor, 0.16));
  ellipse(ctx, cx - 29, 94, 6, 3.6, hexToRgba(glowColor, 0.86));
}

function drawWater(ctx: CanvasRenderingContext2D, w: number, h: number, frame: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const cx = w / 2;
  const cy = h / 2 + 4;
  const rippleShift = frame === 0 ? -8 : 8;
  const grad = radialGradient(ctx, cx - 18, cy - 8, 6, 92, [
    [0, hexToRgba('#c1f0e7', 0.38)],
    [0.5, hexToRgba(palette.water, 0.76)],
    [1, hexToRgba('#0a1e27', 0.85)],
  ]);
  ellipse(ctx, cx, cy, 88, 34, grad, hexToRgba(palette.haze, 0.34), 2.6);
  // Wellenlinien.
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = hexToRgba(i % 2 === 0 ? '#e5fff7' : palette.accent, 0.44 - i * 0.06);
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(cx + rippleShift * 0.3, cy + 3, 64 - i * 12, 22 - i * 4, 0, Math.PI * 0.14, Math.PI * 0.86);
    ctx.stroke();
  }
  ctx.strokeStyle = hexToRgba('#eafaf5', 0.5);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(cx + rippleShift, cy + 2, 22, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx + rippleShift, cy + 2, 34, 0.2, Math.PI * 1.4);
  ctx.stroke();
  // Seerosen.
  const pad = (px: number, py: number, r: number): void => {
    ctx.fillStyle = '#274f34';
    ctx.strokeStyle = '#122d22';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * 0.42, -0.2, 0.2, Math.PI * 2 - 0.35);
    ctx.lineTo(px, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };
  pad(28, 51, 16);
  pad(45, 61, 12);
  pad(w - 34, 44, 13);
  ellipse(ctx, 85, 54, 4, 3.5, '#f7d7e6');
  ellipse(ctx, 85, 54, 1.6, 1.6, '#f2a447');
  ellipse(ctx, 25, 49, 3.4, 3, '#ffe7f1');
}

function drawBucket(ctx: CanvasRenderingContext2D, w: number, h: number, accent: string): void {
  const cx = w / 2;
  // Seil.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.quadraticCurveTo(cx + 7, 22, cx - 3, 34);
  ctx.stroke();
  ctx.strokeStyle = '#c7a767';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(cx, 4);
  ctx.quadraticCurveTo(cx + 7, 22, cx - 3, 34);
  ctx.stroke();
  // Bügel.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(cx, 42, 19, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  ctx.strokeStyle = '#b9b4a6';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, 42, 19, Math.PI * 1.08, Math.PI * 1.92);
  ctx.stroke();
  // Eimer.
  ctx.fillStyle = metalGradient(ctx, cx - 24, 42, cx + 24, h - 8, '#ece6d5', '#5b5951');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(cx - 24, 44);
  ctx.lineTo(cx + 24, 44);
  ctx.lineTo(cx + 20, h - 10);
  ctx.lineTo(cx - 19, h - 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, cx, 44, 24, 6, metalGradient(ctx, cx - 22, 38, cx + 22, 48, '#f7f1de', '#8b8577'), INK, 2.4);
  ellipse(ctx, cx, 44, 18, 3.6, '#323a3c');
  ctx.strokeStyle = '#6f6b60';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 19, 56);
  ctx.lineTo(cx + 19, 56);
  ctx.stroke();
  // Wasser tropft.
  ellipse(ctx, cx + 17, 64, 3.2, 5.6, hexToRgba('#92e4e1', 0.86));
  ellipse(ctx, cx - 12, 76, 2.8, 4.6, hexToRgba('#92e4e1', 0.72));
  // Glanz.
  ctx.strokeStyle = hexToRgba('#fff6de', 0.72);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(cx - 16, 52);
  ctx.lineTo(cx - 13, h - 20);
  ctx.stroke();
  ctx.fillStyle = hexToRgba(accent, 0.55);
  ellipse(ctx, cx + 8, 68, 5, 12, hexToRgba(accent, 0.34));
}

function drawTreeHollow(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const cx = w / 2;
  ctx.fillStyle = linearGradient(ctx, 10, 10, w - 8, h - 6, [
    [0, '#7a5639'],
    [0.35, '#53392a'],
    [0.7, '#3d2a20'],
    [1, '#261b16'],
  ]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - 38, h - 6);
  ctx.quadraticCurveTo(cx - 48, 86, cx - 34, 28);
  ctx.quadraticCurveTo(cx - 22, 6, cx - 2, 8);
  ctx.quadraticCurveTo(cx + 30, 2, cx + 38, 34);
  ctx.quadraticCurveTo(cx + 50, 90, cx + 34, h - 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Rinde.
  ctx.strokeStyle = hexToRgba('#1d1410', 0.55);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    const x = cx - 28 + i * 11;
    ctx.beginPath();
    ctx.moveTo(x, 22 + (i % 2) * 6);
    ctx.quadraticCurveTo(x + 7, 72, x - 3, 136 + (i % 3) * 6);
    ctx.stroke();
  }
  // Baumhöhle.
  ellipse(ctx, cx, 92, 23, 32, radialGradient(ctx, cx - 3, 86, 3, 34, [[0, '#120d13'], [0.65, '#1b131b'], [1, '#2d1f27']]), INK, 3.6);
  // Glühende Augen.
  const eyeGlow = mapId === 'mondbruch' ? '#a8fff0' : '#ffd676';
  ellipse(ctx, cx - 8, 86, 5.4, 5.8, eyeGlow);
  ellipse(ctx, cx + 8, 86, 5.4, 5.8, eyeGlow);
  ellipse(ctx, cx - 8, 87, 2.4, 2.8, '#1b131b');
  ellipse(ctx, cx + 8, 87, 2.4, 2.8, '#1b131b');
  // Ohrenglühen aus dem Inneren.
  ctx.fillStyle = hexToRgba(eyeGlow, 0.16);
  ellipse(ctx, cx, 88, 20, 26, hexToRgba(eyeGlow, 0.14));
  // Moos und Herzkontur.
  ellipse(ctx, cx - 25, h - 28, 15, 9, hexToRgba('#5c814d', 0.86));
  ellipse(ctx, cx + 22, 16, 13, 5, hexToRgba('#5f834e', 0.8));
  ctx.strokeStyle = hexToRgba(palette.accent, 0.45);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 37, 40);
  ctx.quadraticCurveTo(cx - 43, 92, cx - 31, h - 16);
  ctx.stroke();
}

function drawReeds(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const ccx = w / 2;
  ctx.strokeStyle = palette.foreground;
  ctx.lineCap = 'round';
  const stalks = 22;
  for (let i = 0; i < stalks; i++) {
    const t = i / (stalks - 1);
    const x = ccx + (t - 0.5) * 118;
    const baseY = h - 8;
    const height = 82 + Math.abs(Math.sin(i * 2.37)) * 82;
    const bend = Math.sin(i * 1.7) * 26;
    ctx.strokeStyle = palette.foreground;
    ctx.lineWidth = 3.4 + (i % 3);
    ctx.beginPath();
    ctx.moveTo(x, baseY);
    ctx.quadraticCurveTo(x + bend * 0.3, baseY - height * 0.55, x + bend, baseY - height);
    ctx.stroke();
    // Schilfblätter.
    if (i % 2 === 0) {
      ctx.fillStyle = palette.foreground;
      ctx.beginPath();
      ctx.moveTo(x + bend * 0.55, baseY - height * 0.58);
      ctx.quadraticCurveTo(x + bend + 34, baseY - height * 0.9, x + bend + 46, baseY - height * 0.42);
      ctx.quadraticCurveTo(x + bend + 22, baseY - height * 0.52, x + bend * 0.55, baseY - height * 0.58);
      ctx.fill();
    }
    // Kolben.
    if (i % 3 !== 1) {
      ellipse(ctx, x + bend * 0.86, baseY - height * 0.86, 6.5, 18, palette.foreground);
      ellipse(ctx, x + bend * 0.86 - 1.8, baseY - height * 0.86 - 2, 2.2, 9, hexToRgba(palette.accent, 0.45));
    }
  }
  // Ein paar helle Grashalme davor.
  for (let i = 0; i < 9; i++) {
    const x = ccx - 54 + i * 13;
    ctx.strokeStyle = hexToRgba(palette.accent, 0.36);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, h - 10);
    ctx.quadraticCurveTo(x + 8, h - 48, x - 3 + (i % 3) * 5, h - 78);
    ctx.stroke();
  }
}

function drawWagon(ctx: CanvasRenderingContext2D, w: number, _h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  // Schiefes Gestell.
  ctx.save();
  ctx.translate(0, 10);
  ctx.rotate(-0.045);
  // Rad hinten.
  const wheel = (cx: number, cy: number, r: number): void => {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 11;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#8a5c36';
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#5b3a22';
    ctx.lineWidth = 4;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
      ctx.lineTo(cx + Math.cos(a) * (r - 5), cy + Math.sin(a) * (r - 5));
      ctx.stroke();
    }
    ellipse(ctx, cx, cy, 8, 8, '#d1a058', INK, 2.4);
  };
  wheel(46, 96, 24);
  wheel(w - 46, 92, 27);
  // Wagenkasten.
  ctx.fillStyle = woodGradient(ctx, 20, 40, w - 16, 112, '#5e3923', '#a46b3d');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(26, 46);
  ctx.lineTo(w - 28, 38);
  ctx.lineTo(w - 14, 88);
  ctx.lineTo(w - 32, 106);
  ctx.lineTo(40, 108);
  ctx.lineTo(18, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Planken.
  ctx.strokeStyle = hexToRgba('#3f2618', 0.5);
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(30 + i * 4, 52 + i * 13);
    ctx.lineTo(w - 28 - i * 3, 46 + i * 13);
    ctx.stroke();
  }
  // Halb verrottetes Rad.
  ctx.strokeStyle = '#3a2418';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(w - 68, 102);
  ctx.lineTo(w - 30, 100);
  ctx.stroke();
  // Kiste und Kürbis im Wagen.
  ctx.fillStyle = woodGradient(ctx, 42, 40, 78, 70, '#8d5d35', '#c99358');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(42, 46);
  ctx.lineTo(78, 43);
  ctx.lineTo(74, 73);
  ctx.lineTo(40, 77);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#3a2418', 0.75);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(42, 46);
  ctx.lineTo(74, 73);
  ctx.moveTo(78, 43);
  ctx.lineTo(40, 77);
  ctx.stroke();
  ellipse(ctx, w - 76, 56, 17, 13, mapId === 'mondbruch' ? '#7a4bb7' : '#d97837', INK, 3);
  ellipse(ctx, w - 76, 57, 6, 4.6, hexToRgba('#ffe6a0', 0.55));
  // Ranken.
  ctx.strokeStyle = '#4f7647';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(30, 84);
  ctx.quadraticCurveTo(16, 70, 22, 52);
  ctx.quadraticCurveTo(34, 66, 28, 82);
  ctx.stroke();
  // Karten-Akzentkante.
  ctx.strokeStyle = hexToRgba(palette.accent, 0.46);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(30, 46);
  ctx.lineTo(w - 28, 39);
  ctx.stroke();
  ctx.restore();
}

function drawWeathervane(ctx: CanvasRenderingContext2D, w: number, h: number, accent: string): void {
  const cx = w / 2;
  // Mast.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, h - 8);
  ctx.lineTo(cx, 54);
  ctx.stroke();
  ctx.strokeStyle = '#b8a76e';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(cx, h - 8);
  ctx.lineTo(cx, 54);
  ctx.stroke();
  // Kugel.
  ellipse(ctx, cx, 58, 7, 7, '#e0be61', INK, 2.8);
  // Pfeil.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 44, 34);
  ctx.lineTo(cx + 38, 30);
  ctx.stroke();
  ctx.strokeStyle = '#f0c963';
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(cx - 44, 34);
  ctx.lineTo(cx + 38, 30);
  ctx.stroke();
  ctx.fillStyle = '#f0c963';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(cx + 42, 30);
  ctx.lineTo(cx + 24, 20);
  ctx.lineTo(cx + 26, 29);
  ctx.lineTo(cx + 22, 40);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Wetterhahn.
  ctx.fillStyle = linearGradient(ctx, cx - 20, 2, cx + 14, 30, [[0, '#f5d074'], [0.6, '#c98e35'], [1, '#7b4e1b']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.moveTo(cx - 21, 18);
  ctx.quadraticCurveTo(cx - 30, 2, cx - 18, 4);
  ctx.quadraticCurveTo(cx - 12, -5, cx - 4, 2);
  ctx.quadraticCurveTo(cx, 0, cx + 8, 5);
  ctx.lineTo(cx + 17, 2);
  ctx.lineTo(cx + 12, 12);
  ctx.quadraticCurveTo(cx + 22, 16, cx + 12, 23);
  ctx.quadraticCurveTo(cx + 4, 30, cx - 12, 30);
  ctx.lineTo(cx - 28, 26);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, cx - 3, 11, 3, 3, '#fff3c0');
  ellipse(ctx, cx - 3, 11, 1.3, 1.3, '#22150d');
  ctx.fillStyle = '#e68a2e';
  ctx.beginPath();
  ctx.moveTo(cx - 18, 8);
  ctx.lineTo(cx - 27, 12);
  ctx.lineTo(cx - 18, 14);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#c4582e';
  ctx.beginPath();
  ctx.moveTo(cx - 22, 13);
  ctx.lineTo(cx - 28, 22);
  ctx.lineTo(cx - 19, 18);
  ctx.closePath();
  ctx.fill();
  // Windlinien.
  ctx.strokeStyle = hexToRgba(accent, 0.5);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + 48, 62);
  ctx.quadraticCurveTo(cx + 64, 58, cx + 54, 44);
  ctx.moveTo(cx - 48, 78);
  ctx.quadraticCurveTo(cx - 64, 72, cx - 56, 62);
  ctx.stroke();
}

function drawBottle(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const cx = w / 2;
  const green = mapId === 'mondbruch' ? '#6fcfe0' : '#7dbb83';
  const dark = mapId === 'mondbruch' ? '#1d5d8a' : '#2a6340';
  const grads = linearGradient(ctx, cx - 15, 8, cx + 17, h - 8, [
    [0, hexToRgba('#e8ffe8', 0.92)],
    [0.25, green],
    [0.7, dark],
    [1, '#123a2d'],
  ]);
  // Korken.
  ctx.fillStyle = '#cfa66b';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.roundRect(cx - 8, 5, 16, 16, 3);
  ctx.fill();
  ctx.stroke();
  // Flaschenhals und Körper.
  ctx.fillStyle = grads;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(cx - 8, 20);
  ctx.quadraticCurveTo(cx - 8, 38, cx - 21, 46);
  ctx.quadraticCurveTo(cx - 29, 58, cx - 27, 80);
  ctx.quadraticCurveTo(cx - 22, h - 7, cx, h - 6);
  ctx.quadraticCurveTo(cx + 22, h - 7, cx + 27, 80);
  ctx.quadraticCurveTo(cx + 29, 58, cx + 21, 46);
  ctx.quadraticCurveTo(cx + 8, 38, cx + 8, 20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Botschaft.
  ctx.fillStyle = '#f6e6b9';
  ctx.strokeStyle = hexToRgba('#6c4e27', 0.7);
  ctx.lineWidth = 1.6;
  ctx.save();
  ctx.translate(cx, 74);
  ctx.rotate(-0.12);
  ctx.beginPath();
  ctx.roundRect(-13, -15, 26, 30, 3);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-8, -7);
  ctx.lineTo(8, -7);
  ctx.moveTo(-8, 0);
  ctx.lineTo(6, 0);
  ctx.moveTo(-8, 7);
  ctx.lineTo(9, 7);
  ctx.stroke();
  ctx.restore();
  // Glanz.
  ctx.strokeStyle = hexToRgba('#eaffef', 0.64);
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 18, 56);
  ctx.lineTo(cx - 17, 82);
  ctx.stroke();
  ellipse(ctx, cx - 8, 40, 2.6, 6, hexToRgba('#ffffff', 0.4));
}

function drawFirefly(ctx: CanvasRenderingContext2D, _w: number, _h: number, frame: number, mapId: MapId): void {
  const colors = mapId === 'mondbruch' ? ['#c6fff0', '#b7a5ff', '#9bf6da'] : ['#fff0a6', '#d5ff8f', '#ffe066'];
  const centers: Array<[number, number, number]> = [
    [28, 34, 8.5],
    [56, 24, 6.5],
    [52, 58, 7],
    [22, 62, 5],
    [68, 46, 4.4],
  ];
  for (let i = 0; i < centers.length; i++) {
    const [x, y, r] = centers[i]!;
    const dx = frame === 0 ? 0 : (i % 2 === 0 ? 3 : -3);
    const dy = frame === 0 ? 0 : (i % 3 === 0 ? -2 : 2);
    const c = colors[i % colors.length]!;
    const rg = ctx.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r * 2.6);
    rg.addColorStop(0, hexToRgba(c, 0.62));
    rg.addColorStop(0.45, hexToRgba(c, 0.2));
    rg.addColorStop(1, hexToRgba(c, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x + dx, y + dy, r * 2.6, 0, Math.PI * 2);
    ctx.fill();
    ellipse(ctx, x + dx, y + dy, r, r, c);
    ellipse(ctx, x + dx - 1.8, y + dy - 1.8, r * 0.4, r * 0.4, '#ffffff');
    // Flügel.
    ctx.fillStyle = hexToRgba('#e9fff6', 0.5);
    ctx.beginPath();
    ctx.ellipse(x + dx - 4, y + dy - r * 0.7, 3.6, 1.8, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + dx + 4, y + dy - r * 0.7, 3.6, 1.8, 0.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGhostlight(ctx: CanvasRenderingContext2D, w: number, _h: number, frame: number, mapId: MapId): void {
  const cx = w / 2 + (frame === 0 ? -2 : 2);
  const cy = 46;
  const core = mapId === 'mondbruch' ? '#bafff0' : '#8ff7ea';
  const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 40);
  halo.addColorStop(0, hexToRgba(core, 0.5));
  halo.addColorStop(0.5, hexToRgba(core, 0.22));
  halo.addColorStop(1, hexToRgba(core, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, 40, 0, Math.PI * 2);
  ctx.fill();
  // Flammer Körper.
  ctx.fillStyle = linearGradient(ctx, cx, 10, cx, 86, [
    [0, hexToRgba('#e3fff9', 0.95)],
    [0.35, hexToRgba(core, 0.92)],
    [0.7, hexToRgba('#4aa5c4', 0.75)],
    [1, hexToRgba('#245b8f', 0)],
  ]);
  ctx.beginPath();
  ctx.moveTo(cx, 10);
  ctx.quadraticCurveTo(cx + 24, 34, cx + 15, 56);
  ctx.quadraticCurveTo(cx + 8, 76, cx - 2, 92);
  ctx.quadraticCurveTo(cx - 20, 74, cx - 16, 52);
  ctx.quadraticCurveTo(cx - 24, 32, cx, 10);
  ctx.closePath();
  ctx.fill();
  // Schweif.
  ctx.strokeStyle = hexToRgba(core, 0.62);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 2, 84);
  ctx.quadraticCurveTo(cx - 22, 94, cx - 8, 98);
  ctx.quadraticCurveTo(cx + 6, 99, cx + 14, 90);
  ctx.stroke();
  // Augen.
  ellipse(ctx, cx - 6, 46, 4.6, 6, '#173b43');
  ellipse(ctx, cx + 6, 46, 4.6, 6, '#173b43');
  ellipse(ctx, cx - 6.6, 43.5, 1.5, 1.7, '#eafff8');
  ellipse(ctx, cx + 5.4, 43.5, 1.5, 1.7, '#eafff8');
  // Kleine Irrlicht-Punkte.
  ellipse(ctx, cx + 22, 22, 2.3, 2.3, hexToRgba(core, 0.85));
  ellipse(ctx, cx - 26, 64, 1.8, 1.8, hexToRgba(core, 0.75));
}

function drawRope(ctx: CanvasRenderingContext2D, w: number, _h: number): void {
  const cx = w / 2;
  // Holzpflock.
  ctx.fillStyle = woodGradient(ctx, cx - 24, 2, cx + 24, 22, '#5b3922', '#a36b3e');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - 24, 2, 48, 16, 4);
  ctx.fill();
  ctx.stroke();
  // Seilschlinge.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 12;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 3, 16);
  ctx.quadraticCurveTo(cx - 20, 46, cx - 4, 72);
  ctx.quadraticCurveTo(cx + 18, 93, cx + 31, 58);
  ctx.quadraticCurveTo(cx + 30, 34, cx + 3, 17);
  ctx.stroke();
  ctx.strokeStyle = '#cba960';
  ctx.lineWidth = 7.4;
  ctx.beginPath();
  ctx.moveTo(cx - 3, 16);
  ctx.quadraticCurveTo(cx - 20, 46, cx - 4, 72);
  ctx.quadraticCurveTo(cx + 18, 93, cx + 31, 58);
  ctx.quadraticCurveTo(cx + 30, 34, cx + 3, 17);
  ctx.stroke();
  // Seilfasern.
  ctx.strokeStyle = hexToRgba('#6b4921', 0.7);
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 7; i++) {
    const t = i / 7;
    ctx.beginPath();
    ctx.moveTo(cx - 12 + t * 10, 26 + t * 18);
    ctx.lineTo(cx - 4 + t * 12, 31 + t * 18);
    ctx.stroke();
  }
  // Knoten.
  ellipse(ctx, cx - 7, 28, 10, 8, '#b08c4b', INK, 3);
  ctx.save();
  ctx.translate(cx - 9, 28);
  ctx.rotate(-0.5);
  ctx.strokeStyle = hexToRgba('#4a3218', 0.65);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(-5, -2);
  ctx.lineTo(5, 1);
  ctx.moveTo(-5, 2);
  ctx.lineTo(5, 5);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = '#e2c277';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx + 28, 58);
  ctx.lineTo(cx + 32, 78);
  ctx.lineTo(cx + 26, 86);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

function drawLighthouse(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  const cx = w / 2;
  const beam = mapId === 'mondbruch' ? '#a6fff2' : '#ffe29a';
  // Leuchtfeuer.
  const halo = ctx.createRadialGradient(cx, 62, 4, cx, 62, 62);
  halo.addColorStop(0, hexToRgba(beam, 0.52));
  halo.addColorStop(1, hexToRgba(beam, 0));
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, 62, 62, 0, Math.PI * 2);
  ctx.fill();
  // Turm.
  ctx.fillStyle = linearGradient(ctx, cx - 38, 94, cx + 40, h - 6, [
    [0, '#f4ead4'],
    [0.45, '#d8cbb4'],
    [1, '#8e8373'],
  ]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(cx - 24, 96);
  ctx.lineTo(cx - 40, h - 8);
  ctx.lineTo(cx + 40, h - 8);
  ctx.lineTo(cx + 24, 96);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Rote Bänder.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx - 25, 114);
  ctx.lineTo(cx + 25, 114);
  ctx.lineTo(cx + 30, 144);
  ctx.lineTo(cx - 30, 144);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = '#b54b3e';
  ctx.fillRect(cx - 44, 110, 88, 38);
  ctx.fillRect(cx - 44, 182, 88, 36);
  ctx.restore();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(cx - 25, 113);
  ctx.lineTo(cx + 25, 113);
  ctx.moveTo(cx - 29, 147);
  ctx.lineTo(cx + 29, 147);
  ctx.moveTo(cx - 33, 180);
  ctx.lineTo(cx + 33, 180);
  ctx.moveTo(cx - 38, 217);
  ctx.lineTo(cx + 38, 217);
  ctx.stroke();
  // Tür und Fenster.
  ctx.fillStyle = '#2c2020';
  ctx.beginPath();
  ctx.moveTo(cx - 10, h - 8);
  ctx.lineTo(cx - 10, h - 38);
  ctx.quadraticCurveTo(cx, h - 52, cx + 10, h - 38);
  ctx.lineTo(cx + 10, h - 8);
  ctx.closePath();
  ctx.fill();
  ellipse(ctx, cx + 19, 194, 5.4, 8, '#2b3945', INK, 2.2);
  ellipse(ctx, cx - 19, 160, 5, 7.4, '#2b3945', INK, 2.2);
  // Galerie.
  ctx.fillStyle = '#403b36';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.beginPath();
  ctx.roundRect(cx - 28, 92, 56, 12, 4);
  ctx.fill();
  ctx.stroke();
  // Laternenraum.
  ctx.fillStyle = hexToRgba(beam, 0.9);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.roundRect(cx - 19, 58, 38, 34, 5);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#4b3824', 0.8);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(cx, 58);
  ctx.lineTo(cx, 92);
  ctx.moveTo(cx - 19, 75);
  ctx.lineTo(cx + 19, 75);
  ctx.stroke();
  // Kuppeldach.
  ctx.fillStyle = '#44515c';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(cx - 24, 58);
  ctx.quadraticCurveTo(cx, 24, cx + 24, 58);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, cx, 28, 4.4, 5, '#d5b15c', INK, 2.2);
  // Lichtstrahl.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(cx, 72);
  ctx.lineTo(cx - 130, 22);
  ctx.lineTo(cx - 130, 92);
  ctx.lineTo(cx, 78);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Steinbasis.
  ellipse(ctx, cx - 30, h - 10, 24, 7, '#5f5d56');
  ellipse(ctx, cx + 32, h - 9, 22, 6.5, '#5f5d56');
  ctx.strokeStyle = hexToRgba(palette.accent, 0.5);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(cx - 22, 98);
  ctx.lineTo(cx - 36, h - 16);
  ctx.stroke();
}

function drawNet(ctx: CanvasRenderingContext2D, w: number, h: number, mapId: MapId): void {
  const palette = MAP_PALETTES[mapId];
  // Pfahl.
  ctx.fillStyle = woodGradient(ctx, 10, 18, 30, h - 4, '#4c3220', '#8f6139');
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(16, 16);
  ctx.lineTo(35, 14);
  ctx.lineTo(39, h - 4);
  ctx.lineTo(20, h - 4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Netz.
  ctx.strokeStyle = hexToRgba('#b8d6cc', 0.72);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(38, 22);
  ctx.quadraticCurveTo(88, 18, w - 16, 42);
  ctx.quadraticCurveTo(w - 10, 92, w - 22, 132);
  ctx.quadraticCurveTo(90, 150, 44, 128);
  ctx.quadraticCurveTo(36, 80, 38, 22);
  ctx.closePath();
  ctx.fillStyle = hexToRgba('#8fb9b4', 0.16);
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#cce7df', 0.62);
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(44 + i * 18, 28 + i * 2);
    ctx.quadraticCurveTo(50 + i * 18, 76, 30 + i * 18, 132 - i * 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(42, 46 + i * 16);
    ctx.quadraticCurveTo(94, 30 + i * 18, w - 24, 46 + i * 17);
    ctx.stroke();
  }
  // Schwimmer.
  for (const [fx, fy, col] of [
    [52, 30, '#ee7c52'],
    [104, 27, '#f1d79c'],
    [126, 68, '#ee7c52'],
  ] as Array<[number, number, string]>) {
    ellipse(ctx, fx, fy, 10, 6, col, INK, 2.8);
    ctx.strokeStyle = hexToRgba('#5b2b1c', 0.42);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(fx - 5, fy);
    ctx.lineTo(fx + 5, fy);
    ctx.stroke();
  }
  // Netzglanz.
  ctx.strokeStyle = hexToRgba(palette.accent, 0.5);
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(42, 24);
  ctx.quadraticCurveTo(92, 20, w - 18, 44);
  ctx.stroke();
}

function drawBalloon(ctx: CanvasRenderingContext2D, w: number, _h: number, frame: number): void {
  const cx = w / 2 + (frame === 0 ? -2 : 2);
  const colors = ['#f07667', '#ffd066'];
  // Schnur.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, 106);
  ctx.quadraticCurveTo(cx + 12, 122, cx - 5, 138);
  ctx.stroke();
  ctx.strokeStyle = '#f1e1b5';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(cx, 106);
  ctx.quadraticCurveTo(cx + 12, 122, cx - 5, 138);
  ctx.stroke();
  // Ballon.
  ctx.fillStyle = radialGradient(ctx, cx - 10, 34, 4, 58, [[0, '#ffd8b8'], [0.35, colors[0]!], [0.85, '#b8393a'], [1, '#7c222d']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.bezierCurveTo(cx + 34, 12, cx + 38, 54, cx + 24, 76);
  ctx.quadraticCurveTo(cx + 15, 94, cx, 104);
  ctx.quadraticCurveTo(cx - 15, 94, cx - 24, 76);
  ctx.bezierCurveTo(cx - 38, 54, cx - 34, 12, cx, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Streifen.
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cx, 12);
  ctx.bezierCurveTo(cx + 34, 12, cx + 38, 54, cx + 24, 76);
  ctx.quadraticCurveTo(cx + 15, 94, cx, 104);
  ctx.quadraticCurveTo(cx - 15, 94, cx - 24, 76);
  ctx.bezierCurveTo(cx - 38, 54, cx - 34, 12, cx, 12);
  ctx.closePath();
  ctx.clip();
  ctx.fillStyle = hexToRgba(colors[1]!, 0.9);
  ctx.beginPath();
  ctx.moveTo(cx - 12, 8);
  ctx.quadraticCurveTo(cx + 4, 56, cx - 8, 106);
  ctx.lineTo(cx + 10, 106);
  ctx.quadraticCurveTo(cx + 24, 56, cx + 9, 8);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // Knoten.
  ctx.fillStyle = colors[1]!;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx - 7, 103);
  ctx.lineTo(cx, 112);
  ctx.lineTo(cx + 7, 103);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glanz.
  ellipse(ctx, cx - 13, 34, 6, 12, hexToRgba('#ffffff', 0.36));
  ellipse(ctx, cx - 21, 53, 3, 5, hexToRgba('#ffffff', 0.3));
  ctx.fillStyle = '#f3f2e5';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx - 34, 20, 7, 0.2, Math.PI * 1.4);
  ctx.stroke();
}

export function paintEnvObject(
  ctx: CanvasRenderingContext2D,
  mapId: MapId,
  kind: EnvObjectKind,
  width: number,
  height: number,
  frame = 0,
): void {
  ctx.clearRect(0, 0, width, height);
  const palette = MAP_PALETTES[mapId];
  ctx.save();
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'windmill':
      drawWindmill(ctx, width, height, frame, palette.accent);
      break;
    case 'lantern':
      drawLantern(ctx, width, height, frame, palette.accent, mapId === 'mondbruch');
      break;
    case 'cans':
      drawCans(ctx, width, height, mapId);
      break;
    case 'sign':
      drawSign(ctx, width, height, mapId);
      break;
    case 'bell':
      drawBell(ctx, width, height, mapId);
      break;
    case 'scarecrow':
      drawScarecrow(ctx, width, height, palette.accent);
      break;
    case 'pumpkin':
      drawPumpkin(ctx, width, height, frame, mapId);
      break;
    case 'mushroom':
      drawMushroom(ctx, width, height, mapId);
      break;
    case 'water':
      drawWater(ctx, width, height, frame, mapId);
      break;
    case 'bucket':
      drawBucket(ctx, width, height, palette.accent);
      break;
    case 'treehollow':
      drawTreeHollow(ctx, width, height, mapId);
      break;
    case 'reeds':
      drawReeds(ctx, width, height, mapId);
      break;
    case 'wagon':
      drawWagon(ctx, width, height, mapId);
      break;
    case 'weathervane':
      drawWeathervane(ctx, width, height, palette.accent);
      break;
    case 'bottle':
      drawBottle(ctx, width, height, mapId);
      break;
    case 'firefly':
      drawFirefly(ctx, width, height, frame, mapId);
      break;
    case 'ghostlight':
      drawGhostlight(ctx, width, height, frame, mapId);
      break;
    case 'rope':
      drawRope(ctx, width, height);
      break;
    case 'lighthouse':
      drawLighthouse(ctx, width, height, mapId);
      break;
    case 'net':
      drawNet(ctx, width, height, mapId);
      break;
    case 'balloon':
      drawBalloon(ctx, width, height, frame);
      break;
    default:
      break;
  }
  ctx.restore();
}

export function objectGlowColor(mapId: MapId, kind: EnvObjectKind): string {
  if (kind === 'ghostlight' || kind === 'firefly') return mapId === 'mondbruch' ? '#a8fff0' : '#ffe27a';
  if (kind === 'lantern') return mapId === 'mondbruch' ? '#9af2e0' : '#ffd377';
  if (kind === 'mushroom') return mapId === 'mondbruch' ? '#a8fff0' : '#ffd37a';
  if (kind === 'water') return MAP_PALETTES[mapId].accent;
  return MAP_PALETTES[mapId].accent;
}
