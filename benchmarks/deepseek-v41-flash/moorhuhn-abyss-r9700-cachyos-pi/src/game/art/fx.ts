import { circle, ellipse, linearGradient, makeCanvas, polygon, radialGradient, withAlpha } from './canvasUtils';

export const FX_KEYS = {
  spark: 'fx-spark',
  feather: 'fx-feather',
  smoke: 'fx-smoke',
  ring: 'fx-ring',
  muzzle: 'fx-muzzle',
  glow: 'fx-glow',
  droplet: 'fx-droplet',
  leaf: 'fx-leaf',
  chalk: 'fx-chalk',
} as const;

export function paintSpark(): HTMLCanvasElement {
  const surface = makeCanvas(64, 64);
  const ctx = surface.ctx;
  ctx.fillStyle = radialGradient(ctx, 32, 32, 32, [
    { at: 0, color: '#ffffff' },
    { at: 0.35, color: '#fff2b0' },
    { at: 1, color: withAlpha('#ffb14a', 0) },
  ]);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2;
    const outer = i % 2 === 0 ? 32 : 18;
    ctx.lineTo(32 + Math.cos(angle) * outer, 32 + Math.sin(angle) * outer);
    const mid = angle + Math.PI / 8;
    ctx.lineTo(32 + Math.cos(mid) * 8, 32 + Math.sin(mid) * 8);
  }
  ctx.closePath();
  ctx.fill();
  circle(ctx, 32, 32, 9, '#ffffff');
  return surface.canvas;
}

export function paintFeather(): HTMLCanvasElement {
  const surface = makeCanvas(48, 64);
  const ctx = surface.ctx;
  const grad = linearGradient(ctx, 24, 4, 24, 60, [
    { at: 0, color: '#f8f0d8' },
    { at: 0.5, color: '#d8c8a0' },
    { at: 1, color: '#9a8050' },
  ]);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(24, 4);
  ctx.quadraticCurveTo(44, 28, 24, 60);
  ctx.quadraticCurveTo(4, 28, 24, 4);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,30,20,0.6)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = 'rgba(60,45,30,0.55)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(24, 6);
  ctx.lineTo(24, 58);
  ctx.stroke();
  for (let i = 1; i < 7; i++) {
    ctx.beginPath();
    ctx.moveTo(24, 8 + i * 7);
    ctx.lineTo(24 - 12 + (i % 2) * 3, 12 + i * 7);
    ctx.stroke();
  }
  return surface.canvas;
}

export function paintSmoke(): HTMLCanvasElement {
  const surface = makeCanvas(96, 96);
  const ctx = surface.ctx;
  ctx.fillStyle = radialGradient(ctx, 48, 48, 48, [
    { at: 0, color: withAlpha('#f0ece0', 0.85) },
    { at: 0.45, color: withAlpha('#d8d0c0', 0.45) },
    { at: 1, color: withAlpha('#c8c0b0', 0) },
  ]);
  ctx.beginPath();
  ctx.ellipse(48, 48, 48, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  return surface.canvas;
}

export function paintRing(): HTMLCanvasElement {
  const surface = makeCanvas(128, 128);
  const ctx = surface.ctx;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(64, 64, 52, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = withAlpha('#ffe9a0', 0.65);
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(64, 64, 60, 0, Math.PI * 2);
  ctx.stroke();
  return surface.canvas;
}

export function paintMuzzle(): HTMLCanvasElement {
  const surface = makeCanvas(260, 260);
  const ctx = surface.ctx;
  ctx.save();
  ctx.translate(130, 130);
  ctx.fillStyle = radialGradient(ctx, 0, 0, 120, [
    { at: 0, color: '#ffffff' },
    { at: 0.2, color: '#fff2b8' },
    { at: 0.45, color: withAlpha('#ffb14a', 0.9) },
    { at: 1, color: withAlpha('#ff6a2a', 0) },
  ]);
  ctx.beginPath();
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const outer = i % 2 === 0 ? 124 : 70;
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer);
    const mid = angle + Math.PI / 12;
    ctx.lineTo(Math.cos(mid) * 26, Math.sin(mid) * 26);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return surface.canvas;
}

export function paintGlow(): HTMLCanvasElement {
  const surface = makeCanvas(128, 128);
  const ctx = surface.ctx;
  ctx.fillStyle = radialGradient(ctx, 64, 64, 64, [
    { at: 0, color: '#ffffff' },
    { at: 0.3, color: withAlpha('#ffffff', 0.5) },
    { at: 1, color: withAlpha('#ffffff', 0) },
  ]);
  ctx.beginPath();
  ctx.ellipse(64, 64, 64, 64, 0, 0, Math.PI * 2);
  ctx.fill();
  return surface.canvas;
}

export function paintDroplet(): HTMLCanvasElement {
  const surface = makeCanvas(16, 24);
  const ctx = surface.ctx;
  ctx.fillStyle = linearGradient(ctx, 8, 0, 8, 24, [
    { at: 0, color: '#f0f8ff' },
    { at: 1, color: '#8ab4c8' },
  ]);
  ctx.beginPath();
  ctx.moveTo(8, 0);
  ctx.quadraticCurveTo(16, 12, 8, 22);
  ctx.quadraticCurveTo(0, 12, 8, 0);
  ctx.fill();
  return surface.canvas;
}

export function paintLeaf(): HTMLCanvasElement {
  const surface = makeCanvas(36, 24);
  const ctx = surface.ctx;
  ctx.fillStyle = linearGradient(ctx, 0, 0, 36, 24, [
    { at: 0, color: '#a8b84c' },
    { at: 1, color: '#5a6a24' },
  ]);
  ctx.beginPath();
  ctx.moveTo(2, 12);
  ctx.quadraticCurveTo(18, 0, 34, 12);
  ctx.quadraticCurveTo(18, 24, 2, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,40,20,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(4, 12);
  ctx.lineTo(30, 12);
  ctx.stroke();
  return surface.canvas;
}

export function paintChalk(): HTMLCanvasElement {
  const surface = makeCanvas(96, 96);
  const ctx = surface.ctx;
  for (let i = 0; i < 14; i++) {
    const x = 12 + ((i * 37) % 70);
    const y = 12 + ((i * 53) % 70);
    circle(ctx, x, y, 3 + (i % 4), withAlpha('#f0e8d0', 0.8));
  }
  return surface.canvas;
}

export type WeaponSkin = 'hickory' | 'blackpowder' | 'bogiron' | 'gilded';

const SKIN_COLORS: Record<WeaponSkin, { wood: string; woodDark: string; metal: string; accent: string }> = {
  hickory: { wood: '#a06a3a', woodDark: '#5a3820', metal: '#c8b48a', accent: '#e8c877' },
  blackpowder: { wood: '#3a3a44', woodDark: '#1e1e26', metal: '#c8ccd4', accent: '#8ab4ff' },
  bogiron: { wood: '#4e5a4a', woodDark: '#2a322a', metal: '#9fb08a', accent: '#c8e0a0' },
  gilded: { wood: '#c98f2e', woodDark: '#7a4a10', metal: '#ffe2a0', accent: '#fff0c0' },
};

/** Texture geometry of the Featherblaster viewmodel. */
export const GUN_TEXTURE = { width: 560, height: 400 } as const;
/** Muzzle position relative to the texture centre, in texture pixels. */
export const GUN_MUZZLE = { x: -246, y: -97 } as const;

/** The Featherblaster: a chunky brass-and-wood blunderbuss in the lower right. */
export function paintGun(skin: WeaponSkin): HTMLCanvasElement {
  const surface = makeCanvas(GUN_TEXTURE.width, GUN_TEXTURE.height);
  const ctx = surface.ctx;
  const colors = SKIN_COLORS[skin];
  ctx.save();
  ctx.translate(280, 200);
  ctx.rotate(-0.14);

  // ---------------------------------------------------------------- barrel
  const barrelGradient = linearGradient(ctx, -230, -150, 90, 60, [
    { at: 0, color: '#f0dca0' },
    { at: 0.3, color: colors.metal },
    { at: 0.62, color: '#9a7c42' },
    { at: 1, color: '#3a2c16' },
  ]);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(84, 48);
  ctx.quadraticCurveTo(-68, -26, -198, -106);
  ctx.strokeStyle = 'rgba(20,14,10,0.95)';
  ctx.lineWidth = 66;
  ctx.stroke();
  ctx.strokeStyle = barrelGradient;
  ctx.lineWidth = 58;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(74, 24);
  ctx.quadraticCurveTo(-62, -48, -184, -124);
  ctx.strokeStyle = 'rgba(255,248,220,0.62)';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(88, 66);
  ctx.quadraticCurveTo(-56, -8, -190, -90);
  ctx.strokeStyle = 'rgba(30,22,10,0.45)';
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.restore();

  // wooden handguard under the barrel
  ctx.save();
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(98, 82);
  ctx.quadraticCurveTo(-30, 26, -146, -38);
  ctx.strokeStyle = 'rgba(20,14,10,0.95)';
  ctx.lineWidth = 40;
  ctx.stroke();
  ctx.strokeStyle = linearGradient(ctx, 98, 82, -146, -38, [
    { at: 0, color: colors.wood },
    { at: 0.55, color: colors.woodDark },
    { at: 1, color: '#2a1a0c' },
  ]);
  ctx.lineWidth = 32;
  ctx.stroke();
  ctx.restore();

  // barrel bands
  for (const t of [0.3, 0.62]) {
    const x = 84 - t * 282;
    const y = 48 - t * 154;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.5 + Math.PI / 2);
    ctx.fillStyle = colors.accent;
    ctx.fillRect(-7, -36, 14, 72);
    ctx.strokeStyle = 'rgba(20,14,10,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeRect(-7, -36, 14, 72);
    ctx.restore();
  }

  // ------------------------------------------------------------ bell muzzle
  ctx.save();
  ctx.translate(-208, -114);
  ctx.rotate(-0.52);
  ctx.beginPath();
  ctx.moveTo(-26, -38);
  ctx.quadraticCurveTo(10, -30, 22, -10);
  ctx.lineTo(24, 18);
  ctx.quadraticCurveTo(10, 34, -24, 40);
  ctx.quadraticCurveTo(-36, 10, -26, -38);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, -34, -40, 26, 40, [
    { at: 0, color: '#fff4dc' },
    { at: 0.45, color: colors.metal },
    { at: 1, color: '#544838' },
  ]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.95)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ellipse(ctx, -24, 2, 15, 24, '#1a120a', 'rgba(20,14,10,0.95)', 5);
  ellipse(ctx, -24, 2, 8, 15, withAlpha(colors.accent, 0.5), undefined, 0);
  ctx.restore();

  // --------------------------------------------------------------- receiver
  ctx.save();
  ctx.translate(96, 44);
  ctx.rotate(-0.2);
  ctx.beginPath();
  ctx.roundRect(-64, -38, 132, 86, 16);
  ctx.fillStyle = linearGradient(ctx, -64, -38, 68, 48, [
    { at: 0, color: colors.metal },
    { at: 0.5, color: '#b8a888' },
    { at: 1, color: '#544838' },
  ]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.95)';
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.restore();

  // --------------------------------------------------------------- the stock
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(62, 34);
  ctx.quadraticCurveTo(150, 58, 226, 148);
  ctx.lineTo(252, 214);
  ctx.quadraticCurveTo(214, 238, 176, 196);
  ctx.quadraticCurveTo(134, 140, 82, 92);
  ctx.quadraticCurveTo(58, 68, 62, 34);
  ctx.closePath();
  ctx.fillStyle = linearGradient(ctx, 62, 34, 252, 238, [
    { at: 0, color: colors.wood },
    { at: 0.5, color: colors.woodDark },
    { at: 1, color: '#241408' },
  ]);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.95)';
  ctx.lineWidth = 7;
  ctx.stroke();

  // wood grain
  ctx.strokeStyle = 'rgba(255,226,170,0.18)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(92 + i * 14, 58 + i * 10);
    ctx.quadraticCurveTo(160 + i * 10, 104 + i * 8, 214 + i * 6, 178 + i * 12);
    ctx.stroke();
  }

  // cheek rest
  ctx.beginPath();
  ctx.moveTo(96, 58);
  ctx.quadraticCurveTo(150, 78, 192, 128);
  ctx.lineTo(168, 140);
  ctx.quadraticCurveTo(128, 104, 84, 84);
  ctx.closePath();
  ctx.fillStyle = withAlpha(colors.wood, 0.85);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.7)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // ---------------------------------------------------------------- trigger
  ctx.save();
  ctx.translate(118, 132);
  ctx.strokeStyle = 'rgba(20,14,10,0.95)';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.arc(0, 4, 44, Math.PI * 0.04, Math.PI * 0.96);
  ctx.stroke();
  ctx.strokeStyle = colors.metal;
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.arc(0, 4, 44, Math.PI * 0.04, Math.PI * 0.96);
  ctx.stroke();
  ctx.strokeStyle = '#2a2014';
  ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-18, 10);
  ctx.quadraticCurveTo(-32, 44, -6, 62);
  ctx.stroke();
  ctx.restore();

  // ------------------------------------------------------------------ hammer
  ctx.save();
  ctx.translate(152, 34);
  ctx.rotate(-0.5);
  ctx.fillStyle = colors.metal;
  ctx.beginPath();
  ctx.roundRect(-9, -48, 18, 62, 6);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.85)';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.restore();

  // ------------------------------------------------------------ feather charm
  ctx.save();
  ctx.translate(236, 208);
  ctx.rotate(0.62);
  ctx.fillStyle = withAlpha(colors.accent, 0.95);
  ctx.beginPath();
  ctx.moveTo(0, -44);
  ctx.quadraticCurveTo(24, 0, 0, 44);
  ctx.quadraticCurveTo(-24, 0, 0, -44);
  ctx.fill();
  ctx.strokeStyle = '#3a2a14';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // ------------------------------------------------------------- rear sight
  ctx.save();
  ctx.translate(52, -22);
  ctx.rotate(-0.14);
  ctx.fillStyle = colors.metal;
  ctx.fillRect(-16, -16, 32, 20);
  ctx.fillStyle = '#2a2014';
  ctx.fillRect(-4, -10, 8, 12);
  ctx.strokeStyle = 'rgba(20,14,10,0.85)';
  ctx.lineWidth = 3;
  ctx.strokeRect(-16, -16, 32, 20);
  ctx.restore();

  // ------------------------------------------------------------------ rivets
  for (const [x, y] of [
    [-140, -62],
    [-56, -12],
    [38, 46],
    [96, 92],
    [170, 146],
  ] as const) {
    circle(ctx, x, y, 6, colors.accent);
    circle(ctx, x, y, 2.8, '#2a2014');
  }
  ctx.restore();
  return surface.canvas;
}

/** Small dust puff used by environment hits. */
export function paintDust(): HTMLCanvasElement {
  const surface = makeCanvas(80, 80);
  const ctx = surface.ctx;
  for (let i = 0; i < 7; i++) {
    const angle = (i / 7) * Math.PI * 2;
    ellipse(ctx, 40 + Math.cos(angle) * 14, 40 + Math.sin(angle) * 14, 12, 10, withAlpha('#d8c8a8', 0.5));
  }
  ellipse(ctx, 40, 40, 26, 22, withAlpha('#e8dcc0', 0.7));
  return surface.canvas;
}

export function paintConfetti(): HTMLCanvasElement {
  const surface = makeCanvas(24, 24);
  const ctx = surface.ctx;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(2, 8, 20, 8);
  return surface.canvas;
}

export function paintSplash(): HTMLCanvasElement {
  const surface = makeCanvas(160, 80);
  const ctx = surface.ctx;
  ctx.strokeStyle = withAlpha('#f0f8f8', 0.85);
  ctx.lineWidth = 3;
  for (let i = 0; i < 7; i++) {
    const x = 20 + i * 20;
    ctx.beginPath();
    ctx.moveTo(x, 70);
    ctx.quadraticCurveTo(x + (i % 2 === 0 ? -10 : 10), 30, x + (i % 2 === 0 ? -24 : 24), 16);
    ctx.stroke();
  }
  for (let i = 0; i < 12; i++) {
    circle(ctx, 20 + ((i * 37) % 120), 20 + ((i * 53) % 40), 3, withAlpha('#e8f4f8', 0.9));
  }
  return surface.canvas;
}

export { polygon };
