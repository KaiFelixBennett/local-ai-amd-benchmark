/** Mini-boss entity: staged duel with patterns, armour plates and weak spot. */

import Phaser from 'phaser';
import type { MiniBossDef, BossPhase } from '../../config/minibosses';
import { VIEW } from '../../config/balance';
import { clamp } from '../../core/math';
import { Rng } from '../../core/rng';
import { bossAnimKey, bossTextureKey, DEAD_FRAME } from '../../art/birdFactory';
import type { Effects } from './Effects';

export interface BossHitInfo {
  damage: number;
  phaseChanged: boolean;
  killed: boolean;
  weakSpot: boolean;
  armourBlocked: boolean;
  point: { x: number; y: number };
  distanceRatio: number;
}

export interface BossEscortRequest {
  kind: 'schwarm' | 'schnellfeder' | 'nebelfluesterer' | 'sturmvogel';
  count: number;
  around: { x: number; y: number };
}

export class MiniBoss {
  readonly def: MiniBossDef;
  private scene: Phaser.Scene;
  private sprite: Phaser.GameObjects.Sprite;
  private clones: Phaser.GameObjects.Sprite[] = [];
  private bar: Phaser.GameObjects.Graphics;
  private fx: Effects;
  private rng: Rng;
  private phaseIndex = 0;
  private hp: number;
  private maxHp: number;
  private armour: number;
  private time = 0;
  private anchorX: number;
  private anchorY: number;
  private dashFrom = 0;
  private dashTo = 0;
  private dashing = false;
  private dashT = 0;
  private state: 'intro' | 'fight' | 'dying' | 'dead' = 'intro';
  private introMs = 0;
  private scaleValue: number;
  private artKey: string;
  private escortCallback: (req: BossEscortRequest) => void;

  constructor(
    scene: Phaser.Scene,
    def: MiniBossDef,
    fx: Effects,
    seed: number,
    onEscort: (req: BossEscortRequest) => void,
  ) {
    this.scene = scene;
    this.def = def;
    this.fx = fx;
    this.rng = new Rng(seed * 7717 + def.id.length);
    this.escortCallback = onEscort;

    this.artKey = bossTextureKey(def.id);
    this.sprite = scene.add.sprite(VIEW.width / 2, VIEW.height * 0.42, this.artKey, 0);
    this.scaleValue = def.scale;
    this.sprite.setScale(-this.scaleValue, this.scaleValue);
    this.sprite.setDepth(30);
    const anim = bossAnimKey(def.id, 'fly');
    if (scene.anims.exists(anim)) this.sprite.play(anim);

    this.bar = scene.add.graphics();
    this.bar.setDepth(41);

    this.phaseIndex = 0;
    this.maxHp = def.phases.reduce((sum, p) => sum + p.hp, 0);
    this.hp = this.maxHp;
    this.armour = def.phases[0]?.armorPlates ?? 0;

    this.anchorX = VIEW.width * 0.5;
    this.anchorY = VIEW.height * 0.38;
    this.introMs = def.introMs;
  }

  get alive(): boolean {
    return this.state === 'fight' || this.state === 'intro';
  }
  get isDying(): boolean {
    return this.state === 'dying';
  }
  get gone(): boolean {
    return this.state === 'dead';
  }
  get healthRatio(): number {
    return this.maxHp > 0 ? this.hp / this.maxHp : 0;
  }
  get phase(): BossPhase {
    return this.def.phases[this.phaseIndex] ?? this.def.phases[this.def.phases.length - 1];
  }
  get phaseNumber(): number {
    return this.phaseIndex + 1;
  }
  get x(): number {
    return this.sprite.x;
  }
  get y(): number {
    return this.sprite.y;
  }
  get worldRadius(): number {
    return this.def.hitRadius * this.scaleValue * 0.62;
  }
  get armorPlates(): number {
    return this.armour;
  }

  update(dtMs: number, aimX: number, _aimY: number): void {
    if (this.state === 'dead') return;
    const dt = dtMs / 1000;
    this.time += dt;

    if (this.state === 'intro') {
      this.introMs -= dtMs;
      const t = clamp(1 - this.introMs / this.def.introMs, 0, 1);
      this.sprite.x = Phaser.Math.Linear(VIEW.width * 0.5, this.anchorX, t);
      this.sprite.y = Phaser.Math.Linear(VIEW.height * 0.2, this.anchorY, t);
      this.sprite.setAlpha(clamp(t * 1.4, 0.2, 1));
      if (this.introMs <= 0) {
        this.state = 'fight';
        this.sprite.setAlpha(1);
        this.applyPhaseMods();
      }
      this.drawBar();
      return;
    }

    if (this.state === 'dying') {
      this.sprite.y += 120 * dt;
      this.sprite.rotation += dt * 1.6;
      this.sprite.setAlpha(clamp(this.sprite.alpha - dt * 0.6, 0, 1));
      if (this.sprite.alpha <= 0.02) this.finishDeath();
      return;
    }

    const p = this.phase;
    const speed = p.speedScale;
    const cx = VIEW.width * 0.5;
    const cy = VIEW.height * 0.4;

    switch (p.pattern) {
      case 'sweep':
        this.sprite.x = cx + Math.sin(this.time * 0.75 * speed) * VIEW.width * 0.32;
        this.sprite.y = cy + Math.sin(this.time * 1.7 * speed) * 46;
        break;
      case 'figure8':
        this.sprite.x = cx + Math.sin(this.time * 0.9 * speed) * VIEW.width * 0.3;
        this.sprite.y = cy + Math.sin(this.time * 1.8 * speed) * VIEW.height * 0.16;
        break;
      case 'charge': {
        if (!this.dashing) {
          this.dashT += dt;
          this.sprite.x = cx + Math.sin(this.time * 1.2) * VIEW.width * 0.26;
          this.sprite.y = Phaser.Math.Linear(this.sprite.y, cy - 70, 1 - Math.exp(-dt * 2));
          if (this.dashT > 2.4 / speed) {
            this.dashing = true;
            this.dashT = 0;
            this.dashFrom = this.sprite.x;
            this.dashTo = clamp(aimX + (this.sprite.x > aimX ? 220 : -220), VIEW.left, VIEW.right);
            this.fx.sparks(this.sprite.x, this.sprite.y, 6, this.def.accentColor);
          }
        } else {
          this.dashT += dt;
          const t = clamp(this.dashT / 0.55, 0, 1);
          this.sprite.x = Phaser.Math.Linear(this.dashFrom, this.dashTo, t);
          this.sprite.y = cy - 40 + Math.sin(t * Math.PI) * 60;
          if (t >= 1) {
            this.dashing = false;
            this.dashT = 0;
          }
        }
        break;
      }
      case 'cloak': {
        this.sprite.x = cx + Math.sin(this.time * 0.6 * speed) * VIEW.width * 0.3;
        this.sprite.y = cy + Math.cos(this.time * 0.9 * speed) * 90;
        const a = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(this.time * 1.1));
        this.sprite.setAlpha(a);
        break;
      }
      case 'illusion': {
        this.sprite.x = cx + Math.sin(this.time * 0.8 * speed) * VIEW.width * 0.26;
        this.sprite.y = cy + Math.sin(this.time * 1.4 * speed) * 70;
        this.syncClones();
        break;
      }
      case 'divebomb': {
        const cycle = (this.time * speed) % 3.2;
        if (cycle < 1.1) {
          this.sprite.x = cx + Math.sin(this.time * 1.4) * VIEW.width * 0.28;
          this.sprite.y = Phaser.Math.Linear(this.sprite.y, VIEW.height * 0.72, 1 - Math.exp(-dt * 3.4));
        } else {
          this.sprite.y = Phaser.Math.Linear(this.sprite.y, VIEW.height * 0.32, 1 - Math.exp(-dt * 1.6));
        }
        break;
      }
    }

    const facing = this.sprite.x > aimX ? -1 : 1;
    this.sprite.setScale(-facing * this.scaleValue, this.scaleValue);
    this.drawBar();
  }

  private syncClones(): void {
    const wanted = this.phase.illusionClones ?? 0;
    while (this.clones.length < wanted) {
      const clone = this.scene.add.sprite(this.sprite.x, this.sprite.y, this.sprite.texture.key, this.sprite.frame.name);
      clone.setDepth(29);
      this.clones.push(clone);
    }
    while (this.clones.length > wanted) this.clones.pop()?.destroy();
    this.clones.forEach((clone, i) => {
      const angle = this.time * 1.1 + (i / Math.max(1, this.clones.length)) * Math.PI * 2;
      clone.setTexture(this.sprite.texture.key, this.sprite.frame.name);
      clone.setPosition(this.sprite.x + Math.cos(angle) * 150, this.sprite.y + Math.sin(angle) * 80);
      clone.setScale(this.scaleValue * (i % 2 ? -0.9 : 0.9), this.scaleValue * 0.9);
      clone.setAlpha(0.42);
    });
  }

  private drawBar(): void {
    const g = this.bar;
    g.clear();
    const w = 260;
    const h = 12;
    const x = this.sprite.x - w / 2;
    const y = this.sprite.y - this.def.hitRadius * this.scaleValue * 0.62 - 34;
    g.fillStyle(0x10121a, 0.75);
    g.fillRoundedRect(x - 3, y - 3, w + 6, h + 6, 5);
    g.fillStyle(0x2a2f3a, 1);
    g.fillRect(x, y, w, h);
    const ratio = this.healthRatio;
    g.fillStyle(ratio > 0.55 ? 0xf3c14e : ratio > 0.25 ? 0xe88a3c : 0xd6453f, 1);
    g.fillRect(x, y, w * ratio, h);
    if (this.armour > 0) {
      g.fillStyle(0x9aa7b3, 1);
      for (let i = 0; i < this.armour; i++) g.fillRect(x + 2 + i * 12, y + h + 3, 9, 4);
    }
    g.lineStyle(2, 0xffffff, 0.35);
    g.strokeRoundedRect(x - 3, y - 3, w + 6, h + 6, 5);
  }

  hit(worldX: number, worldY: number): BossHitInfo | null {
    if (this.state !== 'fight') return null;
    const dx = worldX - this.sprite.x;
    const dy = worldY - this.sprite.y;
    const dist = Math.hypot(dx, dy);
    const radius = this.worldRadius;
    if (dist > radius) return null;
    const distanceRatio = clamp(dist / radius, 0, 1);
    const weakSpot = distanceRatio <= this.def.weakSpotRadiusRatio;

    if (this.armour > 0 && !weakSpot) {
      this.armour -= 1;
      this.fx.sparks(worldX, worldY, 8, this.def.armorColor);
      return {
        damage: 0,
        phaseChanged: false,
        killed: false,
        weakSpot: false,
        armourBlocked: true,
        point: { x: worldX, y: worldY },
        distanceRatio,
      };
    }

    const damage = weakSpot ? 2 : 1;
    this.hp = Math.max(0, this.hp - damage);
    const before = this.phaseIndex;
    let nextIndex = 0;
    let acc = 0;
    for (let i = 0; i < this.def.phases.length; i++) {
      acc += this.def.phases[i].hp;
      if (this.hp > acc) nextIndex = i + 1;
    }
    this.phaseIndex = clamp(nextIndex, 0, this.def.phases.length - 1);
    const killed = this.hp <= 0;
    const phaseChanged = this.phaseIndex !== before;
    if (phaseChanged && !killed) this.applyPhaseMods();

    this.sprite.setTintFill(0xffffff);
    this.scene.time.delayedCall(70, () => this.sprite.clearTint());
    this.fx.hitMarker(worldX, worldY, weakSpot);
    this.fx.feathers(worldX, worldY, weakSpot ? 8 : 5, this.def.palette.wing);
    if (weakSpot) this.fx.ring(worldX, worldY, this.def.accentColor, 0.7, 300);

    if (killed) this.beginDeath();
    return {
      damage,
      phaseChanged,
      killed,
      weakSpot,
      armourBlocked: false,
      point: { x: worldX, y: worldY },
      distanceRatio,
    };
  }

  private applyPhaseMods(): void {
    const p = this.phase;
    this.armour = p.armorPlates ?? 0;
    if (p.escort && p.escort.count > 0) {
      this.escortCallback({ kind: p.escort.kind, count: p.escort.count, around: { x: this.x, y: this.y } });
    }
    if (p.illusionClones && p.illusionClones > 0) this.syncClones();
    else {
      for (const clone of this.clones) clone.destroy();
      this.clones = [];
    }
  }

  private beginDeath(): void {
    this.state = 'dying';
    for (const clone of this.clones) clone.destroy();
    this.clones = [];
    this.sprite.setTexture(this.sprite.texture.key, String(DEAD_FRAME));
    this.fx.explosion(this.x, this.y);
    this.fx.gold(this.x, this.y, 12);
    this.bar.clear();
  }

  private finishDeath(): void {
    this.state = 'dead';
    this.sprite.destroy();
    this.bar.destroy();
  }

  taunt(kind: 'intro' | 'phase' | 'death'): string {
    const list = this.def.humor[kind];
    return list[this.rng.int(0, list.length - 1)] ?? '';
  }

  destroy(): void {
    for (const clone of this.clones) clone.destroy();
    this.clones = [];
    this.bar.destroy();
    this.sprite.destroy();
    this.state = 'dead';
  }
}
