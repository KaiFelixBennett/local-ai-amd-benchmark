/**
 * Boot scene: generates every procedural texture once, registers flap
 * animations and hands over to the menu backdrop.
 */

import { BOSSES, BIRDS } from "../../config/birds";
import { generateBirdTextures, generateBossTextures } from "../textures/BirdTextures";
import { generateGunTextures } from "../textures/GunTextures";
import { generateEnvTextures } from "../textures/EnvTextures";
import { generateMapTextures } from "../textures/MapTextures";
import { generateParticleTextures } from "../textures/ParticleTextures";

export class BootScene extends Phaser.Scene {
  constructor() {
    super("boot");
  }

  create(): void {
    const birdList = Object.values(BIRDS);
    generateBirdTextures(this, birdList);
    generateBossTextures(this, Object.values(BOSSES));
    generateEnvTextures(this);
    generateMapTextures(this);
    generateParticleTextures(this);
    generateGunTextures(this);

    // Flap animations: 3 wing phases at a snappy framerate.
    for (const def of birdList) {
      const key = `flap_${def.id}`;
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: [
          { key: `bird_${def.id}_0` },
          { key: `bird_${def.id}_1` },
          { key: `bird_${def.id}_2` },
        ],
        frameRate: def.id === "schnellfeder" ? 18 : def.id === "schwarm" ? 16 : 10,
        repeat: -1,
      });
    }
    for (const boss of Object.values(BOSSES)) {
      const key = `flap_${boss.id}`;
      if (this.anims.exists(key)) continue;
      this.anims.create({
        key,
        frames: [
          { key: `boss_${boss.id}_0` },
          { key: `boss_${boss.id}_1` },
          { key: `boss_${boss.id}_2` },
        ],
        frameRate: 8,
        repeat: -1,
      });
    }

    this.scene.start("menu");
  }
}