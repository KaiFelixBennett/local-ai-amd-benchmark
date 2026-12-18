import Phaser from 'phaser';
import { FONT, THEME } from '../ui/theme';

/**
 * Bottom-center prompt row for the guided tutorial: shows the current step's
 * instruction and fades out once the machine completes.
 */
export class TutorialOverlay extends Phaser.GameObjects.Container {
  private readonly prompt: Phaser.GameObjects.Text;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    super(scene, x, y);
    this.prompt = scene.add
      .text(0, 0, '', { ...FONT.body, color: THEME.accent })
      .setOrigin(0.5, 0);
    this.add(this.prompt);
    this.setDepth(160);
    scene.add.existing(this);
  }

  setPrompt(text: string): void {
    this.prompt.setText(text);
  }

  /** Dims the prompt after the final step so the exit is unambiguous. */
  complete(): void {
    this.prompt.setColor(THEME.good);
  }
}