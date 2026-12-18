import Phaser from 'phaser';
import { FONT, THEME } from './theme';

/** Rounded backdrop with an optional heading, used by every menu view. */
export class Panel extends Phaser.GameObjects.Container {
  readonly title: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number, width: number, height: number, heading?: string) {
    super(scene, x, y);
    const bg = scene.add.rectangle(0, 0, width, height, THEME.panelBg, THEME.bgAlpha)
      .setStrokeStyle(2, THEME.panelBorder);
    this.add(bg);
    if (heading !== undefined) {
      this.title = scene.add.text(0, -height / 2 + 34, heading, FONT.heading).setOrigin(0.5);
      this.add(this.title);
    } else {
      this.title = scene.add.text(0, 0, '', FONT.heading).setOrigin(0.5);
    }
    this.setSize(width, height);
    scene.add.existing(this);
  }

  setHeading(heading: string): void {
    this.title.setText(heading);
  }
}