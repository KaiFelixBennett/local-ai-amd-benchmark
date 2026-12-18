import Phaser from 'phaser';
import type { SettingsStore } from '../../core/save/settings-store';
import type { Localization } from '../../core/i18n/localization';
import {
  MINI_BOSS_DEFINITIONS,
  type MiniBossId,
} from '../../core/miniboss/miniboss-definitions';
import type { MiniBossReward } from '../../core/miniboss/miniboss-state';
import {
  ANNOUNCE_LEAD_MS,
  MiniBossDirector,
  type MiniBossTransition,
} from '../../core/miniboss/miniboss-director';
import { MiniBossEvents } from '../scenes/SceneKey';
import { MiniBossEntity } from './MiniBossEntity';

export interface MiniBossSystemOptions {
  scene: Phaser.Scene;
  settings: SettingsStore;
  i18n: Localization;
  seed: number;
  effects: {
    onDefeated: (reward: MiniBossReward, x: number, y: number) => void;
    onEscaped: (id: MiniBossId) => void;
    /** Seam for the mini-boss soundscape (audio slice). */
    onPhaseChanged: (id: MiniBossId, phaseIndex: number) => void;
  };
}

/**
 * Owns the rare mini-boss encounter: schedules it via the pure director,
 * announces it with a HUD banner, spawns the entity and forwards rewards.
 */
export class MiniBossSystem {
  private readonly scene: Phaser.Scene;
  private readonly settings: SettingsStore;
  private readonly i18n: Localization;
  private readonly director: MiniBossDirector;
  private readonly effects: MiniBossSystemOptions['effects'];

  private readonly banner: Phaser.GameObjects.Text;
  private bannerTween: Phaser.Tweens.Tween | null = null;
  private bannerHideTimer: Phaser.Time.TimerEvent | null = null;

  private entity: MiniBossEntity | null = null;
  private activeId: MiniBossId | null = null;
  private disposed = false;

  constructor(options: MiniBossSystemOptions) {
    this.scene = options.scene;
    this.settings = options.settings;
    this.i18n = options.i18n;
    this.director = new MiniBossDirector(options.seed);
    this.effects = options.effects;

    this.banner = this.scene.add
      .text(0, 0, '', {
        fontFamily: 'monospace',
        fontSize: '30px',
        color: '#ffd766',
        stroke: '#1d232b',
        strokeThickness: 5,
      })
      .setOrigin(0.5)
      .setDepth(170)
      .setAlpha(0);
    this.centerBanner();
  }

  /** The live boss entity, if a fight is running. */
  get boss(): MiniBossEntity | null {
    return this.entity;
  }

  /** Id of the announced/active boss, if any. */
  get activeBossId(): MiniBossId | null {
    return this.activeId;
  }

  get bannerText(): string {
    return this.banner.text;
  }

  /** Dev/test helper: force the encounter to a specific boss. */
  forceBoss(id: MiniBossId): void {
    this.director.forceNext(id);
  }

  update(elapsedMs: number, dtMs: number): void {
    if (this.disposed) return;
    for (const transition of this.director.update(elapsedMs)) {
      this.applyTransition(transition);
    }
    this.entity?.update(dtMs);
  }

  dispose(): void {
    this.disposed = true;
    this.bannerTween?.stop();
    this.bannerHideTimer?.remove(false);
    this.entity?.destroy();
    this.entity = null;
    this.banner.destroy();
  }

  private applyTransition(transition: MiniBossTransition): void {
    const definition = MINI_BOSS_DEFINITIONS[transition.id];
    if (transition.type === 'announced') {
      this.showBanner(
        `${this.i18n.t('miniboss.banner.prefix')} ${this.i18n.t(definition.labelKey)}`,
        ANNOUNCE_LEAD_MS,
      );
      this.scene.events.emit(MiniBossEvents.Announced, { id: transition.id });
      return;
    }
    if (transition.type === 'started') {
      this.hideBanner();
      this.activeId = transition.id;
      this.spawnEntity(definition);
      this.scene.events.emit(MiniBossEvents.Started, { id: transition.id });
      return;
    }
    // ended: timeout escape (defeat ends the fight via notifyDefeated).
    this.activeId = null;
    this.entity?.startEscape();
    this.effects.onEscaped(transition.id);
  }

  private spawnEntity(definition: (typeof MINI_BOSS_DEFINITIONS)[MiniBossId]): void {
    this.entity = new MiniBossEntity({
      scene: this.scene,
      definition,
      visualSeed: 0xb055 + definition.maxHits,
      onDefeated: (entity, reward) => {
        this.director.notifyDefeated();
        this.effects.onDefeated(reward, entity.container.x, entity.container.y);
        this.entity = null;
      },
      onEscaped: () => {
        this.entity = null;
      },
      onPhaseChanged: (id, phaseIndex) => {
        this.effects.onPhaseChanged(id, phaseIndex);
      },
    });
  }

  private centerBanner(): void {
    const { width } = this.scene.scale;
    this.banner.setPosition(width / 2, 96);
  }

  private showBanner(text: string, leadMs: number): void {
    this.bannerTween?.stop();
    this.bannerHideTimer?.remove(false);
    this.banner.setText(text).setAlpha(0);
    const motionScale = this.settings.settings.reducedMotion ? 0.4 : 1;
    this.bannerTween = this.scene.tweens.add({
      targets: this.banner,
      alpha: 1,
      y: 96 - 8 * motionScale,
      duration: 250,
      ease: 'Back.Out',
    });
    this.bannerHideTimer = this.scene.time.delayedCall(Math.max(leadMs - 350, 200), () => {
      this.hideBanner();
    });
  }

  private hideBanner(): void {
    this.bannerTween?.stop();
    this.bannerHideTimer?.remove(false);
    this.bannerTween = this.scene.tweens.add({
      targets: this.banner,
      alpha: 0,
      duration: 300,
    });
  }
}