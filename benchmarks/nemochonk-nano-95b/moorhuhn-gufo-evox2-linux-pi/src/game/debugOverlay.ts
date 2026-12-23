import type Phaser from 'phaser';
import { MODES, TARGETS } from '../core/config';
import type { ModeId } from '../core/types';
import type { Target } from './target';

export interface DebugSnapshot {
  fps: number;
  state: string;
  mode: ModeId;
  remaining: number;
  targets: Target[];
  particles: number;
  pooled: number;
  difficulty: number;
  seed: number;
  event: string;
  ammo: number | null;
  combo: number;
}

/** Opt-in development overlay; it is never created in production builds. */
export class DebugOverlay {
  private text: Phaser.GameObjects.Text | null = null;
  private graphics: Phaser.GameObjects.Graphics | null = null;
  private visible = false;

  constructor(scene: Phaser.Scene) {
    this.text = scene.add
      .text(12, 12, '', {
        fontFamily: 'monospace',
        fontSize: '13px',
        color: '#9fffd8',
        backgroundColor: '#102027aa',
        padding: { x: 8, y: 6 },
      })
      .setDepth(200)
      .setVisible(false);
    this.graphics = scene.add.graphics().setDepth(150);
  }

  setVisible(visible: boolean): void {
    this.visible = visible;
    this.text?.setVisible(this.visible);
    if (!this.visible) this.graphics?.clear();
  }

  toggle(): void {
    this.setVisible(!this.visible);
  }

  update(snapshot: DebugSnapshot): void {
    if (!this.visible || !this.text || !this.graphics) return;
    const phase =
      MODES[snapshot.mode].duration === Infinity
        ? 'endless'
        : `${Math.round((1 - snapshot.remaining / MODES[snapshot.mode].duration) * 100)}%`;
    this.text.setText(
      [
        `FPS ${Math.round(snapshot.fps)}  STATE ${snapshot.state}`,
        `targets ${snapshot.targets.length}  particles ${snapshot.particles}  pooled ${snapshot.pooled}`,
        `phase ${phase}  difficulty ${snapshot.difficulty.toFixed(2)}`,
        `seed ${snapshot.seed}  event ${snapshot.event || '-'}`,
        `ammo ${snapshot.ammo ?? '-'}  combo ${snapshot.combo}`,
      ].join('\n'),
    );
    this.graphics.clear();
    for (const target of snapshot.targets) {
      this.graphics.lineStyle(1, 0x9fffd8, 0.65);
      this.graphics.strokeCircle(
        target.x,
        target.y,
        TARGETS[target.kind].hitRadius * target.scaleX,
      );
    }
  }

  destroy(): void {
    this.text?.destroy();
    this.graphics?.destroy();
    this.text = null;
    this.graphics = null;
  }
}
