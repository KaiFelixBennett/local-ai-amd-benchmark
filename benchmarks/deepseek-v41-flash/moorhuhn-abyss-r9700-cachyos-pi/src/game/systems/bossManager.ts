import Phaser from 'phaser';
import { BOSSES, type BossKind } from '../data/targets';
import type { FxSystem } from './fx';
import type { AudioManager } from '../audio/AudioManager';

export interface BossCallbacks {
  onIntro: (kind: BossKind) => void;
  onPhase: (kind: BossKind, phase: number) => void;
  onDefeat: (kind: BossKind, reward: number) => void;
}

interface Illusion {
  sprite: Phaser.GameObjects.Image;
  life: number;
}

export class BossManager {
  private scene: Phaser.Scene;
  private fx: FxSystem;
  private audio: AudioManager;
  private callbacks: BossCallbacks;
  private kind: BossKind | null = null;
  private sprite: Phaser.GameObjects.Sprite | null = null;
  private hp = 0;
  private maxHp = 0;
  private phase = 1;
  private elapsed = 0;
  private illusions: Illusion[] = [];
  private weakPoint: Phaser.GameObjects.Image | null = null;
  private active = false;
  private defeated = false;
  private hitsTaken = 0;
  private missesDuringBoss = 0;
  private entryDone = false;

  constructor(scene: Phaser.Scene, fx: FxSystem, audio: AudioManager, callbacks: BossCallbacks) {
    this.scene = scene;
    this.fx = fx;
    this.audio = audio;
    this.callbacks = callbacks;
  }

  get isActive(): boolean {
    return this.active && !this.defeated;
  }

  get kindValue(): BossKind | null {
    return this.kind;
  }

  get hpValue(): number {
    return this.hp;
  }

  get maxHpValue(): number {
    return this.maxHp;
  }

  get phaseValue(): number {
    return this.phase;
  }

  get bossFlawless(): boolean {
    return this.missesDuringBoss === 0 && this.hitsTaken > 0;
  }

  spawn(kind: BossKind): void {
    if (this.active) return;
    this.kind = kind;
    const spec = BOSSES[kind];
    this.hp = spec.hp;
    this.maxHp = spec.hp;
    this.phase = 1;
    this.elapsed = 0;
    this.defeated = false;
    this.active = true;
    this.entryDone = false;
    this.hitsTaken = 0;
    this.missesDuringBoss = 0;
    this.sprite = this.scene.add.sprite(960, -220, `boss-${kind}`, 0).setOrigin(0.5, 0.5);
    this.sprite.setDepth(50);
    this.sprite.play({ key: `boss-${kind}-fly`, repeat: -1 });
    this.scene.tweens.add({
      targets: this.sprite,
      y: 300,
      duration: 1600,
      ease: 'Cubic.Out',
      onComplete: () => {
        this.entryDone = true;
      },
    });
    this.weakPoint = this.scene.add.image(960, 300, 'fx-glow').setDepth(51).setTint(0xffe9a0).setScale(1.1).setAlpha(0.55);
    this.audio.play('boss', { gain: 0.9 });
    this.callbacks.onIntro(kind);
    this.scene.cameras.main.shake(320, 0.004);
  }

  update(dt: number): void {
    if (!this.active || this.defeated || !this.sprite) return;
    this.elapsed += dt;
    const spec = BOSSES[this.kind!];
    const speed = spec.speed;
    const t = this.elapsed;
    let targetX = 960;
    let targetY = 300;
    let bob = 0;

    if (this.entryDone) {
      switch (this.kind) {
        case 'ironbeak': {
          targetX = 960 + Math.sin(t * 0.55) * 520;
          targetY = 280 + Math.sin(t * 0.9) * 60;
          bob = Math.sin(t * 2.2) * 8;
          if (this.phase >= 2) {
            targetY += Math.max(0, Math.sin(t * 1.4)) * 140;
          }
          break;
        }
        case 'whirlwing': {
          targetX = 960 + Math.sin(t * 1.1) * 560;
          targetY = 320 + Math.sin(t * 2.2) * 180;
          bob = Math.cos(t * 4) * 14;
          break;
        }
        case 'nightveil': {
          targetX = 960 + Math.sin(t * 0.35) * 420;
          targetY = 300 + Math.cos(t * 0.5) * 100;
          bob = Math.sin(t * 1.2) * 12;
          break;
        }
        default:
          break;
      }
    }

    const sprite = this.sprite;
    const lerp = Math.min(1, dt * 4);
    sprite.x += (targetX - sprite.x) * lerp;
    sprite.y += (targetY - sprite.y) * lerp;
    sprite.y += bob * dt;
    sprite.x = Phaser.Math.Clamp(sprite.x, 220, 1700);
    sprite.y = Phaser.Math.Clamp(sprite.y, 150, 640);
    sprite.setRotation(Math.sin(t * 1.5) * 0.06);
    if (this.weakPoint) {
      this.weakPoint.setPosition(sprite.x + Math.cos(sprite.rotation) * 40, sprite.y + 40);
      this.weakPoint.setAlpha(0.4 + Math.sin(t * 5) * 0.2);
    }

    if (this.kind === 'nightveil' && this.phase >= 2 && this.elapsed % 5 < dt) {
      this.spawnIllusion();
    }
    for (let i = this.illusions.length - 1; i >= 0; i--) {
      const illusion = this.illusions[i]!;
      illusion.life -= dt;
      illusion.sprite.alpha = Math.max(0, Math.min(0.5, illusion.life * 0.5));
      illusion.sprite.rotation += dt * 0.4;
      if (illusion.life <= 0) {
        illusion.sprite.destroy();
        this.illusions.splice(i, 1);
      }
    }
    void speed;
  }

  private spawnIllusion(): void {
    if (!this.sprite) return;
    const angle = Math.random() * Math.PI * 2;
    const distance = 180 + Math.random() * 200;
    const sprite = this.scene.add
      .image(this.sprite.x + Math.cos(angle) * distance, this.sprite.y + Math.sin(angle) * distance, `boss-${this.kind}`)
      .setAlpha(0.35)
      .setDepth(49)
      .setScale(0.8)
      .setTint(0xb58cff);
    this.illusions.push({ sprite, life: 1.4 });
    this.fx.spark(sprite.x, sprite.y, 6, 0xb58cff);
  }

  hitTest(x: number, y: number): { distance: number; inner: number } | null {
    if (!this.active || this.defeated || !this.sprite) return null;
    const spec = BOSSES[this.kind!];
    const scale = this.sprite.scale;
    const radius = spec.radius * scale;
    const inner = spec.innerRadius * scale;
    const distance = Math.hypot(x - this.sprite.x, y - this.sprite.y);
    if (distance > radius) return null;
    return { distance, inner };
  }

  damage(perfect: boolean): void {
    if (!this.active || this.defeated) return;
    this.hitsTaken += 1;
    this.hp = Math.max(0, this.hp - (perfect ? 2 : 1));
    const spec = BOSSES[this.kind!];
    const phaseSize = Math.max(1, Math.ceil(this.maxHp / spec.phases));
    const newPhase = Math.min(spec.phases, Math.ceil((this.maxHp - this.hp) / phaseSize) + 1);
    if (this.sprite) {
      this.sprite.setTint(0xffffff);
      this.scene.time.delayedCall(60, () => this.sprite?.clearTint());
      this.scene.tweens.add({
        targets: this.sprite,
        scaleX: this.sprite.scaleX * 1.06,
        scaleY: this.sprite.scaleY * 1.06,
        duration: 70,
        yoyo: true,
      });
    }
    this.fx.hitBurst(this.sprite?.x ?? 0, this.sprite?.y ?? 0, 0xffe9a0);
    this.audio.play('bossHit', { gain: 0.7 });
    if (newPhase > this.phase) {
      this.phase = newPhase;
      this.callbacks.onPhase(this.kind!, this.phase);
      this.fx.ring(this.sprite?.x ?? 0, this.sprite?.y ?? 0, 0xb58cff, 1.4);
      this.scene.cameras.main.shake(260, 0.006);
    }
    if (this.hp <= 0) this.defeat();
  }

  registerMiss(): void {
    if (this.active && !this.defeated) this.missesDuringBoss += 1;
  }

  private defeat(): void {
    this.defeated = true;
    this.active = false;
    const spec = BOSSES[this.kind!];
    const x = this.sprite?.x ?? 960;
    const y = this.sprite?.y ?? 320;
    this.fx.feathers(x, y, 60);
    this.fx.confetti(x, y, 40);
    this.fx.ring(x, y, 0xffe9a0, 2);
    this.audio.play('bossDown', { gain: 1 });
    this.scene.cameras.main.shake(420, 0.012);
    this.scene.cameras.main.flash(180, 255, 230, 160, false);
    if (this.sprite) {
      this.scene.tweens.add({
        targets: this.sprite,
        alpha: 0,
        scale: 1.5,
        rotation: this.sprite.rotation + 0.8,
        duration: 700,
        ease: 'Cubic.Out',
      });
    }
    this.weakPoint?.destroy();
    this.weakPoint = null;
    for (const illusion of this.illusions) illusion.sprite.destroy();
    this.illusions = [];
    this.callbacks.onDefeat(this.kind!, spec.reward);
  }

  clear(): void {
    this.sprite?.destroy();
    this.sprite = null;
    this.weakPoint?.destroy();
    this.weakPoint = null;
    for (const illusion of this.illusions) illusion.sprite.destroy();
    this.illusions = [];
    this.active = false;
    this.defeated = false;
    this.kind = null;
  }
}
