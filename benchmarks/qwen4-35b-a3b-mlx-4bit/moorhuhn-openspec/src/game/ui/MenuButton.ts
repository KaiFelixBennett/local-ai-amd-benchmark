import Phaser from 'phaser';
import type { AudioSystem } from '../audio/AudioSystem';
import { FONT, THEME } from './theme';

export interface MenuButtonOptions {
  width?: number;
  height?: number;
  disabled?: boolean;
  /** Short-lived engine owned by the hosting view; plays `sfx:menu` on activation. */
  audio?: AudioSystem;
  onPress?: () => void;
}

/** Themed menu button with hover/press/disabled states and a menu click sound. */
export class MenuButton extends Phaser.GameObjects.Container {
  private readonly bg: Phaser.GameObjects.Rectangle;
  private readonly label: Phaser.GameObjects.Text;
  private readonly opts: MenuButtonOptions;
  private disabled: boolean;
  private pressed = false;

  constructor(scene: Phaser.Scene, x: number, y: number, text: string, options: MenuButtonOptions = {}) {
    super(scene, x, y);
    this.opts = options;
    this.disabled = options.disabled ?? false;
    const width = options.width ?? 320;
    const height = options.height ?? 52;

    this.bg = scene.add.rectangle(0, 0, width, height, THEME.buttonBg)
      .setStrokeStyle(1, THEME.panelBorder);
    this.label = scene.add.text(0, 0, text, FONT.button).setOrigin(0.5);
    this.add([this.bg, this.label]);
    this.setSize(width, height);
    this.updateVisual();

    if (!this.disabled) {
      this.setInteractive({ useHandCursor: true });
      this.on(Phaser.Input.Events.POINTER_OVER, this.onOver, this);
      this.on(Phaser.Input.Events.POINTER_OUT, this.onOut, this);
      this.on(Phaser.Input.Events.POINTER_DOWN, this.onDown, this);
      this.on(Phaser.Input.Events.POINTER_UP, this.onUp, this);
    }
    scene.add.existing(this);
  }

  setLabel(text: string): void {
    this.label.setText(text);
  }

  setDisabled(disabled: boolean): void {
    if (disabled === this.disabled) return;
    this.disabled = disabled;
    this.updateVisual();
    if (disabled) {
      this.disableInteractive();
      this.pressed = false;
    } else {
      this.setInteractive({ useHandCursor: true });
    }
    this.updateVisual();
  }

  get isDisabled(): boolean {
    return this.disabled;
  }

  private onOver(): void {
    if (this.disabled || this.pressed) return;
    this.bg.setFillStyle(THEME.buttonHover);
  }

  private onOut(): void {
    this.pressed = false;
    this.updateVisual();
  }

  private onDown(): void {
    if (this.disabled) return;
    this.pressed = true;
    this.bg.setFillStyle(THEME.buttonPressed);
  }

  private onUp(pointer: Phaser.Input.Pointer): void {
    if (this.disabled) return;
    this.pressed = false;
    this.updateVisual();
    // Only fire when the release still happens over the button.
    const world = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const local = this.getWorldTransformMatrix().applyInverse(world.x, world.y);
    if (Math.abs(local.x) > this.width / 2 || Math.abs(local.y) > this.height / 2) return;
    this.opts.audio?.play('sfx:menu');
    this.opts.onPress?.();
  }

  private updateVisual(): void {
    if (this.disabled) {
      this.bg.setFillStyle(THEME.buttonBg);
      this.label.setColor(THEME.muted);
      this.setAlpha(0.45);
      return;
    }
    this.setAlpha(1);
    this.label.setColor(this.pressed ? THEME.muted : THEME.text);
    if (!this.pressed) this.bg.setFillStyle(THEME.buttonBg);
  }
}