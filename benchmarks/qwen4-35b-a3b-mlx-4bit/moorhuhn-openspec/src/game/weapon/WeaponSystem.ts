import Phaser from 'phaser';
import { particleCount } from '../../core/accessibility/particles';
import type { SettingsStore } from '../../core/save/settings-store';
import type { Localization } from '../../core/i18n/localization';
import type { WeaponController, WeaponState } from '../../core/weapon/weapon-controller';
import { PlayEvents } from '../scenes/SceneKey';

/** SFX events other systems (audio manager) subscribe to. */
export const WeaponSfx = {
  Shot: 'sfx:shot',
  Empty: 'sfx:empty',
  Reload: 'sfx:reload',
  ReloadDone: 'sfx:reload-done',
} as const;

export interface WeaponSystemOptions {
  scene: Phaser.Scene;
  controller: WeaponController;
  settings: SettingsStore;
  i18n: Localization;
  getAimPoint: () => { x: number; y: number };
}

const PIP_WIDTH = 10;
const PIP_HEIGHT = 24;
const PIP_GAP = 6;

/**
 * Bridges the pure WeaponController to Phaser: input events, shot feedback
 * (flash, recoil, shake, smoke) and the ammo HUD.
 */
export class WeaponSystem {
  /** Vertical recoil offset applied by the owning scene to the crosshair. */
  recoilOffsetY = 0;

  private readonly scene: Phaser.Scene;
  private readonly controller: WeaponController;
  private readonly settings: SettingsStore;
  private readonly i18n: Localization;
  private readonly getAimPoint: () => { x: number; y: number };
  private readonly pips: Phaser.GameObjects.Rectangle[] = [];
  private readonly stateText: Phaser.GameObjects.Text;
  private readonly smoke: Phaser.GameObjects.Particles.ParticleEmitter;
  private readonly unsubscribeController: () => void;
  private readonly onShoot: () => void;
  private readonly onReload: () => void;
  private previousState: WeaponState;

  constructor(options: WeaponSystemOptions) {
    this.scene = options.scene;
    this.controller = options.controller;
    this.settings = options.settings;
    this.i18n = options.i18n;
    this.getAimPoint = options.getAimPoint;
    this.previousState = options.controller.state;

    const { width, height } = this.scene.scale;
    const hudX = width - 24 - (options.controller.magazineSize * (PIP_WIDTH + PIP_GAP) - PIP_GAP);
    const hudY = height - 40;

    for (let i = 0; i < options.controller.magazineSize; i++) {
      this.pips.push(
        this.scene.add
          .rectangle(hudX + i * (PIP_WIDTH + PIP_GAP) + PIP_WIDTH / 2, hudY, PIP_WIDTH, PIP_HEIGHT, 0xf5e9c8)
          .setDepth(150),
      );
    }
    this.stateText = this.scene.add
      .text(hudX + options.controller.magazineSize * (PIP_WIDTH + PIP_GAP), hudY, '', {
        fontFamily: 'monospace',
        fontSize: '14px',
        color: '#8fa3bf',
      })
      .setOrigin(1, 0.5)
      .setDepth(150);

    this.smoke = this.scene.add.particles(0, 0, 'smoke', {
      speed: { min: 20, max: 70 },
      angle: { min: 240, max: 300 },
      lifespan: 500,
      scale: { start: 0.5, end: 1.4 },
      alpha: { start: 0.5, end: 0 },
      emitting: false,
    });
    this.smoke.setDepth(80);

    this.onShoot = () => this.handleShot();
    this.onReload = () => {
      this.controller.startReload();
    };
    this.scene.events.on(PlayEvents.Shoot, this.onShoot);
    this.scene.events.on(PlayEvents.Reload, this.onReload);

    this.unsubscribeController = this.controller.onStateChange((state) => this.handleStateChange(state));
    this.renderHud(this.controller.state, this.controller.shotsRemaining);
  }

  dispose(): void {
    this.scene.events.off(PlayEvents.Shoot, this.onShoot);
    this.scene.events.off(PlayEvents.Reload, this.onReload);
    this.unsubscribeController();
    this.smoke.destroy();
    for (const pip of this.pips) pip.destroy();
    this.stateText.destroy();
  }

  private handleShot(): void {
    const result = this.controller.fire();
    if (result === 'fired') {
      this.spawnShotFeedback();
      this.scene.events.emit(WeaponSfx.Shot);
    } else if (result === 'empty') {
      this.scene.events.emit(WeaponSfx.Empty);
    }
  }

  private handleStateChange(state: WeaponState): void {
    if (state === 'reloading' && this.previousState !== 'reloading') {
      this.scene.events.emit(WeaponSfx.Reload);
    }
    if (state === 'ready' && this.previousState === 'reloading') {
      this.scene.events.emit(WeaponSfx.ReloadDone);
    }
    this.previousState = state;
    this.renderHud(state, this.controller.shotsRemaining);
  }

  private spawnShotFeedback(): void {
    const settings = this.settings.settings;
    const motionScale = settings.reducedMotion ? 0.25 : 1;
    const aim = this.getAimPoint();

    // Muzzle flash
    const flash = this.scene.add.image(aim.x, aim.y - 10, 'muzzle-flash').setDepth(90);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scale: 0.5,
      duration: 70,
      onComplete: () => flash.destroy(),
    });

    // Recoil kick on the crosshair (decays back to zero)
    const kick = { value: 0 };
    this.scene.tweens.add({
      targets: kick,
      value: 10 * motionScale,
      duration: 50,
      yoyo: true,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        this.recoilOffsetY = kick.value;
      },
      onComplete: () => {
        this.recoilOffsetY = 0;
      },
    });

    // Camera shake scaled by user setting
    const shakeIntensity = 0.006 * settings.screenShake * motionScale;
    if (shakeIntensity > 0) {
      this.scene.cameras.main.shake(90, shakeIntensity);
    }

    // Smoke particles
    this.smoke.explode(
      particleCount(settings.reducedMotion ? 4 : 9, settings.particleDensity),
      aim.x,
      aim.y,
    );
  }

  private renderHud(state: WeaponState, shots: number): void {
    const colorByState: Record<WeaponState, number> = {
      ready: 0xf5e9c8,
      empty: 0xe4572e,
      reloading: 0x8fa3bf,
    };
    this.pips.forEach((pip, index) => {
      pip.setFillStyle(index < shots ? colorByState[state] : 0x2a3444);
    });
    this.stateText.setText(this.i18n.t(`weapon.state.${state}`));
    this.stateText.setColor(state === 'empty' ? '#e4572e' : '#8fa3bf');

    if (state === 'reloading') {
      this.scene.tweens.add({
        targets: this.stateText,
        alpha: 0.35,
        duration: 220,
        yoyo: true,
        repeat: -1,
      });
    } else {
      this.scene.tweens.killTweensOf(this.stateText);
      this.stateText.setAlpha(1);
    }
  }
}