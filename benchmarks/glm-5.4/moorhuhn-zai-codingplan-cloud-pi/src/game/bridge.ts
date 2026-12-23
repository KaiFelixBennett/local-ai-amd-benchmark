/**
 * Phaser-Konfiguration und Szenen-Verwaltung (Bridge zwischen HTML-UI und Spiel).
 */
import Phaser from 'phaser';
import { BootScene, MenuScene } from './scenes';
import { GameScene } from './game-scene';
import type { App, RoundOptions, SceneBridge } from './app';

export function createGame(app: App, parent: HTMLElement): Phaser.Game {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 1920,
    height: 1080,
    backgroundColor: '#0b1420',
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      width: 1920,
      height: 1080,
    },
    render: {
      antialias: true,
      roundPixels: false,
      pixelArt: false,
      powerPreference: 'high-performance',
    },
    fps: { target: 60, forceSetTimeOut: false },
    scene: [BootScene, MenuScene, GameScene],
    input: {
      mouse: { target: null },
      touch: { target: null },
      gamepad: true,
      keyboard: false,
    },
    audio: { noAudio: true },
    banner: false,
  });
  game.registry.set('app', app);
  // Für Debugging in der Browser-Konsole (z. B. `__game.scene.getScene('game')`).
  (window as unknown as { __game?: Phaser.Game }).__game = game;
  return game;
}

export class PhaserBridge implements SceneBridge {
  private game: Phaser.Game | null = null;

  attach(game: Phaser.Game): void {
    this.game = game;
  }

  get scene(): GameScene | null {
    if (!this.game) return null;
    return (this.game.scene.getScene('game') as GameScene | null) ?? null;
  }

  isActive(): boolean {
    if (!this.game) return false;
    return this.game.scene.isActive('game') && (this.scene?.active ?? false);
  }

  showMenuBackground(): void {
    if (!this.game) return;
    if (this.game.scene.isActive('game')) this.game.scene.stop('game');
    if (!this.game.scene.isActive('menu')) this.game.scene.start('menu');
  }

  startRound(opts: RoundOptions): void {
    if (!this.game) return;
    if (this.game.scene.isActive('menu')) this.game.scene.stop('menu');
    this.game.scene.start('game', { app: this.app, opts });
  }

  setPaused(paused: boolean): void {
    this.scene?.setPaused(paused);
  }

  isPaused(): boolean {
    return this.scene?.isPaused ?? false;
  }

  stopRound(): void {
    if (!this.game) return;
    if (this.game.scene.isActive('game')) this.game.scene.stop('game');
  }

  reload(): void {
    this.scene?.reload();
  }

  toggleCrosshair(): void {
    this.scene?.toggleCrosshair();
  }

  toggleDebug(): void {
    this.scene?.toggleDebug();
  }

  setShowFps(v: boolean): void {
    this.scene?.setShowFps(v);
  }

  endRound(): void {
    this.scene?.endRound();
  }

  pauseStats(): Record<string, string | number> {
    return this.scene?.pauseStats() ?? {};
  }

  applySettings(): void {
    this.scene?.applySettings();
  }

  constructor(private app: App) {}
}
