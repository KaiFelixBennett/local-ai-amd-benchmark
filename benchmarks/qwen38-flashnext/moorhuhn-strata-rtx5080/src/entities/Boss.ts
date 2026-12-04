import Phaser from 'phaser';
import type { BossDef } from '../config/bosses';
import { birdKey } from '../art/textures';
import type { Rng } from '../core/rng';
import { WORLD_H, WORLD_W } from '../art/backgrounds';

export interface BossHitResult {
  illusion: boolean;
  center: { x: number; y: number };
  offsetNorm: number;
}

/** Mini-Boss: 3 Phasen, eigene Bewegungsmuster, Illusionen beim Nachtalchimisten. */
export class Boss {
  readonly sprite: Phaser.GameObjects.Sprite;
  private hpBar: Phaser.GameObjects.Graphics;
  private illusions: Phaser.GameObjects.Sprite[] = [];
  def: BossDef;
  hp: number;
  armorLeft: number;
  phase = 0;
  active = false;
  flawless = true; // kein einziger Fehlschuss, während der Boss aktiv war
  private clock = 0;
  private rng: Rng;
  private baseY = WORLD_H * 0.3;
  private dir = 1;
  private dashCooldownMs = 2500;
  private dashUntilMs = 0;
  private teleportEveryMs = 2600;
  private realIndex = 0;
  private hurtUntil = 0;
  onEscort: ((typeId: 'cliffdasher' | 'reedpiper' | 'moonwing') => void) | null = null;

  constructor(scene: Phaser.Scene, def: BossDef, rng: Rng) {
    this.def = def;
    this.rng = rng;
    this.hp = def.hp;
    this.armorLeft = def.armorSegments;
    this.sprite = scene.add.sprite(-200, this.baseY, birdKey(def.id, 1));
    this.sprite.setDepth(3.4);
    this.sprite.setScale(def.size);
    this.sprite.setVisible(false);
    this.hpBar = scene.add.graphics();
    this.hpBar.setDepth(3.5);
    this.hpBar.setVisible(false);
  }

  spawn(): void {
    this.active = true;
    this.hp = this.def.hp;
    this.armorLeft = this.def.armorSegments;
    this.phase = 0;
    this.clock = 0;
    this.flawless = true;
    this.dir = 1;
    this.baseY = WORLD_H * this.rng.range(0.22, 0.34);
    this.sprite.x = -180;
    this.sprite.setVisible(true);
    this.hpBar.setVisible(true);
    this.sprite.setTint(0xffffff);
    this.clearIllusions();
  }

  despawn(): void {
    this.active = false;
    this.sprite.setVisible(false);
    this.hpBar.setVisible(false);
    this.clearIllusions();
  }

  private clearIllusions(): void {
    for (const i of this.illusions) i.destroy();
    this.illusions = [];
  }

  /** Boss einfliegen lassen, dann patternspezifisch bewegen. */
  update(dtMs: number, worldNow: number, aimX: number): void {
    if (!this.active) return;
    this.clock += dtMs;
    const s = this.sprite;
    const speedMul = [1, 1.25, 1.55][this.phase];

    // Einflugphase
    if (s.x < 240) {
      s.x += dtMs * 0.42 * speedMul;
    } else {
      switch (this.def.pattern) {
        case 'armored': {
          this.dashCooldownMs -= dtMs;
          const dashing = worldNow < this.dashUntilMs;
          if (this.dashCooldownMs <= 0 && this.clock > 2500) {
            this.dashUntilMs = worldNow + 900;
            this.dashCooldownMs = this.rng.range(2600, 4200) / speedMul;
            this.onEscort?.('cliffdasher');
          }
          const vx = (dashing ? 460 : 150) * this.dir * speedMul;
          s.x += vx * (dtMs / 1000);
          if (s.x > WORLD_W - 160) this.dir = -1;
          if (s.x < 160) this.dir = 1;
          break;
        }
        case 'acrobat': {
          s.x += 210 * this.dir * speedMul * (dtMs / 1000);
          if (s.x > WORLD_W - 170) this.dir = -1;
          if (s.x < 170) this.dir = 1;
          const jump = Math.abs(Math.sin(this.clock / (620 / speedMul))) * 210;
          s.y = this.baseY + 90 - jump;
          s.angle = Math.sin(this.clock / 260) * 18;
          if (this.rng.chance(dtMs / 1000 * 0.25)) this.onEscort?.('reedpiper');
          break;
        }
        case 'night': {
          this.teleportEveryMs -= dtMs;
          if (this.teleportEveryMs <= 0) {
            this.teleportEveryMs = this.rng.range(1800, 3000) / speedMul;
            s.setX(this.rng.range(300, WORLD_W - 300));
            s.setY(this.rng.range(WORLD_H * 0.18, WORLD_H * 0.45));
            this.spawnIllusions();
          }
          // sanftes Gleiten + Zielverfolgen in Phase 3
          const tx = this.phase === 2 ? aimX : s.x + Math.sin(this.clock / 900) * 40;
          s.x += (tx - s.x) * (dtMs / 1000) * (0.4 + this.phase * 0.35);
          s.y += (this.baseY + Math.sin(this.clock / 700) * 40 - s.y) * (dtMs / 1000) * 1.2;
          if (this.rng.chance(dtMs / 1000 * 0.15)) this.onEscort?.('moonwing');
          break;
        }
      }
    }

    s.setFlipX(this.dir < 0);
    // Flügelschlag
    const frame = worldNow < this.hurtUntil ? 'hurt' : Math.floor(this.clock / 150) % 3;
    const key = frame === 'hurt' ? birdKey(this.def.id, 'hurt') : birdKey(this.def.id, frame as number);
    if (s.texture.key !== key) s.setTexture(key);
    if (worldNow >= this.hurtUntil) s.setTint(0xffffff);

    // Illusionen auf dem laufenden halten
    for (let idx = 0; idx < this.illusions.length; idx++) {
      const il = this.illusions[idx];
      il.y = s.y + Math.sin(this.clock / 420 + idx * 2.1) * 46;
      il.x += Math.cos(this.clock / 700 + idx) * 0.6;
      il.setAlpha(0.75 + 0.2 * Math.sin(this.clock / 300 + idx * 1.7));
    }

    this.updateHpBar();
  }

  private updateHpBar(): void {
    const g = this.hpBar;
    g.clear();
    const w = 160;
    const x = this.sprite.x - w / 2;
    const y = this.sprite.y - this.sprite.displayHeight / 2 - 18;
    g.fillStyle(0x000000, 0.55);
    g.fillRoundedRect(x - 2, y - 2, w + 4, 12, 4);
    const frac = Math.max(0, this.hp / this.def.hp);
    g.fillStyle(frac > 0.5 ? 0x5ad16a : frac > 0.25 ? 0xf0b33c : 0xe05048, 1);
    g.fillRoundedRect(x, y, w * frac, 8, 3);
    // Rüstungssegmente als helle Kästchen über dem Balken
    if (this.def.armorSegments > 0) {
      const segW = w / this.def.armorSegments;
      for (let i = 0; i < this.def.armorSegments; i++) {
        const filled = i < this.armorLeft;
        g.fillStyle(filled ? 0xb9c3cf : 0x2a3138, 0.9);
        g.fillRoundedRect(x + i * segW + 1, y - 9, segW - 3, 5, 2);
      }
    }
  }

  private spawnIllusions(): void {
    this.clearIllusions();
    if (this.phase < 1) return;
    const count = this.phase === 1 ? 2 : 3;
    this.realIndex = this.rng.int(0, count);
    const total = count + 1;
    for (let i = 0; i < total; i++) {
      if (i === this.realIndex) continue;
      const il = this.scene_addIllusion();
      this.illusions.push(il);
    }
  }

  private scene_addIllusion(): Phaser.GameObjects.Sprite {
    // Illusionen sind reine Illusion: gleicher Look, aber durchsichtiger
    const sc = this.sprite.scene;
    const il = sc.add.sprite(this.sprite.x + this.rng.range(-170, 170), this.sprite.y, this.sprite.texture.key);
    il.setDepth(3.3);
    il.setScale(this.sprite.scaleX);
    il.setFlipX(this.sprite.flipX);
    il.setTint(0xbfd8ff);
    return il;
  }

  hitTest(x: number, y: number): BossHitResult | null {
    if (!this.active) return null;
    // Illusionen zuerst prüfen (sie überdecken den Boss nicht, sind aber klickbar)
    for (let i = 0; i < this.illusions.length; i++) {
      const il = this.illusions[i];
      const r = (il.displayWidth / 2) * 0.8;
      if (Math.hypot(x - il.x, y - il.y) <= r) {
        return { illusion: true, center: { x: il.x, y: il.y }, offsetNorm: 0 };
      }
    }
    const r = (this.sprite.displayWidth / 2) * 0.62 * 1.15;
    const d = Math.hypot(x - this.sprite.x, y - this.sprite.y);
    if (d > r) return null;
    return { illusion: false, center: { x: this.sprite.x, y: this.sprite.y }, offsetNorm: d / r };
  }

  /** Gibt zurück: [gestorben, phasenwechsel]. Rüstung blockt erste Treffer. */
  takeHit(worldNow: number): [boolean, boolean] {
    this.hurtUntil = worldNow + 180;
    this.sprite.setTint(0xffd0d0);
    if (this.armorLeft > 0) {
      this.armorLeft--;
      return [false, false];
    }
    this.hp--;
    // Phasenwechsel bei HP-Fraktionen (gleichmäßig über def.phases verteilt)
    const frac = this.hp / this.def.hp;
    let newPhase = 0;
    for (let p = 1; p < this.def.phases; p++) {
      if (frac <= 1 - p / this.def.phases) newPhase = p;
    }
    const phaseChanged = newPhase !== this.phase;
    this.phase = newPhase;
    if (this.hp <= 0) {
      return [true, phaseChanged];
    }
    return [false, phaseChanged];
  }

  registerMiss(): void {
    this.flawless = false;
  }

  destroy(): void {
    this.clearIllusions();
    this.hpBar.destroy();
    this.sprite.destroy();
  }
}
