import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import { GAME_MODE_IDS, type GameModeId } from '../../core/modes/game-modes';
import type { SaveService } from '../../core/save/storage';
import type { SettingsStore } from '../../core/save/settings-store';
import { AudioSystem } from '../audio/AudioSystem';
import { ListView } from '../ui/ListView';
import { watchLanguage } from '../ui/language-watch';
import { FONT, THEME } from '../ui/theme';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

/** Per-mode best-score tables (top 10) with a mode picker on the left. */
export class HighscoresScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private save!: SaveService;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;
  private selectedMode: GameModeId = GAME_MODE_IDS[0] ?? 'classic';

  constructor() {
    super({ key: SceneKey.Highscores });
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
      titleKey: 'highscores.title',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;
    const { height } = this.scale;

    const modeList = new ListView(this, 40, 120, {
      width: 340,
      height: height - 240,
      audio: this.audio ?? undefined,
      onSelect: (row) => {
        this.selectedMode = row.id as GameModeId;
        this.renderEntries(layer);
      },
    });
    modeList.setRows(
      GAME_MODE_IDS.map((id) => ({ id, label: this.i18n.t(`mode.${id}`) })),
    );
    modeList.select(this.selectedMode);
    layer.add(modeList);

    this.entryLayer = this.add.container(0, 0);
    layer.add(this.entryLayer);
    this.renderEntries(layer);
  }

  private entryLayer: Phaser.GameObjects.Container | null = null;

  private renderEntries(_layer: Phaser.GameObjects.Container): void {
    this.entryLayer?.removeAll(true);
    const entries = this.save.current.highscores[this.selectedMode] ?? [];
    const x = 460;
    if (entries.length === 0) {
      this.entryLayer?.add(
        this.add.text(x, 340, this.i18n.t('highscore.empty'), FONT.body).setOrigin(0, 0.5),
      );
      return;
    }
    entries.slice(0, 10).forEach((entry, index) => {
      const text = this.add.text(x, 140 + index * 44, this.i18n.t('highscore.entry', {
        rank: index + 1,
        score: entry.score,
        accuracy: Math.round(entry.accuracy * 100),
        date: entry.date,
      }), index === 0 ? { ...FONT.body, color: THEME.accent } : FONT.body);
      this.entryLayer?.add(text);
    });
  }
}