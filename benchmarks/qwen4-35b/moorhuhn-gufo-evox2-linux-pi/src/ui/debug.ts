/** Development debug overlay (only active with ?debug or in dev mode). */
import type { DebugState } from '../game/gameEvents';
import type { UIManager } from './UIManager';
import type { TranslateFn } from '../i18n/strings';

export class DebugOverlay {
  private ui: UIManager;
  private t: TranslateFn;
  private enabled: boolean;

  constructor(ui: UIManager, t: TranslateFn, enabled: boolean) {
    this.ui = ui;
    this.t = t;
    this.enabled = enabled;
    this.ui.setDebugVisible(enabled);
  }

  get isActive(): boolean {
    return this.enabled;
  }

  update(state: DebugState): void {
    if (!this.enabled) return;
    const lines = [
      `FPS        ${state.fps}`,
      `${this.t('common.targets')}       ${state.targets}`,
      `${this.t('common.particles')}    ${state.particles}`,
      `${this.t('common.phase')}         ${state.phase} (${state.event ?? '-'})`,
      `${this.t('common.difficulty')}   ${state.difficulty} [${state.difficultyReason}]`,
      `${this.t('common.seed')}   ${state.seed}`,
      `${this.t('common.pools')}       ${state.pools}`,
      `F3 = hitboxes`,
    ];
    this.ui.setDebugText(lines.join('\n'));
  }
}
