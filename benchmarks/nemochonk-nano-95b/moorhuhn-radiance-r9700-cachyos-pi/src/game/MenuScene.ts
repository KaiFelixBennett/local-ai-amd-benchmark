import Phaser from 'phaser';
import { defaultSettings } from '../logic/save';
import { createTextures } from './textures';
import { World } from './world';

export class MenuScene extends Phaser.Scene {
  private world: World | null = null;
  private birds: Phaser.GameObjects.Image[] = [];

  constructor() { super('menu'); }

  create(): void {
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, this.shutdown, this);
    this.world?.destroy(); this.world = null;
    for (const bird of this.birds) bird.destroy();
    this.birds = [];
    createTextures(this);
    this.cameras.main.setBackgroundColor('#142d2b');
    this.world = new World(this, 'bog', defaultSettings('en'));
    this.world.create();
    const placements = [
      { x: 280, y: 210, kind: 'moorflatterer', scale: .65 },
      { x: 920, y: 260, kind: 'goldschnabel', scale: .55 },
      { x: 720, y: 115, kind: 'schnellfeder', scale: .42 },
    ] as const;
    for (const [index, placement] of placements.entries()) {
      const bird = this.add.image(placement.x, placement.y, `bird-${placement.kind}-idle`).setScale(placement.scale).setDepth(30);
      this.birds.push(bird);
      this.tweens.add({ targets: bird, y: placement.y + 22, x: placement.x + (index % 2 ? -35 : 35), duration: 1800 + index * 350, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    }
  }

  update(time: number, delta: number): void {
    this.world?.update(delta, time, 640, null);
    for (const [index, bird] of this.birds.entries()) bird.setTexture(`bird-${index === 1 ? 'goldschnabel' : index === 2 ? 'schnellfeder' : 'moorflatterer'}-${Math.floor(time / 130) % 2 ? 'flap' : 'idle'}`);
  }

  shutdown(): void {
    this.world?.destroy(); this.world = null;
    for (const bird of this.birds) bird.destroy();
    this.birds = [];
  }
}
