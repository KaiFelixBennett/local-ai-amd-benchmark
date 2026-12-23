/**
 * Prozedurale Grafikerzeugung (Canvas 2D). Alle Sprites des Spiels werden zur
 * Laufzeit gezeichnet: Vögel mit Flügelanimation, Rüstungsoverlays, Partikel,
 * Umgebung, Waffen-Skins und Fadenkreuze.
 */
import Phaser from 'phaser';
import { TARGETS, type TargetDef } from '../core/config';
import type { TargetId } from '../core/types';

type Ctx = CanvasRenderingContext2D;

const FRAME_SIZE = 192;

export function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D nicht verfügbar');
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  return { canvas, ctx };
}

export function rr(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amount));
  const g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amount));
  const b = Math.max(0, Math.min(255, (n & 255) + amount));
  return `rgb(${r},${g},${b})`;
}

function rgba(hex: string, a: number): string {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

// ------------------------------------------------------------------ Vögel

function drawTail(ctx: Ctx, type: TargetDef['look']['tail'], c: TargetDef['colors']): void {
  ctx.fillStyle = c.wing;
  ctx.strokeStyle = c.bodyDark;
  ctx.lineWidth = 4;
  switch (type) {
    case 'fan':
      for (const a of [-0.45, 0, 0.4]) {
        ctx.save();
        ctx.translate(-46, 2);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -8);
        ctx.quadraticCurveTo(-30, -12, -46, -2);
        ctx.quadraticCurveTo(-30, 10, 0, 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'forked':
      for (const a of [-0.35, 0.3]) {
        ctx.save();
        ctx.translate(-48, 0);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.moveTo(0, -6);
        ctx.quadraticCurveTo(-40, -10, -62, -6);
        ctx.quadraticCurveTo(-40, 2, 0, 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    case 'long':
      ctx.beginPath();
      ctx.moveTo(-44, -10);
      ctx.quadraticCurveTo(-80, -14, -100, -4);
      ctx.quadraticCurveTo(-78, 10, -44, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'stub':
      ctx.beginPath();
      ctx.moveTo(-46, -6);
      ctx.lineTo(-66, -10);
      ctx.lineTo(-64, 6);
      ctx.lineTo(-46, 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }
}

function drawWing(
  ctx: Ctx,
  color: string,
  outline: string,
  angle: number,
  sx: number,
  sy: number,
  len: number,
): void {
  ctx.save();
  ctx.translate(sx, sy);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(0, -6);
  ctx.quadraticCurveTo(-len * 0.5, -len * 0.35, -len, -2);
  // Federspitzen
  ctx.quadraticCurveTo(-len * 0.8, 10, -len * 0.62, 8);
  ctx.quadraticCurveTo(-len * 0.55, 18, -len * 0.4, 14);
  ctx.quadraticCurveTo(-len * 0.3, 22, -len * 0.15, 16);
  ctx.quadraticCurveTo(-len * 0.05, 18, 0, 10);
  ctx.closePath();
  const g = ctx.createLinearGradient(0, -20, -len, 20);
  g.addColorStop(0, color);
  g.addColorStop(1, shade(color, -25));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
}

function drawBeak(ctx: Ctx, type: TargetDef['look']['beak'], c: TargetDef['colors']): void {
  ctx.fillStyle = c.beak;
  ctx.strokeStyle = c.bodyDark;
  ctx.lineWidth = 4;
  const x = 52;
  const y = -12;
  switch (type) {
    case 'short':
      ctx.beginPath();
      ctx.moveTo(x, y - 8);
      ctx.lineTo(x + 30, y - 2);
      ctx.lineTo(x + 28, y + 6);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'long':
      ctx.beginPath();
      ctx.moveTo(x, y - 7);
      ctx.lineTo(x + 56, y + 2);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(x, y + 1);
      ctx.lineTo(x + 50, y + 2);
      ctx.stroke();
      break;
    case 'hooked':
      ctx.beginPath();
      ctx.moveTo(x, y - 9);
      ctx.quadraticCurveTo(x + 34, y - 12, x + 36, y + 4);
      ctx.quadraticCurveTo(x + 30, y + 16, x + 22, y + 8);
      ctx.lineTo(x, y + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'wide':
      ctx.beginPath();
      ctx.moveTo(x - 2, y - 10);
      ctx.quadraticCurveTo(x + 40, y - 14, x + 42, y + 2);
      ctx.quadraticCurveTo(x + 30, y + 14, x - 2, y + 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
  }
}

function drawCrest(
  ctx: Ctx,
  type: TargetDef['look']['crest'],
  c: TargetDef['colors'],
  frame: number,
): void {
  ctx.strokeStyle = c.bodyDark;
  ctx.lineWidth = 4;
  const flutter = frame === 2 ? 4 : 0;
  switch (type) {
    case 'tuft': {
      ctx.fillStyle = c.extra;
      const tufts: [number, number][] = [
        [-6, -0.3],
        [2, 0.05],
        [10, 0.35],
      ];
      for (const [dx, a] of tufts) {
        ctx.save();
        ctx.translate(14 + dx, -46);
        ctx.rotate(a + flutter * 0.03);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(-4, -18, 4, -26);
        ctx.quadraticCurveTo(8, -12, 8, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      break;
    }
    case 'horn':
      ctx.fillStyle = c.extra;
      ctx.beginPath();
      ctx.moveTo(10, -44);
      ctx.quadraticCurveTo(14, -76, 34, -70);
      ctx.quadraticCurveTo(24, -60, 26, -44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'crown':
      ctx.fillStyle = '#ffd93b';
      ctx.beginPath();
      ctx.moveTo(0, -42);
      ctx.lineTo(4, -60);
      ctx.lineTo(12, -48);
      ctx.lineTo(20, -64);
      ctx.lineTo(28, -48);
      ctx.lineTo(36, -60);
      ctx.lineTo(40, -42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'antenna':
      ctx.strokeStyle = c.extra;
      ctx.lineWidth = 3;
      for (const dx of [-4, 10]) {
        ctx.beginPath();
        ctx.moveTo(18 + dx, -44);
        ctx.quadraticCurveTo(22 + dx, -70 - flutter, 30 + dx, -78);
        ctx.stroke();
        ctx.fillStyle = c.extra;
        ctx.beginPath();
        ctx.arc(30 + dx, -78, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    case 'none':
      break;
  }
}

function drawGear(
  ctx: Ctx,
  gear: TargetDef['look']['gear'],
  c: TargetDef['colors'],
  frame: number,
): void {
  switch (gear) {
    case 'pot':
      drawPot(ctx, 0, -60, 1);
      break;
    case 'goggles':
      {
        ctx.strokeStyle = '#3b2a1a';
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.moveTo(-10, -34);
        ctx.lineTo(46, -30);
        ctx.stroke();
        const lenses: [number, number][] = [
          [30, -28],
          [6, -30],
        ];
        for (const [gx, gy] of lenses) {
          ctx.fillStyle = 'rgba(255,200,90,0.85)';
          ctx.beginPath();
          ctx.arc(gx, gy, 13, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#5a4128';
          ctx.lineWidth = 4;
          ctx.stroke();
          ctx.fillStyle = 'rgba(255,255,255,0.5)';
          ctx.beginPath();
          ctx.arc(gx - 4, gy - 4, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    case 'bell':
      ctx.fillStyle = '#f2b135';
      ctx.strokeStyle = '#7a5508';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-2, -2);
      ctx.quadraticCurveTo(-10, 16, -12, 22);
      ctx.lineTo(12, 22);
      ctx.quadraticCurveTo(10, 16, 2, -2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 24, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'lantern':
      ctx.strokeStyle = '#8a7b5a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-10, 30);
      ctx.lineTo(-10, 52);
      ctx.stroke();
      ctx.fillStyle = '#2a1c42';
      rr(ctx, -22, 52, 24, 30, 5);
      ctx.fill();
      ctx.strokeStyle = '#9df5ff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = `rgba(157,245,255,${0.6 + 0.3 * Math.sin(frame * 1.5)})`;
      ctx.beginPath();
      ctx.arc(-10, 67, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'scarf':
      {
        ctx.fillStyle = c.extra;
        ctx.strokeStyle = shade(c.extra, -50);
        ctx.lineWidth = 3;
        rr(ctx, -6, -14, 30, 14, 6);
        ctx.fill();
        ctx.stroke();
        const flap = frame === 2 ? 10 : 4;
        ctx.beginPath();
        ctx.moveTo(-4, -6);
        ctx.quadraticCurveTo(-26, 2 + flap, -34, 14 + flap);
        ctx.lineTo(-24, 18 + flap);
        ctx.quadraticCurveTo(-14, 8, -2, 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      break;
    case 'none':
      break;
  }
}

function drawPot(ctx: Ctx, x: number, y: number, s: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.fillStyle = '#8e9499';
  ctx.strokeStyle = '#3b3c40';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-28, 0);
  ctx.lineTo(-24, -32);
  ctx.lineTo(24, -32);
  ctx.lineTo(28, 0);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#6f757a';
  rr(ctx, -32, -38, 64, 10, 4);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#c9cbd1';
  ctx.beginPath();
  ctx.arc(0, -42, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#3b3c40';
  const rivets: [number, number][] = [
    [-16, -10],
    [0, -10],
    [16, -10],
  ];
  for (const [rx, ry] of rivets) {
    ctx.beginPath();
    ctx.arc(rx, ry, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** Zeichnet einen Vogel-Frame (Blickrichtung rechts) in ein 192x192-Quadrat. */
export function drawBirdFrame(ctx: Ctx, def: TargetDef, frame: number): void {
  const c = def.colors;
  const S = FRAME_SIZE;
  const base = Math.min(S / (def.look.width * 1.5), S / (def.look.height * 1.9));
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2 + 6);
  ctx.scale(base, base);
  const wingAngles = [-1.0, -0.3, 0.55, -0.3];
  const wingA = wingAngles[frame % 4] ?? 0;
  const bob = [0, -5, 3, -5][frame % 4] ?? 0;
  ctx.translate(0, bob);

  const isBoss = def.traits.includes('boss');
  // Umhang (Akrobatik-Boss)
  if (def.id === 'bossAcrobat') {
    ctx.fillStyle = '#b43232';
    ctx.strokeStyle = '#7a1f1f';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, -30);
    ctx.quadraticCurveTo(-70 - frame * 6, -10 + frame * 4, -90 - frame * 8, 30 + frame * 6);
    ctx.quadraticCurveTo(-50, 20, -14, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawTail(ctx, def.look.tail, c);
  // Hinterer Flügel
  drawWing(
    ctx,
    shade(c.wing, -30),
    c.bodyDark,
    -wingA * 0.75 + 0.15,
    -4,
    -8,
    def.look.width * 0.62,
  );

  // Körper
  ctx.beginPath();
  ctx.moveTo(-56, 0);
  ctx.bezierCurveTo(-40, -40, -4, -52, 26, -46);
  ctx.bezierCurveTo(48, -42, 60, -28, 58, -8);
  ctx.bezierCurveTo(56, 18, 30, 44, -6, 42);
  ctx.bezierCurveTo(-34, 40, -52, 24, -56, 0);
  ctx.closePath();
  const bodyGrad = ctx.createLinearGradient(0, -50, 0, 46);
  bodyGrad.addColorStop(0, shade(c.body, 18));
  bodyGrad.addColorStop(0.6, c.body);
  bodyGrad.addColorStop(1, shade(c.body, -22));
  ctx.fillStyle = bodyGrad;
  ctx.fill();
  ctx.strokeStyle = c.bodyDark;
  ctx.lineWidth = 5;
  ctx.stroke();

  // Bauch
  ctx.save();
  ctx.clip();
  ctx.fillStyle = c.belly;
  ctx.beginPath();
  ctx.ellipse(10, 26, 42, 24, -0.15, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(16, -30, 26, 12, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Goldschimmer
  if (def.traits.includes('golden') || def.id === 'trickster') {
    const shimmer = ctx.createRadialGradient(10, -10, 5, 10, -10, 70);
    shimmer.addColorStop(0, `rgba(255,255,220,${0.25 + 0.1 * Math.sin(frame * 1.6)})`);
    shimmer.addColorStop(1, 'rgba(255,255,220,0)');
    ctx.fillStyle = shimmer;
    ctx.beginPath();
    ctx.ellipse(0, -4, 66, 50, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  drawBeak(ctx, def.look.beak, c);

  // Auge
  const eyeX = 30;
  const eyeY = -24;
  if (def.look.gear !== 'goggles') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = c.bodyDark;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = c.eye;
    ctx.beginPath();
    ctx.arc(eyeX + 3, eyeY - 1, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath();
    ctx.arc(eyeX + 5.5, eyeY - 3.5, 2.5, 0, Math.PI * 2);
    ctx.fill();
    if (def.traits.includes('trickster')) {
      // Schielendes Täuscher-Auge
      ctx.fillStyle = c.eye;
      ctx.beginPath();
      ctx.arc(eyeX - 2, eyeY + 2, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (def.traits.includes('boss')) {
    // Wütende Augenbraue
    ctx.strokeStyle = c.bodyDark;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(eyeX - 14, eyeY - 16);
    ctx.lineTo(eyeX + 14, eyeY - 8);
    ctx.stroke();
  }

  drawCrest(ctx, def.look.crest, c, frame);
  drawGear(ctx, def.look.gear, c, frame);

  // Vorderer Flügel
  drawWing(ctx, c.wing, c.bodyDark, wingA, -2, -12, def.look.width * 0.7);

  // Nachtschatten: wabernder Schweif
  if (def.id === 'bossNightshade') {
    ctx.strokeStyle = 'rgba(157,245,255,0.6)';
    ctx.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-50, -4 + i * 10);
      ctx.quadraticCurveTo(
        -80 - i * 8,
        -14 + i * 12 + Math.sin(frame * 2 + i) * 8,
        -110 - i * 6,
        i * 12 - 4,
      );
      ctx.stroke();
    }
  }
  if (isBoss && def.id === 'bossIronmoor') {
    // Nietengürtel
    ctx.fillStyle = '#3b3c40';
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.arc(-30 + i * 20, 14, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/** Rüstungsoverlays für Panzerpelz und Eisenmoor (Stufen 3, 2, 1). */
export function drawArmorOverlay(ctx: Ctx, def: TargetDef, stage: number): void {
  const S = FRAME_SIZE;
  const base = Math.min(S / (def.look.width * 1.5), S / (def.look.height * 1.9));
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2 + 6);
  ctx.scale(base, base);
  ctx.strokeStyle = '#2b2c30';
  ctx.lineWidth = 4;
  if (stage >= 3) {
    drawPot(ctx, 10, -62, 1.15);
  }
  if (stage >= 2) {
    // Fliegengitter-Brustpanzer
    ctx.fillStyle = 'rgba(140,150,160,0.75)';
    ctx.beginPath();
    ctx.ellipse(2, 10, 44, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(60,62,66,0.9)';
    ctx.lineWidth = 2.5;
    for (let i = -40; i <= 40; i += 13) {
      ctx.beginPath();
      ctx.moveTo(i + 2, -18);
      ctx.lineTo(i + 2, 38);
      ctx.stroke();
    }
    for (let j = -16; j <= 36; j += 13) {
      ctx.beginPath();
      ctx.moveTo(-40, j + 10);
      ctx.lineTo(44, j + 10);
      ctx.stroke();
    }
  }
  if (stage >= 1) {
    // Blechplatte
    ctx.fillStyle = '#b8732d';
    ctx.strokeStyle = '#4a2c10';
    ctx.lineWidth = 4;
    rr(ctx, -24, -2, 50, 34, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#e0a060';
    const screws: [number, number][] = [
      [-14, 8],
      [16, 8],
      [-14, 22],
      [16, 22],
    ];
    for (const [rx, ry] of screws) {
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawBalloon(ctx: Ctx, variant: number, S: number): void {
  const colors = [
    ['#ff6b6b', '#8f2d2d'],
    ['#6fd36f', '#2b6b2b'],
    ['#6fa8ff', '#2b4b8f'],
  ];
  const [fill, dark] = colors[variant % colors.length] as [string, string];
  ctx.clearRect(0, 0, S, S);
  const cx = S / 2;
  const top = S * 0.12;
  const w = S * 0.46;
  const h = S * 0.58;
  // Schnur
  ctx.strokeStyle = '#e8e2d0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, top + h + 14);
  ctx.quadraticCurveTo(cx + 12, top + h + 40, cx - 6, top + h + 66);
  ctx.stroke();
  // Ballon
  const g = ctx.createRadialGradient(cx - w * 0.3, top + h * 0.3, 4, cx, top + h * 0.5, w * 0.8);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.25, fill);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(cx, top + h / 2, w / 2, h / 2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = dark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Knoten
  ctx.fillStyle = dark;
  ctx.beginPath();
  ctx.moveTo(cx - 8, top + h + 14);
  ctx.lineTo(cx + 8, top + h + 14);
  ctx.lineTo(cx, top + h);
  ctx.closePath();
  ctx.fill();
  if (variant === 1) {
    // Uhr-Symbol für Bonuszeit
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, top + h / 2, S * 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b6b2b';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, top + h / 2);
    ctx.lineTo(cx, top + h / 2 - S * 0.08);
    ctx.moveTo(cx, top + h / 2);
    ctx.lineTo(cx + S * 0.06, top + h / 2 + S * 0.03);
    ctx.stroke();
  }
}

// ------------------------------------------------------------------ Partikel & Effekte

function radial(ctx: Ctx, S: number, inner: string, outer: string): void {
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

export function drawFeather(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  ctx.save();
  ctx.translate(S / 2, S / 2);
  ctx.rotate(-0.5);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-S * 0.4, 0);
  ctx.quadraticCurveTo(0, -S * 0.28, S * 0.4, 0);
  ctx.quadraticCurveTo(0, S * 0.28, -S * 0.4, 0);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(120,90,60,0.8)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-S * 0.45, 0);
  ctx.lineTo(S * 0.4, 0);
  ctx.stroke();
  ctx.restore();
}

export function drawStar(ctx: Ctx, S: number, points = 5): void {
  ctx.clearRect(0, 0, S, S);
  ctx.translate(S / 2, S / 2);
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? S * 0.48 : S * 0.2;
    const a = (i / (points * 2)) * Math.PI * 2 - Math.PI / 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}

export function drawDrop(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(S / 2, 2);
  ctx.quadraticCurveTo(S - 2, S * 0.6, S / 2, S - 2);
  ctx.quadraticCurveTo(2, S * 0.6, S / 2, 2);
  ctx.fill();
}

export function drawLeaf(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  ctx.translate(S / 2, S / 2);
  ctx.rotate(0.6);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-S * 0.45, 0);
  ctx.quadraticCurveTo(0, -S * 0.35, S * 0.45, 0);
  ctx.quadraticCurveTo(0, S * 0.35, -S * 0.45, 0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(-S * 0.4, 0);
  ctx.lineTo(S * 0.4, 0);
  ctx.stroke();
}

export function drawShard(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#c9cbd1';
  ctx.strokeStyle = '#3b3c40';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(S * 0.2, S * 0.1);
  ctx.lineTo(S * 0.85, S * 0.3);
  ctx.lineTo(S * 0.6, S * 0.9);
  ctx.lineTo(S * 0.1, S * 0.6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
}

export function drawRing(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = S * 0.08;
  ctx.beginPath();
  ctx.arc(S / 2, S / 2, S * 0.4, 0, Math.PI * 2);
  ctx.stroke();
}

export function drawConfetti(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  ctx.fillStyle = '#ffffff';
  rr(ctx, 0, 0, S, S * 0.6, 2);
  ctx.fill();
}

export function drawSnow(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  radial(ctx, S, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
}

// ------------------------------------------------------------------ Fadenkreuze

export const CROSSHAIR_STYLES = [
  'cross_classic',
  'cross_dot',
  'cross_ring',
  'cross_wing',
  'cross_fang',
  'cross_moon',
];
export const CROSSHAIR_COLORS: Record<string, string> = {
  amber: '#ffc23d',
  mint: '#5df2c8',
  rose: '#ff6b9d',
  sky: '#6fc3ff',
  white: '#ffffff',
  violet: '#c89bff',
};

export function drawCrosshair(ctx: Ctx, style: string, color: string, S: number): void {
  ctx.clearRect(0, 0, S, S);
  const c = S / 2;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 4;
  ctx.shadowColor = 'rgba(0,0,0,0.8)';
  ctx.shadowBlur = 4;
  const gap = S * 0.17;
  const len = S * 0.3;
  const stroke = (): void => {
    ctx.stroke();
  };
  switch (style) {
    case 'cross_dot':
      ctx.beginPath();
      ctx.arc(c, c, S * 0.05, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * (gap + len * 0.6), c + Math.sin(a) * (gap + len * 0.6));
        ctx.lineTo(c + Math.cos(a) * (gap + len), c + Math.sin(a) * (gap + len));
        stroke();
      }
      break;
    case 'cross_ring':
      ctx.beginPath();
      ctx.arc(c, c, S * 0.3, 0, Math.PI * 2);
      ctx.lineWidth = 3;
      stroke();
      ctx.beginPath();
      ctx.arc(c, c, S * 0.04, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cross_wing':
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(c + sgn * gap, c);
        ctx.quadraticCurveTo(
          c + sgn * (gap + len * 0.6),
          c - len * 0.5,
          c + sgn * (gap + len),
          c - len * 0.1,
        );
        stroke();
      }
      ctx.beginPath();
      ctx.moveTo(c, c - gap);
      ctx.lineTo(c, c - gap - len * 0.7);
      ctx.moveTo(c, c + gap);
      ctx.lineTo(c, c + gap + len * 0.7);
      stroke();
      break;
    case 'cross_fang':
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + Math.PI / 4;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * gap * 1.3, c + Math.sin(a) * gap * 1.3);
        ctx.lineTo(c + Math.cos(a) * (gap + len), c + Math.sin(a) * (gap + len));
        ctx.lineTo(
          c + Math.cos(a + 0.35) * (gap + len * 0.75),
          c + Math.sin(a + 0.35) * (gap + len * 0.75),
        );
        ctx.closePath();
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(c, c, S * 0.035, 0, Math.PI * 2);
      ctx.fill();
      break;
    case 'cross_moon':
      ctx.beginPath();
      ctx.arc(c, c, S * 0.3, 0.4, Math.PI * 2 - 0.4);
      ctx.lineWidth = 5;
      stroke();
      ctx.beginPath();
      ctx.arc(c, c, S * 0.05, 0, Math.PI * 2);
      ctx.fill();
      break;
    default:
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2;
        ctx.beginPath();
        ctx.moveTo(c + Math.cos(a) * gap, c + Math.sin(a) * gap);
        ctx.lineTo(c + Math.cos(a) * (gap + len), c + Math.sin(a) * (gap + len));
        stroke();
      }
      ctx.beginPath();
      ctx.arc(c, c, S * 0.035, 0, Math.PI * 2);
      ctx.fill();
      break;
  }
}

// ------------------------------------------------------------------ Waffen-Skins

export const WEAPON_SKINS = ['skin_oak', 'skin_rust', 'skin_sea', 'skin_gold'];
type SkintColor = {
  wood: string;
  woodDark: string;
  metal: string;
  metalDark: string;
  accent: string;
};
const SKIN_OAK: SkintColor = {
  wood: '#8a5a2b',
  woodDark: '#4a2c10',
  metal: '#6d7378',
  metalDark: '#2f3437',
  accent: '#d9a35b',
};
const SKIN_COLORS: Record<string, SkintColor> = {
  skin_oak: SKIN_OAK,
  skin_rust: {
    wood: '#6b3f22',
    woodDark: '#3a1f0e',
    metal: '#9b5a3c',
    metalDark: '#4a2a1a',
    accent: '#c97a4a',
  },
  skin_sea: {
    wood: '#3f6f7a',
    woodDark: '#1e3a40',
    metal: '#8fb3bd',
    metalDark: '#35555e',
    accent: '#d3eef5',
  },
  skin_gold: {
    wood: '#5a3d1e',
    woodDark: '#2b1c0c',
    metal: '#e6b422',
    metalDark: '#7a5a08',
    accent: '#fff1b0',
  },
};

/** Doppellauf-Flinte, im 420x200-Ausschnitt, Mündung links. */
export function drawGun(ctx: Ctx, skin: string, W: number, H: number): void {
  const s = SKIN_COLORS[skin] ?? SKIN_OAK;
  ctx.clearRect(0, 0, W, H);
  const cy = H * 0.42;
  // Läufe
  for (const dy of [-14, 14]) {
    const g = ctx.createLinearGradient(0, cy + dy - 14, 0, cy + dy + 14);
    g.addColorStop(0, s.metalDark);
    g.addColorStop(0.35, s.metal);
    g.addColorStop(0.6, s.accent);
    g.addColorStop(1, s.metalDark);
    ctx.fillStyle = g;
    rr(ctx, 0, cy + dy - 14, W * 0.62, 28, 6);
    ctx.fill();
    ctx.strokeStyle = s.metalDark;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  // Mündungsring
  ctx.fillStyle = s.metalDark;
  rr(ctx, 0, cy - 30, 16, 60, 4);
  ctx.fill();
  // Vorderschaft
  ctx.fillStyle = s.wood;
  rr(ctx, W * 0.36, cy - 22, W * 0.16, 44, 12);
  ctx.fill();
  ctx.strokeStyle = s.woodDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Basküle
  ctx.fillStyle = s.metalDark;
  rr(ctx, W * 0.5, cy - 26, W * 0.12, 52, 8);
  ctx.fill();
  ctx.strokeStyle = '#00000088';
  ctx.stroke();
  ctx.fillStyle = s.accent;
  ctx.beginPath();
  ctx.arc(W * 0.56, cy, 6, 0, Math.PI * 2);
  ctx.fill();
  // Schaft
  ctx.fillStyle = s.wood;
  ctx.beginPath();
  ctx.moveTo(W * 0.6, cy - 24);
  ctx.quadraticCurveTo(W * 0.82, cy - 10, W, cy + 30);
  ctx.lineTo(W, cy + 110);
  ctx.quadraticCurveTo(W * 0.78, cy + 60, W * 0.6, cy + 26);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = s.woodDark;
  ctx.lineWidth = 3;
  ctx.stroke();
  // Gravur
  ctx.strokeStyle = rgba(s.accent, 0.7);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(W * 0.66, cy + 10);
  ctx.quadraticCurveTo(W * 0.8, cy + 30, W * 0.92, cy + 60);
  ctx.stroke();
  // Abzug
  ctx.strokeStyle = s.metalDark;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(W * 0.63, cy + 34, 14, 0.2, Math.PI - 0.4);
  ctx.stroke();
}

export function drawMuzzleFlash(ctx: Ctx, S: number): void {
  ctx.clearRect(0, 0, S, S);
  const c = S / 2;
  const g = ctx.createRadialGradient(c, c, 0, c, c, c);
  g.addColorStop(0, 'rgba(255,255,230,1)');
  g.addColorStop(0.3, 'rgba(255,200,80,0.9)');
  g.addColorStop(0.7, 'rgba(255,120,30,0.35)');
  g.addColorStop(1, 'rgba(255,120,30,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const r = i % 2 === 0 ? S * 0.48 : S * 0.2;
    const a = (i / 12) * Math.PI * 2;
    ctx.lineTo(c + Math.cos(a) * r, c + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

export function drawGlow(ctx: Ctx, S: number, color: string): void {
  ctx.clearRect(0, 0, S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
}

// ------------------------------------------------------------------ Registrierung

export function registerTextures(scene: Phaser.Scene): void {
  const tex = scene.textures;
  const exists = (key: string): boolean => tex.exists(key);

  // Vögel
  for (const def of Object.values(TARGETS)) {
    if (def.id === 'balloon') continue;
    const key = `bird_${def.id}`;
    if (exists(key)) continue;
    const { canvas, ctx } = makeCanvas(FRAME_SIZE * 4, FRAME_SIZE);
    for (let f = 0; f < 4; f++) {
      ctx.save();
      ctx.translate(f * FRAME_SIZE, 0);
      drawBirdFrame(ctx, def, f);
      ctx.restore();
    }
    const t = tex.addCanvas(key, canvas);
    if (t) {
      for (let f = 0; f < 4; f++) t.add(f, 0, f * FRAME_SIZE, 0, FRAME_SIZE, FRAME_SIZE);
    }
    if (def.armorStages > 0) {
      for (let st = 1; st <= def.armorStages; st++) {
        const aKey = `armor_${def.id}_${st}`;
        const a = makeCanvas(FRAME_SIZE, FRAME_SIZE);
        drawArmorOverlay(a.ctx, def, st);
        tex.addCanvas(aKey, a.canvas);
      }
    }
  }
  // Ballons
  for (let v = 0; v < 3; v++) {
    const key = `balloon_${v}`;
    if (exists(key)) continue;
    const b = makeCanvas(160, 220);
    drawBalloon(b.ctx, v, 160);
    tex.addCanvas(key, b.canvas);
  }

  // Partikel
  const particles: [string, number, (c: Ctx, S: number) => void][] = [
    ['p_feather', 32, drawFeather],
    [
      'p_star',
      28,
      (c, S) => {
        drawStar(c, S);
      },
    ],
    [
      'p_spark6',
      24,
      (c, S) => {
        radial(c, S, 'rgba(255,255,255,1)', 'rgba(255,255,255,0)');
      },
    ],
    ['p_drop', 14, drawDrop],
    ['p_leaf', 22, drawLeaf],
    ['p_shard', 18, drawShard],
    ['p_ring', 64, drawRing],
    ['p_confetti', 10, drawConfetti],
    ['p_snow', 16, drawSnow],
    [
      'p_smoke',
      64,
      (c, S) => {
        radial(c, S, 'rgba(220,220,220,0.55)', 'rgba(220,220,220,0)');
      },
    ],
    [
      'p_spore',
      18,
      (c, S) => {
        radial(c, S, 'rgba(190,230,140,0.9)', 'rgba(190,230,140,0)');
      },
    ],
  ];
  for (const [key, size, fn] of particles) {
    if (exists(key)) continue;
    const p = makeCanvas(size, size);
    fn(p.ctx, size);
    tex.addCanvas(key, p.canvas);
  }
  for (const [name, color] of Object.entries({
    warm: 'rgba(255,200,110,0.9)',
    cyan: 'rgba(157,245,255,0.9)',
    white: 'rgba(255,255,255,0.9)',
    gold: 'rgba(255,215,80,0.9)',
  })) {
    const key = `glow_${name}`;
    if (exists(key)) continue;
    const g = makeCanvas(128, 128);
    drawGlow(g.ctx, 128, color);
    tex.addCanvas(key, g.canvas);
  }
  // Fadenkreuze
  for (const style of CROSSHAIR_STYLES) {
    for (const [cname, color] of Object.entries(CROSSHAIR_COLORS)) {
      const key = `ch_${style}_${cname}`;
      if (exists(key)) continue;
      const c = makeCanvas(96, 96);
      drawCrosshair(c.ctx, style, color, 96);
      tex.addCanvas(key, c.canvas);
    }
  }
  // Waffen
  for (const skin of WEAPON_SKINS) {
    const key = `gun_${skin}`;
    if (exists(key)) continue;
    const g = makeCanvas(420, 200);
    drawGun(g.ctx, skin, 420, 200);
    tex.addCanvas(key, g.canvas);
  }
  if (!exists('muzzle')) {
    const m = makeCanvas(160, 160);
    drawMuzzleFlash(m.ctx, 160);
    tex.addCanvas('muzzle', m.canvas);
  }
  // Pixel für Vektorgrafik
  if (!exists('px')) {
    const p = makeCanvas(2, 2);
    p.ctx.fillStyle = '#ffffff';
    p.ctx.fillRect(0, 0, 2, 2);
    tex.addCanvas('px', p.canvas);
  }
}

/** Liefert den Texture-Key für ein Ziel inkl. Ballon-Variante. */
export function birdTexture(id: TargetId, variant = 0): string {
  if (id === 'balloon') return `balloon_${variant % 3}`;
  return `bird_${id}`;
}
