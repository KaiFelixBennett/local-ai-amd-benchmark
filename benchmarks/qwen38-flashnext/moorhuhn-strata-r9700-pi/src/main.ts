/** Entry point: builds services, starts Phaser, wires DOM menus to the game. */

import './ui/styles.css';
import Phaser from 'phaser';
import { createBrowserStore, type SaveStore } from './save/storage';
import { I18n, detectLang } from './i18n';
import { AudioDirector } from './audio/AudioDirector';
import { VIEW } from './config/balance';
import {
  makeSession,
  type GameContext,
  type RoundLaunchOptions,
  type SessionState,
  type UiBridge,
} from './game/gameContext';
import { BootScene } from './game/scenes/BootScene';
import { AttractScene } from './game/scenes/AttractScene';
import { RoundScene } from './game/scenes/RoundScene';
import { HudController } from './ui/hud';
import { Screens } from './ui/screens';
import type { MapId } from './core/types';
import type { RoundSetup } from './game/round/RoundController';

const mount = document.getElementById('game-root');
const uiRoot = document.getElementById('ui-root') ?? document.body;
if (!mount) throw new Error('missing #game-root');

const save = createBrowserStore();
const i18n = new I18n(save.settings.lang ?? detectLang(navigator.language));
const audio = new AudioDirector();
audio.setVolumes({
  master: save.settings.master,
  music: save.settings.music,
  sfx: save.settings.sfx,
  ambient: save.settings.ambient,
});

const hud = new HudController(i18n, save);
uiRoot.appendChild(hud.root);
hud.setVisible(false);

let lastLaunch: RoundLaunchOptions = { mode: 'classic', map: 'nebelmoor' };
let session: SessionState = makeSession(lastLaunch, save);
let attractMap: MapId | null = null;
let game: Phaser.Game | null = null;

const screens = new Screens(i18n, save, audio, {
  launch: (opts) => launchRound(opts),
  restartRound: () => launchRound(lastLaunch),
  resumeRound: () => roundScene()?.requestResume(),
  quitRound: () => {
    // ends the round properly: the results screen is published by the round flow
    roundScene()?.quitRound();
  },
  discardRound: () => {
    // leave a round without scoring (used when opening settings from pause)
    if (game) game.scene.stop('round');
    hud.setVisible(false);
  },
  onMenuShown: (mapId) => {
    showAttract(mapId);
    audio.startMusic('menu');
  },
});
uiRoot.appendChild(screens.root);

const ui: UiBridge = {
  hud: (snapshot) => hud.hud(snapshot),
  lastHud: () => hud.lastHud(),
  announce: (titleKey, subKey, accent, icon, ms) => hud.announce(titleKey, subKey, accent, icon, ms),
  narration: (textKey, params) => hud.narration(textKey, params),
  paused: (isPaused) => {
    hud.paused(isPaused);
    screens.setPausedUI(isPaused);
  },
  roundEnded: (outcome) => {
    hud.roundEnded(outcome);
    hud.setVisible(false);
    screens.showResults(outcome);
    audio.stopAmbient();
    audio.startMusic('results');
    showAttract(outcome.map);
  },
};

const ctx: GameContext = {
  save,
  i18n,
  audio,
  settings: save.settings,
  session,
  ui,
};

game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: mount,
  width: VIEW.width,
  height: VIEW.height,
  backgroundColor: '#10161c',
  antialias: true,
  roundPixels: false,
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  audio: { noAudio: true },
  scene: [new BootScene(ctx), new AttractScene(ctx), new RoundScene(ctx)],
});

(window as unknown as { __mmfGame?: Phaser.Game | null }).__mmfGame = game;
if (import.meta.env.DEV) {
  // dev-only inspection/edit surface for QA runs (never shipped in a prod build)
  (window as unknown as { __mmfSave?: SaveStore; __mmfAudio?: AudioDirector }).__mmfSave = save;
  (window as unknown as { __mmfSave?: SaveStore; __mmfAudio?: AudioDirector }).__mmfAudio = audio;
}

// the menu is only meaningful once the Phaser boot/attract pipeline exists
screens.show('title');

function roundScene(): RoundScene | undefined {
  if (!game) return undefined;
  const scene = game.scene.getScene('round') as RoundScene | undefined;
  return scene && game.scene.isActive('round') ? scene : undefined;
}

function showAttract(mapId: MapId): void {
  if (!game) return;
  if (attractMap === mapId && game.scene.isActive('attract')) {
    game.scene.bringToTop('attract');
    return;
  }
  attractMap = mapId;
  game.scene.stop('round');
  game.scene.start('attract', { map: mapId });
  game.scene.bringToTop('attract');
}

function launchRound(opts: RoundLaunchOptions): void {
  if (!game) return;
  lastLaunch = opts;
  session = makeSession(opts, save);
  ctx.session = session;
  const setup: RoundSetup = {
    mode: session.mode,
    map: session.map,
    seed: session.seed,
    quality: save.settings.quality,
  };
  screens.enterRound();
  hud.setVisible(true);
  hud.hud(hud.lastHud());
  audio.unlock();
  audio.startMusic('hunt');
  game.scene.stop('attract');
  const round = game.scene.getScene('round') as RoundScene;
  if (game.scene.isActive('round')) {
    round.launchNext(setup);
  } else {
    game.scene.start('round', { setup });
  }
}

// ---- global keys -------------------------------------------------------------
document.addEventListener('keydown', (event) => {
  audio.unlock();
  if (event.key === 'm' || event.key === 'M') {
    const muted = save.settings.master > 0;
    save.updateSettings({ master: muted ? 0 : 0.8 });
    audio.setVolumes({
      master: save.settings.master,
      music: save.settings.music,
      sfx: save.settings.sfx,
      ambient: save.settings.ambient,
    });
  }
});

for (const evt of ['pointerdown', 'keydown']) {
  window.addEventListener(
    evt,
    () => {
      audio.unlock();
      // the first gesture is also what lets the menu soundtrack start
      if (!screens.root.classList.contains('is-hidden')) audio.startMusic('menu');
    },
    { once: true },
  );
}

window.addEventListener('beforeunload', () => save.flush());

const bootHint = document.getElementById('boot-hint');
if (bootHint) bootHint.remove();

export { game, ctx, save, i18n, audio };
