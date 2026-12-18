import Phaser from 'phaser';
import { FONT, THEME } from './theme';

export interface SliderOptions {
  min: number;
  max: number;
  step: number;
  value: number;
  /** Render the readout as a percentage instead of the raw value. */
  percent?: boolean;
  audio?: import('../audio/AudioSystem').AudioSystem;
  /** Fired continuously while dragging. */
  onChange?: (value: number) => void;
  /** Fired once when the drag ends. */
  onCommit?: (value: number) => void;
}

/** Draggable slider with live `onChange`, commit `onCommit`, and a readout. */
export class Slider extends Phaser.GameObjects.Container {
  private readonly trackWidth: number;
  private readonly opts: SliderOptions;
  private readonly fill: Phaser.GameObjects.Rectangle;
  private readonly knob: Phaser.GameObjects.Arc;
  private readonly readout: Phaser.GameObjects.Text;
  private value: number;
  private dragging = false;

  constructor(scene: Phaser.Scene, x: number, y: number, width: number, options: SliderOptions) {
    super(scene, x, y);
    this.opts = options;
    this.trackWidth = width;
    this.value = options.value;

    const track = scene.add.rectangle(0, 0, width, 8, THEME.buttonBg).setStrokeStyle(1, THEME.panelBorder);
    this.fill = scene.add.rectangle(-width / 2, 0, 0, 8, THEME.accentHex).setOrigin(0, 0.5);
    this.knob = scene.add.circle(0, 0, 10, THEME.textHex).setStrokeStyle(2, THEME.accentHex);
    this.readout = scene.add.text(width / 2 + 16, 0, '', FONT.small).setOrigin(0, 0.5);
    this.add([track, this.fill, this.knob, this.readout]);
    this.setSize(width + 24, 32);

    const hit = scene.add.rectangle(0, 0, width + 24, 32, 0xffffff, 0).setInteractive({ useHandCursor: true });
    this.add(hit);
    hit.on(Phaser.Input.Events.POINTER_DOWN, this.startDrag, this);
    scene.input.on(Phaser.Input.Events.POINTER_MOVE, this.onDrag, this);
    scene.input.on(Phaser.Input.Events.POINTER_UP, this.endDrag, this);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_MOVE, this.onDrag, this);
      scene.input.off(Phaser.Input.Events.POINTER_UP, this.endDrag, this);
    }, this);

    this.render();
    scene.add.existing(this);
  }

  getValue(): number {
    return this.value;
  }

  /** Sets the value without firing callbacks (used when rebuilding views). */
  setValue(value: number): void {
    this.value = this.clampSnap(value);
    this.render();
  }

  private startDrag(pointer: Phaser.Input.Pointer): void {
    this.dragging = true;
    this.applyPointer(pointer);
  }

  private onDrag(pointer: Phaser.Input.Pointer): void {
    if (this.dragging) this.applyPointer(pointer);
  }

  private endDrag(): void {
    if (!this.dragging) return;
    this.dragging = false;
    this.opts.audio?.play('sfx:menu');
    this.opts.onCommit?.(this.value);
  }

  private applyPointer(pointer: Phaser.Input.Pointer): void {
    // Convert the pointer into this container's local space (nesting-safe).
    const world = this.scene.cameras.main.getWorldPoint(pointer.x, pointer.y);
    const local = this.getWorldTransformMatrix().applyInverse(world.x, world.y);
    const ratio = Phaser.Math.Clamp((local.x + this.trackWidth / 2) / this.trackWidth, 0, 1);
    const next = this.clampSnap(this.opts.min + ratio * (this.opts.max - this.opts.min));
    if (next === this.value) return;
    this.value = next;
    this.render();
    this.opts.onChange?.(this.value);
  }

  private clampSnap(value: number): number {
    const { min, max, step } = this.opts;
    const snapped = Math.round((value - min) / step) * step + min;
    return Phaser.Math.Clamp(Number(snapped.toFixed(4)), min, max);
  }

  private render(): void {
    const ratio = (this.value - this.opts.min) / (this.opts.max - this.opts.min);
    this.fill.width = Math.max(0, ratio * this.trackWidth);
    this.knob.x = -this.trackWidth / 2 + ratio * this.trackWidth;
    this.readout.setText(
      this.opts.percent ? `${Math.round(ratio * 100)}%` : this.value.toFixed(1),
    );
  }
}