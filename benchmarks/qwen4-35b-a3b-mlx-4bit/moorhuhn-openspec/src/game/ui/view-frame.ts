import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { AudioSystem } from '../audio/AudioSystem';
import { MenuButton } from './MenuButton';
import { FONT, THEME } from './theme';

export interface ViewFrameOptions {
  i18n: Localization;
  /** Short-lived engine for the back-button click; optional. */
  audio?: AudioSystem;
  titleKey: string;
  onBack: () => void;
  backLabelKey?: string;
}

/**
 * Shared chrome for full-screen menu views: backdrop, centered heading and a
 * back button. Returns the layer container so the scene can add content to it.
 */
export function buildViewFrame(
  scene: Phaser.Scene,
  options: ViewFrameOptions,
): Phaser.GameObjects.Container {
  const { width, height } = scene.scale;
  const layer = scene.add.container(0, 0);
  layer.add(scene.add.rectangle(width / 2, height / 2, width, height, THEME.bg, 1));
  layer.add(
    scene.add.text(width / 2, 56, options.i18n.t(options.titleKey), FONT.heading).setOrigin(0.5),
  );
  layer.add(
    new MenuButton(scene, width / 2, height - 44, options.i18n.t(options.backLabelKey ?? 'menu.back'), {
      width: 220,
      height: 44,
      audio: options.audio,
      onPress: options.onBack,
    }),
  );
  return layer;
}