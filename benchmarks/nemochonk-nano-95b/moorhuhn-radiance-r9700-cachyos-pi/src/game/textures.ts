import Phaser from 'phaser';
import { TARGETS } from '../config';
import type { TargetKind } from '../types';

type CanvasDraw = (ctx: CanvasRenderingContext2D, width: number, height: number) => void;

function texture(scene: Phaser.Scene, key: string, width: number, height: number, draw: CanvasDraw): void {
  if (scene.textures.exists(key)) return;
  const canvas = scene.textures.createCanvas(key, width, height);
  if (!canvas) return;
  const ctx = canvas.getContext();
  ctx.clearRect(0, 0, width, height);
  draw(ctx, width, height);
  canvas.refresh();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke = '#263b3a', line = 4): void {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (line > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = line; ctx.stroke(); }
}

function line(ctx: CanvasRenderingContext2D, points: number[][], color: string, width = 4): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

function polygon(ctx: CanvasRenderingContext2D, points: number[][], fill: string, stroke = '#263b3a', width = 4): void {
  ctx.beginPath();
  points.forEach(([x, y], index) => index === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  if (width > 0) { ctx.strokeStyle = stroke; ctx.lineWidth = width; ctx.stroke(); }
}

function sparkle(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string): void {
  polygon(ctx, [[x, y - size], [x + size * .22, y - size * .22], [x + size, y], [x + size * .22, y + size * .22], [x, y + size], [x - size * .22, y + size * .22], [x - size, y], [x - size * .22, y - size * .22]], color, 'transparent', 0);
}

function drawBird(ctx: CanvasRenderingContext2D, kind: TargetKind, flap: boolean, armorStage = 3): void {
  const def = TARGETS[kind];
  const boss = kind.startsWith('boss-');
  const cx = boss ? 150 : 90;
  const cy = boss ? 132 : 82;
  const bodyColor = def.color;
  const accent = def.accent;
  const outline = '#253a3a';
  ctx.save();
  if (boss) ctx.scale(1.65, 1.65);
  const bx = boss ? 90 : cx;
  const by = boss ? 80 : cy;
  // Soft shadow and tail feathers give every silhouette a readable cartoon outline.
  ctx.globalAlpha = .18;
  ellipse(ctx, bx - 8, by + 35, 39, 10, '#102d31', 'transparent', 0);
  ctx.globalAlpha = 1;
  polygon(ctx, [[bx - 29, by + 3], [bx - 57, by - 10], [bx - 49, by + 10], [bx - 62, by + 20], [bx - 25, by + 22]], bodyColor, outline);
  const wingY = flap ? by - 28 : by + 2;
  // Far wing.
  ctx.beginPath();
  ctx.moveTo(bx - 8, by - 4);
  ctx.quadraticCurveTo(bx - 42, wingY - 20, bx - 61, wingY + 4);
  ctx.quadraticCurveTo(bx - 34, wingY + 22, bx + 2, by + 14);
  ctx.closePath();
  ctx.fillStyle = accent;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.stroke();
  // Body, head and face.
  ellipse(ctx, bx, by + 7, 34, 29, bodyColor, outline);
  ellipse(ctx, bx + 24, by - 17, 23, 22, bodyColor, outline);
  polygon(ctx, [[bx + 42, by - 20], [bx + 65, by - 12], [bx + 42, by - 5]], '#f6c85f', outline, 3);
  ellipse(ctx, bx + 31, by - 23, 7, 8, '#fff9df', outline, 2);
  ellipse(ctx, bx + 33, by - 23, 3, 4, outline, 'transparent', 0);
  // Near wing, with individual feather notches.
  ctx.beginPath();
  ctx.moveTo(bx - 12, by + 2);
  ctx.quadraticCurveTo(bx - 38, wingY + 22, bx - 54, wingY + 48);
  ctx.quadraticCurveTo(bx - 14, wingY + 38, bx + 17, by + 18);
  ctx.closePath();
  ctx.fillStyle = bodyColor;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.stroke();
  line(ctx, [[bx - 34, wingY + 24], [bx - 20, by + 15]], accent, 3);
  line(ctx, [[bx - 20, wingY + 32], [bx - 5, by + 16]], accent, 3);
  // Feet.
  line(ctx, [[bx - 8, by + 33], [bx - 12, by + 45], [bx - 22, by + 47]], '#d78b4e', 4);
  line(ctx, [[bx + 10, by + 33], [bx + 14, by + 45], [bx + 24, by + 46]], '#d78b4e', 4);
  if (kind === 'schnellfeder') {
    line(ctx, [[bx - 70, by - 22], [bx - 43, by - 22]], '#ffd58a', 3);
    line(ctx, [[bx - 76, by - 10], [bx - 48, by - 10]], '#ffd58a', 3);
  }
  if (kind === 'korkenzieher') {
    ctx.beginPath(); ctx.arc(bx - 48, by + 30, 18, 0, Math.PI * 1.7); ctx.strokeStyle = accent; ctx.lineWidth = 5; ctx.stroke();
  }
  if (kind === 'goldschnabel' || kind === 'boss-akrobat') {
    sparkle(ctx, bx - 42, by - 40, 12, '#fff4a8'); sparkle(ctx, bx + 48, by + 25, 9, '#fff4a8');
    polygon(ctx, [[bx + 8, by - 39], [bx + 16, by - 55], [bx + 24, by - 39], [bx + 34, by - 53], [bx + 39, by - 32]], '#ffd45e', outline, 2);
  }
  if (kind === 'nebelfluesterer' || kind === 'boss-nacht') {
    ctx.globalAlpha = .45;
    ellipse(ctx, bx - 20, by + 8, 58, 18, '#e2fff4', 'transparent', 0);
    ellipse(ctx, bx + 28, by + 25, 48, 13, '#e2fff4', 'transparent', 0);
    ctx.globalAlpha = 1;
  }
  if (kind === 'taeuscher') {
    ctx.strokeStyle = '#fff0b0'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by + 5, 45, 0, Math.PI * 2); ctx.stroke();
    polygon(ctx, [[bx + 12, by - 37], [bx + 38, by - 37], [bx + 25, by - 20]], '#fff0b0', outline, 2);
  }
  if (kind === 'sturmvogel') {
    polygon(ctx, [[bx + 4, by - 42], [bx - 8, by - 18], [bx + 5, by - 18], [bx - 5, by + 4], [bx + 20, by - 28], [bx + 7, by - 28]], '#d9edff', outline, 2);
  }
  if (kind === 'panzerpelz' || kind === 'boss-gepanzert') {
    const plates = armorStage >= 3 ? 3 : armorStage === 2 ? 2 : 1;
    for (let i = 0; i < plates; i += 1) {
      const px = bx - 21 + i * 19;
      ctx.beginPath(); ctx.roundRect(px, by - 2 + (i % 2) * 7, 22, 30, 6); ctx.fillStyle = i % 2 ? '#c5a76c' : '#8da99a'; ctx.fill(); ctx.strokeStyle = outline; ctx.lineWidth = 3; ctx.stroke();
      ellipse(ctx, px + 11, by + 8 + (i % 2) * 7, 2.5, 2.5, '#fff0b0', 'transparent', 0);
    }
    if (armorStage < 3) line(ctx, [[bx - 30, by - 12], [bx + 25, by + 30]], '#f4d58a', 3);
  }
  if (kind === 'boss-akrobat') {
    line(ctx, [[bx - 28, by - 20], [bx - 62, by - 42], [bx - 76, by - 28]], '#ffe09a', 7);
  }
  if (kind === 'boss-nacht') {
    ellipse(ctx, bx + 25, by - 17, 27, 24, '#31335f', outline, 3);
    sparkle(ctx, bx + 31, by - 23, 6, '#b9f4e5');
  }
  ctx.restore();
}

function drawEnvironment(ctx: CanvasRenderingContext2D, kind: string): void {
  const dark = '#293d3b';
  switch (kind) {
    case 'windmill':
      line(ctx, [[50, 105], [50, 42]], '#76513b', 8); ellipse(ctx, 50, 42, 10, 10, '#e7b76b', dark, 3);
      for (let i = 0; i < 4; i += 1) { ctx.save(); ctx.translate(50, 42); ctx.rotate(i * Math.PI / 2); polygon(ctx, [[0, 0], [8, -38], [20, -32], [10, 5]], '#f1d49a', dark, 3); ctx.restore(); }
      break;
    case 'lantern':
      line(ctx, [[50, 10], [50, 30]], dark, 4); ctx.beginPath(); ctx.roundRect(29, 30, 42, 55, 8); ctx.fillStyle = '#f6c86b'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 5; ctx.stroke(); ellipse(ctx, 50, 57, 10, 17, '#fff2b0', 'transparent', 0); line(ctx, [[29, 45], [71, 45]], dark, 4); break;
    case 'cans':
      for (let i = 0; i < 3; i += 1) { ctx.beginPath(); ctx.roundRect(18 + i * 25, 48 - i * 8, 20, 42, 4); ctx.fillStyle = i === 1 ? '#e78ca8' : '#8dc9e8'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 3; ctx.stroke(); } break;
    case 'sign':
      line(ctx, [[50, 110], [50, 45]], '#76513b', 8); polygon(ctx, [[15, 20], [85, 20], [75, 58], [25, 58]], '#c58b58', dark, 4); line(ctx, [[29, 35], [70, 35]], '#f1d49a', 4); line(ctx, [[34, 45], [62, 45]], '#f1d49a', 4); break;
    case 'bell':
      ctx.beginPath(); ctx.moveTo(25, 75); ctx.quadraticCurveTo(30, 25, 50, 25); ctx.quadraticCurveTo(70, 25, 75, 75); ctx.closePath(); ctx.fillStyle = '#e7b76b'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 5; ctx.stroke(); ellipse(ctx, 50, 79, 9, 9, '#f6d58a', dark, 3); break;
    case 'scarecrow':
      line(ctx, [[50, 110], [50, 30]], '#76513b', 7); line(ctx, [[15, 52], [85, 52]], '#76513b', 7); ellipse(ctx, 50, 30, 18, 18, '#e7b76b', dark, 4); polygon(ctx, [[25, 22], [75, 22], [62, 5], [38, 5]], '#6f8f82', dark, 3); line(ctx, [[35, 30], [43, 30]], dark, 3); line(ctx, [[57, 30], [65, 30]], dark, 3); break;
    case 'pumpkin':
      ellipse(ctx, 50, 70, 34, 28, '#e98b4e', dark, 4); ellipse(ctx, 50, 70, 15, 28, '#f2a65a', 'transparent', 0); line(ctx, [[50, 42], [56, 25]], '#6f8f82', 7); polygon(ctx, [[35, 65], [45, 65], [40, 75]], dark, 'transparent', 0); polygon(ctx, [[55, 65], [65, 65], [60, 75]], dark, 'transparent', 0); break;
    case 'mushroom':
      ctx.beginPath(); ctx.roundRect(40, 55, 20, 48, 8); ctx.fillStyle = '#f1d49a'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); ctx.arc(50, 52, 35, Math.PI, 0); ctx.lineTo(85, 58); ctx.lineTo(15, 58); ctx.closePath(); ctx.fillStyle = '#b58be8'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 4; ctx.stroke(); sparkle(ctx, 35, 40, 5, '#f5d8ff'); sparkle(ctx, 62, 32, 4, '#f5d8ff'); break;
    case 'water':
      ctx.beginPath(); ctx.ellipse(50, 72, 45, 20, 0, 0, Math.PI * 2); ctx.fillStyle = '#548f9b'; ctx.fill(); ctx.strokeStyle = '#b9e4df'; ctx.lineWidth = 3; ctx.stroke(); line(ctx, [[20, 68], [38, 64], [54, 68], [76, 64]], '#b9e4df', 3); break;
    case 'bucket':
      polygon(ctx, [[25, 35], [75, 35], [66, 95], [34, 95]], '#8da99a', dark, 4); ctx.beginPath(); ctx.arc(50, 35, 27, Math.PI, 0); ctx.strokeStyle = '#d5c08a'; ctx.lineWidth = 4; ctx.stroke(); line(ctx, [[32, 53], [68, 53]], '#d5c08a', 3); break;
    case 'treehole':
      ellipse(ctx, 50, 55, 40, 48, '#76513b', dark, 5); ellipse(ctx, 50, 58, 20, 27, '#253a3a', 'transparent', 0); line(ctx, [[20, 25], [35, 40]], '#a87550', 4); break;
    case 'reeds':
      for (let i = 0; i < 5; i += 1) { const x = 20 + i * 15; line(ctx, [[x, 105], [x + (i % 2 ? 8 : -5), 25 + i * 5]], '#6f8f82', 4); ellipse(ctx, x + (i % 2 ? 8 : -5), 25 + i * 5, 5, 13, '#a87550', dark, 2); } break;
    case 'wagon':
      polygon(ctx, [[12, 50], [82, 50], [72, 82], [22, 82]], '#a87550', dark, 4); ellipse(ctx, 28, 88, 12, 12, '#293d3b', '#d5c08a', 3); ellipse(ctx, 70, 88, 12, 12, '#293d3b', '#d5c08a', 3); line(ctx, [[12, 50], [2, 30]], '#76513b', 5); break;
    case 'weathervane':
      line(ctx, [[50, 110], [50, 25]], dark, 5); line(ctx, [[15, 40], [85, 40]], '#d5c08a', 4); polygon(ctx, [[50, 20], [72, 30], [50, 40], [28, 30]], '#e7b76b', dark, 3); line(ctx, [[20, 55], [80, 55]], '#8da99a', 3); break;
    case 'bottle':
      ctx.beginPath(); ctx.roundRect(38, 35, 24, 60, 8); ctx.fillStyle = '#6f9f8a'; ctx.fill(); ctx.strokeStyle = dark; ctx.lineWidth = 4; ctx.stroke(); ctx.beginPath(); ctx.roundRect(43, 15, 14, 25, 4); ctx.fillStyle = '#6f9f8a'; ctx.fill(); ctx.stroke(); line(ctx, [[43, 55], [57, 55]], '#b9e4df', 3); break;
    case 'firefly':
    case 'ghost': {
      const glow = ctx.createRadialGradient(50, 50, 2, 50, 50, 45); glow.addColorStop(0, kind === 'ghost' ? '#d8c7ff' : '#fff3a0'); glow.addColorStop(1, 'transparent'); ctx.fillStyle = glow; ctx.fillRect(0, 0, 100, 100); ellipse(ctx, 50, 50, 8, 8, kind === 'ghost' ? '#d8c7ff' : '#fff3a0', 'transparent', 0); if (kind === 'ghost') { ctx.globalAlpha = .5; ellipse(ctx, 50, 65, 18, 28, '#d8c7ff', 'transparent', 0); ctx.globalAlpha = 1; } break;
    }
    case 'balloon':
      ellipse(ctx, 50, 42, 28, 34, '#f27c68', dark, 4); polygon(ctx, [[45, 75], [55, 75], [50, 85]], '#f27c68', dark, 2); line(ctx, [[50, 85], [45, 105], [55, 115]], '#f1d49a', 2); break;
    case 'lighthouse':
      polygon(ctx, [[30, 105], [38, 25], [62, 25], [72, 105]], '#e8e0c4', dark, 4); ctx.fillStyle = '#c86f62'; ctx.fillRect(35, 48, 32, 16); ctx.fillRect(32, 78, 38, 14); ellipse(ctx, 50, 23, 22, 10, dark); ctx.fillStyle = '#ffe8a0'; ctx.fillRect(40, 10, 20, 14); polygon(ctx, [[35, 10], [50, 0], [65, 10]], dark); break;
    case 'crystal':
      polygon(ctx, [[50, 5], [78, 42], [65, 105], [35, 105], [22, 42]], '#b5a0ff', dark, 4); polygon(ctx, [[50, 15], [60, 48], [50, 88], [40, 48]], '#e5fff4', 'transparent', 0); sparkle(ctx, 50, 42, 12, '#fff3c4'); break;
    default:
      ellipse(ctx, 50, 50, 30, 30, '#e7b76b', dark, 4);
  }
}

export function createTextures(scene: Phaser.Scene): void {
  const kinds = Object.keys(TARGETS) as TargetKind[];
  for (const kind of kinds) {
    const boss = kind.startsWith('boss-');
    const size = boss ? 300 : 180;
    for (const flap of [false, true]) texture(scene, `bird-${kind}-${flap ? 'flap' : 'idle'}`, size, size, (ctx) => drawBird(ctx, kind, flap));
    if (kind === 'panzerpelz' || kind === 'boss-gepanzert') {
      for (const stage of [1, 2]) texture(scene, `bird-${kind}-hp${stage}`, size, size, (ctx) => drawBird(ctx, kind, false, stage));
    }
  }
  for (const kind of ['windmill', 'lantern', 'cans', 'sign', 'bell', 'scarecrow', 'pumpkin', 'mushroom', 'water', 'bucket', 'treehole', 'reeds', 'wagon', 'weathervane', 'bottle', 'firefly', 'ghost', 'balloon', 'lighthouse', 'crystal']) {
    texture(scene, `object-${kind}`, 100, 120, (ctx) => drawEnvironment(ctx, kind));
  }
  texture(scene, 'particle-feather', 32, 32, (ctx) => { ctx.save(); ctx.translate(16, 16); ctx.rotate(-.5); ellipse(ctx, 0, 0, 5, 13, '#fff3c4', '#d5c08a', 2); line(ctx, [[0, -10], [0, 10]], '#d5c08a', 1); ctx.restore(); });
  texture(scene, 'particle-spark', 24, 24, (ctx) => sparkle(ctx, 12, 12, 10, '#fff3c4'));
  texture(scene, 'particle-smoke', 48, 48, (ctx) => { const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 23); g.addColorStop(0, 'rgba(230,235,215,.7)'); g.addColorStop(1, 'rgba(230,235,215,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 48, 48); });
  texture(scene, 'crosshair', 100, 100, (ctx) => {
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(50, 50, 27, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(50, 50, 5, 0, Math.PI * 2); ctx.stroke();
    for (let i = 0; i < 4; i += 1) { const a = i * Math.PI / 2; line(ctx, [[50 + Math.cos(a) * 35, 50 + Math.sin(a) * 35], [50 + Math.cos(a) * 46, 50 + Math.sin(a) * 46]], '#ffffff', 3); }
    ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(50, 50, 2, 0, Math.PI * 2); ctx.fill();
  });
}
