import Phaser from 'phaser';
import './styles.css';
import { AudioManager } from './audio';
import { detectLanguage } from './i18n';
import { defaultSettings } from './logic/save';
import { GameScene } from './game/GameScene';
import { MenuScene } from './game/MenuScene';
import { AppUI } from './ui/AppUI';

const container = document.querySelector<HTMLElement>('#game-container');
const uiRoot = document.querySelector<HTMLElement>('#ui');
if (!container || !uiRoot) throw new Error('Moorland Mayhem: root elements missing');

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: container,
  width: 1280,
  height: 720,
  backgroundColor: '#142d2b',
  banner: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1280,
    height: 720,
  },
  render: {
    antialias: true,
    roundPixels: false,
    powerPreference: 'high-performance',
  },
  input: { activePointers: 1 },
  scene: [MenuScene, GameScene],
});

const audio = new AudioManager(defaultSettings(detectLanguage()));
const ui = new AppUI(uiRoot, game, audio);

// Canvas state is intentionally exposed only in development for repeatable E2E checks.
if (import.meta.env.DEV) {
  (window as unknown as { __moorland: { game: Phaser.Game; ui: AppUI } }).__moorland = { game, ui };
}
