import Phaser from 'phaser';
import type { MapId } from '../types';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

function makeTexture(scene: Phaser.Scene, key: string, w: number, h: number, draw: Draw): void {
  if (scene.textures.exists(key)) return;
  const canvas = scene.textures.createCanvas(key, w, h);
  if (!canvas) return;
  const ctx = canvas.getContext();
  draw(ctx, w, h);
  canvas.refresh();
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, color: string): void {
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); ctx.fillStyle = color; ctx.fill();
}

function line(ctx: CanvasRenderingContext2D, points: number[][], color: string, width: number): void {
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.lineCap = 'round'; ctx.stroke();
}

function polygon(ctx: CanvasRenderingContext2D, points: number[][], color: string): void {
  ctx.beginPath(); points.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath(); ctx.fillStyle = color; ctx.fill();
}

function cloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, color: string): void {
  ctx.globalAlpha = .55;
  ellipse(ctx, x, y, 75 * scale, 20 * scale, color); ellipse(ctx, x - 35 * scale, y - 12 * scale, 38 * scale, 25 * scale, color); ellipse(ctx, x + 20 * scale, y - 18 * scale, 48 * scale, 30 * scale, color); ellipse(ctx, x + 65 * scale, y, 45 * scale, 18 * scale, color);
  ctx.globalAlpha = 1;
}

function reed(ctx: CanvasRenderingContext2D, x: number, y: number, height: number, color: string): void {
  line(ctx, [[x, y], [x + 8, y - height]], color, 4);
  ellipse(ctx, x + 8, y - height, 5, 14, '#8e6548');
}

function drawBase(ctx: CanvasRenderingContext2D, w: number, h: number, map: MapId): void {
  const moon = map === 'moon';
  const cliffs = map === 'cliffs';
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  if (moon) { sky.addColorStop(0, '#171b46'); sky.addColorStop(.55, '#34345f'); sky.addColorStop(1, '#56516d'); }
  else if (cliffs) { sky.addColorStop(0, '#477b91'); sky.addColorStop(.58, '#8db6b5'); sky.addColorStop(1, '#d1b98c'); }
  else { sky.addColorStop(0, '#6c7180'); sky.addColorStop(.45, '#d98758'); sky.addColorStop(1, '#f2c47d'); }
  ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);
  if (moon) {
    for (let i = 0; i < 85; i += 1) { const x = (i * 173 + 41) % w; const y = (i * 97 + 23) % 350; ellipse(ctx, x, y, i % 7 === 0 ? 2 : 1, i % 7 === 0 ? 2 : 1, i % 5 === 0 ? '#b9f4e5' : '#e5e0ff'); }
    const glow = ctx.createRadialGradient(1000, 145, 20, 1000, 145, 150); glow.addColorStop(0, 'rgba(224,220,255,.65)'); glow.addColorStop(1, 'rgba(224,220,255,0)'); ctx.fillStyle = glow; ctx.fillRect(820, 0, 360, 330);
    ellipse(ctx, 1000, 145, 70, 70, '#e5e0ff'); ellipse(ctx, 975, 125, 18, 13, '#c9c4e5'); ellipse(ctx, 1025, 165, 24, 17, '#c9c4e5'); ellipse(ctx, 1015, 105, 10, 8, '#c9c4e5');
  } else {
    const glow = ctx.createRadialGradient(1030, 150, 10, 1030, 150, 170); glow.addColorStop(0, cliffs ? 'rgba(255,239,184,.5)' : 'rgba(255,211,127,.65)'); glow.addColorStop(1, 'rgba(255,211,127,0)'); ctx.fillStyle = glow; ctx.fillRect(840, 0, 380, 350); ellipse(ctx, 1030, 150, cliffs ? 42 : 60, cliffs ? 42 : 60, cliffs ? '#f5e7bd' : '#ffd98a');
  }
  cloud(ctx, 220, 145, 1.2, moon ? '#7779a0' : '#f4d5b0'); cloud(ctx, 650, 105, .8, moon ? '#65688e' : '#f7d7b4'); cloud(ctx, 1120, 260, 1.1, moon ? '#65688e' : '#e9c49e');
  // Distant layered hills.
  ctx.beginPath(); ctx.moveTo(0, 360); ctx.quadraticCurveTo(170, 230, 360, 350); ctx.quadraticCurveTo(570, 210, 790, 350); ctx.quadraticCurveTo(1000, 250, 1280, 350); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fillStyle = moon ? '#292d50' : cliffs ? '#527b7d' : '#7f8170'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(0, 430); ctx.quadraticCurveTo(220, 315, 450, 430); ctx.quadraticCurveTo(700, 300, 940, 430); ctx.quadraticCurveTo(1100, 350, 1280, 420); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fillStyle = moon ? '#20283f' : cliffs ? '#3e686b' : '#596e60'; ctx.fill();
  if (cliffs) {
    const sea = ctx.createLinearGradient(0, 390, 0, 720); sea.addColorStop(0, '#5c9ca2'); sea.addColorStop(1, '#285c6c'); ctx.fillStyle = sea; ctx.fillRect(0, 390, w, 330);
    for (let i = 0; i < 18; i += 1) line(ctx, [[(i * 91) % w, 440 + (i % 4) * 42], [((i * 91) % w) + 65, 440 + (i % 4) * 42]], 'rgba(210,239,224,.55)', 3);
    polygon(ctx, [[0, 430], [170, 385], [265, 480], [230, 720], [0, 720]], '#354e50'); polygon(ctx, [[1120, 450], [1280, 390], [1280, 720], [1040, 720]], '#354e50');
    // Lighthouse and its soft rotating beam.
    ctx.globalAlpha = .16; polygon(ctx, [[1030, 235], [600, 115], [600, 300]], '#fff0b0'); ctx.globalAlpha = 1;
    polygon(ctx, [[1000, 390], [1020, 205], [1070, 205], [1090, 390]], '#e8e0c4'); ctx.fillStyle = '#c86f62'; ctx.fillRect(1015, 260, 60, 30); ctx.fillRect(1008, 335, 74, 28); ellipse(ctx, 1045, 197, 40, 18, '#293d3b'); ctx.fillStyle = '#ffe8a0'; ctx.fillRect(1025, 180, 40, 30); polygon(ctx, [[1015, 180], [1045, 155], [1075, 180]], '#293d3b');
  } else {
    const water = ctx.createLinearGradient(0, 430, 0, 720); water.addColorStop(0, moon ? '#303c59' : '#739b91'); water.addColorStop(1, moon ? '#1e2d46' : '#3f716e'); ctx.fillStyle = water; ctx.beginPath(); ctx.moveTo(0, 475); ctx.quadraticCurveTo(320, 405, 610, 480); ctx.quadraticCurveTo(940, 410, 1280, 475); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 20; i += 1) { const y = 485 + (i % 6) * 30; const x = (i * 137) % 1180; line(ctx, [[x, y], [x + 50 + (i % 3) * 20, y]], moon ? 'rgba(181,160,255,.25)' : 'rgba(238,211,157,.35)', 3); }
    // Muddy islands and old timber.
    polygon(ctx, [[0, 570], [180, 510], [330, 555], [400, 720], [0, 720]], moon ? '#263442' : '#6c6652'); polygon(ctx, [[900, 555], [1100, 500], [1280, 550], [1280, 720], [850, 720]], moon ? '#263442' : '#6c6652');
    line(ctx, [[110, 565], [330, 535]], '#4b4438', 18); line(ctx, [[155, 548], [155, 610]], '#4b4438', 10); line(ctx, [[280, 540], [280, 600]], '#4b4438', 10);
  }
  // Distant trees, each with a slightly different silhouette.
  for (let i = 0; i < 14; i += 1) { const x = 35 + i * 96; const y = 440 + (i % 3) * 18; const color = moon ? '#1b2b3c' : cliffs ? '#345b58' : '#405e51'; line(ctx, [[x, y + 70], [x, y]], color, 8); ellipse(ctx, x, y - 10, 30 + (i % 4) * 5, 40 + (i % 3) * 7, color); ellipse(ctx, x - 22, y + 8, 25, 30, color); }
  // Vignette keeps HUD text readable without a flat overlay.
  const vignette = ctx.createRadialGradient(w / 2, h / 2, 220, w / 2, h / 2, 760); vignette.addColorStop(0, 'rgba(10,25,28,0)'); vignette.addColorStop(1, 'rgba(10,25,28,.32)'); ctx.fillStyle = vignette; ctx.fillRect(0, 0, w, h);
}

function drawFar(ctx: CanvasRenderingContext2D, _w: number, _h: number, map: MapId): void {
  ctx.globalAlpha = .35;
  for (let i = 0; i < 7; i += 1) cloud(ctx, 80 + i * 190, 90 + (i % 3) * 65, .7 + (i % 2) * .3, map === 'moon' ? '#a4a0c7' : '#fff0cf');
  ctx.globalAlpha = 1;
}

function drawForeground(ctx: CanvasRenderingContext2D, _w: number, h: number, map: MapId): void {
  const color = map === 'moon' ? '#142b35' : map === 'cliffs' ? '#263f43' : '#344f43';
  // Framing reeds and branches make the playfield feel like a place, not a flat backdrop.
  for (let i = 0; i < 22; i += 1) { const left = i < 11; const x = left ? 8 + i * 17 : 1110 + (i - 11) * 17; reed(ctx, x, h + 10, 70 + (i % 5) * 22, color); }
  line(ctx, [[0, 30], [170, 5], [310, 35]], color, 18); line(ctx, [[1280, 15], [1130, 45], [1030, 20]], color, 16);
  for (let i = 0; i < 7; i += 1) { const x = i < 4 ? 25 + i * 55 : 1080 + (i - 4) * 55; ellipse(ctx, x, h - 20, 40, 22, color); }
  if (map === 'moon') {
    for (let i = 0; i < 18; i += 1) { const x = (i * 83 + 60) % 1280; const y = 500 + (i % 4) * 40; ellipse(ctx, x, y, 4, 4, '#b9f4e5'); }
  }
}

export function createMapBackground(scene: Phaser.Scene, map: MapId): void {
  makeTexture(scene, `background-${map}`, 1280, 720, (ctx, w, h) => drawBase(ctx, w, h, map));
  makeTexture(scene, `far-${map}`, 1280, 720, (ctx, w, h) => drawFar(ctx, w, h, map));
  makeTexture(scene, `foreground-${map}`, 1280, 720, (ctx, w, h) => drawForeground(ctx, w, h, map));
  makeTexture(scene, 'fog-bank', 512, 160, (ctx) => {
    for (let i = 0; i < 9; i += 1) { const g = ctx.createRadialGradient(50 + i * 50, 80, 5, 50 + i * 50, 80, 75); g.addColorStop(0, 'rgba(225,239,221,.28)'); g.addColorStop(1, 'rgba(225,239,221,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 160); }
  });
}

