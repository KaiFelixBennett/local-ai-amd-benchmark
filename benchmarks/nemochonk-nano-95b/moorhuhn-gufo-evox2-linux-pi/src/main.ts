import Phaser from 'phaser';
import './style.css';
import { SaveManager } from './core/save';
import { GameBridge } from './game/bridge';
import { MainScene } from './game/mainScene';
import { UI } from './ui/app';

const save = new SaveManager();
const bridge = new GameBridge(save);
const mainScene = new MainScene(bridge);
bridge.controls = mainScene;

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: 1280,
  height: 720,
  backgroundColor: '#101c26',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1280,
    height: 720,
  },
  render: {
    antialias: true,
    powerPreference: 'high-performance',
    roundPixels: false,
  },
  scene: [mainScene],
  banner: false,
});

const ui = new UI(bridge, save);
ui.init();

if (import.meta.env.DEV) {
  Object.assign(window, { __moorland: { game, scene: mainScene, bridge, save } });
}
