/**
 * Composition root: builds the save system, i18n, audio, event bus and the
 * HTML/CSS UI layer, wires them into a single `GameContext`, starts the
 * Phaser game and implements every `GameActions` entry point the UI can call.
 * No gameplay logic lives here.
 */

import Phaser from 'phaser';
import { EventBus } from './core/eventbus';
import { WORLD } from './config/balance';
import { getMap } from './config/maps';
import { getTarget } from './config/targets';
import { I18n, detectLang } from './i18n';
import { AudioManager } from './audio/audio';
import { SaveSystem } from './systems/save';
import { BootScene } from './scenes/boot';
import { BackdropScene } from './scenes/backdrop';
import { HuntScene } from './scenes/hunt';
import { UIManager } from './ui/index';
import { isCosmeticUnlocked } from './systems/progression';
import type { GameActions, GameContext, GameEvents, ResultsData } from './game/context';
import type { CrosshairId, HudSkinId, MapId, ModeId, WeaponSkinId } from './core/types';
import type { SfxName, SfxOptions } from './audio/audio';
import './ui/styles.css';

// ------------------------------------------------------------------ services

const saveSystem = new SaveSystem(window.localStorage, undefined, detectLang(navigator.language));

const bus = new EventBus<GameEvents>();
const audio = new AudioManager(() => ctx.data.settings);

function persist(): void {
  saveSystem.save(ctx.data);
}

const initialData = saveSystem.load();
const i18n = new I18n(initialData.settings.language);

// --------------------------------------------------------------------- UI

const uiRoot = document.getElementById('ui') ?? document.body;

const actions: GameActions = {
  startRound(modeId, mapId) {
    lastModeId = modeId;
    lastMapId = mapId;
    game.scene.stop('backdrop');
    game.scene.start('hunt', { modeId, mapId });
    ui.show('hud');
  },
  pauseRound() {
    const hunt = huntScene();
    if (hunt === null || !hunt.scene.isActive() || hunt.scene.isPaused()) return;
    hunt.scene.pause();
    audio.setPaused(true);
    ui.show('pause');
  },
  resumeRound() {
    const hunt = huntScene();
    if (hunt === null || !hunt.scene.isPaused()) return;
    hunt.scene.resume();
    audio.setPaused(false);
    ui.show('hud');
  },
  restartRound() {
    const hunt = huntScene();
    if (hunt !== null && hunt.scene.isPaused()) {
      hunt.scene.resume();
      audio.setPaused(false);
    }
    actions.startRound(lastModeId, lastMapId);
  },
  quitToMenu() {
    const hunt = huntScene();
    // A paused scene reports isActive() === false, so check both states.
    if (hunt !== null && (hunt.scene.isActive() || hunt.scene.isPaused()) && !hunt.roundOver) {
      if (hunt.scene.isPaused()) {
        hunt.scene.resume();
        audio.setPaused(false);
      }
      // Unified flow: quitting mid-round ends the round and shows results.
      hunt.finishRound();
      return;
    }
    showMenuBackdrop();
    ui.show('menu');
  },
  navigate(view) {
    if (view === 'menu' || view === 'title') {
      const hunt = huntScene();
      if (hunt !== null && (hunt.scene.isActive() || hunt.scene.isPaused()) && !hunt.roundOver) {
        hunt.finishRound();
        return;
      }
      showMenuBackdrop();
    }
    ui.show(view);
  },
  setLanguage(lang) {
    ctx.data.settings.language = lang;
    i18n.setLang(lang);
    persist();
    bus.emit('language:changed', { lang });
    ui.refresh();
  },
  updateSettings(patch) {
    Object.assign(ctx.data.settings, patch);
    persist();
    audio.applyVolumes();
    if (patch.fullscreen !== undefined) applyFullscreen(patch.fullscreen);
    bus.emit('settings:changed', undefined);
    // Live-apply cosmetics; only re-render pages when not mid-interaction.
    if (ui.currentView() !== 'settings') ui.refresh();
  },
  selectCosmetic(kind, id) {
    const level = ctx.data.progress.level;
    if (!isCosmeticUnlocked(kind, id, level, ctx.data.achievements)) return;
    const settings = ctx.data.settings;
    if (kind === 'crosshair') {
      settings.crosshairId = id as CrosshairId;
      ctx.data.cosmetics.crosshair = id as CrosshairId;
    } else if (kind === 'hud') {
      settings.hudSkin = id as HudSkinId;
      ctx.data.cosmetics.hud = id as HudSkinId;
    } else {
      settings.weaponSkin = id as WeaponSkinId;
      ctx.data.cosmetics.weaponSkin = id as WeaponSkinId;
    }
    persist();
    ui.refresh();
  },
  resetProgress() {
    saveSystem.reset();
    ctx.data = saveSystem.load();
    i18n.setLang(ctx.data.settings.language);
    persist();
    bus.emit('settings:changed', undefined);
    ui.refresh();
  },
  toggleFullscreen() {
    applyFullscreen(!ctx.data.settings.fullscreen);
  },
  markTutorialDone() {
    ctx.data.tutorialDone = true;
    persist();
  },
};

const ctx: GameContext = {
  i18n,
  data: initialData,
  persist,
  audio,
  bus,
  actions,
  settings: () => ctx.data.settings,
  isDebug: () => import.meta.env.DEV,
  playSfx(name: SfxName, options?: SfxOptions) {
    audio.playSfx(name, options);
  },
};

const ui = new UIManager(ctx);
ui.init(uiRoot);

// ------------------------------------------------------------- Phaser game

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game-container',
  width: WORLD.width,
  height: WORLD.height,
  backgroundColor: '#0a0c10',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  disableContextMenu: true,
  scene: [BootScene, BackdropScene, HuntScene],
});

game.registry.set('ctx', ctx);
game.registry.set('ui', ui);

// ---------------------------------------------------------- scene helpers

let lastModeId: ModeId = 'classic';
let lastMapId: MapId = 'nebelmoor';

function huntScene(): HuntScene | null {
  const scene = game.scene.getScene('hunt');
  return scene instanceof HuntScene ? scene : null;
}

function showMenuBackdrop(): void {
  game.scene.stop('hunt');
  if (!game.scene.isActive('backdrop')) game.scene.start('backdrop');
  audio.startMusic('menu');
  const ambient = getMap('nebelmoor').ambient;
  audio.setAmbient({
    wind: ambient.wind,
    water: ambient.water,
    rain: ambient.rain,
    creatures: ambient.creatures,
  });
}

function applyFullscreen(on: boolean): void {
  if (on && document.fullscreenElement === null) {
    void document.documentElement.requestFullscreen().catch(() => undefined);
  } else if (!on && document.fullscreenElement !== null) {
    void document.exitFullscreen().catch(() => undefined);
  }
  if (ctx.data.settings.fullscreen !== on) {
    ctx.data.settings.fullscreen = on;
    persist();
  }
}

document.addEventListener('fullscreenchange', () => {
  const isFullscreen = document.fullscreenElement !== null;
  if (ctx.data.settings.fullscreen !== isFullscreen) {
    ctx.data.settings.fullscreen = isFullscreen;
    persist();
  }
});

// ------------------------------------------------------------- bus wiring

bus.on('round:end', ({ summary, apply }) => {
  const targetId = summary.bestShot.targetId;
  const def = targetId !== null ? getTarget(targetId) : null;
  const payload: ResultsData = {
    summary,
    apply,
    bestShotHumorKey: def !== null ? def.humorKey : null,
    bestShotName: def !== null ? i18n.t(def.nameKey) : null,
  };
  ui.show('results', payload);
});

bus.on('event:announce', ({ nameKey, descKey }) => {
  ui.announceEvent(nameKey, descKey);
});

bus.on('toast', ({ message, icon }) => {
  ui.toast(message, icon);
});

bus.on('tutorial:step', ({ step }) => {
  ui.showTutorialStep(step);
});

// ------------------------------------------------------- audio autostart

// Autoplay-safe: the AudioContext is created on the first user gesture;
// anything requested before that (menu music) starts right after unlock.
const unlockOnce = (): void => {
  audio.unlock();
  window.removeEventListener('pointerdown', unlockOnce);
  window.removeEventListener('keydown', unlockOnce);
};
window.addEventListener('pointerdown', unlockOnce);
window.addEventListener('keydown', unlockOnce);

audio.startMusic('menu');

// ------------------------------------------------------------------- boot

ui.show('title');

// Expose for dev-console inspection only (no gameplay depends on this).
if (import.meta.env.DEV) {
  (window as unknown as Record<string, unknown>).__moorland = { ctx, game, ui };
}
