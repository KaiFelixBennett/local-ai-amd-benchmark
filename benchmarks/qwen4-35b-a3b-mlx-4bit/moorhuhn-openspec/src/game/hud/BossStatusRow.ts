import Phaser from 'phaser';
import { FONT, THEME } from '../ui/theme';
import type { HudTheme } from '../ui/hud-theme';

const BAR_WIDTH = 320;
const BAR_HEIGHT = 10;

/** Top-center HUD row with the mini-boss name and a health bar. */
export class BossStatusRow extends Phaser.GameObjects.Container {
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly barBg: Phaser.GameObjects.Rectangle;
  private readonly barFill: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene, x: number, y: number, theme?: HudTheme) {
    super(scene, x, y);
    if (theme) this.setAlpha(theme.alpha);
    this.nameText = scene.add.text(0, 0, '', { ...FONT.body, color: THEME.warn }).setOrigin(0.5, 0);
    this.barBg = scene.add
      .rectangle(0, 30, BAR_WIDTH, BAR_HEIGHT, THEME.buttonBg)
      .setStrokeStyle(1, THEME.panelBorder);
    this.barFill = scene.add
      .rectangle(-BAR_WIDTH / 2, 30, BAR_WIDTH, BAR_HEIGHT, 0xe4572e)
      .setOrigin(0, 0.5);
    this.add([this.nameText, this.barBg, this.barFill]);
    this.setDepth(150);
    this.setVisible(false);
    scene.add.existing(this);
  }

  show(name: string): void {
    this.nameText.setText(name);
    this.setVisible(true);
  }

  setHp(fraction: number): void {
    const clamped = Phaser.Math.Clamp(fraction, 0, 1);
    this.barFill.width = Math.max(0, clamped * BAR_WIDTH);
  }

  hide(): void {
    this.setVisible(false);
  }
}