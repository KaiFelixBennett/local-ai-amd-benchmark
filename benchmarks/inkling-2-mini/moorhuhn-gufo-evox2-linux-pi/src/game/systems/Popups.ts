/**
 * Floating score popups — pooled Phaser.GameObjects.Text objects.
 */
import * as Phaser from 'phaser';

interface Popup {
  text: Phaser.GameObjects.Text;
  sub: Phaser.GameObjects.Text;
  active: boolean;
  age: number;
  lifespan: number;
  vy: number;
  lastSize: number;
}

export class ScorePopups {
  readonly scene: Phaser.Scene;
  private pool: Popup[] = [];

  constructor(scene: Phaser.Scene, poolSize = 22) {
    this.scene = scene;
    for (let i = 0; i < poolSize; i++) {
      const text = scene.add.text(0, 0, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '22px',
        fontStyle: 'bold',
        color: '#f6c453',
        stroke: '#000000',
        strokeThickness: 4,
        align: 'center',
      }).setOrigin(0.5, 1).setVisible(false).setDepth(70).setResolution(2);
      const sub = scene.add.text(0, 0, '', {
        fontFamily: 'Georgia, serif',
        fontSize: '12px',
        fontStyle: 'bold',
        color: '#f3ead8',
        stroke: '#000000',
        strokeThickness: 3,
        align: 'center',
        resolution: 2,
      }).setOrigin(0.5, 1).setVisible(false).setDepth(70);
      this.pool.push({ text, sub, active: false, age: 0, lifespan: 900, vy: 46, lastSize: 22 });
    }
  }

  show(x: number, y: number, main: string, opts: { sub?: string; color?: string; size?: number; lifespan?: number } = {}): void {
    const p = this.pool.find((q) => !q.active);
    if (!p) return;
    p.active = true;
    p.age = 0;
    p.lifespan = opts.lifespan ?? 900;
    const size = opts.size ?? 22;
    p.lastSize = size;
    p.text.setText(main).setFontSize(size).setColor(opts.color ?? '#f6c453').setPosition(x, y).setVisible(true).setAlpha(1).setScale(0.6);
    if (opts.sub) {
      p.sub.setText(opts.sub).setPosition(x, y + size + 4).setVisible(true).setAlpha(1).setScale(0.7);
    } else {
      p.sub.setVisible(false);
    }
  }

  update(dtMs: number): void {
    const dt = dtMs / 1000;
    for (const p of this.pool) {
      if (!p.active) continue;
      p.age += dtMs;
      const t = p.age / p.lifespan;
      if (t >= 1) {
        p.active = false;
        p.text.setVisible(false);
        p.sub.setVisible(false);
        continue;
      }
      const y = p.text.y - p.vy * dt;
      p.text.setPosition(p.text.x, y);
      p.sub.setPosition(p.sub.x, y + (p.lastSize + 4));
      const scale = t < 0.18 ? 0.6 + (t / 0.18) * 0.5 : 1.1 - (t - 0.18) * 0.18;
      p.text.setScale(Math.max(0.6, scale));
      p.sub.setScale(Math.max(0.6, scale * 0.8));
      const fade = t > 0.55 ? Math.max(0, 1 - (t - 0.55) / 0.45) : 1;
      p.text.setAlpha(fade);
      p.sub.setAlpha(fade);
    }
  }

  reset(): void {
    for (const p of this.pool) {
      p.active = false; p.text.setVisible(false); p.sub.setVisible(false);
    }
  }

  destroy(): void {
    for (const p of this.pool) { p.text.destroy(); p.sub.destroy(); }
    this.pool = [];
  }
}
