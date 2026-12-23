/**
 * Procedural texture renderer — every sprite in the game is drawn at boot.
 * Uses off-screen canvases, zero external assets.
 */

export interface BirdPalette {
  body: string;
  belly: string;
  wing: string;
  accent: string;
  outline: string;
}

function mkCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d')!;
  return { canvas: c, ctx };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const OUTLINE = 'rgba(24,22,20,0.55)';

function drawBirdBody(
  ctx: CanvasRenderingContext2D,
  pal: BirdPalette,
  opts: { size?: number; ghost?: boolean; alpha?: number; crest?: boolean; beak?: 'gold' | 'red' | 'slate' } = {},
): void {
  const s = opts.size ?? 1;
  ctx.save();
  ctx.scale(s, s);
  if (opts.ghost) ctx.globalAlpha *= 0.32;
  if (opts.alpha !== undefined) ctx.globalAlpha *= opts.alpha;

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // tail feathers
  ctx.fillStyle = pal.wing;
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4;
  for (let i = -1; i <= 1; i++) {
    ctx.save();
    ctx.translate(52, 152);
    ctx.rotate(-0.28 + i * 0.24 + 0.06);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-46, -8);
    ctx.lineTo(-46, 9);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  // body
  ctx.save();
  ctx.translate(128, 138);
  ctx.rotate(-0.06);
  ctx.beginPath();
  ctx.ellipse(0, 0, 62, 42, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.body; ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4.5; ctx.stroke();
  // belly
  ctx.beginPath();
  ctx.ellipse(6, 14, 40, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.belly; ctx.fill();
  ctx.restore();

  // wing placeholder (drawn later so it sits on top of body)
  // head
  ctx.beginPath();
  ctx.arc(172, 102, 27, 0, Math.PI * 2);
  ctx.fillStyle = pal.body; ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4; ctx.stroke();

  // crest
  if (opts.crest) {
    ctx.fillStyle = pal.accent;
    ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3;
    for (let i = -1; i <= 1; i++) {
      ctx.save();
      ctx.translate(170, 78);
      ctx.rotate(i * 0.5 - 0.1);
      ctx.beginPath();
      ctx.moveTo(-6, 0);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, -26);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.restore();
    }
  }

  // beak
  const beak = opts.beak ?? 'gold';
  ctx.beginPath();
  ctx.moveTo(194, 100);
  ctx.lineTo(222, 108);
  ctx.lineTo(194, 116);
  ctx.closePath();
  ctx.fillStyle = beak === 'gold' ? '#f2b13c' : beak === 'red' ? '#c4553a' : '#5d6b7a';
  ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 3; ctx.stroke();

  // eye
  ctx.beginPath();
  ctx.arc(180, 96, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();
  ctx.beginPath();
  ctx.arc(183, 97, 4.4, 0, Math.PI * 2);
  ctx.fillStyle = opts.ghost ? '#9adcec' : '#201a14'; ctx.fill();
  ctx.beginPath();
  ctx.arc(181, 94, 1.8, 0, Math.PI * 2);
  ctx.fillStyle = '#ffffff'; ctx.fill();

  ctx.restore();
}

function drawWing(ctx: CanvasRenderingContext2D, pal: BirdPalette, frame: number, opts: { ghost?: boolean } = {}): void {
  ctx.save();
  ctx.translate(108, 118);
  const angles = [-0.62, -0.05, 0.48];
  ctx.rotate(angles[Math.max(0, Math.min(2, frame))]!);
  if (opts.ghost) ctx.globalAlpha *= 0.4;

  ctx.beginPath();
  ctx.ellipse(-6, 0, 56, 22, 0, 0, Math.PI * 2);
  ctx.fillStyle = pal.wing; ctx.fill();
  ctx.strokeStyle = OUTLINE; ctx.lineWidth = 4; ctx.stroke();

  // feather lines
  ctx.strokeStyle = 'rgba(24,22,20,0.35)'; ctx.lineWidth = 2.5;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-44, -10 + i * 9);
    ctx.quadraticCurveTo(-6, -6 + i * 9, 44, -9 + i * 9);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBirdCanvas(
  pal: BirdPalette,
  frame: number,
  opts: { size?: number; ghost?: boolean; alpha?: number; crest?: boolean; beak?: 'gold' | 'red' | 'slate'; armorPlates?: number; armorColor?: string; scale?: number } = {},
): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(256, 256);
  drawBirdBody(ctx, pal, { size: opts.size ?? 1, ghost: opts.ghost, alpha: opts.alpha, crest: opts.crest, beak: opts.beak });
  drawWing(ctx, pal, frame, { ghost: opts.ghost });

  if (opts.armorPlates && opts.armorPlates > 0) {
    // armor plates across the body
    ctx.save();
    ctx.translate(128, 130);
    ctx.rotate(-0.06);
    ctx.fillStyle = opts.armorColor ?? '#5a6b72';
    ctx.strokeStyle = 'rgba(16,20,22,0.7)'; ctx.lineWidth = 3;
    const n = Math.min(3, opts.armorPlates);
    for (let i = 0; i < n; i++) {
      const w = 22;
      const x = -44 + i * 40;
      roundRect(ctx, x, -42, w, 46, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      roundRect(ctx, x + 3, -39, w - 6, 10, 4);
      ctx.fill();
      ctx.fillStyle = opts.armorColor ?? '#5a6b72';
    }
    ctx.restore();
  }

  if (opts.crest === false) { /* nothing */ }

  return canvas;
}

// ---------------------------------------------------------------------------
// Particle textures
// ---------------------------------------------------------------------------
export function softCircle(color = '#ffffff', size = 64): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(size, size);
  const g = ctx.createRadialGradient(size/2, size/2, 1, size/2, size/2, size/2);
  g.addColorStop(0, color);
  g.addColorStop(0.5, color + 'aa');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function sparkStar(color = '#ffe27a', size = 48): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(size, size);
  const c = size / 2;
  ctx.fillStyle = color;
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate((Math.PI / 2) * i);
    ctx.beginPath();
    ctx.moveTo(0, -c);
    ctx.lineTo(c * 0.22, -c * 0.22);
    ctx.lineTo(c, 0);
    ctx.lineTo(c * 0.22, c * 0.22);
    ctx.lineTo(0, c);
    ctx.lineTo(-c * 0.22, c * 0.22);
    ctx.lineTo(-c, 0);
    ctx.lineTo(-c * 0.22, -c * 0.22);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  return canvas;
}

export function featherTexture(size = 48, color = '#f3ead8'): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(size, size);
  ctx.translate(size / 2, size / 2);
  ctx.rotate(-0.7);
  ctx.fillStyle = color;
  ctx.strokeStyle = 'rgba(24,22,20,0.5)'; ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, size * 0.2, size * 0.44, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = 'rgba(24,22,20,0.6)'; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -size * 0.42); ctx.lineTo(0, size * 0.44); ctx.stroke();
  return canvas;
}

export function ringTexture(size = 96, color = '#f6c453'): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(size, size);
  ctx.strokeStyle = color; ctx.lineWidth = size * 0.09;
  ctx.beginPath(); ctx.arc(size/2, size/2, size/2 - size * 0.06, 0, Math.PI * 2); ctx.stroke();
  return canvas;
}

export function smokeTexture(size = 96, color = '#cfc9bd'): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(size, size);
  const g = ctx.createRadialGradient(size/2, size/2, 2, size/2, size/2, size/2);
  g.addColorStop(0, color + 'cc');
  g.addColorStop(0.55, color + '55');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return canvas;
}

export function fogBankTexture(w = 1024, h = 256, color = '#d9cba8'): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(w, h);
  for (let i = 0; i < 24; i++) {
    const x = Math.random() * w;
    const y = h * 0.35 + Math.random() * h * 0.5;
    const rx = 120 + Math.random() * 240;
    const ry = 26 + Math.random() * 40;
    const g = ctx.createRadialGradient(x, y, 4, x, y, rx);
    g.addColorStop(0, color + 'b0');
    g.addColorStop(1, color + '00');
    ctx.fillStyle = g;
    ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill(); ctx.restore();
  }
  return canvas;
}

// ---------------------------------------------------------------------------
// Environment textures
// ---------------------------------------------------------------------------
export function envTexture(kind: string, palette: { ground?: string; accent?: string } = {}): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(256, 256);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';

  const outline = 'rgba(20,18,14,0.6)';
  const wood = '#6b4a2e';
  const woodDark = '#4b3120';
  const accent = palette.accent ?? '#f6c453';

  switch (kind) {
    case 'windmill': {
      // tower (blades drawn separately)
      ctx.fillStyle = wood; ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(96, 256); ctx.lineTo(100, 84); ctx.lineTo(156, 84); ctx.lineTo(160, 256); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // cap
      ctx.fillStyle = woodDark;
      ctx.beginPath(); ctx.moveTo(84, 86); ctx.lineTo(128, 46); ctx.lineTo(172, 86); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // door
      ctx.fillStyle = '#241a12';
      roundRect(ctx, 118, 196, 20, 44, 8); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(ctx, 100, 110, 6, 120, 3); ctx.fill();
      break;
    }
    case 'lanternPost': {
      ctx.strokeStyle = outline; ctx.lineWidth = 6;
      ctx.fillStyle = wood;
      roundRect(ctx, 118, 40, 14, 190, 5); ctx.fill(); ctx.stroke();
      // arms
      ctx.beginPath(); ctx.moveTo(125, 52); ctx.lineTo(72, 60); ctx.moveTo(125, 52); ctx.lineTo(180, 60); ctx.stroke();
      // lanterns
      const drawLantern = (x: number, y: number) => {
        ctx.fillStyle = '#1f1a12';
        roundRect(ctx, x - 11, y - 12, 22, 30, 5); ctx.fill();
        const g = ctx.createRadialGradient(x, y + 3, 2, x, y + 3, 9);
        g.addColorStop(0, '#ffe9a8'); g.addColorStop(1, '#e8a33c');
        ctx.fillStyle = g;
        roundRect(ctx, x - 7, y - 6, 14, 18, 3); ctx.fill();
        ctx.fillStyle = '#e8c960';
        ctx.beginPath(); ctx.arc(x, y - 14, 5, 0, Math.PI * 2); ctx.fill();
      };
      drawLantern(72, 64); drawLantern(180, 64);
      drawLantern(125, 160);
      break;
    }
    case 'fenceCan': {
      // planks
      ctx.fillStyle = wood; ctx.strokeStyle = outline; ctx.lineWidth = 4;
      roundRect(ctx, 12, 120, 232, 18, 6); ctx.fill(); ctx.stroke();
      roundRect(ctx, 12, 156, 232, 16, 6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = woodDark;
      roundRect(ctx, 30, 84, 16, 110, 5); ctx.fill(); ctx.stroke();
      roundRect(ctx, 206, 84, 16, 110, 5); ctx.fill(); ctx.stroke();
      // cans
      const drawCan = (x: number, y: number, c: string) => {
        ctx.fillStyle = c; ctx.strokeStyle = outline; ctx.lineWidth = 3;
        roundRect(ctx, x, y - 16, 16, 22, 4); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        roundRect(ctx, x + 3, y - 14, 5, 12, 2); ctx.fill();
      };
      drawCan(70, 118, '#c4553a'); drawCan(112, 116, '#4a7a9b'); drawCan(150, 118, '#c9a13c');
      break;
    }
    case 'sign': {
      ctx.fillStyle = woodDark; ctx.strokeStyle = outline; ctx.lineWidth = 4;
      roundRect(ctx, 118, 96, 16, 130, 4); ctx.fill(); ctx.stroke();
      ctx.save();
      ctx.translate(128, 74);
      ctx.rotate(0.05);
      ctx.fillStyle = wood;
      roundRect(ctx, -78, -30, 156, 56, 10); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#f3ead8';
      ctx.font = 'bold 28px Georgia, serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('MOOR!', 0, -2);
      ctx.restore();
      break;
    }
    case 'bell': {
      // small wooden stand + bell
      ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.fillStyle = wood;
      roundRect(ctx, 62, 156, 12, 84, 4); ctx.fill(); ctx.stroke();
      roundRect(ctx, 176, 156, 12, 84, 4); ctx.fill(); ctx.stroke();
      roundRect(ctx, 58, 138, 124, 14, 5); ctx.fill(); ctx.stroke();
      // bell
      const bx = 128, by = 122;
      const g = ctx.createLinearGradient(bx - 30, by, bx + 30, by);
      g.addColorStop(0, '#c9a13c'); g.addColorStop(0.5, '#f2d06b'); g.addColorStop(1, '#c9a13c');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(bx - 24, by + 18);
      ctx.quadraticCurveTo(bx - 26, by - 16, bx, by - 20);
      ctx.quadraticCurveTo(bx + 26, by - 16, bx + 24, by + 18);
      ctx.lineTo(bx - 24, by + 18);
      ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#6b5320';
      ctx.beginPath(); ctx.arc(bx, by + 22, 8, 0, Math.PI * 2); ctx.fill();
      ctx.stroke();
      break;
    }
    case 'scarecrow': {
      ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.fillStyle = woodDark;
      roundRect(ctx, 121, 96, 14, 140, 5); ctx.fill(); ctx.stroke();
      // rags
      ctx.fillStyle = '#7a4a5a';
      ctx.beginPath();
      ctx.moveTo(92, 120); ctx.lineTo(164, 120); ctx.lineTo(150, 188); ctx.lineTo(106, 188); ctx.closePath();
      ctx.fill(); ctx.stroke();
      // arms
      ctx.beginPath(); ctx.moveTo(96, 134); ctx.lineTo(52, 116); ctx.moveTo(160, 134); ctx.lineTo(204, 116); ctx.stroke();
      // straw hands
      ctx.strokeStyle = '#e8c960';
      for (const [hx, hy] of [[52, 116], [204, 116]] as const) {
        const hhx = hx ?? 0, hhy = hy ?? 0;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath(); ctx.moveTo(hhx, hhy); ctx.lineTo(hhx + (hhx < 128 ? -14 : 14), hhy + i * 5); ctx.stroke();
        }
      }
      // head
      ctx.fillStyle = '#f0d9a8';
      ctx.beginPath(); ctx.arc(128, 96, 22, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = outline; ctx.lineWidth = 4; ctx.stroke();
      // eyes
      ctx.fillStyle = '#241f18';
      ctx.beginPath(); ctx.arc(120, 92, 3.4, 0, Math.PI * 2); ctx.arc(136, 92, 3.4, 0, Math.PI * 2); ctx.fill();
      // beak-ish mouth
      ctx.strokeStyle = '#8a5a1e'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(118, 104); ctx.lineTo(138, 104); ctx.stroke();
      // hat
      ctx.fillStyle = '#4b3120';
      ctx.beginPath(); ctx.ellipse(128, 76, 34, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      roundRect(ctx, 108, 46, 40, 28, 6); ctx.fill(); ctx.stroke();
      break;
    }
    case 'pumpkins': {
      const drawPumpkin = (cx: number, cy: number, rx: number, ry: number, c: string) => {
        ctx.fillStyle = c; ctx.strokeStyle = outline; ctx.lineWidth = 4;
        for (let i = -2; i <= 2; i++) {
          ctx.beginPath();
          ctx.ellipse(cx, cy, rx * (1 - Math.abs(i) * 0.18), ry * (1 - Math.abs(i) * 0.08), 0, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = '#5a3b1a';
        ctx.beginPath(); ctx.moveTo(cx - 6, cy - ry - 2); ctx.lineTo(cx + 6, cy - ry - 2); ctx.lineTo(cx + 1, cy - ry - 12); ctx.closePath(); ctx.fill();
      };
      drawPumpkin(92, 176, 46, 34, '#d97b2b');
      drawPumpkin(168, 186, 34, 26, '#e8a33c');
      // jack face on the big one
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.moveTo(72, 170); ctx.lineTo(84, 188); ctx.lineTo(60, 188); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(104, 170); ctx.lineTo(116, 188); ctx.lineTo(92, 188); ctx.closePath(); ctx.fill();
      ctx.fillRect(70, 200, 32, 5);
      break;
    }
    case 'mushrooms': {
      const drawShroom = (cx: number, cy: number, r: number, c: string) => {
        ctx.fillStyle = '#e8ded0'; ctx.strokeStyle = outline; ctx.lineWidth = 3;
        roundRect(ctx, cx - 7, cy - 2, 14, 34, 6); ctx.fill(); ctx.stroke();
        ctx.fillStyle = c;
        ctx.beginPath(); ctx.ellipse(cx, cy - 2, r, r * 0.72, 0, Math.PI, 0); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.fillStyle = 'rgba(255,255,255,0.7)';
        [[-r * 0.4, -r * 0.3], [r * 0.35, -r * 0.45], [0, -r * 0.55]].forEach(([dx, dy]) => {
          ctx.beginPath(); ctx.arc(cx + dx, cy - 2 + dy, 3.4, 0, Math.PI * 2); ctx.fill();
        });
      };
      drawShroom(90, 150, 40, '#c4553a');
      drawShroom(160, 168, 30, '#b886c1');
      drawShroom(62, 178, 24, '#4a7a9b');
      break;
    }
    case 'bucket': {
      // rope hanging from top
      ctx.strokeStyle = '#3a2d1f'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(128, 0); ctx.lineTo(128, 96); ctx.stroke();
      // bucket
      ctx.fillStyle = '#5a6b72'; ctx.strokeStyle = outline; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(92, 96); ctx.lineTo(164, 96); ctx.lineTo(154, 176); ctx.lineTo(102, 176); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#3a454a';
      ctx.beginPath(); ctx.ellipse(128, 96, 36, 10, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      // handle
      ctx.strokeStyle = '#3a2d1f'; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.moveTo(92, 96); ctx.quadraticCurveTo(128, 70, 164, 96); ctx.stroke();
      break;
    }
    case 'hollow': {
      // tree trunk
      ctx.fillStyle = '#4b3120'; ctx.strokeStyle = outline; ctx.lineWidth = 4;
      roundRect(ctx, 40, 32, 176, 210, 18); ctx.fill(); ctx.stroke();
      // bark lines
      ctx.strokeStyle = 'rgba(20,18,14,0.5)'; ctx.lineWidth = 3;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath(); ctx.moveTo(60 + i * 42, 56); ctx.quadraticCurveTo(56 + i * 42, 150, 64 + i * 42, 230); ctx.stroke();
      }
      // hollow opening
      ctx.fillStyle = '#120d08';
      ctx.beginPath();
      ctx.moveTo(82, 232); ctx.lineTo(82, 150);
      ctx.quadraticCurveTo(128, 96, 174, 150);
      ctx.lineTo(174, 232); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#0b0805'; ctx.lineWidth = 4; ctx.stroke();
      // moss
      ctx.fillStyle = '#4e7a3a';
      ctx.beginPath(); ctx.ellipse(72, 52, 30, 14, -0.3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(190, 70, 26, 12, 0.2, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'reeds': {
      ctx.strokeStyle = '#2f4a2e'; ctx.lineWidth = 6; ctx.lineCap = 'round';
      const reeds = [[60, 150, -10], [84, 110, 6], [112, 140, -4], [142, 96, 8], [168, 130, -8], [190, 160, 10]];
      for (const [x, h, lean] of reeds) {
        const rx = x ?? 0, rh = h ?? 150, rl = lean ?? 0;
        ctx.beginPath(); ctx.moveTo(rx, 220); ctx.quadraticCurveTo(rx + rl, 170, rx + rl * 2, rh); ctx.stroke();
        // cattail
        ctx.fillStyle = '#6b4a2e';
        ctx.beginPath(); ctx.ellipse(rx + rl * 2, rh - 6, 6, 18, rl * 0.05, 0, Math.PI * 2); ctx.fill();
      }
      // base grass
      ctx.fillStyle = '#3a5a38';
      ctx.beginPath(); ctx.ellipse(128, 216, 100, 20, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'cart': {
      // body
      ctx.fillStyle = wood; ctx.strokeStyle = outline; ctx.lineWidth = 4;
      roundRect(ctx, 50, 116, 150, 62, 12); ctx.fill(); ctx.stroke();
      // rails
      ctx.fillStyle = woodDark;
      roundRect(ctx, 50, 108, 150, 14, 6); ctx.fill();
      // wheels
      for (const wx of [92, 162]) {
        ctx.fillStyle = '#241a12'; ctx.beginPath(); ctx.arc(wx, 192, 22, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#c9a13c'; ctx.beginPath(); ctx.arc(wx, 192, 8, 0, Math.PI * 2); ctx.fill();
      }
      // handle
      ctx.strokeStyle = woodDark; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(200, 130); ctx.lineTo(246, 108); ctx.stroke();
      // hay
      ctx.fillStyle = '#e8c960';
      ctx.beginPath(); ctx.ellipse(125, 108, 44, 18, 0, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'weathervane': {
      ctx.strokeStyle = outline; ctx.lineWidth = 5;
      ctx.fillStyle = woodDark;
      roundRect(ctx, 122, 60, 12, 180, 4); ctx.fill(); ctx.stroke();
      // arrow (separate rotating image drawn in scene)
      break;
    }
    case 'weathervaneArrow': {
      ctx.fillStyle = accent; ctx.strokeStyle = outline; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(8, 128); ctx.lineTo(88, 128); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(186, 128); ctx.lineTo(196, 122); ctx.lineTo(196, 134); ctx.closePath(); ctx.fill();
      // tail
      ctx.beginPath(); ctx.moveTo(8, 128); ctx.lineTo(28, 108); ctx.lineTo(46, 128); ctx.lineTo(28, 148); ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    }
    case 'bottle': {
      ctx.fillStyle = '#3f7a58'; ctx.strokeStyle = outline; ctx.lineWidth = 3;
      ctx.save(); ctx.translate(128, 150); ctx.rotate(-0.35);
      roundRect(ctx, -12, -18, 24, 58, 10); ctx.fill(); ctx.stroke();
      roundRect(ctx, -6, -34, 12, 16, 5); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#c9a13c';
      roundRect(ctx, -7, -38, 14, 8, 3); ctx.fill();
      ctx.restore();
      // grass around
      ctx.strokeStyle = '#2f4a2e'; ctx.lineWidth = 4;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath(); ctx.moveTo(128 + i * 22, 196); ctx.quadraticCurveTo(128 + i * 16, 172, 128 + i * 28, 152); ctx.stroke();
      }
      break;
    }
    case 'fireflies': {
      // small glow dot — animation handled by particles
      const g = ctx.createRadialGradient(128, 128, 2, 128, 128, 40);
      g.addColorStop(0, '#eaffb0'); g.addColorStop(0.5, '#c9d06b'); g.addColorStop(1, 'transparent');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(128, 128, 40, 0, Math.PI * 2); ctx.fill();
      break;
    }
    case 'ghostlights': {
      ctx.fillStyle = 'rgba(200,230,255,0.85)';
      ctx.strokeStyle = 'rgba(140,200,255,0.9)'; ctx.lineWidth = 3;
      // 3 ghost shapes
      for (const [gx, gy, s] of [[70, 150, 1], [128, 120, 1.3], [186, 156, 0.9]] as const) {
        ctx.beginPath();
        ctx.arc(gx, gy - 22 * s, 16 * s, Math.PI, 0);
        ctx.lineTo(gx + 16 * s, gy + 18 * s);
        for (let i = 0; i < 3; i++) {
          ctx.quadraticCurveTo(gx + (16 - 11 * i - 8) * s, gy + 26 * s, gx + (16 - 22 * (i + 1)) * s, gy + 18 * s);
        }
        ctx.closePath();
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#0b1a2a';
        ctx.beginPath(); ctx.arc(gx - 5 * s, gy - 26 * s, 2.4 * s, 0, Math.PI * 2); ctx.arc(gx + 5 * s, gy - 26 * s, 2.4 * s, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = 'rgba(200,230,255,0.85)';
      }
      break;
    }
    case 'water': {
      // base water strip handled in scene; shimmer texture drawn
      ctx.fillStyle = 'rgba(255,255,255,0.25)';
      roundRect(ctx, 20, 100, 44, 8, 4); ctx.fill();
      roundRect(ctx, 110, 130, 52, 7, 4); ctx.fill();
      roundRect(ctx, 180, 95, 38, 7, 4); ctx.fill();
      break;
    }
    default: {
      ctx.fillStyle = '#f6c453';
      ctx.fillRect(64, 64, 128, 128);
    }
  }

  return canvas;
}

export function windmillBlades(): HTMLCanvasElement {
  const { canvas, ctx } = mkCanvas(196, 196);
  ctx.strokeStyle = 'rgba(24,22,20,0.6)'; ctx.lineWidth = 3;
  ctx.fillStyle = '#c9b18b';
  for (let i = 0; i < 4; i++) {
    ctx.save();
    ctx.translate(98, 98);
    ctx.rotate((Math.PI / 2) * i + Math.PI / 8);
    ctx.beginPath();
    ctx.moveTo(0, -8); ctx.lineTo(84, -22); ctx.lineTo(96, 0); ctx.lineTo(0, 8);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.restore();
  }
  // hub
  ctx.fillStyle = '#6b4a2e';
  ctx.beginPath(); ctx.arc(98, 98, 12, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(24,22,20,0.7)'; ctx.beginPath(); ctx.arc(98, 98, 5, 0, Math.PI * 2); ctx.fillStyle = '#2a1f14'; ctx.fill();
  return canvas;
}

// ---------------------------------------------------------------------------
// Bird sprite registry — pre-renders every needed texture
// ---------------------------------------------------------------------------
import { TARGETS, type TargetKindConfig } from '../core/config';
import type { TargetKind } from '../core/types';
import type * as Phaser from 'phaser';

export function birdPalette(kind: TargetKind): BirdPalette {
  switch (kind) {
    case 'flatterer': return { body: '#7fb069', belly: '#e8f0d0', wing: '#5e8a55', accent: '#3a5a38', outline: 'rgba(24,22,20,0.55)' };
    case 'schnellfeder': return { body: '#f2d06b', belly: '#fff4c9', wing: '#e0a83c', accent: '#a3622a', outline: 'rgba(24,22,20,0.55)' };
    case 'korkenzieher': return { body: '#9bb8d3', belly: '#e8f0f8', wing: '#6e8ba8', accent: '#4e6a86', outline: 'rgba(24,22,20,0.55)' };
    case 'panzerpelz': return { body: '#8a6b4f', belly: '#c9b18b', wing: '#6e5540', accent: '#33454d', outline: 'rgba(24,22,20,0.65)' };
    case 'goldschnabel': return { body: '#ffd54a', belly: '#fff3b0', wing: '#e8b93c', accent: '#c88f1e', outline: 'rgba(24,22,20,0.45)' };
    case 'nebelfluesterer': return { body: '#b8cbe0', belly: '#e8f0f8', wing: '#8ea5c0', accent: '#5e7590', outline: 'rgba(24,22,20,0.4)' };
    case 'taeuuscher': return { body: '#d3b04f', belly: '#f0e2b0', wing: '#9a7a3a', accent: '#7a3b3b', outline: 'rgba(24,22,20,0.55)' };
    case 'schwarm': return { body: '#88c9a3', belly: '#dff0e0', wing: '#5fa876', accent: '#2f5a3a', outline: 'rgba(24,22,20,0.55)' };
    case 'kurvensegler': return { body: '#e0a88a', belly: '#f8e4d0', wing: '#b87a5e', accent: '#6e4433', outline: 'rgba(24,22,20,0.55)' };
    case 'sturmvogel': return { body: '#7a90a8', belly: '#d8e4ee', wing: '#4e6072', accent: '#2f4054', outline: 'rgba(24,22,20,0.6)' };
    case 'boss_panzer': return { body: '#6e5540', belly: '#c9a878', wing: '#54402f', accent: '#33454d', outline: 'rgba(24,22,20,0.7)' };
    case 'boss_akrobatik': return { body: '#c97a5e', belly: '#f4d8b8', wing: '#8a4a36', accent: '#2f5a3a', outline: 'rgba(24,22,20,0.6)' };
    case 'boss_nacht': return { body: '#5e5a8a', belly: '#b8a8d8', wing: '#3a3458', accent: '#9adcec', outline: 'rgba(24,22,20,0.6)' };
    default: return { body: '#7fb069', belly: '#e8f0d0', wing: '#5e8a55', accent: '#3a5a38', outline: 'rgba(24,22,20,0.55)' };
  }
}

export function ensureAllBirdTextures(scene: Phaser.Scene): void {
  const kinds = Object.keys(TARGETS) as TargetKind[];
  for (const kind of kinds) {
    const cfg: TargetKindConfig = TARGETS[kind];
    const pal = birdPalette(kind);
    const beak = kind === 'taeuuscher' ? 'red' : kind === 'sturmvogel' ? 'slate' : 'gold';
    const crest = kind === 'goldschnabel' || kind === 'boss_panzer' || kind === 'boss_akrobatik';
    const hasArmor = cfg.armor >= 3;
    const plateVariants = hasArmor ? [0, 1, 2, 3] : [0];
    for (const plates of plateVariants) {
      for (let frame = 0; frame < 3; frame++) {
        const key = `bird_${kind}_${frame}${hasArmor && plates > 0 ? `_${plates}` : ''}`;
        if (scene.textures.exists(key)) continue;
        const canvas = drawBirdCanvas(pal, frame, {
          crest,
          beak,
          armorPlates: hasArmor ? plates : 0,
          armorColor: '#5a6b72',
        });
        scene.textures.addCanvas(key, canvas);
      }
    }
  }
}
