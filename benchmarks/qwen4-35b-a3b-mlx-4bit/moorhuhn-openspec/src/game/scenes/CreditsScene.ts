import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SettingsStore } from '../../core/save/settings-store';
import { AudioSystem } from '../audio/AudioSystem';
import { watchLanguage } from '../ui/language-watch';
import { FONT } from '../ui/theme';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

/** Project credits and technology notes. */
export class CreditsScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.Credits });
  }

  create(): void {
    this.settings = this.registry.get('settings') as SettingsStore;
    this.i18n = this.registry.get('i18n') as Localization;
    this.audio = new AudioSystem(this.settings);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.audio?.dispose();
      this.audio = null;
      this.layer?.destroy();
      this.layer = null;
    }, this);
    this.build();
    watchLanguage(this, this.settings, () => this.build());
  }

  private build(): void {
    this.layer?.destroy();
    const layer = buildViewFrame(this, {
      i18n: this.i18n,
      audio: this.audio ?? undefined,
      titleKey: 'credits.title',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;
    const { width } = this.scale;

    layer.add(
      this.add
        .text(width / 2, 340, this.i18n.t('credits.body'), {
          ...FONT.body,
          align: 'center',
          lineSpacing: 14,
        })
        .setOrigin(0.5),
    );
  }
}