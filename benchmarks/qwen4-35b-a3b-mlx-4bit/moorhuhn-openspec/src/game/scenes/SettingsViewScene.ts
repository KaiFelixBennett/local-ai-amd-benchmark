import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SettingsStore } from '../../core/save/settings-store';
import { AudioSystem } from '../audio/AudioSystem';
import { buildSettingsPanel } from '../ui/settings-panel';
import { buildViewFrame } from '../ui/view-frame';
import { SceneKey } from './SceneKey';

const VIEWPORT_HEIGHT = 520;

/**
 * Full-screen settings view: the shared settings panel inside a scrollable
 * viewport (the control list is taller than the 720p canvas). Scrolling and
 * row culling are handled by the panel itself.
 */
export class SettingsViewScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private audio: AudioSystem | null = null;
  private layer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.SettingsView });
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
  }

  private build(): void {
    this.layer?.destroy();
    const { width } = this.scale;
    const layer = buildViewFrame(this, {
      i18n: this.i18n,
      audio: this.audio ?? undefined,
      titleKey: 'settings.title',
      onBack: () => this.scene.start(SceneKey.Menu),
    });
    this.layer = layer;

    // Scrollable viewport centered on the canvas; the panel anchors its
    // content at the viewport's top edge.
    const viewport = this.add.container(width / 2, 380 - VIEWPORT_HEIGHT / 2);
    layer.add(viewport);

    const panel = buildSettingsPanel(this, viewport, {
      settings: this.settings,
      i18n: this.i18n,
      audio: this.audio ?? undefined,
      viewportHeight: VIEWPORT_HEIGHT,
    });

    // Rebuild labels after a language switch; the panel's choice buttons
    // already re-render themselves on change.
    this.settings.onChange((_, changed) => {
      if (!changed.includes('language')) return;
      panel.rebuild();
    });
  }
}