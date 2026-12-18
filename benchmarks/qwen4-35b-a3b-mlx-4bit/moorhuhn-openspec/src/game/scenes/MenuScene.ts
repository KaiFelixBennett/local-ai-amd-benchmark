import Phaser from 'phaser';
import { particleFrequency } from '../../core/accessibility/particles';
import type { Localization } from '../../core/i18n/localization';
import type { SettingsStore } from '../../core/save/settings-store';
import { AudioSystem } from '../audio/AudioSystem';
import { MenuButton } from '../ui/MenuButton';
import { watchLanguage } from '../ui/language-watch';
import { FONT, THEME } from '../ui/theme';
import { SceneKey } from './SceneKey';

interface MenuEntry {
  labelKey: string;
  target: SceneKey | (() => void);
}

const MENU_ENTRIES: readonly MenuEntry[] = [
  { labelKey: 'menu.start', target: SceneKey.ModeSelect },
  { labelKey: 'menu.tutorial', target: () => {} },
  { labelKey: 'menu.settings', target: SceneKey.SettingsView },
  { labelKey: 'menu.highscores', target: SceneKey.Highscores },
  { labelKey: 'menu.stats', target: SceneKey.StatsView },
  { labelKey: 'menu.progress', target: SceneKey.ProgressView },
  { labelKey: 'menu.howto', target: SceneKey.HowTo },
  { labelKey: 'menu.credits', target: SceneKey.Credits },
];

/**
 * Start screen and main menu: an animated title intro that yields to the
 * menu on the first interaction, then navigates to every view.
 */
export class MenuScene extends Phaser.Scene {
  private settings!: SettingsStore;
  private i18n!: Localization;
  private audio: AudioSystem | null = null;
  private state: 'intro' | 'menu' = 'intro';
  private introLayer: Phaser.GameObjects.Container | null = null;
  private menuLayer: Phaser.GameObjects.Container | null = null;

  constructor() {
    super({ key: SceneKey.Menu });
  }

  create(): void {
    this.settings = this.registry.get('settings') as SettingsStore;
    this.i18n = this.registry.get('i18n') as Localization;
    // Menu clicks are audible through a short-lived engine (results pattern);
    // disposed with the scene so the context closes on navigation.
    this.audio = new AudioSystem(this.settings);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.audio?.dispose();
      this.audio = null;
    }, this);

    this.buildIntro();
    watchLanguage(this, this.settings, () => this.rebuild());
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.introLayer?.destroy();
      this.menuLayer?.destroy();
    }, this);
  }

  private rebuild(): void {
    this.introLayer?.destroy();
    this.menuLayer?.destroy();
    this.introLayer = null;
    this.menuLayer = null;
    if (this.state === 'intro') {
      this.buildIntro();
    } else {
      this.buildMenu();
    }
  }

  private buildIntro(): void {
    const { width, height } = this.scale;
    const layer = this.add.container(0, 0);
    this.introLayer = layer;

    layer.add(this.add.rectangle(width / 2, height / 2, width, height, THEME.bg, 1));
    this.spawnFeathers(layer);

    const title = this.add
      .text(width / 2, height / 2 - 80, this.i18n.t('menu.title'), FONT.title)
      .setOrigin(0.5);
    const subtitle = this.add
      .text(width / 2, height / 2 - 20, this.i18n.t('menu.subtitle'), FONT.subtitle)
      .setOrigin(0.5);
    const hint = this.add
      .text(width / 2, height / 2 + 80, this.i18n.t('menu.pressStart'), FONT.small)
      .setOrigin(0.5);
    layer.add([title, subtitle, hint]);

    if (!this.settings.settings.reducedMotion) {
      this.tweens.add({
        targets: title,
        y: height / 2 - 92,
        duration: 2200,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      this.tweens.add({
        targets: hint,
        alpha: 0.35,
        duration: 900,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }

    const enter = (): void => {
      if (this.state !== 'intro') return;
      this.state = 'menu';
      this.audio?.play('sfx:menu');
      layer.destroy();
      this.introLayer = null;
      this.buildMenu();
    };
    this.input.once(Phaser.Input.Events.POINTER_DOWN, enter);
    this.input.keyboard?.once('keydown-SPACE', enter);
    this.input.keyboard?.once('keydown-ENTER', enter);
  }

  /** Slow drifting feathers; skipped entirely under reduced motion. */
  private spawnFeathers(layer: Phaser.GameObjects.Container): void {
    if (this.settings.settings.reducedMotion) return;
    const density = this.settings.settings.particleDensity;
    if (density <= 0) return;
    const { width } = this.scale;
    const emitter = this.add.particles(0, 0, 'smoke', {
      x: { min: 0, max: width },
      y: -20,
      speedY: { min: 18, max: 46 },
      speedX: { min: -14, max: 14 },
      scale: { start: 0.5, end: 0.15 },
      alpha: { start: 0.5, end: 0 },
      rotate: { min: 0, max: 360 },
      frequency: particleFrequency(420, density),
      lifespan: 9000,
      tint: [0xe8d9b0, 0x9ad1a0, 0x8fa3bf],
    });
    layer.add(emitter);
  }

  private buildMenu(): void {
    const { width, height } = this.scale;
    const layer = this.add.container(0, 0);
    this.menuLayer = layer;

    layer.add(this.add.rectangle(width / 2, height / 2, width, height, THEME.bg, 1));
    const title = this.add
      .text(width / 2, 84, this.i18n.t('menu.title'), { ...FONT.title, fontSize: '44px' })
      .setOrigin(0.5);
    layer.add(title);

    const startY = 170;
    const gap = 62;
    MENU_ENTRIES.forEach((entry, index) => {
      const button = new MenuButton(this, width / 2, startY + index * gap, this.i18n.t(entry.labelKey), {
        width: 340,
        height: 50,
        audio: this.audio ?? undefined,
        onPress: () => this.activate(entry),
      });
      layer.add(button);
    });
  }

  private activate(entry: MenuEntry): void {
    if (entry.labelKey === 'menu.tutorial') {
      this.scene.start(SceneKey.Play, { mode: 'classic', map: 'nebelmoor', tutorial: true });
      return;
    }
    const target = entry.target;
    if (typeof target === 'string') this.scene.start(target);
  }
}