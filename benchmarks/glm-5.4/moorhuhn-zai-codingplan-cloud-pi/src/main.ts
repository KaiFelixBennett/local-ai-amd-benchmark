/**
 * Einstiegspunkt: baut App, UI und Phaser-Spiel auf und entfernt den Ladebildschirm,
 * sobald das Spiel gebootet ist.
 */
import './style.css';
import { App } from './game/app';
import { createGame, PhaserBridge } from './game/bridge';
import { Hud } from './ui/hud';
import { initUi } from './ui/menus';

declare const __APP_VERSION__: string;

function boot(): void {
  const hud = new Hud();
  const app = new App(hud);
  for (const el of document.querySelectorAll<HTMLElement>('[data-app-version]')) {
    el.textContent = `v${__APP_VERSION__}`;
  }
  document.body.dataset.appVersion = __APP_VERSION__;

  const bridge = new PhaserBridge(app);
  app.bridge = bridge;
  initUi(app);

  const host = document.getElementById('game-container');
  if (!host) throw new Error('Spiel-Container fehlt');
  const game = createGame(app, host);
  bridge.attach(game);
  app.game = game;

  const ready = (): void => {
    document.getElementById('loading')?.classList.add('hidden');
  };
  if (game.isBooted) ready();
  else game.events.once(Phaser.Core.Events.READY, ready);
}

boot();
