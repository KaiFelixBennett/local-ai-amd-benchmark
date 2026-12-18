import Phaser from 'phaser';
import { FONT } from '../ui/theme';
import type { HudTheme } from '../ui/hud-theme';

/** HUD row under the round timer showing the active dynamic event. */
export class EventStatusRow extends Phaser.GameObjects.Container {
  private readonly text: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number, theme?: HudTheme) {
    super(scene, x, y);
    this.text = scene.add
      .text(0, 0, '', { ...FONT.small, color: theme?.accent ?? '#ffd766' })
      .setOrigin(0.5, 0);
    this.add(this.text);
    if (theme) this.setAlpha(theme.alpha);
    this.setDepth(150);
    this.setVisible(false);
    scene.add.existing(this);
  }

  /** Shows the event banner; `null` hides the row again. */
  setStatus(text: string | null): void {
    if (text === null) {
      this.setVisible(false);
      return;
    }
    this.text.setText(text);
    this.setVisible(true);
  }
}