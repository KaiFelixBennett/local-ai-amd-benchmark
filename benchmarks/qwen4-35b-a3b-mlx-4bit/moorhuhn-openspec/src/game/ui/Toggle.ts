import Phaser from 'phaser';
import type { AudioSystem } from '../audio/AudioSystem';
import { THEME } from './theme';

export interface ToggleOptions {
  value: boolean;
  audio?: AudioSystem;
  onChange?: (value: boolean) => void;
}

/** On/off switch with a sliding knob; click anywhere on the track to flip. */
export class Toggle extends Phaser.GameObjects.Container {
  private readonly track: Phaser.GameObjects.Rectangle;
  private readonly knob: Phaser.GameObjects.Arc;
  private value: boolean;
  private readonly opts: ToggleOptions;

  constructor(scene: Phaser.Scene, x: number, y: number, options: ToggleOptions) {
    super(scene, x, y);
    this.opts = options;
    this.value = options.value;

    this.track = scene.add.rectangle(0, 0, 64, 30, this.value ? THEME.goodHex : THEME.buttonBg)
      .setStrokeStyle(1, THEME.panelBorder);
    this.knob = scene.add.circle(this.value ? 20 : -20, 0, 11, THEME.textHex);
    this.add([this.track, this.knob]);
    this.setSize(64, 30);
    this.setInteractive({ useHandCursor: true });
    this.on(Phaser.Input.Events.POINTER_UP, this.flip, this);
    scene.add.existing(this);
  }

  getValue(): boolean {
    return this.value;
  }

  /** Sets the value without firing `onChange` (used when rebuilding views). */
  setValue(value: boolean): void {
    this.value = value;
    this.track.setFillStyle(value ? THEME.goodHex : THEME.buttonBg);
    this.knob.x = value ? 20 : -20;
  }

  private flip(): void {
    this.value = !this.value;
    this.setValue(this.value);
    this.opts.audio?.play('sfx:menu');
    this.opts.onChange?.(this.value);
  }
}