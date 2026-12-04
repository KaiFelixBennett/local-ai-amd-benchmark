import Phaser from 'phaser';
import { WORLD_H, WORLD_W } from './art/backgrounds';
import { AudioManager } from './core/audio';
import { dailyKey, dailySeedForKey } from './core/dailySeed';
import { EventBus } from './core/eventBus';
import type { GameEvents } from './core/gameEvents';
import { SAVE_KEY, SaveManager } from './core/save';
import { SCENE_GAME, setApp } from './game/appContext';
import { MenuBgScene } from './scenes/menuBg';
import { GameScene } from './scenes/GameScene';
import { UiManager } from './ui/ui';

const firstBoot = localStorage.getItem(SAVE_KEY) === null;
const save = new SaveManager(localStorage);
// Standardsprache bei Erststart anhand des Browsers (Deutsch als Fallback).
if (firstBoot && navigator.language.toLowerCase().startsWith('en')) {
  save.mutate((d) => {
    d.settings.lang = 'en';
  });
}
const audio = new AudioManager();
const bus = new EventBus<GameEvents>();
const ui = new UiManager(save, audio, bus);

audio.setSettings({ ...save.data_.settings, maxConcurrentSfx: 12 });

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'phaser-host',
  backgroundColor: '#10160f',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: WORLD_W,
    height: WORLD_H,
  },
  render: { antialias: true, powerPreference: 'high-performance' },
  disableContextMenu: true,
  scene: [MenuBgScene],
});
// GameScene nur registrieren – sie startet nie ohne Init-Daten (Runde):
game.scene.add(SCENE_GAME, GameScene, false);

setApp({ save, audio, bus, ui, game, t: (key, params) => ui.t(key, params) });
ui.mount();

// ---------------------------------------------------------------- helpers

function roundActive(): boolean {
  return game.scene.isActive(SCENE_GAME) || game.scene.isPaused(SCENE_GAME);
}

// ---------------------------------------------------------------- Musik/Menu

let musicUnlocked = false;
function unlockAudio(): void {
  if (musicUnlocked) return;
  musicUnlocked = true;
  audio.ensureContext();
  audio.setSettings({ ...save.data_.settings, maxConcurrentSfx: 12 });
  if (!roundActive()) {
    audio.startMusic('moor', 'menu');
    audio.setAmbient('wind');
  }
}
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

// ---------------------------------------------------------------- Bus-Flows

bus.on('round:start', ({ modeId, mapId }) => {
  const seed =
    modeId === 'daily'
      ? dailySeedForKey(dailyKey())
      : (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
  if (roundActive()) game.scene.stop(SCENE_GAME);
  document.body.classList.remove('paused');
  game.scene.start(SCENE_GAME, { modeId, mapId, seed });
});

bus.on('round:finished', (p) => {
  // GameScene meldet fertig und stoppt sich selbst; hier nur Ergebnis-Screen.
  if (!game.scene.isActive(SCENE_GAME) && !game.scene.isPaused(SCENE_GAME)) {
    document.body.classList.remove('paused');
  }
  ui.showResults(p);
});

bus.on('round:aborted', () => {
  if (roundActive()) game.scene.stop(SCENE_GAME);
  document.body.classList.remove('paused');
  audio.stopMusic();
  audio.stopAmbient();
  if (!document.body.classList.contains('in-game')) audio.startMusic('moor', 'menu');
  ui.backToMenu();
});

bus.on('pause:request', () => {
  if (!roundActive()) return;
  bus.emit('pause:changed', !game.scene.isPaused(SCENE_GAME));
});

bus.on('pause:changed', (paused) => {
  const scene = game.scene.getScene(SCENE_GAME);
  if (!scene) return;
  if (paused) {
    if (!game.scene.isPaused(SCENE_GAME)) scene.scene.pause();
    audio.suspend();
    document.body.classList.add('paused');
    ui.show('pause');
  } else {
    document.body.classList.remove('paused');
    audio.resume();
    if (game.scene.isPaused(SCENE_GAME)) scene.scene.resume();
  }
});

// Settings sofort mitten in der Runde anwenden (Crosshair, Partikel, FX, Musik).
bus.on('settings:applied', () => {
  const scene = game.scene.getScene(SCENE_GAME);
  const s = save.data_.settings;
  if (scene && typeof (scene as unknown as { applySettings?: (x: unknown) => void }).applySettings === 'function') {
    (scene as unknown as { applySettings: (x: unknown) => void }).applySettings(s);
  }
  audio.setSettings({ ...s, maxConcurrentSfx: 12 });
});

// ---------------------------------------------------------------- Tastatur

window.addEventListener('keydown', (ev) => {
  const kb = save.data_.settings.keybinds;
  if (kb.pause.includes(ev.key) || kb.pause.includes(ev.code)) {
    ev.preventDefault();
    bus.emit('pause:request');
  } else if (kb.debug.includes(ev.key) || kb.debug.includes(ev.code)) {
    ev.preventDefault();
    bus.emit('debug:toggle');
  }
});

// Auto-Pause, wenn das Dokument versteckt wird (Tab-Wechsel etc.)
document.addEventListener('visibilitychange', () => {
  if (document.hidden && roundActive() && !game.scene.isPaused(SCENE_GAME)) {
    bus.emit('pause:changed', true);
  }
});

// Kontextmenü rechts (wurde für Reload-RMB genutzt) global unterdrücken
window.addEventListener('contextmenu', (ev) => ev.preventDefault());
