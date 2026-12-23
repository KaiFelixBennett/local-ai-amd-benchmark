import * as Phaser from 'phaser';
import { GameScene } from '../game/GameScene';
import type { GameSceneData } from '../game/GameScene';

export function createGame(gameRoot: HTMLElement): Phaser.Game {
  const width = 1280;
  const height = 720;

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: gameRoot,
    width,
    height,
    backgroundColor: '#16281c',
    pixelArt: false,
    antialias: true,
    roundPixels: false,
    scale: {
      mode: Phaser.Scale.NONE,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    render: {
      antialias: true,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
      failIfMajorPerformanceCaveat: false,
    },
    scene: [new GameScene()],
  });

  return game;
}

export function startRun(game: Phaser.Game, data: GameSceneData): void {
  const scene = game.scene.getScene('GameScene');
  if (scene) {
    scene.scene.restart(data as unknown as Record<string, unknown>);
  }
}

export function stopRun(game: Phaser.Game): void {
  const scene = game.scene.getScene('GameScene');
  if (scene) scene.scene.start('GameScene');
}
