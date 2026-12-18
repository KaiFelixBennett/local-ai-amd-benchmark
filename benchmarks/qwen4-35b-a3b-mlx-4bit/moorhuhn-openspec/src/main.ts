import Phaser from 'phaser';
import { BootScene } from './game/scenes/BootScene';
import { CreditsScene } from './game/scenes/CreditsScene';
import { HighscoresScene } from './game/scenes/HighscoresScene';
import { HowToScene } from './game/scenes/HowToScene';
import { MapSelectScene } from './game/scenes/MapSelectScene';
import { MenuScene } from './game/scenes/MenuScene';
import { ModeSelectScene } from './game/scenes/ModeSelectScene';
import { PlayScene } from './game/scenes/PlayScene';
import { ProgressViewScene } from './game/scenes/ProgressViewScene';
import { ResultsScene } from './game/scenes/ResultsScene';
import { SettingsViewScene } from './game/scenes/SettingsViewScene';
import { StatsViewScene } from './game/scenes/StatsViewScene';
import { SceneKey } from './game/scenes/SceneKey';
import { LOGICAL_HEIGHT, LOGICAL_WIDTH } from './core/scaffold-info';
import { createBrowserStorage, SaveService } from './core/save/storage';
import { SettingsStore } from './core/save/settings-store';
import { detectLanguage, Localization } from './core/i18n/localization';

const SAVE_KEY = 'mmo-featherstorm-save-v1';

const storage = createBrowserStorage(SAVE_KEY);
const firstRun = storage.read() === null;
const saveService = new SaveService(storage);
const settingsStore = new SettingsStore(saveService);

// First launch: adopt the browser language (German fallback inside detectLanguage).
if (firstRun) {
  settingsStore.set({ language: detectLanguage(navigator.languages) });
}
const localization = new Localization(settingsStore.settings.language);

const config: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'game-container',
  width: LOGICAL_WIDTH,
  height: LOGICAL_HEIGHT,
  backgroundColor: '#16202e',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [
    BootScene,
    MenuScene,
    ModeSelectScene,
    MapSelectScene,
    HowToScene,
    SettingsViewScene,
    HighscoresScene,
    StatsViewScene,
    ProgressViewScene,
    CreditsScene,
    PlayScene,
    ResultsScene,
  ],
};

const game = new Phaser.Game(config);
game.registry.set('save', saveService);
game.registry.set('settings', settingsStore);
game.registry.set('i18n', localization);

// Language switch is live: the settings store is the single source of truth,
// every view rebuilds itself through `watchLanguage`.
settingsStore.onChange((settings, changed) => {
  if (changed.includes('language')) localization.setLanguage(settings.language);
});

if (import.meta.env.DEV) {
  // Dev-only handle for browser verification (absent from production builds).
  ;(globalThis as { __mmo?: unknown }).__mmo = {
    game,
    saveService,
    settingsStore,
    localization,
    scene: (key: string): Phaser.Scene | undefined => game.scene.getScene(key),
    get menuScene(): MenuScene {
      return game.scene.getScene(SceneKey.Menu) as MenuScene;
    },
    get playScene(): PlayScene {
      return game.scene.getScene(SceneKey.Play) as PlayScene;
    },
    get audio(): import('./game/audio/AudioSystem').AudioSystem | null {
      return (game.scene.getScene(SceneKey.Play) as PlayScene | undefined)?.audioSystem ?? null;
    },
  };
}

export { game, saveService, settingsStore, localization };