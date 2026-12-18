import type Phaser from 'phaser';
import { FX, WORLD } from '../config/balance';
import { Weapon } from '../systems/weapon';
import type { SfxName } from '../audio/audio';
import type { ParticleFX } from './particles';
import type { CameraFx } from './cameraFx';

const SHOT_SFX: SfxName[] = ['shot1', 'shot2', 'shot3'];

/** Tint per weapon skin (cosmetic only — no stat changes). */
const SKIN_TINTS: Record<string, number> = {
  standard: 0xffffff,
  moorland: 0xa8d8a0,
  moonlit: 0xa8c8ff,
  golden: 0xffd766,
};

const EMPTY_CLICK_THROTTLE_MS = 350;

/**
 * First-person weapon: owns the gun sprite, the pure `Weapon` state machine,
 * and all firing presentation (recoil, muzzle flash, smoke, shake, sounds).
 * The hunt scene calls `tryFire` / `requestReload` from input and `update`
 * every frame to advance reload timers.
 */
export class WeaponController {
  readonly gun: Phaser.GameObjects.Image;
  readonly weapon: Weapon;

  private scene: Phaser.Scene;
  private particles: ParticleFX;
  private camFx: CameraFx;
  private playSfx: (name: SfxName) => void;

  private muzzle: Phaser.GameObjects.Image;
  private barrelTip = { x: 0, y: 0 };
  private shotIndex = 0;
  private lastEmptyClickMs = -Infinity;
  private reloadStartedAtMs = 0;
  private reloadDurationMs = 1;
  private reloading = false;
  private recoilTweenActive = false;

  constructor(
    scene: Phaser.Scene,
    weapon: Weapon,
    particles: ParticleFX,
    camFx: CameraFx,
    playSfx: (name: SfxName) => void,
  ) {
    this.scene = scene;
    this.weapon = weapon;
    this.particles = particles;
    this.camFx = camFx;
    this.playSfx = playSfx;

    this.gun = scene.add.image(WORLD.width * 0.8, WORLD.height + 30, 'gun_idle');
    this.gun.setOrigin(0.5, 1);
    this.gun.setDepth(95);
    this.gun.setScale(1.15);

    this.muzzle = scene.add.image(0, 0, 'gun_muzzle');
    this.muzzle.setDepth(96);
    this.muzzle.setVisible(false);
    this.muzzle.setBlendMode('ADD');

    // Barrel tip ≈ top of the gun sprite, slightly left of centre.
    const h = this.gun.height;
    this.barrelTip = { x: this.gun.x - h * 0.06, y: this.gun.y - h * 0.92 };
    this.muzzle.setPosition(this.barrelTip.x, this.barrelTip.y);
  }

  applySkin(skinId: string): void {
    const tint = SKIN_TINTS[skinId] ?? SKIN_TINTS.standard ?? 0xffffff;
    this.gun.setTint(tint);
  }

  /**
   * Attempt to fire. Returns true when a shot was actually fired.
   * Handles empty-click feedback and auto-reload kickoff.
   */
  tryFire(nowMs: number): boolean {
    const res = this.weapon.fire(nowMs);
    if (!res.fired) {
      if (nowMs - this.lastEmptyClickMs > EMPTY_CLICK_THROTTLE_MS) {
        this.playSfx('empty_click');
        this.lastEmptyClickMs = nowMs;
      }
      return false;
    }

    // Rotating shot variants keep repeated fire from sounding machine-gunny.
    this.playSfx(SHOT_SFX[this.shotIndex % SHOT_SFX.length] ?? 'shot1');
    this.shotIndex += 1;

    this.playRecoil();
    this.playMuzzleFlash();
    this.particles.burst(this.barrelTip.x, this.barrelTip.y, 'smoke', { count: 4 });
    this.camFx.shake(FX.screenshakeShot);

    if (res.autoReloadStarted) this.beginReload(nowMs);
    return true;
  }

  /** Manual reload (RMB / R). Returns true when a reload actually started. */
  requestReload(nowMs: number): boolean {
    const res = this.weapon.reload(nowMs);
    if (res.started) {
      this.beginReload(nowMs);
      return true;
    }
    if (res.reason === 'no_ammo') {
      if (nowMs - this.lastEmptyClickMs > EMPTY_CLICK_THROTTLE_MS) {
        this.playSfx('empty_click');
        this.lastEmptyClickMs = nowMs;
      }
    }
    return false;
  }

  /** Advance reload/auto-reload timers. Call every frame. */
  update(nowMs: number): void {
    const res = this.weapon.update(nowMs);
    if (res.reloadCompleted) {
      this.reloading = false;
      this.playSfx('reload_end');
    }
    if (res.autoReloadStarted) this.beginReload(nowMs);
  }

  /** 0..1 reload progress for the HUD (0 when not reloading). */
  getReloadFrac(nowMs: number): number {
    if (!this.reloading) return 0;
    const frac = (nowMs - this.reloadStartedAtMs) / this.reloadDurationMs;
    return Math.min(1, Math.max(0, frac));
  }

  get isReloading(): boolean {
    return this.reloading;
  }

  private beginReload(nowMs: number): void {
    this.reloading = true;
    this.reloadStartedAtMs = nowMs;
    this.reloadDurationMs = this.weapon.getReloadMs();
    this.playSfx('reload_start');
  }

  private playRecoil(): void {
    if (this.recoilTweenActive) return;
    this.recoilTweenActive = true;
    this.gun.setTexture('gun_recoil');
    this.scene.tweens.add({
      targets: this.gun,
      y: this.gun.y + 22,
      angle: -3.5,
      duration: 55,
      ease: 'Quad.out',
      yoyo: true,
      onComplete: () => {
        this.gun.setTexture('gun_idle');
        this.gun.setAngle(0);
        this.recoilTweenActive = false;
      },
    });
  }

  private playMuzzleFlash(): void {
    this.muzzle.setVisible(true);
    this.muzzle.setScale(0.85 + Math.random() * 0.35);
    this.muzzle.setRotation(Math.random() * Math.PI * 2);
    this.muzzle.setAlpha(1);
    this.scene.time.delayedCall(70, () => {
      this.muzzle.setVisible(false);
    });
  }

  /** Reset presentation state between rounds. */
  reset(): void {
    this.reloading = false;
    this.shotIndex = 0;
    this.lastEmptyClickMs = -Infinity;
    this.gun.setTexture('gun_idle');
    this.gun.setAngle(0);
    this.gun.y = WORLD.height + 30;
    this.muzzle.setVisible(false);
  }
}