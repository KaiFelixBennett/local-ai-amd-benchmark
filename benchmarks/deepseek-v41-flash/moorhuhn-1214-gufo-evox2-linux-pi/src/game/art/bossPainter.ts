import type { BossId } from '../../config/bosses';
import { ellipse, hexToRgba, linearGradient, radialGradient, star } from './common';

export const BOSS_TEXTURE_SIZE = 280;

const INK = '#1f1510';

interface BigWing {
  fill: string;
  fillDark: string;
  tip: string;
  outline: string;
}

function bossWing(
  ctx: CanvasRenderingContext2D,
  rootX: number,
  rootY: number,
  tipX: number,
  tipY: number,
  width: number,
  colors: BigWing,
  lw = 6.5,
  ribs = 4,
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
  ctx.quadraticCurveTo(mx - ox, my - oy, rootX, rootY);
  ctx.closePath();
  const grad = ctx.createLinearGradient(rootX, rootY, tipX, tipY);
  grad.addColorStop(0, colors.fillDark);
  grad.addColorStop(0.45, colors.fill);
  grad.addColorStop(1, colors.tip);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = lw;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // Federn / Rippen.
  ctx.save();
  ctx.strokeStyle = hexToRgba(colors.tip, 0.55);
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  for (let i = 1; i <= ribs; i++) {
    const t = i / (ribs + 1);
    const px = rootX + (tipX - rootX) * t;
    const py = rootY + (tipY - rootY) * t;
    const spread = width * (0.5 - t * 0.22);
    ctx.beginPath();
    ctx.moveTo(px - ox * 0.15, py - oy * 0.15);
    ctx.lineTo(px + (nx / norm) * spread, py + (ny / norm) * spread);
    ctx.stroke();
  }
  ctx.strokeStyle = hexToRgba('#ffffff', 0.22);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(rootX * 0.8 + tipX * 0.2, rootY * 0.8 + tipY * 0.2);
  ctx.quadraticCurveTo(mx + ox * 0.65, my + oy * 0.65, mx + ox * 0.2 + (tipX - mx) * 0.4, my + oy * 0.2 + (tipY - my) * 0.4);
  ctx.stroke();
  ctx.restore();
}

function bigEyes(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  frame: number,
  pupil = '#1c1210',
  iris = '#fff6d7',
): void {
  if (frame === 2) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.55, y - r * 0.55);
    ctx.lineTo(x + r * 0.55, y + r * 0.55);
    ctx.moveTo(x + r * 0.55, y - r * 0.55);
    ctx.lineTo(x - r * 0.55, y + r * 0.55);
    ctx.stroke();
    return;
  }
  ellipse(ctx, x, y, r, r * 1.06, iris, INK, 4.2);
  ellipse(ctx, x + r * 0.25, y, r * 0.44, r * 0.5, pupil);
  ellipse(ctx, x + r * 0.08, y - r * 0.25, r * 0.16, r * 0.16, '#ffffff');
}

function foot(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x - 4, y + 30);
  ctx.moveTo(x - 4, y + 30);
  ctx.lineTo(x - 22, y + 42);
  ctx.moveTo(x - 4, y + 30);
  ctx.lineTo(x + 18, y + 40);
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, y + 2);
  ctx.lineTo(x - 3, y + 28);
  ctx.moveTo(x - 3, y + 28);
  ctx.lineTo(x - 18, y + 37);
  ctx.moveTo(x - 3, y + 28);
  ctx.lineTo(x + 14, y + 35);
  ctx.stroke();
}

function drawPanzerkoloss(ctx: CanvasRenderingContext2D, phase: number, frame: number): void {
  const up = frame !== 1;
  const pY = up ? -1 : 1;
  const armor = phase; // 1 = volle Rüstung, 2 = gebrochen, 3 = frei
  // Schwere Stahlschwingen.
  bossWing(ctx, -29, -6, -98, -22 + pY * 55, 31, { fill: '#8e8371', fillDark: '#5e5b53', tip: '#302e2b', outline: INK }, 6.5, 4);
  bossWing(ctx, 24, -14, 94, -28 + pY * 55, 29, { fill: '#a59a85', fillDark: '#736e61', tip: '#34322e', outline: INK }, 6.5, 4);
  if (armor === 1) {
    // Nietenschienen an den Schwingen.
    ctx.strokeStyle = '#c9b88a';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-67, -24 + pY * 30);
    ctx.lineTo(-86, -20 + pY * 44);
    ctx.moveTo(66, -28 + pY * 30);
    ctx.lineTo(84, -26 + pY * 44);
    ctx.stroke();
  }
  // Schwanz.
  for (let i = 0; i < 3; i++) {
    ctx.save();
    ctx.translate(-40, 12);
    ctx.rotate(0.14 + (i - 1) * 0.22);
    ellipse(ctx, -36, i * 4, 40, 15, linearGradient(ctx, -78, 0, 0, 0, [[0, '#4f4d45'], [0.6, '#878072'], [1, '#b4a890']]), INK, 5.4);
    ctx.restore();
  }
  // Massiger Körper.
  ellipse(
    ctx,
    0,
    14,
    58,
    52,
    radialGradient(ctx, -14, -8, 8, 78, [[0, '#d3bb8a'], [0.45, '#a58c62'], [1, '#685b48']]),
    INK,
    7,
  );
  ellipse(ctx, 6, 28, 38, 28, hexToRgba('#ead5aa', 0.62));
  // Rüstung.
  if (armor <= 2) {
    const plate = linearGradient(ctx, -38, -14, 42, 52, [[0, '#d6d0be'], [0.45, '#989486'], [1, '#4f4e46']]);
    ctx.fillStyle = plate;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-42, 0);
    ctx.quadraticCurveTo(-58, 24, -38, 46);
    ctx.quadraticCurveTo(-10, 66, 28, 48);
    ctx.quadraticCurveTo(58, 28, 36, 4);
    ctx.quadraticCurveTo(0, -10, -42, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Rostflecken.
    ellipse(ctx, -6, 26, 24, 16, hexToRgba('#8f4a27', 0.34));
    ellipse(ctx, 27, 22, 11, 9, hexToRgba('#8f4a27', 0.3));
    // Nieten.
    for (const [nx, ny] of [
      [-27, 14],
      [10, 10],
      [24, 32],
      [-12, 46],
    ] as Array<[number, number]>) {
      ellipse(ctx, nx, ny, 5, 5, '#e6d18f', '#4d3d26', 2);
    }
    if (armor === 2) {
      ctx.strokeStyle = '#2b2924';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-15, 0);
      ctx.lineTo(-5, 14);
      ctx.lineTo(-13, 23);
      ctx.lineTo(-1, 37);
      ctx.moveTo(21, 7);
      ctx.lineTo(12, 19);
      ctx.lineTo(18, 28);
      ctx.stroke();
    }
  } else {
    // Zerfetzter Schal.
    ctx.fillStyle = '#b55934';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(-34, 12);
    ctx.quadraticCurveTo(-12, 0, 18, 5);
    ctx.lineTo(14, 20);
    ctx.quadraticCurveTo(-8, 16, -38, 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Kopf.
  ellipse(ctx, 38, -38, 43, 41, radialGradient(ctx, 22, -52, 8, 62, [[0, '#e0c590'], [0.5, '#b2915f'], [1, '#705d48']]), INK, 7);
  // Bartige Backe.
  ctx.fillStyle = '#6d5b47';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(14, -22);
  ctx.lineTo(24, -8);
  ctx.lineTo(35, -2);
  ctx.lineTo(48, -8);
  ctx.lineTo(57, -24);
  ctx.quadraticCurveTo(34, -14, 14, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Topfhelm.
  if (armor === 1 || armor === 2) {
    ctx.save();
    ctx.translate(30, -55);
    ctx.rotate(0.05);
    const metal = linearGradient(ctx, -36, -26, 38, 30, [[0, '#e9e3d2'], [0.4, '#a09b8e'], [1, '#53514a']]);
    ctx.fillStyle = metal;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 6.5;
    ctx.beginPath();
    ctx.moveTo(-38, -16);
    ctx.lineTo(38, -20);
    ctx.lineTo(47, 6);
    ctx.lineTo(42, 31);
    ctx.lineTo(-44, 33);
    ctx.lineTo(-48, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ellipse(ctx, 0, -22, 36, 18, 'rgba(0,0,0,0)', INK, 7);
    ctx.strokeStyle = '#b6af9d';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -22, 36, Math.PI, Math.PI * 2);
    ctx.stroke();
    ellipse(ctx, -16, -6, 17, 8, hexToRgba('#ffffff', 0.32));
    if (armor === 2) {
      ctx.strokeStyle = '#2e2c27';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(8, -17);
      ctx.lineTo(15, -1);
      ctx.lineTo(9, 10);
      ctx.lineTo(22, 22);
      ctx.stroke();
    }
    ctx.restore();
  } else if (armor === 3) {
    // Zottelige Haube.
    ctx.fillStyle = '#8e6e4c';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(18, -76);
    ctx.quadraticCurveTo(12, -95, 28, -88);
    ctx.lineTo(38, -98);
    ctx.quadraticCurveTo(42, -86, 48, -89);
    ctx.lineTo(60, -78);
    ctx.quadraticCurveTo(48, -86, 40, -75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  // Schnabel.
  ctx.fillStyle = linearGradient(ctx, 54, -46, 100, -28, [[0, '#ffd068'], [0.55, '#eea13e'], [1, '#bd6322']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(66, -46);
  ctx.quadraticCurveTo(94, -56, 112, -38);
  ctx.quadraticCurveTo(102, -25, 72, -27);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(70, -26);
  ctx.quadraticCurveTo(94, -22, 104, -33);
  ctx.quadraticCurveTo(94, -8, 64, -15);
  ctx.closePath();
  ctx.fillStyle = frame === 2 ? '#b2462a' : '#dc792c';
  ctx.fill();
  ctx.stroke();
  const eyeIris = armor === 3 ? '#ff8b55' : '#fff3cc';
  bigEyes(ctx, 50, -48, 13, frame, armor === 3 ? '#4c0f08' : '#231a12', eyeIris);
  // Braue.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(31, -64);
  ctx.lineTo(67, -55);
  ctx.stroke();
  foot(ctx, -14, 62, '#e79a36');
  foot(ctx, 22, 64, '#e79a36');
  // Dampf.
  if (armor === 3) {
    for (let i = 0; i < 3; i++) {
      ellipse(ctx, 80 + i * 15, -82 - i * 7, 11 - i * 2, 8 - i, hexToRgba('#ffe3b3', 0.35));
    }
  }
}

function drawWindschnitter(ctx: CanvasRenderingContext2D, phase: number, frame: number): void {
  const up = frame !== 1;
  const pY = up ? -1 : 1;
  const outline = '#221232';
  // Akrobatische Schwalbenschwingen.
  bossWing(ctx, -22, -9, -104, -24 + pY * 54, 24, { fill: '#f08d57', fillDark: '#d35c40', tip: '#4b2d66', outline }, 6.2, 4);
  bossWing(ctx, 22, -15, 99, -30 + pY * 52, 23, { fill: '#f29b60', fillDark: '#d75f42', tip: '#4b2d66', outline }, 6.2, 4);
  // Energiebögen.
  if (phase >= 2) {
    ctx.strokeStyle = hexToRgba(phase >= 3 ? '#ffe36d' : '#ffb36d', 0.55);
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-80, -10 + pY * 26, 30, -1.1, 0.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(78, -12 + pY * 26, 28, Math.PI - 0.8, Math.PI + 1.1);
    ctx.stroke();
  }
  // Lange Gabelschwanzfedern.
  for (let i = 0; i < 2; i++) {
    ctx.save();
    ctx.translate(-40, 16);
    ctx.rotate(0.12 + i * 0.24);
    ctx.fillStyle = linearGradient(ctx, -88, 0, 0, 0, [[0, '#4b2d66'], [0.6, '#a54c50'], [1, '#ee8050']]);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 5.5;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.quadraticCurveTo(-52, -26, -96, -2);
    ctx.quadraticCurveTo(-54, 6, 0, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  // Schlanker Körper.
  ctx.save();
  ctx.rotate(-0.14);
  ellipse(ctx, 0, 8, 52, 38, linearGradient(ctx, -30, -28, 30, 44, [[0, '#ffb46b'], [0.48, '#ec7a4d'], [1, '#a83e4c']]), INK, 7);
  ellipse(ctx, 8, 22, 33, 18, hexToRgba('#fff0cf', 0.75));
  ctx.restore();
  // Brust-Federkleid.
  ctx.strokeStyle = hexToRgba('#ffe2b3', 0.6);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-18 + i * 12, 16 + i * 4);
    ctx.quadraticCurveTo(-8 + i * 12, 28 + i * 4, 4 + i * 12, 20 + i * 4);
    ctx.stroke();
  }
  // Kopf mit Fliegerbrille.
  ellipse(ctx, 38, -30, 34, 33, linearGradient(ctx, 15, -56, 55, 0, [[0, '#ffc17a'], [0.55, '#f18858'], [1, '#b44c4c']]), INK, 7);
  // Schal / Schleife.
  ctx.fillStyle = phase >= 3 ? '#ffe36d' : '#702f85';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(14, -12);
  ctx.quadraticCurveTo(-18, -4, -40, -22);
  ctx.lineTo(-28, -6);
  ctx.lineTo(-50, 2);
  ctx.quadraticCurveTo(-20, 8, 14, 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Haube.
  ctx.fillStyle = '#572d76';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(24, -58);
  ctx.lineTo(10, -82);
  ctx.lineTo(34, -66);
  ctx.lineTo(34, -86);
  ctx.lineTo(48, -64);
  ctx.lineTo(58, -76);
  ctx.lineTo(60, -52);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Brille.
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(46, -38, 13, 0, Math.PI * 2);
  ctx.stroke();
  ellipse(ctx, 46, -38, 11, 11, phase >= 3 ? '#ffe36d' : '#9ee7ff', INK, 3);
  ctx.fillStyle = hexToRgba('#ffffff', 0.55);
  ellipse(ctx, 42, -42, 3.4, 3.4, hexToRgba('#ffffff', 0.7));
  if (frame === 2) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.4;
    ctx.beginPath();
    ctx.moveTo(41, -43);
    ctx.lineTo(51, -33);
    ctx.moveTo(51, -43);
    ctx.lineTo(41, -33);
    ctx.stroke();
  } else {
    ellipse(ctx, 47, -38, 4.2, 5.4, '#1a1220');
  }
  ctx.strokeStyle = '#3a203f';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(26, -50);
  ctx.lineTo(70, -42);
  ctx.stroke();
  // Laneger Schnabel.
  ctx.fillStyle = linearGradient(ctx, 60, -40, 102, -20, [[0, '#fff0bc'], [0.5, '#ffcf66'], [1, '#e18b2d']]);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(64, -34);
  ctx.quadraticCurveTo(92, -36, 102, -22);
  ctx.quadraticCurveTo(84, -18, 64, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  foot(ctx, -6, 44, '#f4a03b');
  foot(ctx, 20, 46, '#f4a03b');
  // Funken.
  if (phase >= 3) {
    for (let i = 0; i < 3; i++) {
      star(ctx, -44 + i * 42, 66 - i * 18, 4, 8, 2.2, hexToRgba('#ffe36d', 0.85), i * 0.3);
    }
  }
}

function drawSchattenruf(ctx: CanvasRenderingContext2D, phase: number, frame: number): void {
  const up = frame !== 1;
  const pY = up ? -1 : 1;
  const outline = '#120f2e';
  // Geisterhafte Schwingen.
  bossWing(ctx, -26, -10, -106, -32 + pY * 58, 34, { fill: '#7b6ee9', fillDark: '#463ba1', tip: '#1e1a4f', outline }, 6.4, 5);
  bossWing(ctx, 24, -18, 102, -36 + pY * 57, 32, { fill: '#8c82f5', fillDark: '#4c42ae', tip: '#201c54', outline }, 6.4, 5);
  // Mondzeichnungen auf den Schwingen.
  ctx.strokeStyle = hexToRgba('#c4f5ef', 0.6);
  ctx.lineWidth = 3.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(-77, -26 + pY * 38, 14, -1.4, 1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(76, -30 + pY * 37, 13, Math.PI - 1.0, Math.PI + 1.4);
  ctx.stroke();
  // Nebelschweif.
  for (let i = 0; i < 4; i++) {
    ctx.strokeStyle = hexToRgba(i % 2 === 0 ? '#8b83ef' : '#4842ad', 0.8 - i * 0.1);
    ctx.lineWidth = 11 - i * 2;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-34, 24 + i * 6);
    ctx.bezierCurveTo(-64, 34 + i * 7, -74, 58 + i * 6, -98, 48 + i * 8);
    ctx.stroke();
  }
  // Großer Nachteulenkörper.
  ellipse(ctx, 0, 16, 59, 54, radialGradient(ctx, -14, -6, 8, 82, [[0, '#a6a0ff'], [0.45, '#635dd1'], [1, '#25215d']]), outline, 7);
  ellipse(ctx, 4, 30, 37, 27, hexToRgba('#b9b8ff', 0.35));
  // Sternenmuster auf der Brust.
  star(ctx, 0, 34, 5, 15, 6.5, hexToRgba('#d9fbff', 0.65), Math.PI / 2);
  star(ctx, -27, 18, 4, 6, 2, hexToRgba('#d9fbff', 0.5), 0.3);
  star(ctx, 30, 20, 4, 5, 1.7, hexToRgba('#d9fbff', 0.5), 0.8);
  // Kopf.
  ellipse(ctx, 34, -34, 46, 43, radialGradient(ctx, 18, -48, 8, 65, [[0, '#b4b0ff'], [0.45, '#6964dc'], [1, '#29235f']]), outline, 7);
  // Ohrenbüschel.
  ctx.fillStyle = '#534fc2';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(4, -64);
  ctx.lineTo(-12, -92);
  ctx.lineTo(18, -76);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(42, -74);
  ctx.lineTo(56, -98);
  ctx.lineTo(64, -68);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Leuchtende Augen.
  const glowColor = phase >= 3 ? '#ffcf6e' : '#a9fff2';
  ellipse(ctx, 20, -38, 15, 16, glowColor, outline, 3.4);
  ellipse(ctx, 48, -38, 15, 16, glowColor, outline, 3.4);
  if (frame === 2) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(13, -45);
    ctx.lineTo(28, -30);
    ctx.moveTo(28, -45);
    ctx.lineTo(13, -30);
    ctx.moveTo(41, -45);
    ctx.lineTo(56, -30);
    ctx.moveTo(56, -45);
    ctx.lineTo(41, -30);
    ctx.stroke();
  } else {
    ellipse(ctx, 21, -38, 6.4, 10.5, '#18163d');
    ellipse(ctx, 47, -38, 6.4, 10.5, '#18163d');
    ellipse(ctx, 19.5, -42, 2.2, 2.6, '#ffffff');
    ellipse(ctx, 45.5, -42, 2.2, 2.6, '#ffffff');
  }
  // Silberner Schnabel.
  ctx.fillStyle = linearGradient(ctx, 34, -28, 70, -6, [[0, '#e6e2ff'], [1, '#7776c0']]);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5.2;
  ctx.beginPath();
  ctx.moveTo(34, -25);
  ctx.lineTo(64, -13);
  ctx.lineTo(38, -8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  foot(ctx, -8, 62, '#b3aa4f');
  foot(ctx, 18, 64, '#b3aa4f');
  // Illusionsgesichter.
  if (phase >= 2) {
    const ghostCount = phase >= 3 ? 3 : 2;
    for (let i = 0; i < ghostCount; i++) {
      ctx.save();
      ctx.globalAlpha = 0.32 - i * 0.05;
      ctx.translate(-88 + i * 176, -8 + i * 20);
      ellipse(ctx, 0, 0, 31, 30, '#c2c0ff');
      ellipse(ctx, -8, -3, 7, 8, '#11102f');
      ellipse(ctx, 9, -3, 7, 8, '#11102f');
      ctx.restore();
    }
  }
  // Glühende Staubpunkte.
  for (let i = 0; i < 6; i++) {
    ellipse(ctx, -76 + i * 31, 72 + (i % 2) * 14, 2.6, 2.6, hexToRgba(glowColor, 0.55));
  }
}

export function paintBoss(
  ctx: CanvasRenderingContext2D,
  bossId: BossId,
  phase: number,
  frame: number,
): void {
  const size = BOSS_TEXTURE_SIZE;
  ctx.clearRect(0, 0, size, size);
  ctx.save();
  ctx.translate(size / 2, size / 2);
  ctx.lineJoin = 'round';
  const safePhase = Math.max(1, Math.min(3, phase));
  if (bossId === 'panzerkoloss') drawPanzerkoloss(ctx, safePhase, frame);
  else if (bossId === 'windschnitter') drawWindschnitter(ctx, safePhase, frame);
  else drawSchattenruf(ctx, safePhase, frame);
  ctx.restore();
}
