/**
 * Animated menu backdrop: parallax of the selected map, idle birds drifting
 * across, weather sparkle. The HTML overlay sits on top of this scene.
 */

import { MAPS, type MapId } from "../../config/maps";
import { BIRDS } from "../../config/birds";
import { buildBackdrop, type BackdropHandle } from "../Backdrop";
import { bus } from "../../core/bus";

interface IdleBird {
  sprite: Phaser.GameObjects.Sprite;
  vx: number;
  vy: number;
  bobPhase: number;
}

export class MenuScene extends Phaser.Scene {
  private backdrop!: BackdropHandle;
  private idleBirds: IdleBird[] = [];
  private weatherGfx?: Phaser.GameObjects.Particles.ParticleEmitter;
  private unsubMap?: () => void;
  private mapId: MapId = "nebelmoor";

  constructor() {
    super("menu");
  }

  init(data: { map?: MapId }): void {
    this.mapId = data.map ?? "nebelmoor";
  }

  create(): void {
    const W = this.scale.width;
    const H = this.scale.height;
    this.backdrop = buildBackdrop(this, this.mapId);

    // Idle birds for atmosphere.
    const ids = Object.keys(BIRDS) as (keyof typeof BIRDS)[];
    for (let i = 0; i < 4; i++) {
      const id = ids[(i * 3 + 1) % ids.length];
      const def = BIRDS[id];
      const fromLeft = i % 2 === 0;
      const sprite = this.add
        .sprite(fromLeft ? -60 : W + 60, 120 + Math.random() * 300, `bird_${id}_1`)
        .setScale(def.scale * 0.8)
        .setDepth(5)
        .setAlpha(0.9);
      if (!fromLeft) sprite.setFlipX(true);
      sprite.play(`flap_${id}`);
      this.idleBirds.push({
        sprite,
        vx: (fromLeft ? 1 : -1) * (40 + Math.random() * 60),
        vy: (Math.random() - 0.5) * 12,
        bobPhase: Math.random() * Math.PI * 2,
      });
    }

    // Weather flourish per map.
    const map = MAPS[this.mapId];
    if (map.weather === "fireflies") {
      this.weatherGfx = this.add.particles(0, 0, "p_spark", {
        x: { min: 0, max: W },
        y: { min: H * 0.4, max: H },
        lifespan: 4000,
        speedY: { min: -14, max: -4 },
        speedX: { min: -8, max: 8 },
        scale: { start: 0.5, end: 0 },
        alpha: { start: 0.8, end: 0 },
        frequency: 220,
        tint: 0xd8ff9a,
      });
      this.weatherGfx.setDepth(6);
    } else if (map.weather === "rain") {
      this.weatherGfx = this.add.particles(0, 0, "p_rain", {
        x: { min: 0, max: W + 200 },
        y: -20,
        lifespan: 1600,
        speedY: { min: 500, max: 640 },
        speedX: { min: -160, max: -100 },
        scale: 1,
        alpha: 0.5,
        frequency: 26,
      });
      this.weatherGfx.setDepth(6);
    }

    this.unsubMap = bus.on("menu:map", ({ mapId }) => {
      this.mapId = mapId;
      this.scene.restart({ map: mapId });
    });

    this.events.once("shutdown", () => {
      this.unsubMap?.();
      this.idleBirds = [];
    });
  }

  update(time: number, delta: number): void {
    const dt = delta / 1000;
    const W = this.scale.width;
    this.backdrop.update(dt, 0.2);
    for (const bird of this.idleBirds) {
      bird.bobPhase += dt * 2;
      bird.sprite.x += bird.vx * dt;
      bird.sprite.y += (bird.vy + Math.sin(bird.bobPhase) * 10) * dt;
      if (bird.sprite.x < -80 || bird.sprite.x > W + 80) {
        // Wrap around with a new random altitude.
        bird.sprite.x = bird.vx > 0 ? -70 : W + 70;
        bird.sprite.y = 100 + Math.random() * 340;
      }
    }
    void time;
  }
}