import Phaser from 'phaser';
import {
  ENVIRONMENT_IDS,
  type EnvironmentTypeId,
} from '../../core/environment/environment-definitions';

const TEX = 96;

/** Types whose moving part is a separate rotating image. */
const SPIN_IDS: readonly EnvironmentTypeId[] = ['windmill', 'weathervane'];

export function environmentTextureKey(id: EnvironmentTypeId): string {
  return `env-${id}`;
}

export function environmentSpinKey(id: EnvironmentTypeId): string {
  return `env-${id}-spin`;
}

export function hasSpinPart(id: EnvironmentTypeId): boolean {
  return SPIN_IDS.includes(id);
}

/** Generates one base texture per environment type plus spin parts. */
export function generateEnvironmentTextures(scene: Phaser.Scene): void {
  for (const id of ENVIRONMENT_IDS) {
    if (!scene.textures.exists(environmentTextureKey(id))) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      drawBase(g, id);
      g.generateTexture(environmentTextureKey(id), TEX, TEX);
      g.destroy();
    }
    if (hasSpinPart(id) && !scene.textures.exists(environmentSpinKey(id))) {
      const g = scene.make.graphics({ x: 0, y: 0 });
      drawSpin(g, id);
      g.generateTexture(environmentSpinKey(id), TEX, TEX);
      g.destroy();
    }
  }
}

function drawBase(g: Phaser.GameObjects.Graphics, id: EnvironmentTypeId): void {
  switch (id) {
    case 'windmill':
      g.fillStyle(0x6b4a32, 1);
      g.fillRect(44, 26, 8, 66);
      g.fillStyle(0x8a6b4a, 1);
      g.fillRect(36, 22, 24, 8);
      break;
    case 'lantern':
      g.fillStyle(0x4a4a52, 1);
      g.fillRect(46, 40, 4, 52);
      g.fillStyle(0xffc94d, 1);
      g.fillRoundedRect(38, 22, 20, 24, 6);
      g.fillStyle(0xfff3b0, 0.9);
      g.fillCircle(48, 34, 6);
      break;
    case 'cans':
      g.fillStyle(0x7a5c3e, 1);
      g.fillRect(8, 66, 80, 4);
      for (const x of [20, 42, 64]) {
        g.fillStyle(0xb9c0cc, 1);
        g.fillRect(x, 46, 12, 20);
        g.fillStyle(0xdde3ec, 1);
        g.fillEllipse(x + 6, 46, 12, 5);
      }
      break;
    case 'bell':
      g.fillStyle(0x5d4630, 1);
      g.fillRect(20, 18, 4, 44);
      g.fillRect(72, 18, 4, 44);
      g.fillRect(20, 18, 56, 4);
      g.fillStyle(0xc9a227, 1);
      g.fillEllipse(48, 42, 28, 26);
      g.fillTriangle(34, 52, 62, 52, 48, 60);
      g.fillStyle(0x8a6b1f, 1);
      g.fillCircle(48, 58, 4);
      break;
    case 'scarecrow':
      g.fillStyle(0x6b4a32, 1);
      g.fillRect(46, 36, 4, 56);
      g.fillRect(24, 44, 48, 4);
      g.fillStyle(0xd9b46a, 1);
      g.fillCircle(48, 32, 10);
      g.fillStyle(0x3f3f46, 1);
      g.fillTriangle(34, 26, 62, 26, 48, 8);
      break;
    case 'mushroom':
      g.fillStyle(0xe8dcc8, 1);
      g.fillRect(42, 52, 12, 26);
      g.fillStyle(0xc0392b, 1);
      g.fillEllipse(48, 48, 44, 28);
      g.fillStyle(0xf5e9c8, 1);
      g.fillCircle(38, 44, 4);
      g.fillCircle(54, 40, 3);
      g.fillCircle(48, 50, 3);
      break;
    case 'water':
      g.fillStyle(0x2e6f8e, 0.85);
      g.fillEllipse(48, 56, 82, 28);
      g.fillStyle(0x7fc4dd, 0.8);
      g.fillEllipse(38, 52, 26, 6);
      g.fillEllipse(60, 60, 18, 5);
      break;
    case 'bucket':
      g.lineStyle(2, 0x8a6b4a, 1);
      g.lineBetween(48, 6, 48, 32);
      g.fillStyle(0x9aa0ab, 1);
      g.fillRect(36, 32, 24, 26);
      g.fillStyle(0xc9c9d4, 1);
      g.fillEllipse(48, 32, 24, 8);
      break;
    case 'weathervane':
      g.fillStyle(0x4a4a52, 1);
      g.fillRect(46, 16, 4, 76);
      break;
    case 'bottle':
      g.fillStyle(0x3f7d4e, 1);
      g.fillRoundedRect(42, 36, 12, 38, 4);
      g.fillRect(46, 24, 4, 14);
      g.fillStyle(0xa8d8b0, 0.8);
      g.fillRect(44, 44, 3, 22);
      break;
    case 'holzkasten':
      // Rotten moor timber crate: brown box with slats.
      g.fillStyle(0x5d4630, 1);
      g.fillRect(22, 40, 52, 44);
      g.fillStyle(0x7a5c3e, 1);
      g.fillRect(22, 40, 52, 6);
      g.fillRect(22, 58, 52, 6);
      g.fillRect(22, 76, 52, 6);
      g.lineStyle(3, 0x3f2f20, 1);
      g.strokeRect(22, 40, 52, 44);
      g.lineBetween(22, 40, 74, 84);
      break;
    case 'leuchtturm':
      // Coast lighthouse: tapered tower with a lit lamp.
      g.fillStyle(0xd8dde6, 1);
      g.fillTriangle(38, 88, 58, 88, 52, 26);
      g.fillTriangle(38, 88, 52, 26, 44, 26);
      g.fillStyle(0xc0392b, 1);
      g.fillRect(41, 44, 14, 8);
      g.fillRect(43, 64, 12, 8);
      g.fillStyle(0x2f3a45, 1);
      g.fillRect(42, 18, 12, 10);
      g.fillStyle(0xffe082, 1);
      g.fillCircle(48, 22, 6);
      g.fillStyle(0xfff6c9, 0.9);
      g.fillCircle(48, 22, 3);
      break;
    case 'lichtpflanze':
      // Glow plant: dark stem with an accent bulb.
      g.lineStyle(4, 0x2e5d46, 1);
      g.lineBetween(48, 90, 48, 46);
      g.lineStyle(3, 0x2e5d46, 1);
      g.lineBetween(48, 66, 36, 56);
      g.lineBetween(48, 74, 60, 64);
      g.fillStyle(0x7ee7c7, 0.35);
      g.fillCircle(48, 40, 14);
      g.fillStyle(0x7ee7c7, 1);
      g.fillCircle(48, 40, 8);
      g.fillStyle(0xb8ff9e, 1);
      g.fillCircle(36, 56, 4);
      g.fillCircle(60, 64, 4);
      break;
  }
}

function drawSpin(g: Phaser.GameObjects.Graphics, id: EnvironmentTypeId): void {
  if (id === 'windmill') {
    g.lineStyle(7, 0xd9c9a8, 1);
    for (const angle of [Math.PI / 4, (3 * Math.PI) / 4, (5 * Math.PI) / 4, (7 * Math.PI) / 4]) {
      g.lineBetween(48, 48, 48 + Math.cos(angle) * 34, 48 + Math.sin(angle) * 34);
    }
    g.fillStyle(0x6b4a32, 1);
    g.fillCircle(48, 48, 6);
  } else {
    g.lineStyle(5, 0xc9c9d4, 1);
    g.lineBetween(26, 48, 66, 48);
    g.fillStyle(0xc9c9d4, 1);
    g.fillTriangle(66, 42, 80, 48, 66, 54);
    g.fillTriangle(26, 40, 26, 56, 38, 48);
  }
}