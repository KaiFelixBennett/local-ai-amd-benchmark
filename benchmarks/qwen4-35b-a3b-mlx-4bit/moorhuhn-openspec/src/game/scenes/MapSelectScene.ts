import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SaveService } from '../../core/save/storage';
import type { SettingsStore } from '../../core/save/settings-store';
import { mapRows } from '../../core/ui/menu-rows';
import { AudioSystem } from '../audio/AudioSystem';
import { ListView, type ListViewRow } from '../ui/ListView';
import { watchLanguage } from '../ui/language-watch';
import { getSelectedMode, setSelection } from '../ui/selection';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

/** Map selection; completes the mode selection into a round and starts play. */
export class MapSelectScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private save!: SaveService;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.MapSelect });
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
      titleKey: 'select.map',
      onBack: () => this.scene.start(SceneKey.ModeSelect),
    });
    this.layer = layer;
    const { width, height } = this.scale;

    const rows: ListViewRow[] = mapRows(this.save.current).map((row) => ({
      id: row.id,
      label: this.i18n.t(row.labelKey),
      sublabel: row.locked ? this.i18n.t('select.locked', { level: row.unlockLevel }) : undefined,
      locked: row.locked,
    }));

    const list = new ListView(this, width / 2 - 280, 120, {
      width: 560,
      height: height - 240,
      audio: this.audio ?? undefined,
      onSelect: (row) => {
        const mode = getSelectedMode() ?? 'classic';
        setSelection(mode, row.id as Parameters<typeof setSelection>[1]);
        this.scene.start(SceneKey.Play, { mode, map: row.id });
      },
    });
    list.setRows(rows);
    layer.add(list);
  }
}