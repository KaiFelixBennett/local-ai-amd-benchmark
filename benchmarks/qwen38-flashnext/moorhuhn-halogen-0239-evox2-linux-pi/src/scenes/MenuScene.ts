import Phaser from 'phaser';
import { MAPS } from '../config/maps';
import { STATE } from '../core/state';
import { TARGETS } from '../config/targets';
import { Rng } from '../logic/rng';
import { AudioEngine } from '../core/audio';

/**
 * MenuScene: animated moor backdrop behind the DOM menu. Birds drift through,
 * weather particles live. All interaction happens in the DOM layer.
 */
export class MenuScene extends Phaser.Scene {
  private rng = new Rng('menu');
  private paused = false;

  constructor() {
    super('Menu');
  }

  create(): void {
    this.input.setDefaultCursor('default');
    const map = MAPS['nebelfenn']!;
    this.cameras.main.setBackgroundColor('#1c2b2d');
    this.add.image(640, 360, `bg_${map.id}_sky`).setDepth(0);
    this.add.image(640, 360, `bg_${map.id}_far`).setDepth(1).setAlpha(0.85);
    const mid = this.add.tileSprite(640, 360, 1280, 720, `bg_${map.id}_mid`).setDepth(2);
    const fg = this.add.tileSprite(640, 360, 1280, 720, `bg_${map.id}_fg`).setDepth(6);
    this.tweens.add({
      targets: mid,
      tilePositionX: '+=200',
      duration: 60000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });
    this.tweens.add({
      targets: fg,
      tilePositionX: '-=120',
      duration: 45000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.InOut',
    });

    // drifting birds
    for (let i = 0; i < 5; i++) {
      const cfg = this.rng.pick([
        TARGETS['moorflatterer'],
        TARGETS['fastfeather'],
        TARGETS['kurvensegler'],
      ]);
      const b = this.add
        .sprite(0, 0, cfg.textureKey + '_f0')
        .setDepth(3)
        .setScale(0.7)
        .setAlpha(0.85);
      const y = this.rng.range(0.12, 0.5) * 720;
      const speed = this.rng.range(14, 30);
      b.setPosition(-100, y);
      b.setFlipX(true);
      this.tweens.add({
        targets: b,
        x: 1380,
        y: y + this.rng.range(-60, 60),
        duration: speed * 1000,
        delay: i * 2500,
        repeat: -1,
        onRepeat: (tw) => {
          const t = tw as Phaser.Tweens.Tween;
          void t;
          b.y = this.rng.range(0.12, 0.5) * 720;
        },
      });
      this.tweens.add({
        targets: b,
        angle: { from: -4, to: 4 },
        duration: 900,
        yoyo: true,
        repeat: -1,
        delay: i * 400,
      });
      // flap frames via timer (texture tween on string keys is unreliable)
      let fi = 0;
      const birdTimer = this.time.addEvent({
        delay: 300,
        loop: true,
        callback: () => {
          fi = (fi + 1) % 4;
          b.setTexture(cfg.textureKey + `_f${fi}`);
        },
      });
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => birdTimer.remove());
    }
    // fireflies
    for (let i = 0; i < 14; i++) {
      const g = this.add
        .image(this.rng.range(0, 1280), this.rng.range(300, 700), 'glow_orb_warm')
        .setDepth(5)
        .setScale(0.5)
        .setAlpha(0);
      this.tweens.add({
        targets: g,
        alpha: 0.9,
        duration: 1200,
        yoyo: true,
        repeat: -1,
        delay: i * 700,
      });
      this.tweens.add({
        targets: g,
        x: '+=' + this.rng.range(-80, 80),
        y: '+=' + this.rng.range(-50, 50),
        duration: this.rng.range(4000, 9000),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.InOut',
      });
    }

    // audio engine is started lazily via a registry bridge from main.ts
    const audio = this.registry.get('audio') as AudioEngine | null;
    audio?.setMusicMood('calm');
    audio?.setAmbient(['wind_soft', 'frog_distant']);
    audio?.setMusicIntensity(0.25);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      audio?.setAmbient([]);
    });

    // gentle ambient sfx when user interacts (safety for autoplay)
    this.events.once(Phaser.Scenes.Events.DESTROY, () => {
      this.registry.set('audio', audio);
    });

    this.events.on(Phaser.Scenes.Events.PAUSE, () => (this.paused = true));
    this.events.on(Phaser.Scenes.Events.RESUME, () => (this.paused = false));
    void STATE;
    void this.rng;
    void this.paused;
  }
}
