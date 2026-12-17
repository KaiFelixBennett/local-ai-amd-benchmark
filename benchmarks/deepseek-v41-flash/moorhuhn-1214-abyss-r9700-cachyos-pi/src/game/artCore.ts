import type Phaser from 'phaser';
import type { TargetConfig, TargetKind } from '../config/types';
import { BOSSES } from '../config/targets';
import { TARGETS } from '../config/targets';
import { WEAPON_SKINS } from '../config/progression';

export const TARGET_FRAMES = 3;

export interface Palette {
  body: number;
  wing: number;
  belly: number;
  accent: number;
  beak: number;
}

export function hex(value: number): string {
  return `#${(value & 0xffffff).toString(16).padStart(6, '0')}`;
}

export function rgba(value: number, alpha: number): string {
  return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${alpha})`;
}

export function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255;
  const ag = (a >> 8) & 255;
  const ab = a & 255;
  const br = (b >> 16) & 255;
  const bg = (b >> 8) & 255;
  const bb = b & 255;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

export function shade(color: number, amount: number): number {
  return amount >= 0 ? mix(color, 0xffffff, amount) : mix(color, 0x000000, -amount);
}

export function makeCanvasTexture(
  scene: Phaser.Scene,
  key: string,
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D) => void
): void {
  if (scene.textures.exists(key)) return;
  const texture = scene.textures.createCanvas(key, width, height);
  if (!texture) return;
  const ctx = texture.context;
  ctx.clearRect(0, 0, width, height);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  draw(ctx);
  texture.refresh();
}

export function targetTextureKey(kind: TargetKind, frame: number, armorStage = 0): string {
  if (kind === 'balloon') return 't_balloon_0';
  if (kind === 'panzerpelz') return `t_panzerpelz_${frame}_${armorStage}`;
  if (kind === 'boss_armored') return `t_boss_armored_${frame}_${armorStage}`;
  return `t_${kind}_${frame}`;
}

export const PROP_SIZES: Record<string, [number, number]> = {
  rope: [140, 140],
  bucket: [150, 150],
  bell: [160, 160],
  scarecrow: [200, 260],
  windmill: [200, 260],
  lantern: [160, 200],
  cans: [180, 140],
  sign: [180, 160],
  pumpkin: [140, 130],
  mushroom: [160, 150],
  water: [260, 150],
  treehollow: [200, 260],
  reeds: [180, 260],
  wagon: [220, 170],
  vane: [170, 220],
  bottle: [120, 150],
  firefly: [100, 100],
  ghostlight: [140, 140],
  lighthouse: [220, 300],
  moongate: [220, 280],
};

function starPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  outer: number,
  inner: number,
  points = 4
): void {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (Math.PI / points) * i - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// Bird drawing
// ---------------------------------------------------------------------------

interface BirdShape {
  rx: number;
  ry: number;
  hr: number;
  hx: number;
  hy: number;
  wingLen: number;
  tailLen: number;
  beakLen: number;
  eyeR: number;
  wingStyle: 'broad' | 'swept' | 'long' | 'moth' | 'storm';
  tailStyle: 'fan' | 'fork' | 'curly' | 'long' | 'wisp';
  headTilt: number;
}

function shapeFor(kind: TargetKind): BirdShape {
  const boss = kind.startsWith('boss_');
  if (boss) {
    switch (kind) {
      case 'boss_acrobat':
        return {
          rx: 38,
          ry: 25,
          hr: 20,
          hx: 26,
          hy: -18,
          wingLen: 68,
          tailLen: 38,
          beakLen: 22,
          eyeR: 0.42,
          wingStyle: 'swept',
          tailStyle: 'fork',
          headTilt: -0.08,
        };
      case 'boss_night':
        return {
          rx: 40,
          ry: 34,
          hr: 25,
          hx: 24,
          hy: -26,
          wingLen: 62,
          tailLen: 36,
          beakLen: 20,
          eyeR: 0.5,
          wingStyle: 'moth',
          tailStyle: 'wisp',
          headTilt: 0.04,
        };
      default:
        return {
          rx: 44,
          ry: 36,
          hr: 25,
          hx: 28,
          hy: -28,
          wingLen: 62,
          tailLen: 32,
          beakLen: 24,
          eyeR: 0.32,
          wingStyle: 'broad',
          tailStyle: 'fan',
          headTilt: 0.05,
        };
    }
  }
  switch (kind) {
    case 'moorflatterer':
    case 'schilfgeist':
      return {
        rx: 34,
        ry: 27,
        hr: 21,
        hx: 22,
        hy: -22,
        wingLen: 46,
        tailLen: 22,
        beakLen: 18,
        eyeR: 0.38,
        wingStyle: 'broad',
        tailStyle: kind === 'schilfgeist' ? 'wisp' : 'fan',
        headTilt: 0.05,
      };
    case 'schnellfeder':
    case 'klippenstuerzer':
    case 'frostfeder':
      return {
        rx: 26,
        ry: 16,
        hr: 13,
        hx: 19,
        hy: -12,
        wingLen: 58,
        tailLen: 22,
        beakLen: 15,
        eyeR: 0.4,
        wingStyle: kind === 'frostfeder' ? 'long' : 'swept',
        tailStyle: 'fork',
        headTilt: -0.1,
      };
    case 'korkenzieher':
    case 'mondfalter':
      return {
        rx: 28,
        ry: 22,
        hr: 15,
        hx: 28,
        hy: -25,
        wingLen: kind === 'mondfalter' ? 52 : 44,
        tailLen: 20,
        beakLen: 15,
        eyeR: 0.42,
        wingStyle: kind === 'mondfalter' ? 'moth' : 'long',
        tailStyle: 'curly',
        headTilt: 0.08,
      };
    case 'panzerpelz':
      return {
        rx: 38,
        ry: 32,
        hr: 20,
        hx: 24,
        hy: -24,
        wingLen: 46,
        tailLen: 20,
        beakLen: 18,
        eyeR: 0.32,
        wingStyle: 'broad',
        tailStyle: 'fan',
        headTilt: 0,
      };
    case 'goldschnabel':
      return {
        rx: 30,
        ry: 24,
        hr: 18,
        hx: 23,
        hy: -22,
        wingLen: 50,
        tailLen: 32,
        beakLen: 34,
        eyeR: 0.34,
        wingStyle: 'long',
        tailStyle: 'long',
        headTilt: 0.03,
      };
    case 'nebelfluesterer':
      return {
        rx: 30,
        ry: 28,
        hr: 23,
        hx: 17,
        hy: -23,
        wingLen: 42,
        tailLen: 26,
        beakLen: 11,
        eyeR: 0.52,
        wingStyle: 'broad',
        tailStyle: 'wisp',
        headTilt: 0.03,
      };
    case 'taeuscher':
      return {
        rx: 32,
        ry: 27,
        hr: 19,
        hx: 23,
        hy: -22,
        wingLen: 48,
        tailLen: 26,
        beakLen: 26,
        eyeR: 0.42,
        wingStyle: 'broad',
        tailStyle: 'fan',
        headTilt: 0.02,
      };
    case 'schwarm':
      return {
        rx: 21,
        ry: 15,
        hr: 12,
        hx: 15,
        hy: -11,
        wingLen: 42,
        tailLen: 17,
        beakLen: 12,
        eyeR: 0.4,
        wingStyle: 'swept',
        tailStyle: 'fork',
        headTilt: -0.08,
      };
    case 'kurvensegler':
      return {
        rx: 27,
        ry: 18,
        hr: 14,
        hx: 18,
        hy: -12,
        wingLen: 58,
        tailLen: 30,
        beakLen: 14,
        eyeR: 0.38,
        wingStyle: 'long',
        tailStyle: 'fork',
        headTilt: -0.06,
      };
    case 'sturmvogel':
      return {
        rx: 33,
        ry: 23,
        hr: 17,
        hx: 21,
        hy: -16,
        wingLen: 62,
        tailLen: 24,
        beakLen: 18,
        eyeR: 0.36,
        wingStyle: 'storm',
        tailStyle: 'fork',
        headTilt: -0.04,
      };
    default:
      return {
        rx: 32,
        ry: 26,
        hr: 19,
        hx: 22,
        hy: -21,
        wingLen: 48,
        tailLen: 22,
        beakLen: 18,
        eyeR: 0.36,
        wingStyle: 'broad',
        tailStyle: 'fan',
        headTilt: 0.04,
      };
  }
}

function drawWing(
  ctx: CanvasRenderingContext2D,
  style: BirdShape['wingStyle'],
  len: number,
  angle: number,
  fill: number,
  outline: string,
  alpha = 1
): void {
  ctx.save();
  ctx.translate(3, -7);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  if (style === 'swept') {
    ctx.bezierCurveTo(len * 0.22, -len * 0.32, len * 0.62, -len * 0.38, len, -len * 0.22);
    ctx.lineTo(len * 0.86, len * 0.05);
    ctx.lineTo(len * 0.6, len * 0.12);
    ctx.lineTo(len * 0.42, len * 0.05);
    ctx.bezierCurveTo(len * 0.2, len * 0.1, len * 0.1, len * 0.05, 0, 0);
  } else if (style === 'long') {
    ctx.bezierCurveTo(len * 0.25, -len * 0.28, len * 0.72, -len * 0.32, len * 1.1, -len * 0.08);
    ctx.bezierCurveTo(len * 0.9, len * 0.06, len * 0.72, len * 0.16, len * 0.52, len * 0.14);
    ctx.bezierCurveTo(len * 0.32, len * 0.12, len * 0.16, len * 0.08, 0, 0);
  } else if (style === 'moth') {
    ctx.bezierCurveTo(len * 0.2, -len * 0.45, len * 0.72, -len * 0.42, len * 0.92, -len * 0.1);
    ctx.bezierCurveTo(len * 0.78, len * 0.18, len * 0.55, len * 0.28, len * 0.35, len * 0.22);
    ctx.bezierCurveTo(len * 0.2, len * 0.12, len * 0.08, len * 0.04, 0, 0);
  } else if (style === 'storm') {
    ctx.bezierCurveTo(len * 0.25, -len * 0.35, len * 0.72, -len * 0.4, len * 1.05, -len * 0.12);
    ctx.lineTo(len * 0.82, len * 0.08);
    ctx.lineTo(len * 0.64, len * 0.18);
    ctx.lineTo(len * 0.44, len * 0.08);
    ctx.bezierCurveTo(len * 0.24, len * 0.1, len * 0.1, len * 0.05, 0, 0);
  } else {
    ctx.bezierCurveTo(len * 0.22, -len * 0.38, len * 0.7, -len * 0.36, len, -len * 0.08);
    ctx.lineTo(len * 0.85, len * 0.1);
    ctx.lineTo(len * 0.68, len * 0.2);
    ctx.lineTo(len * 0.5, len * 0.12);
    ctx.lineTo(len * 0.34, len * 0.1);
    ctx.bezierCurveTo(len * 0.18, len * 0.08, len * 0.08, len * 0.03, 0, 0);
  }
  ctx.closePath();
  ctx.fillStyle = hex(fill);
  ctx.fill();
  ctx.lineWidth = 2.6;
  ctx.strokeStyle = outline;
  ctx.stroke();
  // Feather creases.
  ctx.lineWidth = 1.3;
  ctx.strokeStyle = rgba(shade(fill, -0.35), 0.7);
  ctx.beginPath();
  ctx.moveTo(len * 0.16, -len * 0.06);
  ctx.quadraticCurveTo(len * 0.5, -len * 0.1, len * 0.84, -len * 0.06);
  ctx.moveTo(len * 0.2, len * 0.04);
  ctx.quadraticCurveTo(len * 0.48, len * 0.08, len * 0.72, len * 0.06);
  ctx.stroke();
  ctx.restore();
}

function drawTail(
  ctx: CanvasRenderingContext2D,
  style: BirdShape['tailStyle'],
  len: number,
  fill: number,
  outline: string,
  rx: number
): void {
  ctx.save();
  ctx.translate(-rx + 6, 1);
  ctx.strokeStyle = outline;
  ctx.fillStyle = hex(fill);
  ctx.lineWidth = 2.4;
  if (style === 'curly') {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-len * 0.7, -len * 0.1, -len * 0.9, len * 0.6, -len * 0.35, len * 0.55);
    ctx.bezierCurveTo(-len * 0.2, len * 0.52, -len * 0.3, len * 0.3, -len * 0.45, len * 0.32);
    ctx.lineWidth = 7;
    ctx.strokeStyle = hex(fill);
    ctx.stroke();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = outline;
    ctx.stroke();
  } else if (style === 'wisp') {
    ctx.globalAlpha = 0.72;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(0, -3 + i * 3);
      ctx.bezierCurveTo(
        -len * 0.4,
        -len * 0.1 + i * 5,
        -len * 0.8,
        len * 0.2 + i * 6,
        -len * 1.05,
        len * 0.35 + i * 4
      );
      ctx.bezierCurveTo(-len * 0.7, len * 0.55 + i * 4, -len * 0.3, len * 0.25 + i * 4, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'fork') {
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-len * 0.45, -len * 0.12 * dir, -len, -len * 0.42 * dir);
      ctx.quadraticCurveTo(-len * 0.62, len * 0.02 * dir, 0, 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (style === 'long') {
    for (let i = 0; i < 2; i++) {
      ctx.beginPath();
      ctx.moveTo(0, i * 3 - 3);
      ctx.bezierCurveTo(
        -len * 0.45,
        -len * 0.12 + i * 6,
        -len * 0.85,
        len * 0.16 + i * 5,
        -len * 1.12,
        len * 0.42 + i * 5
      );
      ctx.bezierCurveTo(-len * 0.72, len * 0.3 + i * 5, -len * 0.35, len * 0.15 + i * 5, 0, i * 3);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const ang = -0.42 + i * 0.32;
      ctx.save();
      ctx.rotate(ang);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-len * 0.35, -len * 0.14, -len * 0.8, -len * 0.12, -len, 0);
      ctx.bezierCurveTo(-len * 0.78, len * 0.2, -len * 0.35, len * 0.16, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawArmor(ctx: CanvasRenderingContext2D, stage: number, boss: boolean): void {
  const plates = boss
    ? [
        { x: -28, y: -14, w: 34, h: 24, r: -0.2 },
        { x: 4, y: -20, w: 32, h: 22, r: 0.1 },
        { x: -6, y: 10, w: 34, h: 26, r: 0.16 },
      ]
    : [
        { x: -22, y: -12, w: 26, h: 18, r: -0.2 },
        { x: 4, y: -16, w: 24, h: 17, r: 0.1 },
        { x: -8, y: 8, w: 26, h: 20, r: 0.14 },
      ];
  for (let i = 0; i < plates.length; i++) {
    const p = plates[i];
    if (!p) continue;
    if (stage >= 1 && i === 2) continue;
    if (stage >= 2 && i === 1) continue;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.r);
    ctx.beginPath();
    ctx.moveTo(-p.w / 2, -p.h / 2 + 4);
    ctx.quadraticCurveTo(-p.w / 2 - 4, 0, -p.w / 2 + 2, p.h / 2);
    ctx.lineTo(p.w / 2, p.h / 2 - 2);
    ctx.quadraticCurveTo(p.w / 2 + 3, 0, p.w / 2 - 2, -p.h / 2);
    ctx.closePath();
    ctx.fillStyle = stage === 0 ? '#9aa1a8' : '#838a92';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#2b241c';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-p.w / 2 + 4, -p.h / 2 + 5);
    ctx.lineTo(p.w / 2 - 5, -p.h / 2 + 5);
    ctx.strokeStyle = '#cfd6dc';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    // rivets
    ctx.fillStyle = '#3a3a40';
    for (const rx of [-p.w / 3, p.w / 3]) {
      ctx.beginPath();
      ctx.arc(rx, p.h / 2 - 5, 1.7, 0, Math.PI * 2);
      ctx.fill();
    }
    if (stage >= 1 && i === 0) {
      ctx.beginPath();
      ctx.moveTo(-4, -p.h / 2 + 3);
      ctx.lineTo(2, 0);
      ctx.lineTo(-3, p.h / 2 - 3);
      ctx.strokeStyle = '#2b241c';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBird(
  ctx: CanvasRenderingContext2D,
  cfg: TargetConfig,
  frame: number,
  armorStage: number
): void {
  const kind = cfg.kind;
  const pal = cfg.palette;
  const boss = !!cfg.boss;
  const shape = shapeFor(kind);
  const outline = '#2a2018';
  const flapAngles = [-1.05, -0.32, 0.62];
  const flap = flapAngles[frame] ?? -0.32;
  const scale = boss ? 1.62 : 1;

  ctx.save();
  ctx.scale(scale, scale);

  // aura
  const glowAlpha =
    kind === 'goldschnabel' || boss
      ? 0.26
      : kind === 'nebelfluesterer' ||
          kind === 'schilfgeist' ||
          kind === 'mondfalter' ||
          kind === 'frostfeder'
        ? 0.18
        : 0;
  if (glowAlpha > 0) {
    const g = ctx.createRadialGradient(0, -6, 4, 0, -6, 82);
    g.addColorStop(0, rgba(pal.accent, glowAlpha));
    g.addColorStop(1, rgba(pal.accent, 0));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -6, 82, 0, Math.PI * 2);
    ctx.fill();
  }

  // far wing
  drawWing(
    ctx,
    shape.wingStyle,
    shape.wingLen * 0.86,
    flap * 0.82 - 0.16,
    shade(pal.wing, -0.18),
    outline,
    0.82
  );
  // tail
  drawTail(ctx, shape.tailStyle, shape.tailLen, pal.wing, outline, shape.rx);

  // feet
  ctx.strokeStyle = hex(pal.beak);
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-8, shape.ry - 4);
  ctx.lineTo(-13, shape.ry + 9);
  ctx.moveTo(-13, shape.ry + 9);
  ctx.lineTo(-17, shape.ry + 11);
  ctx.moveTo(7, shape.ry - 4);
  ctx.lineTo(11, shape.ry + 9);
  ctx.moveTo(11, shape.ry + 9);
  ctx.lineTo(7, shape.ry + 11);
  ctx.stroke();

  // body
  const grad = ctx.createLinearGradient(0, -shape.ry, 0, shape.ry);
  grad.addColorStop(0, hex(shade(pal.body, 0.18)));
  grad.addColorStop(0.6, hex(pal.body));
  grad.addColorStop(1, hex(shade(pal.body, -0.22)));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, shape.rx, shape.ry, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // belly
  ctx.fillStyle = rgba(pal.belly, 0.92);
  ctx.beginPath();
  ctx.ellipse(4, shape.ry * 0.34, shape.rx * 0.62, shape.ry * 0.48, 0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = rgba(shade(pal.belly, -0.35), 0.45);
  ctx.stroke();

  // near wing
  drawWing(ctx, shape.wingStyle, shape.wingLen, flap, pal.wing, outline);

  // armor
  if (kind === 'panzerpelz' || kind === 'boss_armored') drawArmor(ctx, armorStage, boss);

  // head
  ctx.save();
  ctx.translate(shape.hx, shape.hy);
  ctx.rotate(shape.headTilt);
  ctx.fillStyle = hex(shade(pal.body, 0.08));
  ctx.beginPath();
  ctx.arc(0, 0, shape.hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = outline;
  ctx.stroke();

  // crests / head accessories
  if (kind === 'goldschnabel' || kind === 'taeuscher' || kind === 'frostfeder') {
    const count = kind === 'taeuscher' ? 2 : 3;
    for (let i = 0; i < count; i++) {
      ctx.beginPath();
      ctx.moveTo(-shape.hr * 0.35 + i * 5, -shape.hr * 0.68);
      ctx.quadraticCurveTo(
        -shape.hr * 0.6 + i * 5,
        -shape.hr * 1.55,
        shape.hr * 0.1 + i * 6,
        -shape.hr * 1.42
      );
      ctx.quadraticCurveTo(
        shape.hr * 0.1 + i * 4,
        -shape.hr * 0.9,
        -shape.hr * 0.35 + i * 5,
        -shape.hr * 0.68
      );
      ctx.fillStyle = hex(kind === 'frostfeder' ? pal.belly : pal.accent);
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = outline;
      ctx.stroke();
    }
  }
  if (kind === 'schilfgeist') {
    ctx.strokeStyle = hex(pal.accent);
    ctx.lineWidth = 2.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-4 + i * 4, -shape.hr * 0.8);
      ctx.quadraticCurveTo(-9 + i * 7, -shape.hr * 1.5, 3 + i * 7, -shape.hr * 1.65);
      ctx.stroke();
    }
  }
  if (kind === 'mondfalter') {
    ctx.strokeStyle = hex(pal.accent);
    ctx.lineWidth = 2;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(dir * 4, -shape.hr * 0.7);
      ctx.quadraticCurveTo(dir * 16, -shape.hr * 1.4, dir * 20, -shape.hr * 1.7);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(dir * 20, -shape.hr * 1.72, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = hex(pal.accent);
      ctx.fill();
    }
  }
  if (kind === 'boss_armored') {
    // pot helmet with handle
    ctx.beginPath();
    ctx.ellipse(0, -shape.hr * 0.25, shape.hr * 1.12, shape.hr * 0.82, 0, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fillStyle = '#8f979e';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = outline;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -shape.hr * 0.25, shape.hr * 1.12, Math.PI, Math.PI * 1.35);
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#5b6268';
    ctx.stroke();
    ctx.fillStyle = hex(pal.accent);
    ctx.beginPath();
    ctx.moveTo(-shape.hr * 0.55, -shape.hr * 0.95);
    ctx.lineTo(-shape.hr * 0.35, -shape.hr * 1.55);
    ctx.lineTo(-shape.hr * 0.1, -shape.hr * 1.0);
    ctx.lineTo(shape.hr * 0.1, -shape.hr * 1.6);
    ctx.lineTo(shape.hr * 0.35, -shape.hr * 0.98);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  if (kind === 'boss_night') {
    // crescent halo behind head
    ctx.strokeStyle = rgba(pal.accent, 0.85);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, -shape.hr * 0.3, shape.hr * 1.55, Math.PI * 1.1, Math.PI * 1.9);
    ctx.stroke();
    ctx.fillStyle = rgba(pal.accent, 0.75);
    for (let i = 0; i < 3; i++) {
      starPath(ctx, -shape.hr * 1.4 + i * 14, -shape.hr * 1.7 - i * 4, 3.2, 1.3);
      ctx.fill();
    }
  }

  // eye(s)
  const eyeX = shape.hr * 0.34;
  const eyeY = -shape.hr * 0.12;
  const eyeR = shape.hr * shape.eyeR;
  ctx.fillStyle = '#fffaf0';
  ctx.beginPath();
  ctx.ellipse(eyeX, eyeY, eyeR, eyeR * 1.05, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = '#1f1a16';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.28, eyeY + eyeR * 0.05, eyeR * 0.48, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(eyeX + eyeR * 0.12, eyeY - eyeR * 0.18, eyeR * 0.18, 0, Math.PI * 2);
  ctx.fill();
  if (kind === 'nebelfluesterer' || kind === 'boss_night') {
    // second glowing eye
    ctx.fillStyle = hex(pal.accent);
    ctx.beginPath();
    ctx.arc(-eyeX * 0.75, eyeY, eyeR * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }
  // eyebrow (angry for bosses/panzer)
  if (
    kind === 'panzerpelz' ||
    kind === 'boss_armored' ||
    kind === 'boss_acrobat' ||
    kind === 'schnellfeder' ||
    kind === 'klippenstuerzer'
  ) {
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(eyeX - eyeR * 0.7, eyeY - eyeR * 1.15);
    ctx.lineTo(eyeX + eyeR * 0.9, eyeY - eyeR * 0.65);
    ctx.stroke();
  }
  if (kind === 'taeuscher') {
    // bandit mask
    ctx.fillStyle = rgba(0x2f5c3f, 0.9);
    ctx.beginPath();
    ctx.ellipse(eyeX - 2, eyeY + 1, eyeR * 2.1, eyeR * 0.62, -0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fffaf0';
    ctx.beginPath();
    ctx.arc(eyeX + eyeR * 0.1, eyeY, eyeR * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === 'boss_acrobat' || kind === 'klippenstuerzer') {
    // goggles
    ctx.strokeStyle = '#c58f3a';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(eyeX, eyeY, eyeR * 1.28, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(eyeX - eyeR * 1.28, eyeY);
    ctx.lineTo(-shape.hr * 0.9, eyeY - 2);
    ctx.stroke();
  }

  // beak
  ctx.beginPath();
  ctx.moveTo(shape.hr * 0.62, shape.hr * 0.02);
  ctx.quadraticCurveTo(
    shape.hr + shape.beakLen * 0.6,
    shape.hr * 0.1,
    shape.hr + shape.beakLen,
    shape.hr * 0.24
  );
  ctx.quadraticCurveTo(
    shape.hr + shape.beakLen * 0.45,
    shape.hr * 0.5,
    shape.hr * 0.62,
    shape.hr * 0.42
  );
  ctx.closePath();
  ctx.fillStyle = hex(pal.beak);
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(shape.hr * 0.75, shape.hr * 0.3);
  ctx.quadraticCurveTo(
    shape.hr + shape.beakLen * 0.55,
    shape.hr * 0.36,
    shape.hr + shape.beakLen * 0.92,
    shape.hr * 0.25
  );
  ctx.strokeStyle = rgba(shade(pal.beak, -0.45), 0.7);
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // boss night cloak wisps
  if (kind === 'boss_night') {
    ctx.strokeStyle = rgba(pal.accent, 0.55);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-shape.hr * 0.9, shape.hr * 0.7);
    ctx.quadraticCurveTo(-shape.hr * 1.5, shape.hr * 1.6, -shape.hr * 0.4, shape.hr * 1.9);
    ctx.stroke();
  }
  ctx.restore(); // head transform

  // body accessories
  if (kind === 'sturmvogel') {
    ctx.fillStyle = hex(pal.accent);
    ctx.beginPath();
    ctx.moveTo(4, -12);
    ctx.lineTo(12, 3);
    ctx.lineTo(6, 1);
    ctx.lineTo(9, 14);
    ctx.lineTo(-2, 0);
    ctx.lineTo(2, -1);
    ctx.lineTo(-1, -12);
    ctx.closePath();
    ctx.fill();
  }
  if (kind === 'kurvensegler') {
    ctx.fillStyle = rgba(pal.accent, 0.85);
    ctx.beginPath();
    ctx.ellipse(-6, 2, 12, 5, -0.1, 0, Math.PI * 2);
    ctx.fill();
  }
  if (kind === 'goldschnabel' || kind === 'taeuscher') {
    const starCount = kind === 'goldschnabel' ? 5 : 3;
    ctx.fillStyle = kind === 'goldschnabel' ? '#fff5c2' : rgba(pal.accent, 0.8);
    for (let i = 0; i < starCount; i++) {
      const a = (i / starCount) * Math.PI * 2 + 0.4;
      const r = 34 + (i % 2) * 12;
      starPath(ctx, Math.cos(a) * r, Math.sin(a) * r * 0.75, 4.2, 1.5);
      ctx.fill();
    }
  }
  if (kind === 'frostfeder') {
    ctx.fillStyle = rgba(0xeafcff, 0.85);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(-0.3 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(-4, -shape.wingLen * 0.55);
      ctx.lineTo(0, -shape.wingLen * 0.82);
      ctx.lineTo(4, -shape.wingLen * 0.55);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  if (kind === 'boss_acrobat') {
    // long ribbon scarf
    ctx.strokeStyle = hex(pal.accent);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-shape.rx * 0.5, -8);
    ctx.bezierCurveTo(-shape.rx * 1.2, -22, -shape.rx * 1.9, 2, -shape.rx * 2.3, -14);
    ctx.stroke();
    ctx.strokeStyle = hex(shade(pal.accent, -0.35));
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  if (kind === 'boss_armored') {
    // riveted chest crest
    ctx.fillStyle = '#8f979e';
    ctx.beginPath();
    ctx.moveTo(-10, -6);
    ctx.lineTo(10, -6);
    ctx.lineTo(14, 10);
    ctx.lineTo(0, 16);
    ctx.lineTo(-14, 10);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = outline;
    ctx.stroke();
    ctx.fillStyle = hex(pal.accent);
    ctx.beginPath();
    ctx.arc(0, 3, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawBalloon(ctx: CanvasRenderingContext2D): void {
  ctx.translate(60, 64);
  // string
  ctx.strokeStyle = '#d8cbb0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 38);
  ctx.bezierCurveTo(-8, 52, 8, 66, 2, 80);
  ctx.stroke();
  // body
  const g = ctx.createRadialGradient(-12, -22, 4, 0, 0, 46);
  g.addColorStop(0, '#ffb3b3');
  g.addColorStop(0.45, '#e25563');
  g.addColorStop(1, '#98283d');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(0, -6, 36, 44, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#2a2018';
  ctx.stroke();
  // highlight
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath();
  ctx.ellipse(-14, -24, 8, 15, 0.5, 0, Math.PI * 2);
  ctx.fill();
  // knot
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.moveTo(-8, 36);
  ctx.lineTo(8, 36);
  ctx.lineTo(0, 48);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // little feather emblem
  ctx.fillStyle = '#fff3c4';
  ctx.save();
  ctx.translate(0, 2);
  ctx.rotate(0.4);
  ctx.beginPath();
  ctx.moveTo(-6, 12);
  ctx.quadraticCurveTo(0, -10, 10, -8);
  ctx.quadraticCurveTo(6, 8, -6, 12);
  ctx.fill();
  ctx.restore();
  // confetti dots
  ctx.fillStyle = '#ffd166';
  for (const [x, y] of [
    [-18, 8],
    [14, 14],
    [-4, 22],
  ] as const) {
    ctx.beginPath();
    ctx.arc(x, y, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function createTargetTextures(scene: Phaser.Scene): void {
  const kinds = Object.keys(TARGETS) as TargetKind[];
  for (const kind of kinds) {
    const cfg = TARGETS[kind];
    if (kind === 'balloon') {
      makeCanvasTexture(scene, 't_balloon_0', 120, 160, (ctx) => {
        ctx.translate(0, 4);
        drawBalloon(ctx);
      });
      continue;
    }
    const boss = !!cfg.boss;
    const w = boss ? 360 : 180;
    const h = boss ? 280 : 150;
    const stages = kind === 'panzerpelz' || kind === 'boss_armored' ? 3 : 1;
    for (let f = 0; f < TARGET_FRAMES; f++) {
      for (let s = 0; s < stages; s++) {
        makeCanvasTexture(scene, targetTextureKey(kind, f, s), w, h, (ctx) => {
          ctx.translate(w / 2, h / 2 + (boss ? 8 : 2));
          drawBird(ctx, cfg, f, s);
        });
      }
    }
  }
  // Ensure boss configs have matching textures (kinds already included in TARGETS).
  for (const boss of BOSSES) {
    if (!TARGETS[boss.kind]) {
      // Defensive: boss configs reference TARGETS kinds; nothing else to generate.
    }
  }
}

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

function outline(ctx: CanvasRenderingContext2D, width = 2.6): void {
  ctx.lineWidth = width;
  ctx.strokeStyle = '#2b2117';
  ctx.stroke();
}

function drawProp(
  ctx: CanvasRenderingContext2D,
  type: string,
  pal: Palette,
  tint: number | undefined
): void {
  const accent = tint ?? pal.accent;
  const wood = 0x7b5636;
  const woodDark = 0x4f3623;
  const metal = 0x9aa1a8;
  const cx = ctx.canvas.width / 2;
  const cy = ctx.canvas.height / 2;
  ctx.save();
  ctx.translate(cx, cy);

  switch (type) {
    case 'rope': {
      ctx.strokeStyle = '#c9a15d';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.bezierCurveTo(-10, -35, 16, -10, 4, 14);
      ctx.stroke();
      ctx.strokeStyle = '#7b5a2c';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-2, 10);
      ctx.bezierCurveTo(-22, 34, -4, 56, 10, 34);
      ctx.bezierCurveTo(22, 16, 4, 4, -2, 10);
      ctx.closePath();
      ctx.fillStyle = '#d4b06a';
      ctx.fill();
      outline(ctx);
      // hook
      ctx.strokeStyle = hex(metal);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(0, -60);
      ctx.quadraticCurveTo(22, -62, 22, -40);
      ctx.stroke();
      ctx.strokeStyle = '#2b2117';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      break;
    }
    case 'bucket': {
      ctx.strokeStyle = '#6e6a60';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, -18, 34, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-26, -12);
      ctx.lineTo(26, -12);
      ctx.lineTo(20, 46);
      ctx.quadraticCurveTo(0, 58, -20, 46);
      ctx.closePath();
      ctx.fillStyle = hex(metal);
      ctx.fill();
      outline(ctx, 3);
      ctx.fillStyle = '#7d858c';
      ctx.beginPath();
      ctx.ellipse(0, -12, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx);
      ctx.beginPath();
      ctx.moveTo(-22, 18);
      ctx.lineTo(22, 18);
      ctx.strokeStyle = '#5d646a';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#dce4ea';
      ctx.beginPath();
      ctx.ellipse(-8, 6, 4, 12, 0.15, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'bell': {
      ctx.beginPath();
      ctx.moveTo(-18, -50);
      ctx.quadraticCurveTo(-46, -10, -46, 28);
      ctx.quadraticCurveTo(-30, 46, 0, 46);
      ctx.quadraticCurveTo(30, 46, 46, 28);
      ctx.quadraticCurveTo(46, -10, 18, -50);
      ctx.quadraticCurveTo(0, -62, -18, -50);
      ctx.closePath();
      const g = ctx.createLinearGradient(-40, 0, 40, 0);
      g.addColorStop(0, hex(shade(accent, 0.35)));
      g.addColorStop(0.5, hex(accent));
      g.addColorStop(1, hex(shade(accent, -0.3)));
      ctx.fillStyle = g;
      ctx.fill();
      outline(ctx, 3);
      ctx.fillStyle = hex(shade(accent, -0.45));
      ctx.beginPath();
      ctx.ellipse(0, 46, 46, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx);
      ctx.fillStyle = '#5c4a2e';
      ctx.beginPath();
      ctx.arc(0, 46, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#5c4a2e';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, 54);
      ctx.lineTo(0, 68);
      ctx.stroke();
      // sound waves
      ctx.strokeStyle = rgba(0xffffff, 0.7);
      ctx.lineWidth = 3;
      for (const r of [58, 72]) {
        ctx.beginPath();
        ctx.arc(0, 0, r, -0.7, 0.7);
        ctx.stroke();
      }
      break;
    }
    case 'scarecrow': {
      // post
      ctx.fillStyle = hex(woodDark);
      ctx.fillRect(-5, -10, 10, 112);
      ctx.strokeRect(-5, -10, 10, 112);
      // shirt
      ctx.fillStyle = hex(pal.accent);
      ctx.beginPath();
      ctx.moveTo(-48, -8);
      ctx.lineTo(48, -8);
      ctx.lineTo(38, 62);
      ctx.lineTo(-38, 62);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      // patches
      ctx.fillStyle = '#d8c98b';
      ctx.fillRect(-28, 10, 18, 16);
      ctx.fillRect(12, 32, 20, 16);
      ctx.strokeRect(-28, 10, 18, 16);
      ctx.strokeRect(12, 32, 20, 16);
      // straw arms
      ctx.strokeStyle = '#d6b45c';
      ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(-48, 12);
        ctx.lineTo(-74 - i * 3, 2 + i * 8);
        ctx.moveTo(48, 12);
        ctx.lineTo(74 + i * 3, 2 + i * 8);
        ctx.stroke();
      }
      // head sack
      ctx.fillStyle = '#dcc48b';
      ctx.beginPath();
      ctx.ellipse(0, -38, 30, 34, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 3);
      // face
      ctx.fillStyle = '#2b2117';
      ctx.beginPath();
      ctx.arc(-10, -44, 4, 0, Math.PI * 2);
      ctx.arc(10, -44, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#2b2117';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-16, -54);
      ctx.lineTo(-4, -50);
      ctx.moveTo(16, -54);
      ctx.lineTo(4, -50);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10, -26);
      ctx.lineTo(10, -26);
      ctx.lineTo(6, -16);
      ctx.lineTo(-6, -16);
      ctx.closePath();
      ctx.fillStyle = '#6e4a2e';
      ctx.fill();
      outline(ctx, 1.8);
      // hat
      ctx.fillStyle = hex(woodDark);
      ctx.beginPath();
      ctx.moveTo(-44, -62);
      ctx.lineTo(44, -62);
      ctx.lineTo(28, -78);
      ctx.lineTo(14, -112);
      ctx.lineTo(-10, -108);
      ctx.lineTo(-28, -78);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      ctx.fillStyle = hex(accent);
      ctx.fillRect(-38, -68, 76, 7);
      break;
    }
    case 'windmill': {
      // tower
      ctx.beginPath();
      ctx.moveTo(-30, -100);
      ctx.lineTo(30, -100);
      ctx.lineTo(46, 110);
      ctx.lineTo(-46, 110);
      ctx.closePath();
      ctx.fillStyle = hex(wood);
      ctx.fill();
      outline(ctx, 3);
      ctx.fillStyle = hex(woodDark);
      for (let i = 0; i < 4; i++) ctx.fillRect(-36 + i * 4, -70 + i * 44, 72 - i * 8, 5);
      ctx.beginPath();
      ctx.moveTo(-12, 110);
      ctx.lineTo(-12, 62);
      ctx.quadraticCurveTo(0, 48, 12, 62);
      ctx.lineTo(12, 110);
      ctx.closePath();
      ctx.fillStyle = '#3b2b1d';
      ctx.fill();
      outline(ctx, 2);
      ctx.fillStyle = '#dbe9f0';
      ctx.beginPath();
      ctx.arc(0, -40, 12, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 2);
      // hub
      ctx.fillStyle = '#c9a15d';
      ctx.beginPath();
      ctx.arc(0, -100, 13, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 2);
      break;
    }
    case 'lantern': {
      ctx.fillStyle = hex(woodDark);
      ctx.fillRect(-5, -60, 10, 150);
      ctx.strokeRect(-5, -60, 10, 150);
      ctx.beginPath();
      ctx.moveTo(-26, -40);
      ctx.lineTo(26, -40);
      ctx.lineTo(18, 6);
      ctx.lineTo(-18, 6);
      ctx.closePath();
      ctx.fillStyle = '#c9a15d';
      ctx.fill();
      outline(ctx, 3);
      // glass
      const glow = ctx.createRadialGradient(0, -17, 2, 0, -17, 48);
      glow.addColorStop(0, rgba(0xffd88a, 0.55));
      glow.addColorStop(1, rgba(0xffd88a, 0));
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(0, -17, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffe7a6';
      ctx.beginPath();
      ctx.ellipse(0, -17, 13, 17, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 2);
      ctx.strokeStyle = '#c9a15d';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, -40);
      ctx.lineTo(0, 6);
      ctx.moveTo(-18, -12);
      ctx.lineTo(18, -12);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-26, -40);
      ctx.quadraticCurveTo(0, -62, 26, -40);
      ctx.fillStyle = '#6e5236';
      ctx.fill();
      outline(ctx, 2);
      break;
    }
    case 'cans': {
      // fence posts and rails
      ctx.fillStyle = hex(woodDark);
      for (const x of [-72, 0, 72]) ctx.fillRect(x - 5, -42, 10, 112);
      ctx.fillRect(-82, -20, 164, 8);
      ctx.fillRect(-82, 32, 164, 8);
      // cans
      for (let i = 0; i < 3; i++) {
        const x = -48 + i * 48;
        ctx.fillStyle = i === 1 ? '#c9563c' : '#9aa1a8';
        ctx.beginPath();
        ctx.moveTo(x - 15, -10);
        ctx.lineTo(x + 15, -10);
        ctx.lineTo(x + 13, 34);
        ctx.lineTo(x - 13, 34);
        ctx.closePath();
        ctx.fill();
        outline(ctx, 2.4);
        ctx.fillStyle = '#e6edf0';
        ctx.fillRect(x - 13, 2, 26, 8);
        ctx.fillStyle = '#2b2117';
        ctx.beginPath();
        ctx.arc(x - 6, 22, 2.4, 0, Math.PI * 2);
        ctx.arc(x + 6, 22, 2.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#2b2117';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(x, 24, 7, 0.2, Math.PI - 0.2);
        ctx.stroke();
      }
      break;
    }
    case 'sign': {
      ctx.fillStyle = hex(woodDark);
      ctx.fillRect(-6, -10, 12, 96);
      ctx.strokeRect(-6, -10, 12, 96);
      ctx.save();
      ctx.rotate(-0.08);
      ctx.beginPath();
      ctx.moveTo(-76, -48);
      ctx.lineTo(56, -48);
      ctx.lineTo(76, -28);
      ctx.lineTo(56, -8);
      ctx.lineTo(-76, -8);
      ctx.closePath();
      ctx.fillStyle = hex(wood);
      ctx.fill();
      outline(ctx, 3);
      // moss
      ctx.fillStyle = '#5f7a48';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.ellipse(-60 + i * 28, -44 + (i % 2) * 4, 12, 6, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      // scribble text
      ctx.strokeStyle = '#d8c48c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-48, -34);
      ctx.lineTo(-22, -34);
      ctx.moveTo(-8, -34);
      ctx.lineTo(22, -34);
      ctx.moveTo(34, -34);
      ctx.lineTo(50, -34);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-40, -22);
      ctx.lineTo(0, -22);
      ctx.stroke();
      ctx.restore();
      break;
    }
    case 'pumpkin': {
      const g = ctx.createRadialGradient(-10, -10, 4, 0, 0, 52);
      g.addColorStop(0, '#ffb65c');
      g.addColorStop(1, '#c9561e');
      ctx.fillStyle = g;
      for (const rx of [0, -22, 22]) {
        ctx.beginPath();
        ctx.ellipse(rx, 6, rx === 0 ? 30 : 18, 34, 0, 0, Math.PI * 2);
        ctx.fill();
        outline(ctx, 2.6);
      }
      ctx.fillStyle = '#6f8f3c';
      ctx.beginPath();
      ctx.moveTo(-4, -30);
      ctx.quadraticCurveTo(-16, -50, 10, -48);
      ctx.lineTo(12, -32);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 2);
      // face
      ctx.fillStyle = '#3a2214';
      ctx.beginPath();
      ctx.moveTo(-18, -4);
      ctx.lineTo(-8, -14);
      ctx.lineTo(-2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(18, -4);
      ctx.lineTo(8, -14);
      ctx.lineTo(2, -4);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-16, 12);
      ctx.quadraticCurveTo(0, 30, 16, 12);
      ctx.quadraticCurveTo(8, 22, 4, 14);
      ctx.lineTo(-4, 14);
      ctx.quadraticCurveTo(-8, 22, -16, 12);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'mushroom': {
      ctx.fillStyle = '#e9dcc0';
      ctx.beginPath();
      ctx.moveTo(-14, -4);
      ctx.lineTo(14, -4);
      ctx.lineTo(18, 62);
      ctx.quadraticCurveTo(0, 76, -18, 62);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      ctx.beginPath();
      ctx.moveTo(-62, -8);
      ctx.quadraticCurveTo(-54, -56, 0, -60);
      ctx.quadraticCurveTo(54, -56, 62, -8);
      ctx.quadraticCurveTo(36, 4, 0, 2);
      ctx.quadraticCurveTo(-36, 4, -62, -8);
      ctx.closePath();
      const g = ctx.createLinearGradient(0, -60, 0, 8);
      g.addColorStop(0, hex(shade(accent, 0.3)));
      g.addColorStop(1, hex(shade(accent, -0.22)));
      ctx.fillStyle = g;
      ctx.fill();
      outline(ctx, 3);
      ctx.fillStyle = '#fff1d0';
      for (const [sx, sy, sr] of [
        [-30, -26, 8],
        [8, -42, 7],
        [32, -22, 9],
        [-8, -12, 5],
        [46, -10, 5],
      ] as const) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      // spores
      ctx.fillStyle = rgba(0xf2e8c6, 0.7);
      for (const [sx, sy, sr] of [
        [-64, -46, 4],
        [68, -34, 3],
        [-48, -68, 2.5],
        [52, -66, 3.5],
      ] as const) {
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'water': {
      ctx.save();
      ctx.scale(1, 0.58);
      const g = ctx.createRadialGradient(-20, -30, 10, 0, 0, 120);
      g.addColorStop(0, rgba(0x8fd7e8, 0.92));
      g.addColorStop(0.6, rgba(0x3c7f99, 0.9));
      g.addColorStop(1, rgba(0x244d66, 0.92));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(0, 0, 118, 92, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = rgba(0x26352f, 0.7);
      ctx.stroke();
      ctx.strokeStyle = rgba(0xd9f4ff, 0.6);
      ctx.lineWidth = 3;
      for (const r of [40, 68, 92]) {
        ctx.beginPath();
        ctx.ellipse(0, 0, r, r * 0.72, 0, 0.2, Math.PI * 1.4);
        ctx.stroke();
      }
      ctx.restore();
      // lily pads
      ctx.fillStyle = '#6f9a5a';
      ctx.beginPath();
      ctx.ellipse(-48, 22, 22, 8, 0, 0, Math.PI * 2);
      ctx.ellipse(34, -14, 18, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f2c6d4';
      ctx.beginPath();
      ctx.arc(34, -22, 5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'treehollow': {
      ctx.beginPath();
      ctx.moveTo(-46, 112);
      ctx.bezierCurveTo(-38, 40, -52, -20, -36, -88);
      ctx.bezierCurveTo(-16, -118, 16, -118, 36, -88);
      ctx.bezierCurveTo(52, -20, 38, 40, 46, 112);
      ctx.closePath();
      ctx.fillStyle = hex(woodDark);
      ctx.fill();
      outline(ctx, 3.2);
      // bark lines
      ctx.strokeStyle = hex(shade(woodDark, -0.3));
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(-34 + i * 16, -70 + i * 6);
        ctx.quadraticCurveTo(-30 + i * 16, 0, -36 + i * 12, 100);
        ctx.stroke();
      }
      // hollow
      ctx.fillStyle = '#1b130d';
      ctx.beginPath();
      ctx.ellipse(0, 12, 24, 38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#8d6d42';
      ctx.stroke();
      // glowing eyes
      ctx.fillStyle = rgba(0xf6e58a, 0.95);
      ctx.beginPath();
      ctx.ellipse(-8, 4, 4, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(8, 4, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      // leaves
      ctx.fillStyle = '#55733e';
      for (const [lx, ly, lr] of [
        [-52, -92, 16],
        [50, -96, 18],
        [0, -120, 20],
      ] as const) {
        ctx.beginPath();
        ctx.ellipse(lx, ly, lr, lr * 0.6, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'reeds': {
      for (let i = 0; i < 9; i++) {
        const x = -60 + i * 15;
        const lean = ((i % 3) - 1) * 10;
        ctx.strokeStyle = i % 2 === 0 ? '#6f8f48' : '#8fa85a';
        ctx.lineWidth = 3.4;
        ctx.beginPath();
        ctx.moveTo(x, 118);
        ctx.quadraticCurveTo(x + lean, 10, x + lean * 1.6, -96 - (i % 3) * 10);
        ctx.stroke();
        if (i % 3 === 0) {
          ctx.fillStyle = '#6b4a2c';
          ctx.beginPath();
          ctx.ellipse(x + lean * 1.5, -100 - (i % 3) * 8, 5.5, 16, lean * 0.01, 0, Math.PI * 2);
          ctx.fill();
          outline(ctx, 1.6);
        }
      }
      // leaves
      ctx.fillStyle = '#58763e';
      for (const [lx, ly, rot] of [
        [-44, 44, -0.5],
        [38, 60, 0.5],
        [-12, 90, -0.3],
        [52, 20, 0.7],
      ] as const) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 7, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      break;
    }
    case 'wagon': {
      ctx.fillStyle = hex(wood);
      ctx.beginPath();
      ctx.moveTo(-76, -28);
      ctx.lineTo(68, -28);
      ctx.lineTo(76, 26);
      ctx.lineTo(-82, 26);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      ctx.strokeStyle = hex(woodDark);
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-72 + i * 40, -26);
        ctx.lineTo(-76 + i * 40, 24);
        ctx.stroke();
      }
      // canopy
      ctx.fillStyle = '#c9b98e';
      ctx.beginPath();
      ctx.moveTo(-62, -28);
      ctx.quadraticCurveTo(0, -86, 60, -28);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 2.6);
      ctx.strokeStyle = '#8f7d58';
      ctx.lineWidth = 1.8;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-48 + i * 32, -26);
        ctx.quadraticCurveTo(-30 + i * 32, -64, -20 + i * 32, -26);
        ctx.stroke();
      }
      // wheels
      for (const wx of [-52, 48]) {
        ctx.fillStyle = '#3c2c1d';
        ctx.beginPath();
        ctx.arc(wx, 38, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#c9a15d';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(wx, 38, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#c9a15d';
        ctx.lineWidth = 2;
        for (let s = 0; s < 4; s++) {
          const a = (s * Math.PI) / 4;
          ctx.beginPath();
          ctx.moveTo(wx - Math.cos(a) * 20, 38 - Math.sin(a) * 20);
          ctx.lineTo(wx + Math.cos(a) * 20, 38 + Math.sin(a) * 20);
          ctx.stroke();
        }
      }
      // lantern on cart
      ctx.fillStyle = '#ffd88a';
      ctx.beginPath();
      ctx.arc(58, -10, 7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'vane': {
      ctx.fillStyle = hex(woodDark);
      ctx.fillRect(-4, -40, 8, 158);
      ctx.strokeRect(-4, -40, 8, 158);
      ctx.strokeStyle = '#c9a15d';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-36, -40);
      ctx.lineTo(36, -40);
      ctx.stroke();
      // arrow
      ctx.fillStyle = hex(accent);
      ctx.beginPath();
      ctx.moveTo(-62, -72);
      ctx.lineTo(36, -72);
      ctx.lineTo(36, -84);
      ctx.lineTo(68, -68);
      ctx.lineTo(36, -52);
      ctx.lineTo(36, -64);
      ctx.lineTo(-62, -64);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 2.4);
      // swirls
      ctx.strokeStyle = rgba(0xd8f0ff, 0.7);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(-20, -68, 22, 0.3, Math.PI * 1.6);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(12, -68, 30, 0.2, Math.PI * 1.2);
      ctx.stroke();
      break;
    }
    case 'bottle': {
      ctx.fillStyle = rgba(0xa7d8d0, 0.75);
      ctx.beginPath();
      ctx.moveTo(-12, -56);
      ctx.lineTo(12, -56);
      ctx.lineTo(12, -30);
      ctx.quadraticCurveTo(28, -12, 24, 40);
      ctx.quadraticCurveTo(22, 66, 0, 70);
      ctx.quadraticCurveTo(-22, 66, -24, 40);
      ctx.quadraticCurveTo(-28, -12, -12, -30);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      ctx.fillStyle = '#d8c48c';
      ctx.beginPath();
      ctx.moveTo(-10, -4);
      ctx.lineTo(12, -12);
      ctx.lineTo(15, 34);
      ctx.lineTo(-8, 40);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 1.8);
      ctx.strokeStyle = '#7b5a2c';
      ctx.lineWidth = 1.4;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(-4, 4 + i * 8);
        ctx.lineTo(8, 2 + i * 8);
        ctx.stroke();
      }
      ctx.fillStyle = '#6e5236';
      ctx.fillRect(-9, -66, 18, 12);
      ctx.strokeRect(-9, -66, 18, 12);
      // glint
      ctx.fillStyle = rgba(0xffffff, 0.65);
      ctx.beginPath();
      ctx.ellipse(-13, -6, 4, 22, 0.2, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'firefly': {
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 48);
      g.addColorStop(0, rgba(0xf7ef8a, 0.65));
      g.addColorStop(1, rgba(0xf7ef8a, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 48, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f8e87a';
      ctx.beginPath();
      ctx.ellipse(0, 4, 9, 12, 0, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 2);
      ctx.fillStyle = rgba(0xffffff, 0.75);
      ctx.beginPath();
      ctx.ellipse(-10, -10, 12, 6, -0.6, 0, Math.PI * 2);
      ctx.ellipse(10, -10, 12, 6, 0.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#2b2117';
      ctx.beginPath();
      ctx.arc(-3, 2, 1.6, 0, Math.PI * 2);
      ctx.arc(3, 2, 1.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ghostlight': {
      const g = ctx.createRadialGradient(0, -6, 3, 0, -6, 60);
      g.addColorStop(0, rgba(0xbdf2ff, 0.6));
      g.addColorStop(1, rgba(0xbdf2ff, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -6, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = rgba(0xd4f5ff, 0.86);
      ctx.beginPath();
      ctx.moveTo(-26, 6);
      ctx.quadraticCurveTo(-32, -34, 0, -42);
      ctx.quadraticCurveTo(32, -34, 26, 6);
      ctx.quadraticCurveTo(20, 36, 8, 50);
      ctx.quadraticCurveTo(0, 32, -8, 50);
      ctx.quadraticCurveTo(-20, 36, -26, 6);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 2.2);
      ctx.fillStyle = '#20303a';
      ctx.beginPath();
      ctx.ellipse(-9, -12, 4, 7, 0, 0, Math.PI * 2);
      ctx.ellipse(9, -12, 4, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#20303a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, -2, 9, 0.3, Math.PI - 0.3);
      ctx.stroke();
      break;
    }
    case 'lighthouse': {
      ctx.fillStyle = '#6a7680';
      ctx.beginPath();
      ctx.ellipse(0, 130, 78, 20, 0, 0, Math.PI * 2);
      ctx.fill();
      // tower
      ctx.beginPath();
      ctx.moveTo(-42, 124);
      ctx.lineTo(-28, -60);
      ctx.lineTo(28, -60);
      ctx.lineTo(42, 124);
      ctx.closePath();
      ctx.fillStyle = '#e6e0d0';
      ctx.fill();
      outline(ctx, 3);
      // stripes
      ctx.fillStyle = '#c9563c';
      for (let i = 0; i < 4; i++) {
        const y1 = 100 - i * 46;
        const w1 = 39 - i * 3;
        ctx.beginPath();
        ctx.moveTo(-w1, y1);
        ctx.lineTo(w1, y1);
        ctx.lineTo(w1 - 3, y1 - 20);
        ctx.lineTo(-w1 + 3, y1 - 20);
        ctx.closePath();
        ctx.fill();
      }
      // gallery
      ctx.fillStyle = '#8f979e';
      ctx.fillRect(-38, -70, 76, 10);
      ctx.strokeRect(-38, -70, 76, 10);
      ctx.fillStyle = '#ffe7a6';
      ctx.fillRect(-22, -104, 44, 34);
      ctx.strokeStyle = '#2b2117';
      ctx.lineWidth = 2.4;
      ctx.strokeRect(-22, -104, 44, 34);
      ctx.beginPath();
      ctx.moveTo(-22, -86);
      ctx.lineTo(22, -86);
      ctx.moveTo(0, -104);
      ctx.lineTo(0, -70);
      ctx.stroke();
      // roof
      ctx.fillStyle = '#c9563c';
      ctx.beginPath();
      ctx.moveTo(-32, -104);
      ctx.lineTo(0, -136);
      ctx.lineTo(32, -104);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      // lamp glow
      const g = ctx.createRadialGradient(0, -87, 4, 0, -87, 86);
      g.addColorStop(0, rgba(0xfff2b0, 0.55));
      g.addColorStop(1, rgba(0xfff2b0, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, -87, 86, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff7c9';
      ctx.beginPath();
      ctx.arc(0, -87, 13, 0, Math.PI * 2);
      ctx.fill();
      // door
      ctx.fillStyle = '#3c2c1d';
      ctx.beginPath();
      ctx.moveTo(-10, 124);
      ctx.lineTo(-10, 82);
      ctx.quadraticCurveTo(0, 72, 10, 82);
      ctx.lineTo(10, 124);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'moongate': {
      ctx.fillStyle = '#5b6073';
      ctx.beginPath();
      ctx.moveTo(-64, 130);
      ctx.lineTo(-64, -10);
      ctx.quadraticCurveTo(-64, -82, 0, -92);
      ctx.quadraticCurveTo(64, -82, 64, -10);
      ctx.lineTo(64, 130);
      ctx.lineTo(36, 130);
      ctx.lineTo(36, 0);
      ctx.quadraticCurveTo(34, -54, 0, -62);
      ctx.quadraticCurveTo(-34, -54, -36, 0);
      ctx.lineTo(-36, 130);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 3);
      // runes
      ctx.strokeStyle = rgba(0x9ce8ff, 0.8);
      ctx.lineWidth = 2.4;
      for (const [rx, ry] of [
        [-50, 30],
        [-50, -12],
        [50, 30],
        [50, -12],
        [0, -78],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(rx - 6, ry);
        ctx.lineTo(rx + 6, ry - 6);
        ctx.lineTo(rx - 2, ry + 7);
        ctx.stroke();
      }
      // crescent
      ctx.fillStyle = '#f6f1c4';
      ctx.beginPath();
      ctx.arc(0, -24, 28, 0.25, Math.PI * 2 - 0.25);
      ctx.arc(8, -22, 24, Math.PI * 2 - 0.5, 0.5, true);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = rgba(0xf6f1c4, 0.3);
      ctx.beginPath();
      ctx.arc(0, -24, 34, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default:
      ctx.fillStyle = hex(accent);
      ctx.beginPath();
      ctx.arc(0, 0, 30, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx);
  }
  ctx.restore();
}

export function createPropTextures(scene: Phaser.Scene): void {
  const mapPalettes = [
    { body: 0x9b7446, wing: 0x6e4c2f, belly: 0xf0cd86, accent: 0xe2a94f, beak: 0xf0a83e },
    { body: 0x31456f, wing: 0x202f52, belly: 0xd9e6f5, accent: 0x9ce8ff, beak: 0xffd166 },
  ];
  void mapPalettes;
  const palette: Palette = {
    body: 0x9b7446,
    wing: 0x6e4c2f,
    belly: 0xf0cd86,
    accent: 0xe2a94f,
    beak: 0xf0a83e,
  };
  for (const type of Object.keys(PROP_SIZES)) {
    const [w, h] = PROP_SIZES[type] ?? [160, 160];
    makeCanvasTexture(scene, `prop_${type}`, w, h, (ctx) =>
      drawProp(ctx, type, palette, undefined)
    );
  }
  // Windmill blades overlay
  makeCanvasTexture(scene, 'prop_windmill_blades', 180, 180, (ctx) => {
    ctx.translate(90, 90);
    ctx.rotate(0.2);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.fillStyle = '#f2e8c6';
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(78, 8);
      ctx.lineTo(78, 22);
      ctx.lineTo(6, 8);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = '#2b2117';
      ctx.stroke();
      ctx.strokeStyle = '#b49a68';
      ctx.lineWidth = 1.2;
      for (let j = 0; j < 4; j++) {
        ctx.beginPath();
        ctx.moveTo(20 + j * 14, 4);
        ctx.lineTo(24 + j * 14, 18);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = '#c9a15d';
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#2b2117';
    ctx.stroke();
  });
}

// ---------------------------------------------------------------------------
// FX, crosshairs, guns
// ---------------------------------------------------------------------------

function softRadial(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  inner: string,
  outer: string
): void {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1, h / w);
  const g = ctx.createRadialGradient(0, 0, 2, 0, 0, w / 2);
  g.addColorStop(0, inner);
  g.addColorStop(0.55, inner);
  g.addColorStop(1, outer);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, w / 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function createFxTextures(scene: Phaser.Scene): void {
  makeCanvasTexture(scene, 'fx_feather', 32, 32, (ctx) => {
    ctx.translate(16, 16);
    ctx.rotate(0.5);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-11, 6);
    ctx.quadraticCurveTo(-4, -12, 12, -8);
    ctx.quadraticCurveTo(7, 8, -11, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-8, 4);
    ctx.lineTo(8, -5);
    ctx.stroke();
  });
  makeCanvasTexture(scene, 'fx_smoke', 64, 64, (ctx) =>
    softRadial(ctx, 64, 64, 'rgba(255,255,255,0.85)', 'rgba(255,255,255,0)')
  );
  makeCanvasTexture(scene, 'fx_glow', 128, 128, (ctx) =>
    softRadial(ctx, 128, 128, 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)')
  );
  makeCanvasTexture(scene, 'fx_fog', 512, 180, (ctx) =>
    softRadial(ctx, 512, 180, 'rgba(255,255,255,0.8)', 'rgba(255,255,255,0)')
  );
  makeCanvasTexture(scene, 'fx_spark', 32, 32, (ctx) => {
    ctx.translate(16, 16);
    ctx.fillStyle = '#ffffff';
    starPath(ctx, 0, 0, 13, 3.5, 4);
    ctx.fill();
    starPath(ctx, 0, 0, 8, 3, 4);
    ctx.rotate(Math.PI / 4);
    starPath(ctx, 0, 0, 7, 2, 4);
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_drop', 24, 32, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(12, 2);
    ctx.quadraticCurveTo(22, 16, 16, 26);
    ctx.quadraticCurveTo(8, 32, 6, 22);
    ctx.quadraticCurveTo(4, 12, 12, 2);
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_leaf', 32, 32, (ctx) => {
    ctx.translate(16, 16);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.quadraticCurveTo(0, -13, 12, -4);
    ctx.quadraticCurveTo(4, 12, -11, 2);
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_confetti', 16, 8, (ctx) => {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, 16, 8);
  });
  makeCanvasTexture(scene, 'fx_ring', 64, 64, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(32, 32, 23, 0, Math.PI * 2);
    ctx.stroke();
  });
  makeCanvasTexture(scene, 'fx_rain', 6, 28, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 0, 28);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0.2)');
    ctx.fillStyle = g;
    ctx.fillRect(2, 0, 2, 28);
  });
  makeCanvasTexture(scene, 'fx_windline', 90, 12, (ctx) => {
    const g = ctx.createLinearGradient(0, 0, 90, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.8)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, 6);
    ctx.quadraticCurveTo(45, 0, 90, 6);
    ctx.quadraticCurveTo(45, 10, 0, 6);
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_armor', 40, 32, (ctx) => {
    ctx.translate(20, 16);
    ctx.fillStyle = '#b6bec5';
    ctx.beginPath();
    ctx.moveTo(-16, -10);
    ctx.lineTo(14, -12);
    ctx.lineTo(17, 8);
    ctx.lineTo(-4, 13);
    ctx.lineTo(-18, 4);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#3d4449';
    ctx.stroke();
    ctx.fillStyle = '#5b6268';
    ctx.beginPath();
    ctx.arc(-8, -2, 2.5, 0, Math.PI * 2);
    ctx.arc(8, 2, 2.5, 0, Math.PI * 2);
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_muzzle', 180, 180, (ctx) => {
    ctx.translate(90, 90);
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 88);
    g.addColorStop(0, 'rgba(255,255,230,1)');
    g.addColorStop(0.3, 'rgba(255,220,120,0.85)');
    g.addColorStop(1, 'rgba(255,140,40,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 88, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,244,190,0.95)';
    for (let i = 0; i < 8; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 4);
      ctx.beginPath();
      ctx.moveTo(18, -6);
      ctx.lineTo(82, 0);
      ctx.lineTo(18, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  });
  makeCanvasTexture(scene, 'fx_hitmarker', 56, 56, (ctx) => {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(22, 22);
    ctx.moveTo(48, 8);
    ctx.lineTo(34, 22);
    ctx.moveTo(8, 48);
    ctx.lineTo(22, 34);
    ctx.moveTo(48, 48);
    ctx.lineTo(34, 34);
    ctx.stroke();
  });
  makeCanvasTexture(scene, 'fx_star', 32, 32, (ctx) => {
    ctx.translate(16, 16);
    ctx.fillStyle = '#ffffff';
    starPath(ctx, 0, 0, 14, 5, 5);
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_lightning', 120, 260, (ctx) => {
    ctx.fillStyle = 'rgba(255,248,190,0.95)';
    ctx.beginPath();
    ctx.moveTo(72, 4);
    ctx.lineTo(34, 88);
    ctx.lineTo(64, 92);
    ctx.lineTo(24, 168);
    ctx.lineTo(58, 164);
    ctx.lineTo(30, 256);
    ctx.lineTo(82, 150);
    ctx.lineTo(50, 142);
    ctx.lineTo(94, 70);
    ctx.lineTo(62, 64);
    ctx.closePath();
    ctx.fill();
  });
  makeCanvasTexture(scene, 'fx_shockwave', 128, 128, (ctx) => {
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.stroke();
  });
}

const CROSSHAIR_IDS = ['classic', 'dot', 'ring', 'bloom', 'chevron'];

export function createCrosshairTextures(scene: Phaser.Scene): void {
  for (const id of CROSSHAIR_IDS) {
    makeCanvasTexture(scene, `crosshair_${id}`, 72, 72, (ctx) => {
      ctx.translate(36, 36);
      ctx.strokeStyle = '#ffffff';
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      if (id === 'classic') {
        ctx.beginPath();
        ctx.moveTo(-24, 0);
        ctx.lineTo(-8, 0);
        ctx.moveTo(8, 0);
        ctx.lineTo(24, 0);
        ctx.moveTo(0, -24);
        ctx.lineTo(0, -8);
        ctx.moveTo(0, 8);
        ctx.lineTo(0, 24);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'dot') {
        ctx.beginPath();
        ctx.arc(0, 0, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(0, 0, 13, 0, Math.PI * 2);
        ctx.stroke();
      } else if (id === 'ring') {
        ctx.beginPath();
        ctx.arc(0, 0, 17, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fill();
      } else if (id === 'bloom') {
        for (let i = 0; i < 8; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI) / 4);
          ctx.beginPath();
          ctx.moveTo(8, -2.4);
          ctx.lineTo(26, 0);
          ctx.lineTo(8, 2.4);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.moveTo(-22, 12);
        ctx.lineTo(0, -22);
        ctx.lineTo(22, 12);
        ctx.moveTo(-12, 4);
        ctx.lineTo(0, -10);
        ctx.lineTo(12, 4);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.4, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

const SKIN_PALETTES: Record<string, { wood: number; metal: number; accent: number; glow: number }> =
  {
    oak: { wood: 0x8b6238, metal: 0x4a4d52, accent: 0xd0a25a, glow: 0xffd166 },
    brass: { wood: 0x6f4b2d, metal: 0xc9993e, accent: 0xffe08a, glow: 0xffc857 },
    moonlight: { wood: 0x364a66, metal: 0xa9c8e8, accent: 0x8fe6ff, glow: 0xbdf2ff },
    storm: { wood: 0x2c3440, metal: 0x64798f, accent: 0xffb347, glow: 0xffd166 },
    frost: { wood: 0x4f6f7d, metal: 0xcbe9f2, accent: 0x9ee8ff, glow: 0xd9f8ff },
  };

export function createGunTextures(scene: Phaser.Scene): void {
  for (const skin of WEAPON_SKINS) {
    const p = SKIN_PALETTES[skin.id] ?? SKIN_PALETTES.oak;
    if (!p) continue;
    makeCanvasTexture(scene, `gun_${skin.id}`, 150, 250, (ctx) => {
      ctx.translate(75, 240);
      // barrel (pointing up)
      ctx.fillStyle = hex(p.metal);
      ctx.beginPath();
      ctx.moveTo(-17, -150);
      ctx.lineTo(-13, -235);
      ctx.lineTo(13, -235);
      ctx.lineTo(17, -150);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#201812';
      ctx.stroke();
      ctx.fillStyle = hex(shade(p.metal, 0.35));
      ctx.fillRect(-7, -228, 5, 70);
      // muzzle flare
      ctx.fillStyle = hex(p.metal);
      ctx.beginPath();
      ctx.moveTo(-24, -238);
      ctx.lineTo(24, -238);
      ctx.lineTo(20, -218);
      ctx.lineTo(-20, -218);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // wooden stock
      const g = ctx.createLinearGradient(0, -160, 0, 0);
      g.addColorStop(0, hex(shade(p.wood, 0.2)));
      g.addColorStop(1, hex(shade(p.wood, -0.3)));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-20, -160);
      ctx.lineTo(20, -160);
      ctx.quadraticCurveTo(30, -90, 22, 0);
      ctx.lineTo(-22, 0);
      ctx.quadraticCurveTo(-28, -80, -20, -160);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#201812';
      ctx.stroke();
      // lock plate and trigger
      ctx.fillStyle = hex(p.accent);
      ctx.fillRect(-12, -118, 24, 16);
      ctx.strokeRect(-12, -118, 24, 16);
      ctx.strokeStyle = '#201812';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(4, -86, 14, 0.2, Math.PI * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(2, -86);
      ctx.quadraticCurveTo(10, -70, 6, -56);
      ctx.stroke();
      // feather charm
      ctx.save();
      ctx.translate(-22, -70);
      ctx.rotate(-0.35);
      ctx.fillStyle = hex(p.glow);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(-10, -22, 2, -34);
      ctx.quadraticCurveTo(10, -16, 0, 0);
      ctx.fill();
      ctx.strokeStyle = '#201812';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.restore();
      // rivets
      ctx.fillStyle = '#2a2018';
      for (const ry of [-210, -188, -166]) {
        ctx.beginPath();
        ctx.arc(-11, ry, 2.2, 0, Math.PI * 2);
        ctx.arc(11, ry, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }
}

export function createCoreTextures(scene: Phaser.Scene): void {
  createTargetTextures(scene);
  createPropTextures(scene);
  createFxTextures(scene);
  createCrosshairTextures(scene);
  createGunTextures(scene);
}
