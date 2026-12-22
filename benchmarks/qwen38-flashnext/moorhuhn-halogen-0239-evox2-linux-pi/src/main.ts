import Phaser from 'phaser';
import { BootScene } from './scenes/BootScene';
import { MenuScene } from './scenes/MenuScene';
import { GameScene } from './scenes/GameScene';
import { AudioEngine } from './core/audio';
import { STATE, pendingRound, persistSave, refreshLang } from './core/state';
import { bus } from './core/bus';
import { UI } from './ui/ui';

const container = document.getElementById('game')!;
const uiRoot = document.getElementById('ui')!;

const audio = new AudioEngine();

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: container,
  width: 1280,
  height: 720,
  backgroundColor: '#0d1412',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  render: { antialias: true },
  scene: [BootScene, MenuScene, GameScene],
});

game.registry.set('audio', audio);

// Global handle for debugging (dev only)
declare global {
  interface Window {
    MMF: { game: Phaser.Game; audio: AudioEngine; state: typeof STATE } | null;
  }
}
window.MMF = { game, audio, state: STATE };

let uiLang = STATE.lang;
function applyAudioSettings(): void {
  const s = STATE.save.settings;
  STATE.lang = refreshLang(STATE.save);
  audio.setSettings({
    master: s.masterVolume,
    music: s.musicVolume,
    sfx: s.sfxVolume,
    ambient: s.ambientVolume,
  });
  if (STATE.lang !== uiLang) {
    uiLang = STATE.lang;
    ui.rebuild();
  }
}

let firstGesture = false;
function ensureAudio(): void {
  if (firstGesture) return;
  firstGesture = true;
  audio.init();
  applyAudioSettings();
}
window.addEventListener('pointerdown', () => ensureAudio(), { passive: true });
window.addEventListener('keydown', () => ensureAudio());

const ui = new UI(uiRoot, {
  startGame: (mode, map, seed) => {
    ensureAudio();
    pendingRound.mode = mode;
    pendingRound.map = map;
    pendingRound.seed = seed ?? null;
    game.scene.stop('Menu');
    game.scene.start('Game', { mode, map, seed: seed ?? null });
    ui.setInGame();
  },
  resume: () => {
    bus.emit('game.pause', { paused: false });
  },
  restart: () => {
    game.scene.stop('Game');
    game.scene.start('Game', {
      mode: pendingRound.mode,
      map: pendingRound.map,
      seed: pendingRound.seed,
    });
    ui.setInGame();
  },
  quitToMenu: () => {
    game.scene.stop('Game');
    game.scene.start('Menu');
    ui.showView('menu');
    ui.setHudActive(false);
  },
  toggleFullscreen: () => {
    const el = document.documentElement;
    if (!document.fullscreenElement) void el.requestFullscreen?.().catch(() => void 0);
    else void document.exitFullscreen?.().catch(() => void 0);
  },
  audioUi: (kind) => {
    ensureAudio();
    audio.sfx('ui_' + kind);
  },
  applyAudioSettings,
});

// Pause orchestration
bus.on('game.pause', (d) => {
  if (d.paused) ui.showPause();
  else ui.setHudActive(true);
});

// Pause on tab hidden
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    persistSave(STATE.save);
  }
});
window.addEventListener('beforeunload', () => persistSave(STATE.save));
