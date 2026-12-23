/**
 * Darstellung der Ziele: gepoolte Sprites mit Flügelanimation, Rüstungsoverlays,
 * Nebel-verhüllung, Betäubung, Hit-Flash und cartoonhafter Abschuss-Animation.
 */
import Phaser from 'phaser';
import type { SimTarget, RoundSim } from '../core/round';
import { birdTexture } from './textures';
import type { Settings } from '../core/types';
import type { Fx } from './fx';

type BirdView = {
  sprite: Phaser.GameObjects.Sprite;
  armor: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Image;
  id: number;
  kind: string;
  dying: boolean;
};

function normAngle(a: number): number {
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export class TargetRenderer {
  private scene: Phaser.Scene;
  private fx: Fx;
  private settings: Settings;
  private pool: BirdView[] = [];
  private active = new Map<number, BirdView>();
  private dying: BirdView[] = [];
  debugHitboxes = false;
  private debugGraphics: Phaser.GameObjects.Graphics;

  constructor(scene: Phaser.Scene, fx: Fx, settings: Settings) {
    this.scene = scene;
    this.fx = fx;
    this.settings = settings;
    this.debugGraphics = scene.add.graphics().setDepth(600).setVisible(false);
  }

  private acquire(): BirdView {
    const v = this.pool.pop();
    if (v) {
      v.sprite.setActive(true).setVisible(true).setAlpha(1).setAngle(0).clearTint().setScale(1);
      v.armor.setVisible(false).setActive(true).clearTint();
      v.glow.setVisible(false).setActive(true);
      v.dying = false;
      return v;
    }
    const glow = this.scene.add
      .image(0, 0, 'glow_gold')
      .setVisible(false)
      .setDepth(99)
      .setBlendMode(Phaser.BlendModes.ADD)
      .setScale(1.5);
    const sprite = this.scene.add.sprite(0, 0, 'bird_moorflatter').setVisible(false).setDepth(100);
    const armor = this.scene.add.image(0, 0, 'px').setVisible(false).setDepth(101);
    return { sprite, armor, glow, id: -1, kind: '', dying: false };
  }

  private release(v: BirdView): void {
    v.sprite.setActive(false).setVisible(false);
    v.armor.setVisible(false);
    v.glow.setVisible(false);
    this.pool.push(v);
  }

  /** Ziel wurde tödlich getroffen: Animation und Freigabe. */
  killView(id: number, def: SimTarget['def'] | null, x: number, y: number, perfect: boolean): void {
    const v = this.active.get(id);
    if (!v) return;
    this.active.delete(id);
    const s = v.sprite;
    if (def) {
      const c = def.colors;
      this.fx.burstFeathers(
        x,
        y,
        Phaser.Display.Color.HexStringToColor(c.body).color,
        Phaser.Display.Color.HexStringToColor(c.wing).color,
      );
    }
    if (v.kind === 'balloon') {
      this.scene.tweens.add({
        targets: s,
        scaleX: s.scaleX * 1.6,
        scaleY: s.scaleY * 1.6,
        alpha: 0,
        duration: 120,
        onComplete: () => {
          this.release(v);
        },
      });
      v.armor.setVisible(false);
      return;
    }
    v.dying = true;
    this.dying.push(v);
    const facing = s.flipX ? -1 : 1;
    s.setTint(0xffffff);
    this.scene.tweens.killTweensOf(s);
    this.scene.tweens.killTweensOf(v.armor);
    v.armor.setVisible(false);
    this.scene.tweens.add({
      targets: s,
      y: y + 320,
      x: x - facing * 90,
      angle: facing * 220,
      alpha: 0,
      scaleX: s.scaleX * 1.15,
      scaleY: s.scaleY * 1.15,
      duration: this.settings.reducedMotion ? 200 : 520,
      ease: 'Quad.easeIn',
      onComplete: () => {
        const i = this.dying.indexOf(v);
        if (i >= 0) this.dying.splice(i, 1);
        this.release(v);
      },
    });
    if (perfect) this.fx.starBurst(x, y);
  }

  /** Ziel entkommen (meist außerhalb des Bildschirms). */
  removeView(id: number): void {
    const v = this.active.get(id);
    if (!v) return;
    this.active.delete(id);
    this.release(v);
  }

  /** Synchronisiert alle Simulationsziele mit den Sprites. */
  sync(sim: RoundSim): void {
    const seen = new Set<number>();
    const g = this.debugGraphics;
    if (this.debugHitboxes) {
      g.setVisible(true).clear();
      g.lineStyle(2, 0xff3366, 0.9);
    }
    for (const tg of sim.targets) {
      if (!tg.alive) continue;
      seen.add(tg.id);
      let v = this.active.get(tg.id);
      if (!v) {
        v = this.acquire();
        v.id = tg.id;
        v.kind = tg.kind;
        this.active.set(tg.id, v);
        const key = birdTexture(tg.kind, tg.tag === 'bonus' ? 1 : tg.tag === 'blue' ? 2 : 0);
        v.sprite.setTexture(key);
        v.sprite.setFrame(0);
        v.armor.setTexture('px').setVisible(false);
        if (tg.def.traits.includes('boss')) {
          v.sprite.setScale(0.3);
          this.scene.tweens.add({
            targets: v.sprite,
            scale: 1,
            duration: 400,
            ease: 'Back.easeOut',
          });
        }
      }
      const s = v.sprite;
      const scale = (tg.kind === 'balloon' ? 0.8 : 1.15) * tg.scale;
      if (!this.scene.tweens.isTweening(s) || tg.def.traits.includes('boss')) {
        if (!(tg.def.traits.includes('boss') && s.scaleX < scale * 0.95)) s.setScale(scale);
      }
      s.setPosition(tg.x, tg.y);
      s.setDepth(100 + Math.round(tg.depth * 60));
      v.armor.setDepth(s.depth + 1);
      v.glow.setDepth(s.depth - 1);

      // Blickrichtung und Neigung
      const facingLeft = Math.cos(tg.angle) < 0;
      s.setFlipX(facingLeft);
      v.armor.setFlipX(facingLeft);
      const base = facingLeft ? tg.angle - Math.PI : tg.angle;
      const tilt = Phaser.Math.Clamp(normAngle(base), -0.55, 0.55) + tg.roll * 0.35;
      s.setRotation(tilt);
      v.armor.setRotation(tilt);

      // Flügelanimation
      let hz = tg.def.wingHz;
      if (tg.stunMs > 0) hz = 0.4;
      else if (tg.fleeing) hz *= 1.7;
      const frame = hz > 0 ? Math.floor((tg.ageMs / 1000) * hz * 4) % 4 : 1;
      if (s.frame.name !== String(frame)) s.setFrame(frame);

      // Rüstung
      if (tg.armorStage > 0) {
        const key = `armor_${tg.kind}_${tg.armorStage}`;
        v.armor.setTexture(key).setVisible(true).setPosition(tg.x, tg.y).setScale(scale);
      } else {
        v.armor.setVisible(false);
      }

      // Nebel-verhüllung / Illusion / Betäubung / Hit-Flash
      let alpha = 1;
      if (tg.def.traits.includes('fogVeiled') && !tg.def.traits.includes('boss'))
        alpha = 0.25 + 0.75 * tg.veil;
      if (tg.isIllusion) alpha *= 0.78 + 0.12 * Math.sin(tg.ageMs * 0.03);
      s.setAlpha(alpha);
      v.armor.setAlpha(alpha);
      const golden = tg.def.traits.includes('golden') || tg.kind === 'trickster';
      const boss = tg.def.traits.includes('boss');
      if (tg.hitFlashMs > 0) {
        s.setTintFill(0xffffff);
        v.armor.setTintFill(0xffffff);
      } else if (tg.stunMs > 0) {
        s.setTint(0xa8e0ff);
        v.armor.setTint(0xa8e0ff);
        s.setRotation(tilt + Math.sin(tg.ageMs * 0.02) * 0.15);
      } else {
        s.clearTint();
        v.armor.clearTint();
      }
      if (golden && tg.hitFlashMs <= 0) {
        v.glow
          .setTexture('glow_gold')
          .setVisible(true)
          .setPosition(tg.x, tg.y)
          .setScale(scale * 1.6)
          .setAlpha(0.35 + 0.2 * Math.sin(tg.ageMs * 0.008));
      } else if (boss) {
        v.glow
          .setTexture('glow_rose')
          .setVisible(true)
          .setPosition(tg.x, tg.y)
          .setScale(scale * 2)
          .setAlpha(0.25);
      } else {
        v.glow.setVisible(false);
      }

      if (this.debugHitboxes) {
        g.strokeCircle(tg.x, tg.y, sim.hitRadius(tg));
        g.lineStyle(1, 0x33ff66, 0.6);
        g.strokeCircle(tg.x, tg.y, sim.hitRadius(tg) * tg.def.perfectFraction);
      }
    }
    for (const [id, v] of this.active) {
      if (!seen.has(id)) {
        this.active.delete(id);
        this.release(v);
      }
    }
  }

  viewAt(id: number): BirdView | undefined {
    return this.active.get(id);
  }

  count(): number {
    return this.active.size;
  }

  destroy(): void {
    for (const v of this.active.values()) {
      v.sprite.destroy();
      v.armor.destroy();
      v.glow.destroy();
    }
    for (const v of this.pool) {
      v.sprite.destroy();
      v.armor.destroy();
      v.glow.destroy();
    }
    for (const v of this.dying) {
      v.sprite.destroy();
      v.armor.destroy();
      v.glow.destroy();
    }
    this.active.clear();
    this.pool = [];
    this.dying = [];
    this.debugGraphics.destroy();
  }
}
