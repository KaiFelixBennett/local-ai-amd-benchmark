import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SaveService } from '../../core/save/storage';
import type { SettingsStore } from '../../core/save/settings-store';
import { statsRows } from '../../core/ui/stats-rows';
import { AudioSystem } from '../audio/AudioSystem';
import { watchLanguage } from '../ui/language-watch';
import { FONT } from '../ui/theme';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

/** Lifetime statistics in a two-column label/value grid. */
export class StatsViewScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private save!: SaveService;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.StatsView });
  }

  create(): void {
    this.settings = this.registry.get('settings') as SettingsStore;
    this.i18n = this.registry.get('i18n') as Localization;
    this.save = this.registry.get('save') as SaveService;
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
      titleKey: 'stats.title',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;

    const rows = statsRows(this.save.current.stats);
    const perColumn = Math.ceil(rows.length / 2);
    rows.forEach((row, index) => {
      const column = Math.floor(index / perColumn);
      const rowIndex = index % perColumn;
      const labelX = 140 + column * 620;
      const y = 170 + rowIndex * 56;
      layer.add(
        this.add.text(labelX, y, this.i18n.t(row.labelKey), FONT.body).setOrigin(0, 0.5),
      );
      layer.add(
        this.add.text(labelX + 440, y, row.value, { ...FONT.body, color: '#ffd766' }).setOrigin(1, 0.5),
      );
    });
  }
}