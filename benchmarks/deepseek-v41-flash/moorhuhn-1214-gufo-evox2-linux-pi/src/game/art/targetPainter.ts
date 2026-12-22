import type { TargetTypeId } from '../../config/targets';
import { ellipse, hexToRgba, linearGradient, star } from './common';

export const TARGET_TEXTURE_SIZE = 128;

const OUTLINE = '#2b1a12';
const OUTLINE_SOFT = '#173b43';

interface WingColors {
  fill: string;
  fillDark: string;
  tip: string;
  outline: string;
}

function wing(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  tipX: number,
  tipY: number,
  width: number,
  colors: WingColors,
  lineWidth = 4.2,
): void {
  const mx = (rootX + tipX) / 2;
  const my = (rootY + tipY) / 2;
  const nx = -(tipY - rootY);
  const ny = tipX - rootX;
  const norm = Math.hypot(nx, ny) || 1;
  const ox = (nx / norm) * width;
  const oy = (ny / norm) * width;

  ctx.beginPath();
  ctx.moveTo(rootX, rootY);
  ctx.quadraticCurveTo(mx + ox, my + oy, tipX, tipY);
  ctx.quadraticCurveTo(mx - ox * 0.92, my - oy * 0.92, rootX, rootY);
  ctx.closePath();
  const grad = ctx.createLinearGradient(rootX, rootY, tipX, tipY);
  grad.addColorStop(0, colors.fillDark);
  grad.addColorStop(0.55, colors.fill);
  grad.addColorStop(1, colors.tip);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = lineWidth;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Gesplitterte Federkanten.
  ctx.save();
  ctx.strokeStyle = hexToRgba('#ffffff', 0.2);
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(rootX * 0.78 + tipX * 0.22, rootY * 0.78 + tipY * 0.22);
  ctx.lineTo(mx + ox * 0.6, my + oy * 0.6);
  ctx.moveTo(rootX * 0.55 + tipX * 0.45, rootY * 0.55 + tipY * 0.45);
  ctx.lineTo(mx - ox * 0.55, my - oy * 0.55);
  ctx.moveTo(rootX * 0.35 + tipX * 0.65, rootY * 0.35 + tipY * 0.65);
  ctx.lineTo(mx + ox * 0.42, my + oy * 0.42);
  ctx.stroke();
  ctx.restore();
}

function wings(
  ctx: CanvasRenderingContext2D,
  up: boolean,
  leftLen: number,
  rightLen: number,
  width: number,
  colors: WingColors,
  lineWidth = 4.2,
): void {
  const pY = up ? -1 : 1;
  wing(ctx, -11, -2, -leftLen, -8 + pY * leftLen * 0.72, width, colors, lineWidth);
  wing(ctx, 7, -7, rightLen * 0.88, -12 + pY * rightLen * 0.6, width * 0.9, colors, lineWidth);
}

function tail(
  ctx: CanvasRenderingContext2D,
  baseX: number,
  baseY: number,
  count: number,
  length: number,
  spread: number,
  fill: string,
  tip: string,
  outline = OUTLINE,
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const angle = Math.PI + t * spread;
    const tx = baseX + Math.cos(angle) * length;
    const ty = baseY + Math.sin(angle) * length * 0.72;
    const nx = -Math.sin(angle) * 7;
    const ny = Math.cos(angle) * 7;
    ctx.beginPath();
    ctx.moveTo(baseX, baseY - 6);
    ctx.quadraticCurveTo((baseX + tx) / 2 + nx, (baseY + ty) / 2 + ny, tx, ty);
    ctx.quadraticCurveTo((baseX + tx) / 2 - nx * 0.5, (baseY + ty) / 2 - ny * 0.6, baseX, baseY + 5);
    ctx.closePath();
    const grad = ctx.createLinearGradient(baseX, baseY, tx, ty);
    grad.addColorStop(0, fill);
    grad.addColorStop(1, tip);
    ctx.fillStyle = grad;
    ctx.fill();
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.8;
    ctx.lineJoin = 'round';
    ctx.stroke();
  }
}

function eyes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  hit: boolean,
  lookY = 0,
  outline = OUTLINE,
): void {
  if (hit) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y - r * 0.55);
    ctx.lineTo(x + r * 0.55, y + r * 0.55);
    ctx.moveTo(x + r * 0.55, y - r * 0.55);
    ctx.lineTo(x - r * 0.55, y + r * 0.55);
    ctx.stroke();
    return;
  }
  ellipse(ctx, x, y, r, r * 1.05, '#fffdf4', outline, 3);
  ellipse(ctx, x + r * 0.28, y + lookY, r * 0.42, r * 0.48, '#1c1310');
  ellipse(ctx, x + r * 0.16, y - r * 0.22 + lookY, r * 0.16, r * 0.16, '#ffffff');
}

function feet(ctx: CanvasRenderingContext2D, x1: number, x2: number, y: number, color: string): void {
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  for (const x of [x1, x2]) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 1, y + 13);
    ctx.moveTo(x - 1, y + 13);
    ctx.lineTo(x - 8, y + 18);
    ctx.moveTo(x - 1, y + 13);
    ctx.lineTo(x + 7, y + 17);
    ctx.stroke();
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.4;
  for (const x of [x1, x2]) {
    ctx.beginPath();
    ctx.moveTo(x, y + 1);
    ctx.lineTo(x - 1, y + 12);
    ctx.moveTo(x - 1, y + 12);
    ctx.lineTo(x - 6, y + 16);
    ctx.moveTo(x - 1, y + 12);
    ctx.lineTo(x + 5, y + 15);
    ctx.stroke();
  }
}

function bodyGrad(
  ctx: CanvasRenderingContext2D,
  top: string,
  mid: string,
  bottom: string,
  y0 = -22,
  y1 = 30,
): CanvasGradient {
  return linearGradient(ctx, 0, y0, 0, y1, [
    [0, top],
    [0.5, mid],
    [1, bottom],
  ]);
}

function drawMoorflatterer(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  tail(ctx, -20, 8, 3, 34, 0.34, '#b86d36', '#7a4425');
  wings(ctx, up, 48, 43, 13, { fill: '#d08c51', fillDark: '#a35f32', tip: '#7f4a29', outline: OUTLINE });
  ellipse(ctx, 0, 5, 27, 24, bodyGrad(ctx, '#c18149', '#dba469', '#f4dfb8'), OUTLINE, 4.4);
  ellipse(ctx, 3, 12, 18, 14, hexToRgba('#fff3da', 0.72));
  ellipse(ctx, 18, -15, 18.5, 17.5, bodyGrad(ctx, '#c18149', '#dba469', '#f4dfb8', -34, 4), OUTLINE, 4.4);
  // Tolle Haube.
  ctx.fillStyle = '#9a562c';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(8, -30);
  ctx.quadraticCurveTo(4, -45, 17, -39);
  ctx.quadraticCurveTo(15, -45, 26, -34);
  ctx.quadraticCurveTo(19, -41, 15, -32);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const beakFill = linearGradient(ctx, 28, -20, 56, -6, [
    [0, '#ffc55d'],
    [0.6, '#f39b36'],
    [1, '#cc6d22'],
  ]);
  ctx.fillStyle = beakFill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, -19);
  ctx.quadraticCurveTo(50, -21, 58, -11);
  ctx.quadraticCurveTo(48, -7, 34, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(32, -6);
  ctx.quadraticCurveTo(45, -2, 53, -8);
  ctx.quadraticCurveTo(44, 2, 31, 0);
  ctx.closePath();
  ctx.fillStyle = hit ? '#b54b2b' : '#de822c';
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, 35, -16, 2.4, 1.5, hexToRgba('#ffe8b0', 0.8));
  eyes(ctx, 25, -19, 6.3, hit, -0.8);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(17, -27);
  ctx.lineTo(31, -24);
  ctx.stroke();
  feet(ctx, -5, 8, 25, '#f09132');
}

function drawSchnellfeder(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  const p = up ? -1 : 1;
  // Gesalbte Swept-Back-Flügel.
  wing(ctx, -8, -3, -52, -16 + p * 22, 10, { fill: '#8de7ff', fillDark: '#41b7db', tip: '#14587f', outline: '#0c3550' });
  wing(ctx, 10, -8, 49, -16 + p * 21, 9.5, { fill: '#9eeeff', fillDark: '#47bbdd', tip: '#14587f', outline: '#1c4058' });
  // Gabeliger Schweif.
  ctx.fillStyle = '#1f97c2';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(-18, 0);
  ctx.lineTo(-54, -10);
  ctx.lineTo(-40, 2);
  ctx.lineTo(-54, 12);
  ctx.lineTo(-18, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-16, 4);
  ctx.lineTo(-44, 22);
  ctx.lineTo(-18, 12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.save();
  ctx.rotate(-0.12);
  ellipse(ctx, 0, 3, 25, 14.5, bodyGrad(ctx, '#35a8d4', '#59c9e8', '#c5f5ff', -14, 22), OUTLINE, 4.2);
  ellipse(ctx, 5, 6, 16, 7.2, hexToRgba('#f4fcff', 0.82));
  ctx.restore();
  // Windstreifen.
  ctx.strokeStyle = hexToRgba('#eafaff', 0.75);
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.lineTo(16, 4);
  ctx.moveTo(-14, 8);
  ctx.lineTo(8, 10);
  ctx.stroke();
  ellipse(ctx, 20, -9, 14, 13.5, bodyGrad(ctx, '#35a8d4', '#59c9e8', '#d0f7ff', -22, 6), OUTLINE, 4.2);
  // Scharfe Haube.
  ctx.fillStyle = '#1e85ad';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(12, -20);
  ctx.lineTo(-4, -31);
  ctx.lineTo(17, -26);
  ctx.lineTo(8, -38);
  ctx.lineTo(25, -28);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Speerschnabel.
  ctx.fillStyle = linearGradient(ctx, 30, -14, 56, -6, [[0, '#fff3c4'], [1, '#e7ba80']]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(31, -12);
  ctx.lineTo(55, -7);
  ctx.lineTo(33, -4);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  eyes(ctx, 26, -12, 5.2, hit, 0);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(19, -18);
  ctx.lineTo(32, -16);
  ctx.stroke();
  feet(ctx, 0, 11, 20, '#f6c55a');
}

function drawKorkenzieher(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  // Korkenzieher-Schweif als dicke Spirale.
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const spiral = (lineWidth: number, color: string, offset = 0): void => {
    ctx.beginPath();
    for (let i = 0; i <= 34; i++) {
      const t = i / 34;
      const angle = Math.PI * 0.25 + t * Math.PI * 3.1;
      const radius = 24 - t * 15 + offset;
      const x = -27 + Math.cos(angle) * radius;
      const y = 10 + Math.sin(angle) * radius;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  };
  spiral(13.5, OUTLINE);
  spiral(7.2, '#b66fe2');
  spiral(2.6, '#e4b6ff', 1.4);
  ctx.restore();
  wings(ctx, up, 45, 41, 15, { fill: '#7ddc8f', fillDark: '#44ad6a', tip: '#2d7d65', outline: OUTLINE });
  tail(ctx, -20, 8, 2, 27, 0.55, '#5dbb70', '#2d8a5d');
  ellipse(ctx, 0, 4, 26, 23, bodyGrad(ctx, '#3e9b60', '#5bc57a', '#c8ec89'), OUTLINE, 4.4);
  ellipse(ctx, 3, 11, 17, 13, hexToRgba('#f4e579', 0.72));
  ellipse(ctx, 18, -14, 18, 17, bodyGrad(ctx, '#3e9b60', '#63c980', '#d4f29c', -32, 4), OUTLINE, 4.4);
  // Federhaube.
  ctx.fillStyle = '#c178ea';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(8, -28);
  ctx.quadraticCurveTo(5, -43, 18, -37);
  ctx.lineTo(27, -35);
  ctx.quadraticCurveTo(18, -43, 17, -29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Papageienschnabel.
  ctx.fillStyle = linearGradient(ctx, 28, -18, 52, 0, [[0, '#ffd267'], [1, '#df8c28']]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(31, -18);
  ctx.quadraticCurveTo(47, -21, 48, -11);
  ctx.quadraticCurveTo(55, 4, 39, 7);
  ctx.quadraticCurveTo(42, -3, 30, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#b95f27';
  ctx.beginPath();
  ctx.moveTo(31, -4);
  ctx.quadraticCurveTo(42, -2, 42, 3);
  ctx.quadraticCurveTo(34, 4, 31, 1);
  ctx.closePath();
  ctx.fill();
  eyes(ctx, 24, -17, 6.4, hit, 0.4);
  ellipse(ctx, 27, -20, 1.9, 1.9, '#fff');
  feet(ctx, -4, 8, 24, '#f3a836');
}

function drawArmor(ctx: CanvasRenderingContext2D, stage: number): void {
  // stage: 3 = volle Rüstung, 2 = gebrochen, 1 = Reste, 0 = keine.
  if (stage <= 0) return;
  const metal = linearGradient(ctx, -20, -30, 28, 30, [
    [0, '#d8d5c8'],
    [0.45, '#98958a'],
    [1, '#54544d'],
  ]);
  const outline = '#34332e';
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Topfhelm.
  ctx.save();
  ctx.translate(17, -25);
  ctx.rotate(stage <= 1 ? -0.16 : 0.06);
  ctx.beginPath();
  ctx.moveTo(-20, -10);
  ctx.lineTo(16, -12);
  ctx.lineTo(22, 8);
  ctx.lineTo(-24, 11);
  ctx.closePath();
  ctx.fillStyle = metal;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.36)';
  ctx.beginPath();
  ctx.moveTo(-14, -7);
  ctx.lineTo(10, -8);
  ctx.lineTo(13, -2);
  ctx.lineTo(-16, -1);
  ctx.closePath();
  ctx.fill();
  // Henkel.
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(0, -12, 16, Math.PI * 1.06, Math.PI * 1.75);
  ctx.stroke();
  ctx.strokeStyle = '#b9b4a5';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.arc(0, -12, 16, Math.PI * 1.06, Math.PI * 1.75);
  ctx.stroke();
  if (stage <= 2) {
    ctx.strokeStyle = '#34332e';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-8, -7);
    ctx.lineTo(-1, -2);
    ctx.lineTo(-5, 4);
    ctx.moveTo(7, -8);
    ctx.lineTo(4, 0);
    ctx.stroke();
  }
  ctx.restore();

  if (stage >= 2) {
    // Brustpanzer.
    ctx.beginPath();
    ctx.moveTo(-20, 0);
    ctx.quadraticCurveTo(-31, 13, -18, 24);
    ctx.quadraticCurveTo(-2, 31, 18, 18);
    ctx.quadraticCurveTo(28, 8, 12, -1);
    ctx.closePath();
    ctx.fillStyle = stage === 2 ? metal : metal;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4.2;
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = hexToRgba('#a55a32', 0.45);
    ellipse(ctx, 6, 13, 12, 8, hexToRgba('#8a4a29', 0.42));
    for (const [rx, ry] of [
      [-13, 6],
      [7, 2],
      [12, 16],
      [-9, 19],
    ]) {
      ellipse(ctx, rx, ry, 2.4, 2.4, '#d8c78a', '#51452f', 1.2);
    }
    if (stage <= 2) {
      ctx.strokeStyle = '#34332e';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(-7, 0);
      ctx.lineTo(-1, 7);
      ctx.lineTo(-6, 12);
      ctx.lineTo(2, 20);
      ctx.moveTo(11, 4);
      ctx.lineTo(4, 11);
      ctx.stroke();
    }
  } else if (stage === 1) {
    // Schulterplatte.
    ellipse(ctx, -10, 4, 15, 11, metal, outline, 3.4);
  }
  ctx.restore();
}

function drawPanzerpelz(ctx: CanvasRenderingContext2D, variant: number, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  const armor = Math.max(0, Math.min(3, variant));
  tail(ctx, -20, 8, 3, 32, 0.32, '#847d6e', '#57544b');
  wings(ctx, up, 47, 42, 14, { fill: '#a19b8b', fillDark: '#777264', tip: '#504e47', outline: OUTLINE });
  ellipse(ctx, 0, 5, 28, 24, bodyGrad(ctx, '#777264', '#9b9687', '#d8d1b5'), OUTLINE, 4.4);
  ellipse(ctx, 2, 12, 18, 13, hexToRgba('#e5dec5', 0.72));
  ellipse(ctx, 18, -14, 18, 17, bodyGrad(ctx, '#777264', '#9b9687', '#d8d1b5', -32, 5), OUTLINE, 4.4);
  drawArmor(ctx, armor);
  // Stets sichtbarer Schnabel.
  ctx.fillStyle = linearGradient(ctx, 28, -18, 55, -3, [[0, '#ffcb63'], [1, '#d98226']]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(30, -17);
  ctx.quadraticCurveTo(49, -18, 55, -9);
  ctx.quadraticCurveTo(46, -5, 33, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  eyes(ctx, 25, -16, 5.8, hit, 0);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(17, -24);
  ctx.lineTo(32, -21);
  ctx.stroke();
  feet(ctx, -5, 8, 27, '#d68b32');
}

function drawGoldschnabel(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  const goldWing: WingColors = { fill: '#ffe27d', fillDark: '#f5bd41', tip: '#b8751d', outline: '#54310d' };
  tail(ctx, -20, 8, 4, 37, 0.42, '#f7c33f', '#d1881d', '#54310d');
  wings(ctx, up, 50, 45, 13, goldWing);
  // Schimmersterne.
  const sparkles: Array<[number, number, number]> = [
    [-43, -37, 6],
    [46, -41, 4],
    [-34, 37, 4.5],
    [49, 25, 5.2],
  ];
  for (let i = 0; i < sparkles.length; i++) {
    const [sx, sy, r] = sparkles[i]!;
    const wobble = frame * 2.2 + i * 1.7;
    star(ctx, sx + Math.cos(wobble) * 2, sy + Math.sin(wobble) * 2, 4, r, r * 0.28, '#fffbe0', 0);
    star(ctx, sx + Math.cos(wobble) * 2, sy + Math.sin(wobble) * 2, 4, r * 0.7, r * 0.18, '#ffea85', 0.5);
  }
  ellipse(ctx, 0, 4, 26, 23, bodyGrad(ctx, '#f6c33e', '#ffe188', '#fff8d8'), '#54310d', 4.4);
  ellipse(ctx, 2, 11, 17, 13, hexToRgba('#fffbe9', 0.8));
  ellipse(ctx, 18, -14, 18, 17, bodyGrad(ctx, '#f6c33e', '#ffdf7f', '#fffae3', -32, 4), '#54310d', 4.4);
  // Goldkrone.
  ctx.fillStyle = '#ffd247';
  ctx.strokeStyle = '#54310d';
  ctx.lineWidth = 3.4;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(4, -29);
  ctx.lineTo(5, -43);
  ctx.lineTo(13, -35);
  ctx.lineTo(18, -46);
  ctx.lineTo(21, -34);
  ctx.lineTo(29, -41);
  ctx.lineTo(26, -29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Großer goldener Schnabel.
  ctx.fillStyle = linearGradient(ctx, 28, -21, 62, -2, [
    [0, '#fff8c3'],
    [0.35, '#ffdd67'],
    [0.75, '#f1ae22'],
    [1, '#c47d12'],
  ]);
  ctx.strokeStyle = '#54310d';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.moveTo(28, -19);
  ctx.quadraticCurveTo(48, -24, 62, -13);
  ctx.quadraticCurveTo(53, -7, 34, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(32, -6);
  ctx.quadraticCurveTo(47, -4, 57, -11);
  ctx.quadraticCurveTo(47, 3, 31, 0);
  ctx.closePath();
  ctx.fillStyle = '#f5b62c';
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = hexToRgba('#fffbe0', 0.82);
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(35, -16);
  ctx.quadraticCurveTo(45, -17, 53, -14);
  ctx.stroke();
  eyes(ctx, 24, -19, 6, hit, 0);
  ellipse(ctx, 24, -27, 7, 2.6, hexToRgba('#fff1a4', 0.6));
  feet(ctx, -4, 8, 25, '#f2b633');
}

function drawNebelfluesterer(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  ctx.save();
  ctx.globalAlpha = 0.9;
  const outline = OUTLINE_SOFT;
  const wispColor = '#78d9c9';
  // Schwanznebel.
  ctx.strokeStyle = hexToRgba(outline, 0.75);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-14, 14 + i * 3);
    ctx.bezierCurveTo(-30, 24 + i * 5, -38, 36 + i * 6, -48, 30 + i * 8);
    ctx.strokeStyle = hexToRgba(wispColor, 0.82);
    ctx.lineWidth = 7 - i * 1.4;
    ctx.stroke();
  }
  wings(ctx, up, 48, 44, 15, { fill: '#b8f7ea', fillDark: '#73d2c3', tip: '#3d8f91', outline });
  // Körper mit auslaufendem Schleier.
  ellipse(ctx, 0, 2, 26, 23, bodyGrad(ctx, '#7cdacb', '#a7eee0', '#d9fff5'), outline, 3.8);
  ctx.beginPath();
  ctx.moveTo(-20, 18);
  ctx.quadraticCurveTo(-12, 36, -2, 26);
  ctx.quadraticCurveTo(8, 43, 15, 24);
  ctx.quadraticCurveTo(24, 34, 24, 16);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 0, 18, 0, 45, [
    [0, hexToRgba('#b8f7ea', 0.86)],
    [1, hexToRgba('#8fe1d2', 0.0)],
  ]);
  ctx.fill();
  ellipse(ctx, 12, -15, 21, 19, bodyGrad(ctx, '#6fd0c1', '#a7eee0', '#e3fff9', -34, 4), outline, 3.8);
  // Ohrenbüschel.
  ctx.fillStyle = '#8ce5d8';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.moveTo(2, -30);
  ctx.lineTo(-4, -42);
  ctx.lineTo(9, -33);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(20, -32);
  ctx.lineTo(28, -44);
  ctx.lineTo(29, -31);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Leuchtende Augen.
  const eye = (ex: number, ey: number): void => {
    if (hit) {
      ctx.strokeStyle = outline;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(ex - 4, ey - 4);
      ctx.lineTo(ex + 4, ey + 4);
      ctx.moveTo(ex + 4, ey - 4);
      ctx.lineTo(ex - 4, ey + 4);
      ctx.stroke();
      return;
    }
    ellipse(ctx, ex, ey, 9.2, 9.2, '#ffed87', outline, 3);
    ellipse(ctx, ex, ey, 5.6, 6, '#fffbe0');
    ellipse(ctx, ex + 0.5, ey, 3.2, 3.6, '#173b43');
    ellipse(ctx, ex - 1.2, ey - 2.4, 1.2, 1.2, '#ffffff');
  };
  eye(5, -16);
  eye(22, -16);
  // Kleiner Schnabel.
  ctx.fillStyle = '#f3c56d';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(10, -8);
  ctx.lineTo(18, -5);
  ctx.lineTo(10, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Glibberige Glanzpunkte.
  ctx.fillStyle = hexToRgba('#f2fffb', 0.68);
  ellipse(ctx, -7, -34, 8, 3.2, hexToRgba('#f2fffb', 0.5));
  ellipse(ctx, -12, 8, 2.4, 3.8, hexToRgba('#f2fffb', 0.5));
  ctx.restore();
}

function drawTaeuscher(ctx: CanvasRenderingContext2D, variant: number, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2 || variant === 1;
  const disguise = variant === 0 && !hit;
  const outline = '#341946';
  tail(ctx, -20, 8, 3, 34, 0.38, '#9b43cf', '#5b2580', outline);
  wings(ctx, up, 48, 44, 13, { fill: '#d87df0', fillDark: '#a44fd1', tip: '#682b8f', outline });
  ellipse(ctx, 0, 4, 26, 23, bodyGrad(ctx, '#7f34b4', '#b05ade', '#e8b3f5'), outline, 4.4);
  ellipse(ctx, 2, 12, 17, 12, hexToRgba('#f3d1ff', 0.46));
  ellipse(ctx, 18, -14, 18, 17, bodyGrad(ctx, '#7f34b4', '#b05ade', '#efc1fb', -32, 4), outline, 4.4);
  if (disguise) {
    // Aufgesetzte Goldmaske.
    ctx.fillStyle = linearGradient(ctx, 6, -32, 46, 10, [[0, '#ffe889'], [1, '#eeb63f']]);
    ctx.strokeStyle = '#54310d';
    ctx.lineWidth = 3.6;
    ctx.beginPath();
    ctx.moveTo(5, -29);
    ctx.lineTo(15, -27);
    ctx.lineTo(20, -39);
    ctx.lineTo(24, -28);
    ctx.lineTo(33, -31);
    ctx.lineTo(30, -21);
    ctx.quadraticCurveTo(48, -16, 34, -1);
    ctx.quadraticCurveTo(18, -5, 5, -29);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(28, -20);
    ctx.quadraticCurveTo(49, -24, 62, -13);
    ctx.quadraticCurveTo(52, -6, 34, -7);
    ctx.closePath();
    ctx.fillStyle = linearGradient(ctx, 28, -21, 62, -3, [[0, '#fff5bd'], [0.6, '#ffd65a'], [1, '#e2a324']]);
    ctx.fill();
    ctx.strokeStyle = '#54310d';
    ctx.stroke();
    // Bindfaden der Maske.
    ctx.strokeStyle = '#4f2b64';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(8, -5);
    ctx.quadraticCurveTo(-8, -10, -14, 4);
    ctx.stroke();
    eyes(ctx, 22, -16, 6.2, false, 0.4, outline);
    // Verschmitzter Blick.
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(14, -24);
    ctx.lineTo(29, -19);
    ctx.stroke();
    // Schimmerglanz.
    star(ctx, 45, -39, 4, 5, 1.4, '#fff6b3', 0);
    star(ctx, -37, 34, 4, 4, 1.1, '#fff6b3', 0.4);
  } else {
    // Demaskierter Täuscher.
    ctx.fillStyle = linearGradient(ctx, 28, -18, 52, 3, [[0, '#ffb647'], [1, '#d96624']]);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(29, -17);
    ctx.quadraticCurveTo(46, -18, 50, -7);
    ctx.quadraticCurveTo(44, 1, 36, -3);
    ctx.quadraticCurveTo(46, 2, 47, 7);
    ctx.quadraticCurveTo(34, 12, 28, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Freche Zunge.
    ctx.fillStyle = '#ff6e8d';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(35, 1);
    ctx.quadraticCurveTo(43, 8, 46, 14);
    ctx.quadraticCurveTo(39, 16, 34, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    eyes(ctx, 24, -18, 6.2, false, 0, outline);
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(16, -25);
    ctx.lineTo(32, -21);
    ctx.moveTo(15, -13);
    ctx.lineTo(31, -11);
    ctx.stroke();
    ctx.fillStyle = '#ffdd66';
    ctx.strokeStyle = outline;
    ctx.strokeRect(29, -30, 8, 6);
    ctx.fillRect(29, -30, 8, 6);
  }
  feet(ctx, -4, 8, 25, '#d17a2b');
}

function drawSchwarmvogel(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  tail(ctx, -17, 7, 2, 31, 0.62, '#dd5a3f', '#a43326');
  wings(ctx, up, 43, 39, 10.5, { fill: '#ff9272', fillDark: '#e36248', tip: '#b4382c', outline: OUTLINE });
  ellipse(ctx, 0, 4, 22, 18, bodyGrad(ctx, '#bf4434', '#ee7156', '#ffe0bd'), OUTLINE, 4.2);
  ellipse(ctx, 2, 9, 14, 10, hexToRgba('#fff1dd', 0.88));
  ellipse(ctx, 16, -10, 14.5, 13.5, bodyGrad(ctx, '#bf4434', '#ee7156', '#ffe6c9', -24, 4), OUTLINE, 4.2);
  ctx.fillStyle = '#ffd365';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(27, -11);
  ctx.lineTo(46, -6);
  ctx.lineTo(28, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  eyes(ctx, 21, -11, 4.8, hit, -0.3);
  feet(ctx, -4, 6, 20, '#f5a83a');
}

function drawKurvensegler(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  const p = up ? -1 : 1;
  tail(ctx, -19, 8, 4, 31, 0.52, '#b3874e', '#5b452f');
  // Lange geschwungene Schwingen.
  wing(ctx, -11, -3, -55, -4 + p * 35, 17, { fill: '#f2d7a1', fillDark: '#c99a56', tip: '#4b3d2d', outline: '#2d1d12' }, 4.4);
  wing(ctx, 9, -7, 52, -12 + p * 34, 16, { fill: '#f2d7a1', fillDark: '#c99a56', tip: '#4b3d2d', outline: '#2d1d12' }, 4.4);
  // Dunkle Flügelspitzen.
  ctx.save();
  ctx.strokeStyle = '#3a3026';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-42, -14 + p * 25);
  ctx.quadraticCurveTo(-52, -6 + p * 31, -55, -4 + p * 35);
  ctx.moveTo(41, -17 + p * 22);
  ctx.quadraticCurveTo(49, -14 + p * 28, 52, -12 + p * 34);
  ctx.stroke();
  ctx.restore();
  ellipse(ctx, 0, 4, 30, 21, bodyGrad(ctx, '#7a593a', '#c79a5a', '#f6e4c2'), OUTLINE, 4.4);
  ellipse(ctx, 3, 10, 19, 12, hexToRgba('#fff6e0', 0.8));
  ellipse(ctx, 22, -12, 16.5, 15.5, bodyGrad(ctx, '#86643f', '#d3aa6a', '#fff3da', -28, 4), OUTLINE, 4.2);
  // Weißes Gesicht.
  ellipse(ctx, 28, -10, 10, 11, '#fff6e3', OUTLINE, 3.2);
  // Raubvogel-Schnabel.
  ctx.fillStyle = linearGradient(ctx, 34, -16, 58, -2, [[0, '#ffd76a'], [1, '#df8c28']]);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(34, -17);
  ctx.quadraticCurveTo(48, -21, 53, -10);
  ctx.quadraticCurveTo(58, -8, 55, -2);
  ctx.quadraticCurveTo(49, -4, 41, -4);
  ctx.quadraticCurveTo(38, -1, 34, -3);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  eyes(ctx, 29, -13, 5.6, hit, 0);
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(20, -21);
  ctx.lineTo(35, -17);
  ctx.stroke();
  feet(ctx, -5, 8, 24, '#e29a31');
}

function drawSturmvogel(ctx: CanvasRenderingContext2D, frame: number): void {
  const up = frame !== 1;
  const hit = frame === 2;
  const outline = '#16153c';
  tail(ctx, -20, 8, 3, 36, 0.3, '#4c4fb2', '#22244f', outline);
  wings(ctx, up, 50, 45, 14, { fill: '#8085f0', fillDark: '#4e52b8', tip: '#25275d', outline });
  // Blitzzeichnung auf den Schwingen.
  ctx.save();
  ctx.strokeStyle = '#ffe36c';
  ctx.lineWidth = 3;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-22, -3);
  ctx.lineTo(-29, -14);
  ctx.lineTo(-24, -17);
  ctx.lineTo(-31, -27);
  ctx.moveTo(22, -11);
  ctx.lineTo(27, -21);
  ctx.lineTo(22, -24);
  ctx.lineTo(29, -34);
  ctx.stroke();
  ctx.restore();
  ellipse(ctx, 0, 4, 27, 23, bodyGrad(ctx, '#3f429e', '#5c60cc', '#aab0ff'), outline, 4.4);
  ellipse(ctx, 1, 12, 17, 12, hexToRgba('#c1c6ff', 0.52));
  // Brustblitz.
  ctx.fillStyle = '#ffe06a';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(7, -2);
  ctx.lineTo(-2, 9);
  ctx.lineTo(4, 9);
  ctx.lineTo(0, 21);
  ctx.lineTo(12, 7);
  ctx.lineTo(6, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ellipse(ctx, 18, -14, 18, 17, bodyGrad(ctx, '#3f429e', '#676be0', '#b8baff', -32, 4), outline, 4.4);
  // Wolkenhaube.
  ctx.fillStyle = '#6f73d8';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.moveTo(4, -28);
  ctx.quadraticCurveTo(2, -43, 15, -38);
  ctx.quadraticCurveTo(26, -42, 30, -29);
  ctx.quadraticCurveTo(20, -35, 14, -29);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Dunkler Sturm-Schnabel.
  ctx.fillStyle = linearGradient(ctx, 30, -19, 56, -5, [[0, '#c6c4f2'], [1, '#6769a4']]);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.8;
  ctx.beginPath();
  ctx.moveTo(31, -18);
  ctx.quadraticCurveTo(48, -20, 56, -10);
  ctx.quadraticCurveTo(46, -8, 33, -7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  if (hit) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 3.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(20, -20);
    ctx.lineTo(28, -12);
    ctx.moveTo(28, -20);
    ctx.lineTo(20, -12);
    ctx.stroke();
  } else {
    ellipse(ctx, 24, -16, 6.2, 6.6, '#fff478', '#231f4c', 3);
    ellipse(ctx, 25, -16, 3.4, 4.1, '#2a1f5a');
    ellipse(ctx, 23.6, -17.8, 1.3, 1.3, '#ffffff');
  }
  // Elektrische Funken.
  ctx.strokeStyle = '#f9ea84';
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, -40);
  ctx.lineTo(0, -46);
  ctx.moveTo(0, -40);
  ctx.lineTo(-4, -43);
  ctx.moveTo(35, -27);
  ctx.lineTo(40, -32);
  ctx.moveTo(40, -24);
  ctx.lineTo(45, -25);
  ctx.stroke();
  feet(ctx, -4, 8, 25, '#d7b24c');
}

export function paintTarget(
  ctx: CanvasRenderingContext2D,
  type: TargetTypeId,
  variant = 0,
  frame = 0,
): void {
  const size = TARGET_TEXTURE_SIZE;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.lineJoin = 'round';
  switch (type) {
    case 'moorflatterer':
      drawMoorflatterer(ctx, frame);
      break;
    case 'schnellfeder':
      drawSchnellfeder(ctx, frame);
      break;
    case 'korkenzieher':
      drawKorkenzieher(ctx, frame);
      break;
    case 'panzerpelz':
      drawPanzerpelz(ctx, variant, frame);
      break;
    case 'goldschnabel':
      drawGoldschnabel(ctx, frame);
      break;
    case 'nebelfluesterer':
      drawNebelfluesterer(ctx, frame);
      break;
    case 'taeuscher':
      drawTaeuscher(ctx, variant, frame);
      break;
    case 'schwarmvogel':
      drawSchwarmvogel(ctx, frame);
      break;
    case 'kurvensegler':
      drawKurvensegler(ctx, frame);
      break;
    case 'sturmvogel':
      drawSturmvogel(ctx, frame);
      break;
    default:
      break;
  }
  ctx.restore();
}

// Kleine Hilfsfunktion, damit der Panzerpelz-Stufenwechsel im UI-Legendium hübsch bleibt.
export function targetPreviewDataUrl(type: TargetTypeId, size = 96): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';
  paintTarget(ctx, type, 3, 0);
  return canvas.toDataURL('image/png');
}
