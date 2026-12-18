import Phaser from 'phaser';
import type { Localization } from '../../core/i18n/localization';
import type { SettingsStore } from '../../core/save/settings-store';
import { createRng } from '../../core/rng/seeded-rng';
import {
  eventDefinition,
  type EventEffect,
  type EventTypeId,
} from '../../core/events/event-definitions';
import { EventDirector, type EventTransition } from '../../core/events/event-director';
import type { MapId } from '../../core/maps/map-definitions';
import type { TargetTypeId } from '../../core/targets/definitions';
import { EventEvents } from '../scenes/SceneKey';

export interface EventSystemEffects {
  onWind: (windX: number) => void;
  onEventSpeedScale: (scale: number) => void;
  onSpawn: (targetId: TargetTypeId, count: number) => void;
  onTimeSlow: (factor: number, durationMs: number) => void;
}

export interface EventSystemOptions {
  scene: Phaser.Scene;
  settings: SettingsStore;
  i18n: Localization;
  seed: number;
  effects: EventSystemEffects;
  /** Restricts scheduled events to this map's pool. */
  map?: MapId;
}

/**
 * Drives the announced dynamic events: HUD banner, fog overlay, storm
 * flashes and effect dispatch into the spawner/scoring systems.
 */
export class EventSystem {
  private readonly scene: Phaser.Scene;
  private readonly settings: SettingsStore;
  private readonly i18n: Localization;
  private readonly effects: EventSystemEffects;
  private readonly director: EventDirector;
  private readonly windRng = createRng(0xbeef1234);

  private readonly banner: Phaser.GameObjects.Text;
  private readonly fog: Phaser.GameObjects.Rectangle;
  private readonly flash: Phaser.GameObjects.Rectangle;
  private bannerTween: Phaser.Tweens.Tween | null = null;
  private bannerHideTimer: Phaser.Time.TimerEvent | null = null;
  private fogTween: Phaser.Tweens.Tween | null = null;
  private activeId: EventTypeId | null = null;

  constructor(options: EventSystemOptions) {
    this.scene = options.scene;
    this.settings = options.settings;
    this.i18n = options.i18n;
    this.effects = options.effects;
    this.director = new EventDirector(options.seed, options.map);

    const { width, height } = this.scene.scale;
    this.banner = this.scene.add
      .text(width / 2, 96, '', {
        fontFamily: 'monospace',
        fontSize: '26px',
        color: '#ffd766',
        stroke: '#1d2733',
        strokeThickness: 6,
      })
      .setOrigin(0.5)
      .setDepth(170)
      .setAlpha(0);
    this.fog = this.scene.add
      .rectangle(0, 0, width, height, 0xb8c7d6)
      .setOrigin(0)
      .setDepth(90)
      .setAlpha(0)
      .setVisible(false);
    this.flash = this.scene.add
      .rectangle(0, 0, width, height, 0xffffff)
      .setOrigin(0)
      .setDepth(180)
      .setAlpha(0);
  }

  /** Dev/verification helper: force the next scheduled event. */
  forceEvent(id: EventTypeId): void {
    this.director.forceNext(id);
  }

  get activeEvent(): EventTypeId | null {
    return this.activeId;
  }

  get bannerText(): string {
    return this.banner.text;
  }

  get fogAlpha(): number {
    return this.fog.alpha;
  }

  /** Advances the director with the round clock; applies transitions once. */
  update(elapsedMs: number): void {
    for (const transition of this.director.update(elapsedMs)) this.apply(transition);
  }

  private apply(transition: EventTransition): void {
    const definition = eventDefinition(transition.id);
    if (transition.type === 'announced') {
      this.showBanner(
        `${this.i18n.t('event.banner.prefix')} ${this.i18n.t(definition.labelKey)}`,
        definition.announceLeadMs,
      );
      this.scene.events.emit(EventEvents.Announced, { id: transition.id });
      return;
    }
    if (transition.type === 'started') {
      this.hideBanner();
      this.activeId = transition.id;
      for (const effect of definition.effects) this.startEffect(effect);
      this.scene.events.emit(EventEvents.Started, { id: transition.id });
      return;
    }
    this.activeId = null;
    for (const effect of definition.effects) this.endEffect(effect);
    this.scene.events.emit(EventEvents.Ended, { id: transition.id });
  }

  private startEffect(effect: EventEffect): void {
    switch (effect.kind) {
      case 'fog':
        this.fogTween?.stop();
        this.fog.setVisible(true);
        this.fogTween = this.scene.tweens.add({
          targets: this.fog,
          alpha: effect.maxAlpha,
          duration: 700,
        });
        break;
      case 'wind':
        this.effects.onWind((this.windRng.chance(0.5) ? 1 : -1) * effect.maxSpeed);
        break;
      case 'storm':
        this.effects.onEventSpeedScale(effect.speedScale);
        this.flashTwice();
        break;
      case 'spawn':
        this.effects.onSpawn(effect.targetId, effect.count);
        break;
      case 'timeSlow':
        this.effects.onTimeSlow(effect.factor, effect.durationMs);
        break;
    }
  }

  private endEffect(effect: EventEffect): void {
    switch (effect.kind) {
      case 'fog':
        this.fogTween?.stop();
        this.fogTween = this.scene.tweens.add({
          targets: this.fog,
          alpha: 0,
          duration: 800,
          onComplete: () => this.fog.setVisible(false),
        });
        break;
      case 'wind':
        this.effects.onWind(0);
        break;
      case 'storm':
        this.effects.onEventSpeedScale(1);
        break;
      case 'spawn':
      case 'timeSlow':
        // One-shot or self-expiring effects need no teardown.
        break;
    }
  }

  private flashTwice(): void {
    if (this.settings.settings.reducedFlashes) return;
    this.scene.tweens.add({
      targets: this.flash,
      alpha: 0.45,
      duration: 90,
      yoyo: true,
      repeat: 3,
      onComplete: () => this.flash.setAlpha(0),
    });
  }

  private showBanner(text: string, leadMs: number): void {
    this.bannerTween?.stop();
    if (this.bannerHideTimer) this.bannerHideTimer.remove(false);
    this.banner.setText(text).setAlpha(0).setScale(0.9);
    this.bannerTween = this.scene.tweens.add({
      targets: this.banner,
      alpha: 1,
      scale: 1,
      duration: 250,
      ease: 'Back.Out',
    });
    this.bannerHideTimer = this.scene.time.delayedCall(Math.max(0, leadMs - 350), () => {
      this.scene.tweens.add({ targets: this.banner, alpha: 0, duration: 300 });
    });
  }

  private hideBanner(): void {
    this.bannerTween?.stop();
    if (this.bannerHideTimer) this.bannerHideTimer.remove(false);
    this.banner.setAlpha(0);
  }

  dispose(): void {
    this.bannerTween?.stop();
    this.fogTween?.stop();
    if (this.bannerHideTimer) this.bannerHideTimer.remove(false);
    this.effects.onWind(0);
    this.effects.onEventSpeedScale(1);
    this.banner.destroy();
    this.fog.destroy();
    this.flash.destroy();
  }
}