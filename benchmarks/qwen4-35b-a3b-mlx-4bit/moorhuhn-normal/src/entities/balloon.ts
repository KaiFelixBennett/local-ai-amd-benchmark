import type Phaser from 'phaser';

export type BalloonState = 'rising' | 'popped' | 'gone';

/** Flat points for popping a balloon (not in balance config — pure bonus). */
export const BALLOON_POINTS = 150;

/**
 * A festival balloon that rises from the ground during the balloon event.
 * Shoot it for a flat point bonus and a confetti burst.
 */
export class Balloon {
  readonly sprite: Phaser.GameObjects.Image;
  state: BalloonState = 'rising';
  private riseSpeed: number;
  private wobbleAmp: number;
  private wobbleFreq: number;
  private wobblePhase: number;
  private baseX: number;
  private ageMs = 0;

  constructor(scene: Phaser.Scene, x: number, y: number, tint: number) {
    this.sprite = scene.add.image(x, y, 'balloon');
    this.sprite.setTint(tint);
    this.sprite.setDepth(46);
    this.baseX = x;
    this.riseSpeed = 55 + Math.random() * 45;
    this.wobbleAmp = 14 + Math.random() * 18;
    this.wobbleFreq = 1.2 + Math.random() * 1.4;
    this.wobblePhase = Math.random() * Math.PI * 2;
  }

  get x(): number {
    return this.sprite.x;
  }

  get y(): number {
    return this.sprite.y;
  }

  update(dtMs: number): boolean {
    if (this.state === 'popped' || this.state === 'gone') return false;
    this.ageMs += dtMs;
    const dt = dtMs / 1000;
    this.sprite.y -= this.riseSpeed * dt;
    this.sprite.x =
      this.baseX + Math.sin(this.ageMs / 1000 * this.wobbleFreq * Math.PI * 2 + this.wobblePhase) * this.wobbleAmp;
    this.sprite.rotation = Math.sin(this.ageMs / 1000 * this.wobbleFreq * 2) * 0.12;
    if (this.sprite.y < -80) {
      this.state = 'gone';
      return false;
    }
    return true;
  }

  pop(): void {
    if (this.state !== 'rising') return;
    this.state = 'popped';
  }

  despawn(): void {
    this.state = 'gone';
    this.sprite.destroy();
  }
}