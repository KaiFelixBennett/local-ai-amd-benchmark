import type { PropKind } from '../data/props';
import {
  blob,
  circle,
  ellipse,
  linearGradient,
  makeCanvas,
  polygon,
  radialGradient,
  reedClump,
  withAlpha,
} from './canvasUtils';

export const PROP_SIZES: Record<PropKind, { w: number; h: number }> = {
  windmill: { w: 300, h: 340 },
  lantern: { w: 150, h: 230 },
  cans: { w: 210, h: 150 },
  sign: { w: 230, h: 230 },
  bell: { w: 190, h: 210 },
  scarecrow: { w: 230, h: 330 },
  pumpkin: { w: 190, h: 150 },
  mushroom: { w: 170, h: 190 },
  bucket: { w: 150, h: 150 },
  wagon: { w: 320, h: 210 },
  bottle: { w: 90, h: 180 },
  vane: { w: 170, h: 200 },
  hollow: { w: 180, h: 230 },
  reeds: { w: 240, h: 320 },
  ghostlight: { w: 130, h: 170 },
  frog: { w: 130, h: 110 },
  water: { w: 4, h: 4 },
  balloon: { w: 130, h: 240 },
};

const OUTLINE = 'rgba(20,15,10,0.9)';

function woodGradient(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number) {
  return linearGradient(ctx, x0, y0, x1, y1, [
    { at: 0, color: '#a67c4e' },
    { at: 0.45, color: '#7c5a36' },
    { at: 1, color: '#4a3420' },
  ]);
}

function drawWindmill(ctx: CanvasRenderingContext2D): void {
  const w = 300;
  const h = 340;
  // tower
  polygon(
    ctx,
    [
      { x: 118, y: 60 },
      { x: 182, y: 60 },
      { x: 208, y: 320 },
      { x: 92, y: 320 },
    ],
    woodGradient(ctx, 118, 60, 208, 320),
    OUTLINE,
    5,
  );
  // planks
  ctx.strokeStyle = withAlpha('#3a2818', 0.5);
  ctx.lineWidth = 2.5;
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(118 + i * 8, 84);
    ctx.lineTo(94 + i * 12, 316);
    ctx.stroke();
  }
  // roof
  polygon(
    ctx,
    [
      { x: 104, y: 68 },
      { x: 150, y: 18 },
      { x: 196, y: 68 },
    ],
    '#5c3a2a',
    OUTLINE,
    5,
  );
  // door
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(128, 250, 44, 70, 18);
  ctx.fillStyle = '#2e2014';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  circle(ctx, 166, 288, 4, '#c8a050');
  // windows
  for (const y of [120, 180]) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(132, y, 36, 30, 6);
    ctx.fillStyle = '#f0d890';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.restore();
  }
  // hub
  circle(ctx, 150, 72, 18, '#4a3424', OUTLINE, 4);
  circle(ctx, 150, 72, 7, '#c8a050');
  // base grass
  ellipse(ctx, 150, 322, 110, 16, '#2e2418');
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.restore();
  void w;
  void h;
}

function drawWindmillBlades(ctx: CanvasRenderingContext2D): void {
  // canvas is 240x240, blades rotate around 120,120
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(120, 120);
    ctx.rotate((Math.PI / 2) * i);
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(0, -8);
    ctx.lineTo(0, -108);
    ctx.lineTo(26, -112);
    ctx.lineTo(18, -12);
    ctx.closePath();
    ctx.fillStyle = '#b8a888';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 4;
    ctx.stroke();
    // slats
    ctx.strokeStyle = '#6a5a44';
    ctx.lineWidth = 2;
    for (let s = 0; s < 5; s++) {
      ctx.beginPath();
      ctx.moveTo(2, -30 - s * 16);
      ctx.lineTo(24 - s * 1.2, -34 - s * 16);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
  }
  circle(ctx, 120, 120, 16, '#3a2c1c', OUTLINE, 4);
  circle(ctx, 120, 120, 6, '#d8b468');
}

function drawLantern(ctx: CanvasRenderingContext2D): void {
  // hook
  ctx.strokeStyle = '#3a3026';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(75, 10);
  ctx.lineTo(75, 46);
  ctx.stroke();
  circle(ctx, 75, 10, 8, '#5a5044', OUTLINE, 3);
  // cap
  polygon(
    ctx,
    [
      { x: 42, y: 78 },
      { x: 75, y: 48 },
      { x: 108, y: 78 },
    ],
    '#4a4034',
    OUTLINE,
    4,
  );
  // glass body
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(42, 78, 66, 92, 16);
  const glass = radialGradient(ctx, 75, 118, 70, [
    { at: 0, color: '#fff0a8' },
    { at: 0.55, color: '#e8b04a' },
    { at: 1, color: '#7a4a1a' },
  ]);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  // inner flame
  ellipse(ctx, 75, 126, 16, 24, '#fff4c0');
  ellipse(ctx, 75, 130, 8, 14, '#fffbe8');
  // bars
  ctx.strokeStyle = '#3a3026';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(54, 82);
  ctx.lineTo(54, 168);
  ctx.moveTo(96, 82);
  ctx.lineTo(96, 168);
  ctx.stroke();
  // bottom
  polygon(
    ctx,
    [
      { x: 46, y: 168 },
      { x: 104, y: 168 },
      { x: 92, y: 190 },
      { x: 58, y: 190 },
    ],
    '#4a4034',
    OUTLINE,
    4,
  );
  // glow
  ctx.globalAlpha = 0.35;
  circle(ctx, 75, 120, 70, radialGradient(ctx, 75, 120, 70, [
    { at: 0, color: '#ffe9a0' },
    { at: 1, color: withAlpha('#ffe9a0', 0) },
  ]));
  ctx.globalAlpha = 1;
}

function drawCans(ctx: CanvasRenderingContext2D): void {
  const colors = ['#c85a4a', '#4a9a8a', '#c8a04a'];
  const positions = [
    { x: 60, y: 120 },
    { x: 104, y: 120 },
    { x: 148, y: 120 },
    { x: 82, y: 78 },
    { x: 126, y: 78 },
    { x: 104, y: 36 },
  ];
  for (let i = 0; i < positions.length; i++) {
    const p = positions[i]!;
    const color = colors[i % colors.length]!;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(p.x - 22, p.y - 26, 44, 52, 8);
    ctx.fillStyle = linearGradient(ctx, p.x - 22, p.y, p.x + 22, p.y, [
      { at: 0, color: '#ffffff' },
      { at: 0.12, color },
      { at: 0.55, color },
      { at: 1, color: '#3a2a20' },
    ]);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    ellipse(ctx, p.x, p.y - 24, 22, 5, '#d8d8d0', OUTLINE, 2);
    circle(ctx, p.x, p.y + 4, 8, withAlpha('#ffffff', 0.55));
  }
  // fence
  ctx.strokeStyle = '#6a5238';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(20, 146);
  ctx.lineTo(190, 146);
  ctx.stroke();
  ctx.lineWidth = 4;
  for (const x of [30, 70, 110, 150, 186]) {
    ctx.beginPath();
    ctx.moveTo(x, 136);
    ctx.lineTo(x, 158);
    ctx.stroke();
  }
}

function drawSign(ctx: CanvasRenderingContext2D): void {
  // post
  polygon(
    ctx,
    [
      { x: 106, y: 90 },
      { x: 124, y: 90 },
      { x: 128, y: 224 },
      { x: 100, y: 224 },
    ],
    woodGradient(ctx, 106, 90, 128, 224),
    OUTLINE,
    4,
  );
  // board
  ctx.save();
  ctx.translate(115, 110);
  ctx.rotate(-0.06);
  ctx.beginPath();
  ctx.roundRect(-84, -54, 168, 86, 8);
  ctx.fillStyle = linearGradient(ctx, -84, -54, 84, 32, [
    { at: 0, color: '#d8b878' },
    { at: 0.6, color: '#b08a4a' },
    { at: 1, color: '#7a5a2e' },
  ]);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.stroke();
  // text-ish marks
  ctx.strokeStyle = '#3a2a16';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-60, -26);
  ctx.lineTo(-12, -26);
  ctx.moveTo(-60, -8);
  ctx.lineTo(4, -8);
  ctx.moveTo(-60, 10);
  ctx.lineTo(-24, 10);
  ctx.stroke();
  // arrow
  ctx.save();
  ctx.rotate(0.02);
  polygon(
    ctx,
    [
      { x: 18, y: 4 },
      { x: 66, y: 12 },
      { x: 18, y: 20 },
    ],
    '#3a2a16',
  );
  ctx.restore();
  ctx.restore();
  // grass
  reedClump(ctx, 115, 226, 60, '#4a5a2a', 7, 7);
}

function drawBell(ctx: CanvasRenderingContext2D): void {
  // frame
  ctx.strokeStyle = '#4a3a28';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(40, 196);
  ctx.lineTo(40, 44);
  ctx.lineTo(150, 44);
  ctx.lineTo(150, 196);
  ctx.stroke();
  ctx.strokeStyle = '#2a2014';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(44, 46);
  ctx.lineTo(146, 46);
  ctx.stroke();
  // bell body
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(58, 70);
  ctx.quadraticCurveTo(60, 22, 95, 22);
  ctx.quadraticCurveTo(130, 22, 132, 70);
  ctx.lineTo(138, 112);
  ctx.quadraticCurveTo(95, 128, 52, 112);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 60, 24, 132, 120, [
    { at: 0, color: '#f0d890' },
    { at: 0.45, color: '#c8a04a' },
    { at: 1, color: '#7a5a20' },
  ]);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  // rim
  ellipse(ctx, 95, 114, 42, 10, '#d8b868', OUTLINE, 4);
  // clapper
  ctx.strokeStyle = '#3a3024';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(95, 112);
  ctx.lineTo(95, 140);
  ctx.stroke();
  circle(ctx, 95, 146, 11, '#3a3024', OUTLINE, 3);
  // rope
  ctx.strokeStyle = '#8a7050';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(95, 20);
  ctx.lineTo(95, 4);
  ctx.stroke();
}

function drawScarecrow(ctx: CanvasRenderingContext2D): void {
  // pole
  polygon(
    ctx,
    [
      { x: 108, y: 120 },
      { x: 122, y: 120 },
      { x: 124, y: 320 },
      { x: 106, y: 320 },
    ],
    woodGradient(ctx, 108, 120, 124, 320),
    OUTLINE,
    4,
  );
  // crossbar
  ctx.strokeStyle = '#6a4a2c';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.moveTo(40, 168);
  ctx.lineTo(190, 160);
  ctx.stroke();
  // shirt
  blob(
    ctx,
    [
      { x: 46, y: 172 },
      { x: 92, y: 148 },
      { x: 140, y: 150 },
      { x: 188, y: 168 },
      { x: 170, y: 244 },
      { x: 100, y: 250 },
      { x: 54, y: 240 },
    ],
    linearGradient(ctx, 46, 150, 188, 250, [
      { at: 0, color: '#8a6a4a' },
      { at: 0.5, color: '#6a5038' },
      { at: 1, color: '#4a3424' },
    ]),
    OUTLINE,
    5,
  );
  // patches
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(120, 190, 38, 34, 6);
  ctx.fillStyle = '#b8a060';
  ctx.fill();
  ctx.strokeStyle = '#3a2a16';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  // arms (straw)
  ctx.strokeStyle = '#c8a04a';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(115 + side * (60 + i * 2), 172);
      ctx.lineTo(115 + side * (92 + i * 6), 196 + i * 4);
      ctx.stroke();
    }
  }
  // head
  circle(ctx, 115, 112, 40, '#c8a860', OUTLINE, 5);
  // hat
  polygon(
    ctx,
    [
      { x: 48, y: 92 },
      { x: 112, y: 30 },
      { x: 178, y: 86 },
    ],
    '#3a2c1c',
    OUTLINE,
    5,
  );
  ellipse(ctx, 115, 92, 68, 10, '#2e2214', OUTLINE, 3);
  // face
  circle(ctx, 100, 104, 6, '#2a1e10');
  circle(ctx, 130, 104, 6, '#2a1e10');
  ctx.strokeStyle = '#2a1e10';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(96, 130);
  ctx.quadraticCurveTo(115, 142, 134, 130);
  ctx.stroke();
  // straw at feet
  ctx.strokeStyle = '#c8a04a';
  ctx.lineWidth = 4;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(100 + i * 4, 320);
    ctx.lineTo(92 + i * 6, 340);
    ctx.stroke();
  }
}

function drawPumpkin(ctx: CanvasRenderingContext2D): void {
  const cx = 95;
  const cy = 96;
  ellipse(ctx, cx, cy, 62, 48, linearGradient(ctx, 30, 50, 160, 140, [
    { at: 0, color: '#f0a03a' },
    { at: 0.45, color: '#d8802a' },
    { at: 1, color: '#9a4a18' },
  ]), OUTLINE, 5);
  ctx.strokeStyle = withAlpha('#7a3a10', 0.6);
  ctx.lineWidth = 3;
  for (const offset of [-40, -16, 16, 40]) {
    ctx.beginPath();
    ctx.moveTo(cx + offset, cy - 44);
    ctx.quadraticCurveTo(cx + offset * 0.6, cy, cx + offset, cy + 44);
    ctx.stroke();
  }
  // face
  ctx.fillStyle = '#2a1a0c';
  polygon(
    ctx,
    [
      { x: cx - 34, y: cy - 16 },
      { x: cx - 18, y: cy - 32 },
      { x: cx - 4, y: cy - 16 },
    ],
    '#2a1a0c',
  );
  polygon(
    ctx,
    [
      { x: cx + 4, y: cy - 16 },
      { x: cx + 18, y: cy - 32 },
      { x: cx + 34, y: cy - 16 },
    ],
    '#2a1a0c',
  );
  ctx.strokeStyle = '#2a1a0c';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(cx - 30, cy + 12);
  ctx.lineTo(cx - 10, cy + 26);
  ctx.lineTo(cx + 10, cy + 12);
  ctx.lineTo(cx + 30, cy + 26);
  ctx.stroke();
  // stem
  ctx.strokeStyle = '#4a6a2a';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(cx + 4, cy - 46);
  ctx.quadraticCurveTo(cx + 10, cy - 64, cx + 24, cy - 68);
  ctx.stroke();
  // leaf
  ellipse(ctx, cx + 26, cy - 62, 18, 8, '#5a7a2a', OUTLINE, 3, -0.5);
}

function drawMushroom(ctx: CanvasRenderingContext2D): void {
  // stems
  for (const [x, h] of [[62, 96], [110, 130], [146, 78]] as const) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x - 10, 180);
    ctx.quadraticCurveTo(x - 4, 180 - h * 0.5, x - 6, 180 - h);
    ctx.lineTo(x + 8, 180 - h);
    ctx.quadraticCurveTo(x + 6, 180 - h * 0.5, x + 10, 180);
    ctx.closePath();
    ctx.fillStyle = '#e8dcc0';
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();
    ellipse(ctx, x, 180 - h - 8, 34, 18, radialGradient(ctx, x, 180 - h - 8, 40, [
      { at: 0, color: '#d84a5a' },
      { at: 0.7, color: '#a82a3a' },
      { at: 1, color: '#5a1a22' },
    ]), OUTLINE, 4);
    // spots
    circle(ctx, x - 12, 180 - h - 12, 5, '#f0e8d0');
    circle(ctx, x + 10, 180 - h - 4, 4, '#f0e8d0');
    circle(ctx, x + 2, 180 - h - 20, 3, '#f0e8d0');
  }
  // grass
  reedClump(ctx, 100, 182, 40, '#4a5a2a', 11, 6);
}

function drawBucket(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(40, 48);
  ctx.lineTo(110, 48);
  ctx.lineTo(98, 130);
  ctx.lineTo(52, 130);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 40, 48, 110, 130, [
    { at: 0, color: '#8a9aa0' },
    { at: 0.5, color: '#5a6a70' },
    { at: 1, color: '#2e3a40' },
  ]);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();
  ellipse(ctx, 75, 48, 35, 9, '#b8c0c4', OUTLINE, 3);
  ellipse(ctx, 75, 130, 23, 6, '#2e3a40', OUTLINE, 3);
  // handle
  ctx.strokeStyle = '#3a444a';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(75, 46, 34, Math.PI, Math.PI * 2);
  ctx.stroke();
  // rust
  ellipse(ctx, 60, 100, 10, 6, withAlpha('#b0602a', 0.6));
  ellipse(ctx, 88, 80, 8, 4, withAlpha('#b0602a', 0.5));
}

function drawWagon(ctx: CanvasRenderingContext2D): void {
  // bed
  polygon(
    ctx,
    [
      { x: 30, y: 96 },
      { x: 290, y: 96 },
      { x: 268, y: 176 },
      { x: 44, y: 176 },
    ],
    woodGradient(ctx, 30, 96, 290, 176),
    OUTLINE,
    5,
  );
  ctx.strokeStyle = withAlpha('#3a2818', 0.6);
  ctx.lineWidth = 2.5;
  for (let i = 0; i < 6; i++) {
    ctx.beginPath();
    ctx.moveTo(40 + i * 40, 100);
    ctx.lineTo(44 + i * 36, 172);
    ctx.stroke();
  }
  // side wall
  polygon(
    ctx,
    [
      { x: 50, y: 50 },
      { x: 240, y: 50 },
      { x: 250, y: 100 },
      { x: 40, y: 100 },
    ],
    woodGradient(ctx, 50, 50, 250, 100),
    OUTLINE,
    5,
  );
  // wheels
  for (const cx of [80, 240]) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, 180, 42, 0, Math.PI * 2);
    ctx.fillStyle = '#3a2c1c';
    ctx.fill();
    ctx.strokeStyle = '#8a6a3a';
    ctx.lineWidth = 6;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.translate(cx, 180);
      ctx.rotate((Math.PI / 3) * i);
      ctx.strokeStyle = '#a8844a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -36);
      ctx.stroke();
      ctx.restore();
    }
    circle(ctx, cx, 180, 8, '#c8a050', OUTLINE, 3);
    ctx.restore();
  }
  // hay
  ellipse(ctx, 150, 52, 60, 22, '#c8a04a', OUTLINE, 4);
  ellipse(ctx, 150, 46, 44, 16, '#e0b860', OUTLINE, 3);
}

function drawBottle(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(34, 60);
  ctx.lineTo(34, 140);
  ctx.quadraticCurveTo(34, 156, 45, 156);
  ctx.lineTo(45, 156);
  ctx.quadraticCurveTo(56, 156, 56, 140);
  ctx.lineTo(56, 60);
  ctx.lineTo(52, 40);
  ctx.lineTo(52, 20);
  ctx.lineTo(38, 20);
  ctx.lineTo(38, 40);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 34, 20, 56, 156, [
    { at: 0, color: '#a8e0c0' },
    { at: 0.5, color: '#5a9a6a' },
    { at: 1, color: '#2a5a3a' },
  ]);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.restore();
  // liquid
  ellipse(ctx, 45, 120, 9, 24, withAlpha('#e8b04a', 0.85));
  // cork
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(39, 14, 12, 14, 3);
  ctx.fillStyle = '#b08050';
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();
  // label
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(36, 92, 18, 26, 3);
  ctx.fillStyle = '#f0e0b0';
  ctx.fill();
  ctx.strokeStyle = '#5a4a2a';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
  // glint
  ctx.strokeStyle = withAlpha('#ffffff', 0.8);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(38, 60);
  ctx.lineTo(38, 128);
  ctx.stroke();
}

function drawVane(ctx: CanvasRenderingContext2D): void {
  // post
  polygon(
    ctx,
    [
      { x: 80, y: 80 },
      { x: 90, y: 80 },
      { x: 92, y: 190 },
      { x: 78, y: 190 },
    ],
    woodGradient(ctx, 80, 80, 90, 190),
    OUTLINE,
    4,
  );
  // compass arms
  ctx.strokeStyle = '#3a3024';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(40, 110);
  ctx.lineTo(130, 110);
  ctx.moveTo(85, 80);
  ctx.lineTo(85, 130);
  ctx.stroke();
  // rooster arrow
  ctx.save();
  ctx.translate(85, 108);
  ctx.rotate(-0.2);
  polygon(
    ctx,
    [
      { x: -46, y: 0 },
      { x: 34, y: -6 },
      { x: 46, y: 4 },
      { x: 34, y: 14 },
      { x: -46, y: 2 },
    ],
    '#c8a04a',
    OUTLINE,
    3.5,
  );
  ctx.restore();
  circle(ctx, 85, 108, 9, '#3a3024', OUTLINE, 3);
  circle(ctx, 85, 108, 4, '#e0c070');
  // letters
  ctx.fillStyle = '#3a3024';
  ctx.font = 'bold 16px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('N', 85, 78);
  ctx.fillText('S', 85, 152);
  ctx.fillText('O', 128, 116);
  ctx.fillText('W', 42, 116);
}

function drawHollow(ctx: CanvasRenderingContext2D): void {
  // stump
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(30, 230);
  ctx.lineTo(34, 90);
  ctx.quadraticCurveTo(90, 60, 146, 92);
  ctx.lineTo(150, 230);
  ctx.closePath();
  ctx.fillStyle = woodGradient(ctx, 30, 60, 150, 230);
  ctx.fill();
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  // top rings
  ellipse(ctx, 90, 92, 58, 18, '#b89060', OUTLINE, 4);
  ellipse(ctx, 90, 92, 40, 12, '#a07850');
  ellipse(ctx, 90, 92, 22, 7, '#7a5838');
  // hole
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(90, 148, 30, 36, 0, 0, Math.PI * 2);
  ctx.fillStyle = '#0a0806';
  ctx.fill();
  ctx.strokeStyle = '#3a2a18';
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.restore();
  // owl eyes
  circle(ctx, 78, 140, 5, '#f0c050');
  circle(ctx, 102, 140, 5, '#f0c050');
  circle(ctx, 78, 140, 2, '#1a1208');
  circle(ctx, 102, 140, 2, '#1a1208');
  // bark lines
  ctx.strokeStyle = withAlpha('#2a1a0c', 0.6);
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.moveTo(48 + i * 18, 108);
    ctx.quadraticCurveTo(52 + i * 18, 170, 50 + i * 18, 228);
    ctx.stroke();
  }
  // moss
  ellipse(ctx, 50, 220, 24, 12, '#4a6a2a');
  ellipse(ctx, 132, 224, 20, 10, '#3a5a22');
}

function drawReeds(ctx: CanvasRenderingContext2D): void {
  reedClump(ctx, 120, 318, 300, '#a88c3a', 13, 16);
  reedClump(ctx, 70, 318, 220, '#8a7030', 29, 9);
  reedClump(ctx, 175, 318, 250, '#c8a84a', 41, 10);
  // cattails
  for (const [x, y] of [[60, 100], [105, 70], [160, 120], [200, 84]] as const) {
    ctx.strokeStyle = '#6a5a2a';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 4, y + 90);
    ctx.stroke();
    ellipse(ctx, x, y - 10, 8, 22, '#7a5a2a', OUTLINE, 2);
  }
}

function drawGhostlight(ctx: CanvasRenderingContext2D): void {
  const grad = radialGradient(ctx, 65, 92, 60, [
    { at: 0, color: '#e8f4ff' },
    { at: 0.35, color: '#a8c8ff' },
    { at: 0.7, color: '#6a8aff' },
    { at: 1, color: withAlpha('#6a8aff', 0) },
  ]);
  circle(ctx, 65, 92, 56, grad);
  circle(ctx, 65, 92, 22, withAlpha('#f0f8ff', 0.9));
  circle(ctx, 65, 92, 12, '#ffffff');
  // wisps
  ctx.strokeStyle = withAlpha('#b8d0ff', 0.7);
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    const angle = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(65 + Math.cos(angle) * 30, 92 + Math.sin(angle) * 30);
    ctx.quadraticCurveTo(
      65 + Math.cos(angle + 0.5) * 54,
      92 + Math.sin(angle + 0.5) * 54,
      65 + Math.cos(angle + 0.9) * 48,
      92 + Math.sin(angle + 0.9) * 48,
    );
    ctx.stroke();
  }
  circle(ctx, 65, 92, 3, '#ffffff');
}

function drawFrog(ctx: CanvasRenderingContext2D): void {
  ellipse(ctx, 65, 82, 44, 22, '#5a8a3a', OUTLINE, 4);
  circle(ctx, 38, 58, 18, '#6a9a4a', OUTLINE, 4);
  circle(ctx, 92, 58, 18, '#6a9a4a', OUTLINE, 4);
  circle(ctx, 34, 48, 9, '#f0f0d8', OUTLINE, 2);
  circle(ctx, 96, 48, 9, '#f0f0d8', OUTLINE, 2);
  circle(ctx, 34, 48, 4, '#1a1a10');
  circle(ctx, 96, 48, 4, '#1a1a10');
  ctx.strokeStyle = '#2a3a1a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(48, 82);
  ctx.quadraticCurveTo(65, 92, 82, 82);
  ctx.stroke();
  // legs
  ctx.strokeStyle = '#4a7a2a';
  ctx.lineWidth = 5;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(65 + side * 22, 92);
    ctx.quadraticCurveTo(65 + side * 40, 104, 65 + side * 30, 106);
    ctx.stroke();
  }
}

function drawBalloon(ctx: CanvasRenderingContext2D): void {
  const cx = 65;
  const cy = 80;
  ellipse(ctx, cx, cy, 48, 60, radialGradient(ctx, cx - 12, cy - 18, 80, [
    { at: 0, color: '#ff9aa8' },
    { at: 0.5, color: '#e84a68' },
    { at: 1, color: '#8a2a44' },
  ]), OUTLINE, 4);
  ellipse(ctx, cx - 14, cy - 24, 12, 18, withAlpha('#ffffff', 0.45));
  // knot
  polygon(
    ctx,
    [
      { x: cx - 8, y: cy + 58 },
      { x: cx + 8, y: cy + 58 },
      { x: cx, y: cy + 74 },
    ],
    '#c83a58',
    OUTLINE,
    3,
  );
  // string
  ctx.strokeStyle = '#3a2a20';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx, cy + 74);
  ctx.bezierCurveTo(cx - 20, cy + 120, cx + 24, cy + 160, cx, cy + 220);
  ctx.stroke();
  // points label
  ctx.fillStyle = '#ffe9a0';
  ctx.font = 'bold 24px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('+', cx, cy + 10);
}

function drawWater(ctx: CanvasRenderingContext2D): void {
  ellipse(ctx, 2, 2, 2, 2, '#ffffff');
}

const DRAWERS: Record<PropKind, (ctx: CanvasRenderingContext2D) => void> = {
  windmill: drawWindmill,
  lantern: drawLantern,
  cans: drawCans,
  sign: drawSign,
  bell: drawBell,
  scarecrow: drawScarecrow,
  pumpkin: drawPumpkin,
  mushroom: drawMushroom,
  bucket: drawBucket,
  wagon: drawWagon,
  bottle: drawBottle,
  vane: drawVane,
  hollow: drawHollow,
  reeds: drawReeds,
  ghostlight: drawGhostlight,
  frog: drawFrog,
  water: drawWater,
  balloon: drawBalloon,
};

export function paintProp(kind: PropKind): HTMLCanvasElement {
  const size = PROP_SIZES[kind];
  const surface = makeCanvas(size.w, size.h);
  DRAWERS[kind](surface.ctx);
  return surface.canvas;
}

export function paintWindmillBlades(): HTMLCanvasElement {
  const surface = makeCanvas(240, 240);
  drawWindmillBlades(surface.ctx);
  return surface.canvas;
}
