import Phaser from 'phaser';
import type { MiniBossId } from '../../core/miniboss/miniboss-definitions';

const TEX = 160;

export function minibossTextureKey(id: MiniBossId): string {
  return `miniboss-${id}`;
}

export function minibossWingKey(id: MiniBossId): string {
  return `miniboss-wing-${id}`;
}

/** Generates one body + one wing texture per mini-boss. */
export function generateMiniBossTextures(scene: Phaser.Scene): void {
  for (const id of ['panzer-moorvogel', 'akrobat-vogel', 'nacht-schleier'] as MiniBossId[]) {
    if (!scene.textures.exists(minibossTextureKey(id))) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      drawBody(g, id);
      g.generateTexture(minibossTextureKey(id), TEX, TEX);
      g.destroy();
    }
    if (!scene.textures.exists(minibossWingKey(id))) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      drawWing(g, id);
      g.generateTexture(minibossWingKey(id), TEX, TEX);
      g.destroy();
    }
  }
}

function drawBody(g: Phaser.GameObjects.Graphics, id: MiniBossId): void {
  const cx = 74;
  const cy = 84;
  switch (id) {
    case 'panzer-moorvogel': {
      // Large armored bird: heavy dark body, plate bands, crest, thick beak.
      g.fillStyle(0x4a3b2a, 1);
      g.fillEllipse(cx, cy, 84, 52);
      g.fillStyle(0x5d4c37, 1);
      g.fillEllipse(cx + 6, cy - 4, 64, 36);
      // Armor bands.
      g.fillStyle(0x8b8f99, 1);
      g.fillRoundedRect(cx - 34, cy - 10, 68, 8, 4);
      g.fillRoundedRect(cx - 30, cy + 4, 60, 8, 4);
      g.fillStyle(0xb9bec9, 1);
      g.fillCircle(cx - 20, cy - 6, 3);
      g.fillCircle(cx, cy - 6, 3);
      g.fillCircle(cx + 20, cy - 6, 3);
      // Head + crest.
      g.fillStyle(0x4a3b2a, 1);
      g.fillCircle(cx + 38, cy - 18, 16);
      g.fillStyle(0xc9a24b, 1);
      g.fillTriangle(cx + 30, cy - 32, cx + 44, cy - 46, cx + 46, cy - 28);
      // Beak.
      g.fillStyle(0xd9b23c, 1);
      g.fillTriangle(cx + 50, cy - 20, cx + 68, cy - 14, cx + 50, cy - 10);
      // Eye.
      g.fillStyle(0x1d1a14, 1);
      g.fillCircle(cx + 42, cy - 20, 3);
      // Tail.
      g.fillStyle(0x3a2e20, 1);
      g.fillTriangle(cx - 40, cy - 6, cx - 62, cy - 16, cx - 58, cy + 8);
      break;
    }
    case 'akrobat-vogel': {
      // Slim fast bird: bright body, long swept wings, streamlined head.
      g.fillStyle(0x3f7fd6, 1);
      g.fillEllipse(cx, cy, 56, 26);
      g.fillStyle(0x7fb2ef, 1);
      g.fillEllipse(cx + 4, cy - 3, 40, 16);
      // Head.
      g.fillStyle(0x3f7fd6, 1);
      g.fillCircle(cx + 26, cy - 10, 10);
      // Long beak.
      g.fillStyle(0xf2f2f2, 1);
      g.fillTriangle(cx + 34, cy - 12, cx + 56, cy - 8, cx + 34, cy - 6);
      // Eye.
      g.fillStyle(0x10233d, 1);
      g.fillCircle(cx + 29, cy - 12, 2.5);
      // Forked tail.
      g.fillStyle(0x2c5da3, 1);
      g.fillTriangle(cx - 26, cy - 4, cx - 56, cy - 18, cx - 44, cy + 2);
      g.fillTriangle(cx - 26, cy + 2, cx - 56, cy + 16, cx - 42, cy + 6);
      // Speed streaks.
      g.lineStyle(2, 0xbcd8f7, 0.8);
      g.lineBetween(cx - 10, cy - 16, cx + 10, cy - 16);
      g.lineBetween(cx - 16, cy + 12, cx + 4, cy + 12);
      break;
    }
    case 'nacht-schleier': {
      // Mysterious night bird: hooded silhouette, glowing eyes, wispy tail.
      g.fillStyle(0x241b33, 1);
      g.fillEllipse(cx, cy, 66, 44);
      // Hood.
      g.fillStyle(0x171021, 1);
      g.fillTriangle(cx + 10, cy - 34, cx + 46, cy - 6, cx + 6, cy - 2);
      g.fillCircle(cx + 24, cy - 14, 14);
      // Glowing eyes.
      g.fillStyle(0xffd766, 1);
      g.fillCircle(cx + 22, cy - 16, 3.5);
      g.fillCircle(cx + 32, cy - 14, 3.5);
      g.fillStyle(0xfff3b0, 1);
      g.fillCircle(cx + 22, cy - 16, 1.5);
      g.fillCircle(cx + 32, cy - 14, 1.5);
      // Wispy tail feathers.
      g.lineStyle(3, 0x3a2d52, 1);
      g.lineBetween(cx - 30, cy, cx - 58, cy - 12);
      g.lineBetween(cx - 30, cy + 4, cx - 60, cy + 4);
      g.lineBetween(cx - 30, cy + 8, cx - 56, cy + 18);
      // Veil shimmer.
      g.lineStyle(2, 0x6d5a9e, 0.6);
      g.lineBetween(cx - 16, cy - 18, cx + 8, cy - 22);
      break;
    }
  }
}

function drawWing(g: Phaser.GameObjects.Graphics, id: MiniBossId): void {
  switch (id) {
    case 'panzer-moorvogel':
      g.fillStyle(0x5d4c37, 1);
      g.fillEllipse(56, 80, 88, 34);
      g.fillStyle(0x8b8f99, 1);
      g.fillRoundedRect(24, 72, 60, 7, 3);
      break;
    case 'akrobat-vogel':
      g.fillStyle(0x3f7fd6, 1);
      g.fillEllipse(60, 80, 104, 22);
      g.fillStyle(0x7fb2ef, 1);
      g.fillEllipse(64, 78, 76, 12);
      break;
    case 'nacht-schleier':
      g.fillStyle(0x241b33, 1);
      g.fillEllipse(56, 80, 84, 28);
      g.lineStyle(2, 0x6d5a9e, 0.7);
      g.lineBetween(24, 78, 88, 74);
      break;
  }
}