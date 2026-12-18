import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SettingsStore } from '../../core/save/settings-store';
import { AudioSystem } from '../audio/AudioSystem';
import { watchLanguage } from '../ui/language-watch';
import { FONT, THEME } from '../ui/theme';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

interface HowToLine {
  headingKey?: string;
  bodyKey?: string;
}

const LINES: readonly HowToLine[] = [
  { headingKey: 'howto.controls' },
  { bodyKey: 'howto.mouse' },
  { bodyKey: 'howto.shoot' },
  { bodyKey: 'howto.reload' },
  { bodyKey: 'howto.pause' },
  { bodyKey: 'howto.fullscreen' },
  { headingKey: 'howto.scoring' },
  { bodyKey: 'howto.combo' },
  { bodyKey: 'howto.perfect' },
  { bodyKey: 'howto.rank' },
  { headingKey: 'howto.world' },
  { bodyKey: 'howto.feathers' },
  { bodyKey: 'howto.boss' },
  { bodyKey: 'howto.events' },
];

/** Static controls and rules reference. */
export class HowToScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.HowTo });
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
      titleKey: 'howto.title',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;
    const { width } = this.scale;

    let y = 130;
    for (const line of LINES) {
      if (line.headingKey) {
        layer.add(
          this.add.text(width / 2, y, this.i18n.t(line.headingKey), {
            ...FONT.small,
            color: THEME.accent,
          }).setOrigin(0.5),
        );
        y += 30;
      } else if (line.bodyKey) {
        layer.add(
          this.add.text(width / 2, y, this.i18n.t(line.bodyKey), FONT.body).setOrigin(0.5),
        );
        y += 36;
      }
    }
  }
}