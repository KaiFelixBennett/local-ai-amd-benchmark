import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SaveService } from '../../core/save/storage';
import type { SettingsStore } from '../../core/save/settings-store';
import { modeRows } from '../../core/ui/menu-rows';
import { AudioSystem } from '../audio/AudioSystem';
import { ListView, type ListViewRow } from '../ui/ListView';
import { watchLanguage } from '../ui/language-watch';
import { setSelectedMode } from '../ui/selection';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

/** Mode selection with level gating and the daily record hint. */
export class ModeSelectScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private save!: SaveService;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.ModeSelect });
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
      titleKey: 'select.mode',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;
    const { width, height } = this.scale;

    const rows: ListViewRow[] = modeRows(this.save.current).map((row) => {
      const sublabel = row.locked
        ? this.i18n.t('select.locked', { level: row.unlockLevel })
        : row.dailyRecord !== undefined
          ? this.i18n.t('select.dailyRecord', { score: row.dailyRecord })
          : undefined;
      return { id: row.id, label: this.i18n.t(row.labelKey), sublabel, locked: row.locked };
    });

    const list = new ListView(this, width / 2 - 280, 120, {
      width: 560,
      height: height - 240,
      audio: this.audio ?? undefined,
      onSelect: (row) => {
        setSelectedMode(row.id as Parameters<typeof setSelectedMode>[0]);
        this.scene.start(SceneKey.MapSelect);
      },
    });
    list.setRows(rows);
    layer.add(list);
  }
}