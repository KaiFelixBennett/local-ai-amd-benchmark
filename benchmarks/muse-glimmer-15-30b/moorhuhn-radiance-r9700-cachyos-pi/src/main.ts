import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { PlayScene } from './scenes/PlayScene';
import { ResultScene } from './scenes/ResultScene';
import { GAME_HEIGHT, GAME_WIDTH } from './config';
import { gameState } from './game-state';

const params = new URLSearchParams(window.location.search);
if (params.get('debug') === '1') {
  gameState.debugEnabled = true;
}

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: '#0a0e14',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: { pixelArt: false, antialias: true },
  scene: [BootScene, MenuScene, PlayScene, ResultScene],
};

new Phaser.Game(config);