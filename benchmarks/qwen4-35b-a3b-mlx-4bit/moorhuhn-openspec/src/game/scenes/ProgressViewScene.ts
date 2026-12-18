import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import {
  equipCosmetic,
  purchaseCosmetic,
  type PurchaseResult,
} from '../../core/progression/cosmetics';
import type { SaveService } from '../../core/save/storage';
import type { SettingsStore } from '../../core/save/settings-store';
import { progressRows, type ShopRow } from '../../core/ui/progress-rows';
import { AudioSystem } from '../audio/AudioSystem';
import { ListView, type ListViewRow } from '../ui/ListView';
import { watchLanguage } from '../ui/language-watch';
import { FONT, THEME } from '../ui/theme';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

/**
 * Progression hub: level/XP/feather summary, the cosmetic shop (buy with
 * feathers, equip unlocked items) and the badge/achievement/challenge list.
 */
export class ProgressViewScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private save!: SaveService;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;
  private rejectionText: Phaser.GameObjects.Text | null = null;
  private rejectionTimer: Phaser.Time.TimerEvent | null = null;

  constructor() {
    super({ key: SceneKey.ProgressView });
  }

  create(): void {
    this.settings = this.registry.get('settings') as SettingsStore;
    this.i18n = this.registry.get('i18n') as Localization;
    this.save = this.registry.get('save') as SaveService;
    this.audio = new AudioSystem(this.settings);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.audio?.dispose();
      this.audio = null;
      this.rejectionTimer?.remove();
      this.layer?.destroy();
      this.layer = null;
      this.rejectionText = null;
    }, this);
    this.build();
    watchLanguage(this, this.settings, () => this.build());
  }

  private build(): void {
    this.layer?.destroy();
    const layer = buildViewFrame(this, {
      i18n: this.i18n,
      audio: this.audio ?? undefined,
      titleKey: 'progress.title',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;
    const { height } = this.scale;
    const view = progressRows(this.save.current);

    this.buildSummary(layer, view.summary);
    this.buildShop(layer, view.shop, height);
    this.buildAwards(layer, view);
  }

  private buildSummary(
    layer: Phaser.GameObjects.Container,
    summary: { labelKey: string; value: string }[],
  ): void {
    layer.add(
      this.add.text(210, 100, this.i18n.t('progress.summary'), {
        ...FONT.small,
        color: THEME.accent,
      }).setOrigin(0.5),
    );
    summary.forEach((row, index) => {
      const y = 140 + index * 44;
      layer.add(
        this.add.text(60, y, this.i18n.t(row.labelKey), FONT.body).setOrigin(0, 0.5),
      );
      layer.add(
        this.add.text(360, y, row.value, { ...FONT.body, color: THEME.accent }).setOrigin(1, 0.5),
      );
    });
  }

  private buildShop(
    layer: Phaser.GameObjects.Container,
    shop: ShopRow[],
    height: number,
  ): void {
    layer.add(
      this.add.text(560, 100, this.i18n.t('progress.shop'), {
        ...FONT.small,
        color: THEME.accent,
      }).setOrigin(0.5),
    );

    const byId = new Map(shop.map((row) => [row.id, row]));
    const list = new ListView(this, 390, 120, {
      width: 340,
      height: height - 240,
      audio: this.audio ?? undefined,
      onSelect: (row) => this.onShopSelect(byId.get(row.id)),
    });
    list.setRows(shop.map((row) => this.shopListViewRow(row)));
    layer.add(list);

    this.rejectionText = this.add
      .text(560, height - 96, this.i18n.t('progress.tooExpensive'), {
        ...FONT.small,
        color: THEME.warn,
      })
      .setOrigin(0.5)
      .setAlpha(0);
    layer.add(this.rejectionText);
  }

  private shopListViewRow(row: ShopRow): ListViewRow {
    if (row.equipped) {
      return { id: row.id, label: this.i18n.t(row.labelKey), sublabel: this.i18n.t('progress.equipped') };
    }
    if (row.unlocked) {
      return { id: row.id, label: this.i18n.t(row.labelKey), sublabel: this.i18n.t('progress.equip') };
    }
    if (row.feathers !== undefined) {
      // Feather-priced items stay selectable so they can be purchased.
      return {
        id: row.id,
        label: this.i18n.t(row.labelKey),
        sublabel: this.i18n.t('progress.buy', { feathers: row.feathers }),
      };
    }
    return {
      id: row.id,
      label: this.i18n.t(row.labelKey),
      sublabel: this.i18n.t('progress.lockedLevel', { level: row.level ?? 0 }),
      locked: true,
    };
  }

  private onShopSelect(row: ShopRow | undefined): void {
    if (!row || row.equipped) return;
    if (row.unlocked) {
      this.save.update((save) => {
        equipCosmetic(save, row.category, row.id);
      });
      this.build();
      return;
    }
    let result: PurchaseResult | undefined;
    this.save.update((save) => {
      result = purchaseCosmetic(save, row.category, row.id);
    });
    if (result?.ok) {
      this.save.update((save) => {
        equipCosmetic(save, row.category, row.id);
      });
      this.build();
      return;
    }
    this.showRejection();
  }

  private showRejection(): void {
    this.audio?.play('sfx:empty');
    if (!this.rejectionText) return;
    this.rejectionText.setAlpha(1);
    this.rejectionTimer?.remove();
    this.rejectionTimer = this.time.delayedCall(1600, () => {
      this.rejectionText?.setAlpha(0);
    });
  }

  private buildAwards(
    layer: Phaser.GameObjects.Container,
    view: ReturnType<typeof progressRows>,
  ): void {
    layer.add(
      this.add.text(1000, 100, this.i18n.t('progress.awards'), {
        ...FONT.small,
        color: THEME.accent,
      }).setOrigin(0.5),
    );
    const list = new ListView(this, 850, 120, {
      width: 300,
      height: this.scale.height - 240,
      rowHeight: 40,
    });
    const rows: ListViewRow[] = [];
    const push = (headingKey: string, items: { labelKey: string; earned: boolean }[]): void => {
      rows.push({ id: `hdr-${headingKey}`, label: this.i18n.t(headingKey), locked: true });
      for (const item of items) {
        rows.push({
          id: item.labelKey,
          label: `${item.earned ? '✓' : '·'} ${this.i18n.t(item.labelKey)}`,
        });
      }
    };
    push('progress.badgesHeading', view.badges);
    push('progress.achievementsHeading', view.achievements);
    push(
      'progress.challengesHeading',
      view.challenges.map((challenge) => ({
        labelKey: challenge.labelKey,
        earned: challenge.completed,
      })),
    );
    list.setRows(rows);
    layer.add(list);
  }
}