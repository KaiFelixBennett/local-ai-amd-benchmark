import Phaser from 'phaser';
import { TARGET_DEFINITIONS, TARGET_IDS, type TargetDefinition } from '../../core/targets/definitions';

const TEX = 96;

export function targetTextureKey(id: TargetDefinition['id']): string {
  return `target-${id}`;
}

export function wingTextureKey(id: TargetDefinition['id']): string {
  return `wing-${id}`;
}

export const ARMOR_PLATE_KEY = 'armor-plate';

/** Generates one body + one wing texture per target type, plus the armor plate. */
export function generateTargetTextures(scene: Phaser.Scene): void {
  for (const id of TARGET_IDS) {
    const def = TARGET_DEFINITIONS[id];
    if (!scene.textures.exists(targetTextureKey(id))) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      drawBody(g, def);
      g.generateTexture(targetTextureKey(id), TEX, TEX);
      g.destroy();
    }
    if (!scene.textures.exists(wingTextureKey(id))) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      drawWing(g, def);
      g.generateTexture(wingTextureKey(id), TEX, TEX);
      g.destroy();
    }
  }
  if (!scene.textures.exists(ARMOR_PLATE_KEY)) {
    const g = scene.make.graphics({ x: 0, y: 0 });
    g.fillStyle(0x9aa0ab, 1);
    g.fillRoundedRect(10, 10, 76, 76, 20);
    g.fillStyle(0xc9c9d4, 1);
    g.fillRoundedRect(18, 18, 60, 26, 12);
    g.fillStyle(0x7d828c, 1);
    g.fillCircle(24, 62, 5);
    g.fillCircle(72, 62, 5);
    g.generateTexture(ARMOR_PLATE_KEY, TEX, TEX);
    g.destroy();
  }
}

function drawBody(g: Phaser.GameObjects.Graphics, def: TargetDefinition): void {
  const { body, wing, accent } = def.palette;
  const cx = 44;
  const cy = 52;
  switch (def.id) {
    case 'schnellfeder':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 30, 18);
      g.fillCircle(cx + 16, cy - 6, 8);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 22, cy - 6, cx + 34, cy - 4, cx + 22, cy - 1);
      g.lineStyle(3, wing, 1);
      g.lineBetween(cx - 14, cy, cx - 30, cy + 6);
      break;
    case 'korkenzieher':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 38, 28);
      g.fillCircle(cx + 18, cy - 8, 9);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 25, cy - 8, cx + 36, cy - 6, cx + 25, cy - 3);
      g.lineStyle(4, wing, 1);
      g.beginPath();
      g.arc(cx - 20, cy + 2, 12, Math.PI * 0.2, Math.PI * 1.6, false);
      g.strokePath();
      break;
    case 'panzerpelz':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 56, 42);
      g.fillCircle(cx + 24, cy - 10, 10);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 32, cy - 10, cx + 44, cy - 8, cx + 32, cy - 5);
      break;
    case 'goldschnabel':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 36, 26);
      g.fillCircle(cx + 18, cy - 8, 9);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 25, cy - 8, cx + 40, cy - 6, cx + 25, cy - 2);
      g.fillCircle(cx - 6, cy - 14, 3);
      g.fillCircle(cx + 4, cy - 18, 2);
      break;
    case 'nebelfluesterer':
      g.fillStyle(body, 0.55);
      g.fillCircle(cx - 18, cy, 14);
      g.fillCircle(cx - 4, cy + 2, 16);
      g.fillStyle(body, 0.85);
      g.fillEllipse(cx + 6, cy, 34, 24);
      g.fillCircle(cx + 20, cy - 7, 8);
      g.fillStyle(accent, 0.9);
      g.fillTriangle(cx + 26, cy - 7, cx + 36, cy - 5, cx + 26, cy - 3);
      break;
    case 'taeuscher':
      // Deliberately mirrors the gold beak; the violet beak is the tell.
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 36, 26);
      g.fillCircle(cx + 18, cy - 8, 9);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 25, cy - 8, cx + 40, cy - 6, cx + 25, cy - 2);
      g.fillStyle(0x2b2b33, 1);
      g.fillCircle(cx + 16, cy - 10, 2);
      g.fillCircle(cx + 21, cy - 10, 2);
      break;
    case 'schwarmvoegel':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 24, 16);
      g.fillCircle(cx + 12, cy - 5, 6);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 17, cy - 5, cx + 25, cy - 4, cx + 17, cy - 2);
      break;
    case 'kurvensegler':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 40, 24);
      g.fillCircle(cx + 20, cy - 7, 8);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 26, cy - 7, cx + 36, cy - 5, cx + 26, cy - 3);
      break;
    case 'sturmvogel':
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 42, 22);
      g.fillCircle(cx + 20, cy - 6, 8);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 26, cy - 6, cx + 38, cy - 4, cx + 26, cy - 2);
      g.lineStyle(2, accent, 0.8);
      g.lineBetween(cx - 24, cy - 12, cx - 30, cy - 2);
      g.lineBetween(cx - 14, cy - 16, cx - 20, cy - 6);
      break;
    case 'moorflatterer':
    default:
      g.fillStyle(body, 1);
      g.fillEllipse(cx, cy, 40, 32);
      g.fillCircle(cx + 18, cy - 9, 10);
      g.fillStyle(accent, 1);
      g.fillTriangle(cx + 26, cy - 9, cx + 36, cy - 7, cx + 26, cy - 4);
      break;
  }
  // Eye for every type except the two-face deceiver (drawn above).
  if (def.id !== 'taeuscher') {
    g.fillStyle(0x2b2b33, 1);
    g.fillCircle(cx + 20, cy - 10, 2);
  }
}

function drawWing(g: Phaser.GameObjects.Graphics, def: TargetDefinition): void {
  const { wing } = def.palette;
  g.fillStyle(wing, 1);
  switch (def.id) {
    case 'schnellfeder':
      g.fillTriangle(6, 48, 88, 34, 88, 58);
      break;
    case 'kurvensegler':
      g.fillTriangle(6, 48, 90, 16, 90, 80);
      break;
    case 'sturmvogel':
      g.fillTriangle(6, 48, 84, 22, 60, 52);
      g.fillTriangle(6, 48, 84, 74, 60, 44);
      break;
    case 'schwarmvoegel':
      g.fillTriangle(6, 48, 60, 36, 60, 60);
      break;
    case 'panzerpelz':
      g.fillEllipse(48, 48, 76, 44);
      break;
    default:
      g.fillEllipse(46, 48, 72, 36);
      break;
  }
}