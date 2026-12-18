import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import {
  challengeProgressRows,
  type LiveChallengeState,
} from '../../core/ui/challenge-progress';
import { FONT, THEME } from '../ui/theme';
import type { HudTheme } from '../ui/hud-theme';

/**
 * Bottom-left HUD rows showing up to three live challenge goals.
 * Refreshed event-driven (hits, misses, chain/object events), never per frame.
 */
export class ChallengeTracker extends Phaser.GameObjects.Container {
  private readonly rows: Phaser.GameObjects.Text[] = [];
  private readonly i18n: Localization;
  private theme: HudTheme | null = null;

  constructor(scene: Phaser.Scene, x: number, y: number, i18n: Localization, theme?: HudTheme) {
    super(scene, x, y);
    this.i18n = i18n;
    this.theme = theme ?? null;
    if (this.theme) this.setAlpha(this.theme.alpha);
    scene.add.existing(this);
    this.setDepth(150);
  }

  refresh(state: LiveChallengeState, completed: readonly string[]): void {
    for (const row of this.rows) row.destroy();
    this.rows.length = 0;

    const rows = challengeProgressRows(state, completed);
    rows.forEach((row, index) => {
      const label = this.i18n.t(row.labelKey);
      const text = this.scene.add
        .text(0, index * 26, `${label}  ${row.current}/${row.target}`, {
          ...FONT.small,
          color: this.theme?.muted ?? THEME.muted,
        })
        .setOrigin(0, 0.5);
      this.add(text);
      this.rows.push(text);
    });
  }

  /** Re-localizes existing rows after a language switch. */
  relabel(state: LiveChallengeState, completed: readonly string[]): void {
    this.refresh(state, completed);
  }
}