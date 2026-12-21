import type { MapId, TargetType } from './types';
import { createRng } from './rng';

/** Procedural texture generation – no external image files. */

type Ctx = CanvasRenderingContext2D;

interface BirdPalette {
  body: string;
  belly: string;
  wing: string;
  beak: string;
  crest: string | null;
  isGolden: boolean;
  isArmored: boolean;
}

const PALETTES: Record<TargetType, BirdPalette> = {
  moorflatterer: {
    body: '#8b5a2b',
    belly: '#e8c39e',
    wing: '#6b4226',
    beak: '#f59e0b',
    crest: null,
    isGolden: false,
    isArmored: false,
  },
  schnellfeder: {
    body: '#2563eb',
    belly: '#bfdbfe',
    wing: '#1e40af',
    beak: '#f59e0b',
    crest: '#fbbf24',
    isGolden: false,
    isArmored: false,
  },
  korkenzieher: {
    body: '#7c3aed',
    belly: '#ddd6fe',
    wing: '#5b21b6',
    beak: '#f59e0b',
    crest: '#f472b6',
    isGolden: false,
    isArmored: false,
  },
  panzerpelz: {
    body: '#78716c',
    belly: '#d6d3d1',
    wing: '#57534e',
    beak: '#f59e0b',
    crest: null,
    isGolden: false,
    isArmored: true,
  },
  goldschnabel: {
    body: '#f59e0b',
    belly: '#fef3c7',
    wing: '#d97706',
    beak: '#fbbf24',
    crest: '#fde68a',
    isGolden: true,
    isArmored: false,
  },
  nebelfluesterer: {
    body: '#9ca3af',
    belly: '#e5e7eb',
    wing: '#6b7280',
    beak: '#f59e0b',
    crest: null,
    isGolden: false,
    isArmored: false,
  },
  taeuscher: {
    body: '#16a34a',
    belly: '#bbf7d0',
    wing: '#15803d',
    beak: '#f59e0b',
    crest: '#fbbf24',
    isGolden: false,
    isArmored: false,
  },
  schwarmvogel: {
    body: '#0d9488',
    belly: '#99f6e4',
    wing: '#0f766e',
    beak: '#f59e0b',
    crest: null,
    isGolden: false,
    isArmored: false,
  },
  kurvensegler: {
    body: '#dc2626',
    belly: '#fecaca',
    wing: '#991b1b',
    beak: '#f59e0b',
    crest: '#fbbf24',
    isGolden: false,
    isArmored: false,
  },
  sturmvogel: {
    body: '#334155',
    belly: '#cbd5e1',
    wing: '#1e293b',
    beak: '#f97316',
    crest: '#60a5fa',
    isGolden: false,
    isArmored: false,
  },
};

function drawBird(ctx: Ctx, pal: BirdPalette, wingUp: boolean, scale: number): void {
  ctx.save();
  ctx.scale(scale, scale);
  const cx = 64;
  const cy = 48;

  // Tail feathers
  ctx.fillStyle = pal.wing;
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy + 6);
  ctx.lineTo(cx - 58, cy - 8);
  ctx.lineTo(cx - 52, cy + 6);
  ctx.lineTo(cx - 58, cy + 14);
  ctx.lineTo(cx - 36, cy + 14);
  ctx.closePath();
  ctx.fill();

  // Body
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 4, 38, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  // Belly
  ctx.fillStyle = pal.belly;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, 26, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wing
  ctx.fillStyle = pal.wing;
  if (wingUp) {
    ctx.beginPath();
    ctx.moveTo(cx - 10, cy - 6);
    ctx.quadraticCurveTo(cx - 30, cy - 48, cx - 62, cy - 52);
    ctx.quadraticCurveTo(cx - 40, cy - 28, cx - 6, cy - 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 14, cy - 8);
    ctx.quadraticCurveTo(cx + 2, cy - 36, cx - 18, cy - 42);
    ctx.quadraticCurveTo(cx + 6, cy - 20, cx + 22, cy - 4);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 2);
    ctx.quadraticCurveTo(cx - 18, cy + 22, cx - 42, cy + 26);
    ctx.quadraticCurveTo(cx - 22, cy + 12, cx + 2, cy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + 18, cy - 4);
    ctx.quadraticCurveTo(cx + 14, cy + 18, cx - 2, cy + 26);
    ctx.quadraticCurveTo(cx + 8, cy + 10, cx + 28, cy - 2);
    ctx.closePath();
    ctx.fill();
  }

  // Head
  ctx.fillStyle = pal.body;
  ctx.beginPath();
  ctx.arc(cx + 32, cy - 22, 19, 0, Math.PI * 2);
  ctx.fill();

  // Crest
  if (pal.crest) {
    ctx.strokeStyle = pal.crest;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(cx + 28, cy - 38);
    ctx.quadraticCurveTo(cx + 34, cy - 52, cx + 44, cy - 48);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx + 36, cy - 40);
    ctx.quadraticCurveTo(cx + 42, cy - 54, cx + 52, cy - 50);
    ctx.stroke();
  }

  // Beak
  ctx.fillStyle = pal.beak;
  ctx.beginPath();
  ctx.moveTo(cx + 48, cy - 24);
  ctx.lineTo(cx + 66, cy - 19);
  ctx.lineTo(cx + 48, cy - 15);
  ctx.closePath();
  ctx.fill();

  // Eye
  ctx.fillStyle = '#111827';
  ctx.beginPath();
  ctx.arc(cx + 35, cy - 26, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx + 36.5, cy - 27.5, 1.6, 0, Math.PI * 2);
  ctx.fill();

  // Armor (panzerpelz)
  if (pal.isArmored) {
    ctx.fillStyle = '#a8a29e';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy - 6, 36, 20, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#78716c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy - 6, 36, 20, 0, Math.PI, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#d6d3d1';
    ctx.fillRect(cx - 14, cy - 26, 28, 8);
  }

  if (pal.isGolden) {
    // Sparkle
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.beginPath();
    ctx.arc(cx - 30, cy - 44, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(cx + 14, cy - 56, 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function generateBirdTexture(
  scene: Phaser.Scene,
  type: TargetType,
  wingUp: boolean,
): void {
  const key = `bird-${type}-${wingUp ? 'up' : 'down'}`;
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, 128, 96);
  if (!tex) return;
  const ctx = tex.getContext();
  drawBird(ctx, PALETTES[type], wingUp, 1);
  tex.refresh();
}

export function generateAllBirdTextures(scene: Phaser.Scene): void {
  const types: TargetType[] = [
    'moorflatterer',
    'schnellfeder',
    'korkenzieher',
    'panzerpelz',
    'goldschnabel',
    'nebelfluesterer',
    'taeuscher',
    'schwarmvogel',
    'kurvensegler',
    'sturmvogel',
  ];
  for (const t of types) {
    generateBirdTexture(scene, t, true);
    generateBirdTexture(scene, t, false);
  }
}

export function generateBossTexture(
  scene: Phaser.Scene,
  id: 'armored' | 'acrobat' | 'night',
  wingUp: boolean,
): void {
  const key = `boss-${id}-${wingUp ? 'up' : 'down'}`;
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, 192, 144);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.save();
  // Draw a larger bird using a fake palette
  const pal: BirdPalette =
    id === 'armored'
      ? {
          body: '#78716c',
          belly: '#d6d3d1',
          wing: '#57534e',
          beak: '#f97316',
          crest: null,
          isGolden: false,
          isArmored: true,
        }
      : id === 'acrobat'
        ? {
            body: '#ea580c',
            belly: '#fed7aa',
            wing: '#c2410c',
            beak: '#f59e0b',
            crest: '#fbbf24',
            isGolden: false,
            isArmored: false,
          }
        : {
            body: '#4c1d95',
            belly: '#ddd6fe',
            wing: '#2e1065',
            beak: '#f59e0b',
            crest: '#a78bfa',
            isGolden: false,
            isArmored: false,
          };
  ctx.scale(1.5, 1.5);
  drawBird(ctx, pal, wingUp, 1);
  ctx.restore();
  tex.refresh();
}

export function generateAllBossTextures(scene: Phaser.Scene): void {
  generateBossTexture(scene, 'armored', true);
  generateBossTexture(scene, 'armored', false);
  generateBossTexture(scene, 'acrobat', true);
  generateBossTexture(scene, 'acrobat', false);
  generateBossTexture(scene, 'night', true);
  generateBossTexture(scene, 'night', false);
}

export function generateParticleTextures(scene: Phaser.Scene): void {
  // Muzzle flash
  if (!scene.textures.exists('muzzle-flash')) {
    const tex = scene.textures.createCanvas('muzzle-flash', 64, 64);
    if (tex) {
      const ctx = tex.getContext();
      const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0, 'rgba(255,255,220,1)');
      grad.addColorStop(0.4, 'rgba(255,180,60,0.9)');
      grad.addColorStop(1, 'rgba(255,120,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(32, 32, 30, 0, Math.PI * 2);
      ctx.fill();
      tex.refresh();
    }
  }
  // Feather particle (white dot)
  if (!scene.textures.exists('particle-dot')) {
    const tex = scene.textures.createCanvas('particle-dot', 16, 16);
    if (tex) {
      const ctx = tex.getContext();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(8, 8, 6, 0, Math.PI * 2);
      ctx.fill();
      tex.refresh();
    }
  }
  // Feather shape
  if (!scene.textures.exists('particle-feather')) {
    const tex = scene.textures.createCanvas('particle-feather', 24, 12);
    if (tex) {
      const ctx = tex.getContext();
      ctx.fillStyle = '#e5e7eb';
      ctx.beginPath();
      ctx.ellipse(12, 6, 11, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      tex.refresh();
    }
  }
}

export function generateObjectTexture(
  scene: Phaser.Scene,
  kind: string,
): void {
  const key = `obj-${kind}`;
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, 128, 128);
  if (!tex) return;
  const ctx = tex.getContext();
  switch (kind) {
    case 'bell': {
      ctx.fillStyle = '#d97706';
      ctx.beginPath();
      ctx.moveTo(34, 40);
      ctx.lineTo(94, 40);
      ctx.lineTo(88, 96);
      ctx.lineTo(40, 96);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#b45309';
      ctx.fillRect(28, 96, 72, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(64, 32, 10, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pumpkin': {
      ctx.fillStyle = '#ea580c';
      ctx.beginPath();
      ctx.ellipse(64, 72, 44, 36, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c2410c';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.ellipse(64, 72, 28, 36, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(58, 28, 12, 14);
      break;
    }
    case 'mushroom': {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(64, 56, 40, Math.PI, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.arc(48, 48, 8, 0, Math.PI * 2);
      ctx.arc(82, 44, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e5d3b3';
      ctx.fillRect(52, 56, 24, 36);
      break;
    }
    case 'bottle': {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(52, 48, 24, 48);
      ctx.fillRect(58, 26, 12, 24);
      ctx.fillStyle = 'rgba(255,255,255,0.35)';
      ctx.fillRect(56, 52, 6, 36);
      break;
    }
    case 'lantern': {
      ctx.fillStyle = '#374151';
      ctx.fillRect(52, 10, 24, 12);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(44, 22, 40, 56);
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(64, 50, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#111827';
      ctx.fillRect(40, 78, 48, 10);
      break;
    }
    case 'weather-vane': {
      ctx.fillStyle = '#78716c';
      ctx.fillRect(60, 10, 8, 60);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.moveTo(68, 18);
      ctx.lineTo(100, 26);
      ctx.lineTo(68, 34);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'windmill': {
      ctx.fillStyle = '#78716c';
      ctx.beginPath();
      ctx.moveTo(44, 128);
      ctx.lineTo(56, 52);
      ctx.lineTo(72, 52);
      ctx.lineTo(84, 128);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#a8a29e';
      ctx.beginPath();
      ctx.arc(64, 48, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#78716c';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(64, 48);
      ctx.lineTo(64, 8);
      ctx.moveTo(64, 48);
      ctx.lineTo(104, 48);
      ctx.moveTo(64, 48);
      ctx.lineTo(64, 88);
      ctx.moveTo(64, 48);
      ctx.lineTo(24, 48);
      ctx.stroke();
      break;
    }
    case 'sign': {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(54, 50, 10, 56);
      ctx.fillStyle = '#b45309';
      ctx.fillRect(18, 22, 92, 34);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 3;
      ctx.strokeRect(18, 22, 92, 34);
      break;
    }
    case 'scarecrow': {
      ctx.fillStyle = '#92400e';
      ctx.fillRect(60, 30, 8, 70);
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.arc(64, 24, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillRect(20, 40, 88, 10);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(40, 66, 48, 36);
      break;
    }
    default:
      ctx.fillStyle = '#888888';
      ctx.beginPath();
      ctx.arc(64, 64, 20, 0, Math.PI * 2);
      ctx.fill();
  }
  tex.refresh();
}

export function generateAllObjectTextures(scene: Phaser.Scene): void {
  const kinds = [
    'bell',
    'pumpkin',
    'mushroom',
    'bottle',
    'lantern',
    'weather-vane',
    'sign',
    'scarecrow',
    'windmill',
  ];
  for (const k of kinds) generateObjectTexture(scene, k);
}

export function generateAllTextures(scene: Phaser.Scene): void {
  generateAllBirdTextures(scene);
  generateAllBossTextures(scene);
  generateParticleTextures(scene);
  generateAllObjectTextures(scene);
}

export function generateBackground(
  scene: Phaser.Scene,
  mapId: MapId,
  key: string,
): void {
  if (scene.textures.exists(key)) return;
  const tex = scene.textures.createCanvas(key, 1280, 720);
  if (!tex) return;
  const ctx = tex.getContext();

  const rng = createRng(mapId === 'nebelmoor' ? 42 : mapId === 'sturmklippen' ? 1337 : 777);

  if (mapId === 'nebelmoor') {
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#2b1055');
    grad.addColorStop(0.45, '#7c3f6b');
    grad.addColorStop(0.7, '#e67e22');
    grad.addColorStop(1, '#f59e0b');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    // Sun
    const sunGrad = ctx.createRadialGradient(980, 140, 10, 980, 140, 120);
    sunGrad.addColorStop(0, 'rgba(255,240,180,1)');
    sunGrad.addColorStop(0.4, 'rgba(255,180,80,0.8)');
    sunGrad.addColorStop(1, 'rgba(255,140,0,0)');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(980, 140, 120, 0, Math.PI * 2);
    ctx.fill();

    drawHills(ctx, rng, 430, '#4a1a3a');
    drawHills(ctx, rng, 500, '#2d1526');
  } else if (mapId === 'sturmklippen') {
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#1e293b');
    grad.addColorStop(0.5, '#334155');
    grad.addColorStop(1, '#0f172a');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    // Rain streaks
    ctx.strokeStyle = 'rgba(200,220,255,0.35)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 80; i++) {
      const x = rng() * 1280;
      const y = rng() * 500;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - 8, y + 22);
      ctx.stroke();
    }

    drawHills(ctx, rng, 480, '#334155');
    drawHills(ctx, rng, 540, '#1e293b');

    // Cliffs + sea
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, 620);
    ctx.lineTo(180, 560);
    ctx.lineTo(320, 620);
    ctx.lineTo(1280, 620);
    ctx.lineTo(1280, 720);
    ctx.lineTo(0, 720);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#2563eb';
    ctx.fillRect(0, 630, 1280, 90);
    ctx.fillStyle = '#3b82f6';
    for (let i = 0; i < 8; i++) {
      const y = 650 + i * 10;
      ctx.fillRect(0, y, 1280, 3);
    }

    // Lighthouse
    ctx.fillStyle = '#e5e7eb';
    ctx.fillRect(150, 420, 36, 120);
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(150, 420, 36, 20);
    ctx.fillRect(150, 460, 36, 20);
    ctx.fillStyle = '#fbbf24';
    ctx.beginPath();
    ctx.arc(168, 412, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.fillRect(146, 396, 44, 14);
  } else {
    // mondbruch
    const grad = ctx.createLinearGradient(0, 0, 0, 720);
    grad.addColorStop(0, '#020617');
    grad.addColorStop(0.5, '#1e1b4b');
    grad.addColorStop(1, '#312e81');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1280, 720);

    // Stars
    for (let i = 0; i < 200; i++) {
      const x = rng() * 1280;
      const y = rng() * 400;
      ctx.fillStyle = rng() > 0.5 ? '#ffffff' : '#c4b5fd';
      ctx.beginPath();
      ctx.arc(x, y, rng() * 1.6 + 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Moon
    const moonGrad = ctx.createRadialGradient(1090, 120, 20, 1090, 120, 110);
    moonGrad.addColorStop(0, 'rgba(255,255,230,1)');
    moonGrad.addColorStop(0.6, 'rgba(240,240,200,0.6)');
    moonGrad.addColorStop(1, 'rgba(240,240,200,0)');
    ctx.fillStyle = moonGrad;
    ctx.beginPath();
    ctx.arc(1090, 120, 110, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fefce8';
    ctx.beginPath();
    ctx.arc(1090, 120, 44, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e7e5d4';
    ctx.beginPath();
    ctx.arc(1078, 112, 8, 0, Math.PI * 2);
    ctx.arc(1102, 128, 6, 0, Math.PI * 2);
    ctx.fill();

    drawHills(ctx, rng, 460, '#171233');
    drawHills(ctx, rng, 540, '#0f0b26');

    // Fireflies
    for (let i = 0; i < 30; i++) {
      const x = rng() * 1280;
      const y = 480 + rng() * 180;
      ctx.fillStyle = 'rgba(250, 204, 21, 0.9)';
      ctx.beginPath();
      ctx.arc(x, y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Glowing mushrooms
    for (let i = 0; i < 6; i++) {
      const x = 80 + i * 190 + rng() * 40;
      ctx.fillStyle = '#a78bfa';
      ctx.beginPath();
      ctx.arc(x, 660, 10 + rng() * 6, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  // Ground / reeds for all maps (bottom part)
  ctx.fillStyle = mapId === 'mondbruch' ? '#14102e' : '#1a1a2e';
  ctx.beginPath();
  ctx.moveTo(0, 660);
  ctx.quadraticCurveTo(320, 640, 640, 660);
  ctx.quadraticCurveTo(960, 680, 1280, 660);
  ctx.lineTo(1280, 720);
  ctx.lineTo(0, 720);
  ctx.closePath();
  ctx.fill();

  // Reeds
  ctx.strokeStyle = mapId === 'mondbruch' ? '#2d2252' : '#4a3520';
  ctx.lineWidth = 5;
  for (let i = 0; i < 60; i++) {
    const x = rng() * 1280;
    const h = 40 + rng() * 60;
    ctx.beginPath();
    ctx.moveTo(x, 720);
    ctx.quadraticCurveTo(x + 6, 720 - h * 0.6, x + 12, 720 - h);
    ctx.stroke();
  }

  tex.refresh();
}

function drawHills(
  ctx: Ctx,
  rng: () => number,
  baseY: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, 720);
  ctx.lineTo(0, baseY + 60);
  for (let x = 0; x <= 1280; x += 160) {
    const y = baseY + (rng() - 0.5) * 90;
    ctx.quadraticCurveTo(x + 80, y - 30, x + 160, baseY + 60);
  }
  ctx.lineTo(1280, 720);
  ctx.closePath();
  ctx.fill();
}