import Phaser from 'phaser';
import { WORLD } from '../config/balance';
import { buildWorld, driftWorld, type WorldLayers } from '../game/world';

const FLAP_SEQ = [0, 1, 2, 1] as const;

/**
 * Menu backdrop: the Nebelmoor world drifting slowly under a light fog,
 * with occasional decorative bird flocks crossing the sky. Purely
 * atmospheric — no gameplay logic lives here.
 */
export class BackdropScene extends Phaser.Scene {
  private world: WorldLayers | null = null;
  private flockTimerMs = 2500;

  constructor() {
    super('backdrop');
  }

  create(): void {
    this.world = buildWorld(this, 'nebelmoor');
    this.world.fogOverlay.setAlpha(0.32);
    this.world.tintOverlay.setAlpha(0);
    this.cameras.main.fadeIn(500, 10, 12, 16);

    this.events.once('shutdown', () => {
      // Destroy everything so a later restart starts clean (no leaks).
      for (const obj of this.children.list.slice()) obj.destroy();
      this.world = null;
    });
  }

  update(_time: number, delta: number): void {
    if (!this.world) return;
    const dt = Math.min(delta, 50);
    driftWorld(this.world, dt);

    this.flockTimerMs -= dt;
    if (this.flockTimerMs <= 0) {
      this.spawnFlock();
      this.flockTimerMs = 6000 + Math.random() * 9000;
    }
  }

  /** A small decorative flock gliding across the sky. */
  private spawnFlock(): void {
    const count = 3 + Math.floor(Math.random() * 4);
    const fromLeft = Math.random() < 0.5;
    const baseY = 110 + Math.random() * 230;

    for (let i = 0; i < count; i++) {
      const side = Math.ceil(i / 2);
      const x = fromLeft ? -60 - side * 44 : WORLD.width + 60 + side * 44;
      const y = baseY + (i % 2) * 26 + side * 14;
      const bird = this.add.image(x, y, 'bird_moorflatterer_0');
      bird.setDepth(6);
      bird.setFlipX(!fromLeft);
      bird.setScale(0.42 + Math.random() * 0.14);

      const duration = 9500 + side * 600;
      this.tweens.add({
        targets: bird,
        x: fromLeft ? WORLD.width + 90 : -90,
        y: y - 20 - Math.random() * 30,
        duration,
        ease: 'Sine.inOut',
        onComplete: () => bird.destroy(),
      });

      // Wing-flap frames for the duration of the glide.
      let frame = 0;
      this.time.addEvent({
        delay: 105 + Math.random() * 30,
        repeat: Math.ceil(duration / 120),
        callback: () => {
          frame = (frame + 1) % 4;
          if (bird.active) bird.setTexture(`bird_moorflatterer_${FLAP_SEQ[frame] ?? 0}`);
        },
      });
    }
  }
}