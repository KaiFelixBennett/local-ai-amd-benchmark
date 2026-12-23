import Phaser from 'phaser';
import type { SaveManager } from '../core/save';
import type { HudState, RoundConfig, RoundResult, Settings } from '../core/types';

export interface RoundControls {
  startRound(config: RoundConfig): void;
  pause(): void;
  resume(): void;
  restart(): void;
  finishRound(): void;
  quit(): void;
  showAttract(location?: RoundConfig['location']): void;
  setSettings(settings: Settings): void;
  unlockAudio(): void;
  playUi(): void;
}

/** Ein schmaler, typisierter Kontakt zwischen DOM-UI und Phaser. */
export class GameBridge extends Phaser.Events.EventEmitter {
  controls: RoundControls | null = null;

  constructor(readonly save: SaveManager) {
    super();
  }

  start(config: RoundConfig): void {
    this.controls?.startRound(config);
  }
  pause(): void {
    this.controls?.pause();
  }
  resume(): void {
    this.controls?.resume();
  }
  restart(): void {
    this.controls?.restart();
  }
  finishRound(): void {
    this.controls?.finishRound();
  }
  quit(): void {
    this.controls?.quit();
  }
  attract(location?: RoundConfig['location']): void {
    this.controls?.showAttract(location);
  }
  settings(settings: Settings): void {
    this.controls?.setSettings(settings);
  }
  unlockAudio(): void {
    this.controls?.unlockAudio();
  }
  playUi(): void {
    this.controls?.playUi();
  }

  emitHud(state: HudState): void {
    this.emit('hud', state);
  }
  emitRoundEnd(result: RoundResult): void {
    this.emit('roundEnd', result);
  }
  emitToast(message: string, tone: 'info' | 'success' | 'warn' = 'info'): void {
    this.emit('toast', message, tone);
  }
}
