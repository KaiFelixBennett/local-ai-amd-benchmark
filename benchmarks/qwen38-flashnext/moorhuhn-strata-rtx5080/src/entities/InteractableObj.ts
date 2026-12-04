import Phaser from 'phaser';
import type { InteractableDef } from '../config/maps';

/** Ein anklickbares ENV-Objekt des Maps mit Idle-Animation. */
export class InteractableObj {
  readonly sprite: Phaser.GameObjects.Sprite;
  blades: Phaser.GameObjects.Image | null = null;
  def: InteractableDef;
  used = false;
  visibleNow = true;
  private clock = 0;
  private swing = 0;

  constructor(scene: Phaser.Scene, def: InteractableDef, worldW: number, worldH: number) {
    this.def = def;
    this.sprite = scene.add.sprite(def.x * worldW, def.y * worldH, `prop_${def.kind}_${def.id}`);
    const oy = this.originYFor(def.kind);
    this.sprite.setOrigin(0.5, oy);
    this.sprite.setDepth(2.5);

    if (def.kind === 'windmill') {
      this.blades = scene.add.image(this.sprite.x, this.sprite.y - this.sprite.height * 0.62, 'prop_windmill_blades');
      this.blades.setDepth(2.6);
      this.blades.setAlpha(0.95);
    }
    if (def.hidden) {
      this.sprite.setAlpha(0.0);
      this.visibleNow = false;
    }
  }

  private originYFor(kind: string): number {
    const ground = [
      'windmill', 'wagon', 'haybale', 'gravestone', 'boat', 'barrel', 'campfire',
      'reeds', 'glowplant', 'gnarledtree', 'hootch', 'cans',
    ];
    return ground.includes(kind) ? 1 : 0.5;
  }

  hit(worldW: number, worldH: number): void {
    void worldW;
    void worldH;
    this.swing = 1;
  }

  reveal(): void {
    if (!this.def.hidden || this.visibleNow) return;
    this.visibleNow = true;
  }

  update(dtMs: number): void {
    this.clock += dtMs;
    const k = this.def.kind;

    if (this.blades) {
      this.blades.rotation += dtMs * 0.0009 * (1 + this.swing * 3);
    }
    if (k === 'reeds' || k === 'glowplant' || k === 'gnarledtree' || k === 'hootch') {
      this.sprite.angle = Math.sin(this.clock / 900) * 2.5 + this.swing * Math.sin(this.clock / 60) * 8;
    }
    if (k === 'lamp' || k === 'campfire' || k === 'wisp' || k === 'fireflies') {
      const base = this.def.hidden ? 0 : 1;
      const pulse = 0.85 + 0.15 * Math.sin(this.clock / (k === 'wisp' ? 500 : 700));
      this.sprite.setAlpha(this.visibleNow ? base * pulse : 0);
    }
    if (k === 'bell') {
      this.sprite.angle = Math.sin(this.clock / 400) * this.swing * 14;
    }
    if (k === 'weathervane') {
      this.sprite.rotation = Math.sin(this.clock / 1200) * 0.3 + this.swing * 2;
    }

    if (this.swing > 0) {
      this.swing = Math.max(0, this.swing - dtMs / 900);
      if (this.swing < 0.02) this.swing = 0;
      const s = 1 + 0.06 * Math.sin(this.swing * Math.PI * 4) * this.swing;
      this.sprite.setScale(s);
    }
  }

  hitTest(x: number, y: number): boolean {
    if (this.used && this.def.oneShot) return false;
    if (this.def.hidden && !this.visibleNow) return false;
    const b = this.sprite.getBounds();
    // großzügigere Klickfläche
    const pad = 10;
    return x >= b.x - pad && x <= b.right + pad && y >= b.y - pad && y <= b.bottom + pad;
  }

  markUsed(): void {
    this.used = true;
  }

  destroy(): void {
    this.blades?.destroy();
    this.sprite.destroy();
  }
}
