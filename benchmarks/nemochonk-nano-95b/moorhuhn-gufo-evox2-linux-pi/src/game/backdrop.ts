import type Phaser from 'phaser';
import { SeededRandom } from '../core/rng';
import type { LocationId } from '../core/types';

export class Backdrop {
  readonly far: Phaser.GameObjects.Image;
  readonly mid: Phaser.GameObjects.Image;
  readonly foreground: Phaser.GameObjects.Graphics;
  private readonly location: LocationId;
  private time = 0;

  constructor(scene: Phaser.Scene, location: LocationId) {
    this.location = location;
    const farKey = `backdrop-far-${location}`;
    const midKey = `backdrop-mid-${location}`;
    this.far = scene.add.image(640, 360, this.makeFarTexture(scene, farKey, location));
    this.far.setScale(1.045);
    this.mid = scene.add.image(640, 360, this.makeMidTexture(scene, midKey, location));
    this.mid.setScale(1.045);
    this.foreground = scene.add.graphics();
    this.drawForeground();
  }

  update(delta: number, pointerX: number, pointerY: number): void {
    this.time += delta;
    const reducedX = (pointerX - 640) * -0.006;
    const reducedY = (pointerY - 360) * -0.003;
    this.far.setPosition(640 + reducedX, 360 + reducedY);
    this.mid.setPosition(640 - reducedX * 1.8, 360 - reducedY * 1.5);
    this.foreground.setAlpha(0.96 + Math.sin(this.time * 0.001) * 0.02);
  }

  destroy(): void {
    this.far.destroy();
    this.mid.destroy();
    this.foreground.destroy();
  }

  private makeFarTexture(scene: Phaser.Scene, key: string, location: LocationId): string {
    if (scene.textures.exists(key)) return key;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return key;
    const random = new SeededRandom(
      location === 'fen' ? 1123 : location === 'cliffs' ? 7727 : 9901,
    );
    const palettes = {
      fen: ['#243d49', '#d88c62', '#e9b36d'],
      cliffs: ['#14283a', '#59788a', '#9db4b4'],
      moon: ['#11152e', '#37375f', '#b7a6e8'],
    } as const;
    const palette = palettes[location];
    const gradient = ctx.createLinearGradient(0, 0, 0, 720);
    gradient.addColorStop(0, palette[0]);
    gradient.addColorStop(0.62, palette[1]);
    gradient.addColorStop(1, palette[2]);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 1280, 720);

    if (location !== 'fen') {
      for (let index = 0; index < 90; index += 1) {
        const x = random.range(0, 1280);
        const y = random.range(0, 390);
        ctx.globalAlpha = random.range(0.15, 0.75);
        ctx.fillStyle = location === 'moon' ? '#e5dcff' : '#d5e5e4';
        ctx.fillRect(x, y, random.range(1, 2.5), random.range(1, 2.5));
      }
      ctx.globalAlpha = 1;
    }
    const orbX = location === 'fen' ? 1000 : location === 'cliffs' ? 190 : 925;
    const orbY = location === 'fen' ? 155 : location === 'cliffs' ? 130 : 145;
    const orbRadius = location === 'moon' ? 82 : 58;
    const glow = ctx.createRadialGradient(orbX, orbY, 5, orbX, orbY, orbRadius * 2.8);
    glow.addColorStop(0, location === 'fen' ? 'rgba(255,220,146,.65)' : 'rgba(221,215,255,.35)');
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(orbX - 250, orbY - 250, 500, 500);
    ctx.fillStyle = location === 'fen' ? '#ffd58b' : location === 'moon' ? '#e5ddff' : '#b9c8c5';
    ctx.beginPath();
    ctx.arc(orbX, orbY, orbRadius, 0, Math.PI * 2);
    ctx.fill();
    if (location === 'moon') {
      ctx.fillStyle = 'rgba(113,105,151,.22)';
      ctx.beginPath();
      ctx.arc(orbX - 24, orbY - 18, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(orbX + 28, orbY + 22, 22, 0, Math.PI * 2);
      ctx.fill();
    }

    // Soft, layered cloud banks.
    for (let index = 0; index < 16; index += 1) {
      const x = random.range(-100, 1380);
      const y = random.range(45, 330);
      const width = random.range(100, 280);
      const height = random.range(18, 50);
      ctx.fillStyle =
        location === 'fen'
          ? `rgba(238,190,151,${random.range(0.035, 0.12)})`
          : `rgba(18,29,43,${random.range(0.08, 0.25)})`;
      ctx.beginPath();
      ctx.ellipse(x, y, width, height, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(
        x + width * 0.25,
        y - height * 0.45,
        width * 0.55,
        height * 0.8,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    // Distant hills and tree line.
    const hill = (base: number, color: string, amplitude: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, 720);
      ctx.lineTo(0, base);
      for (let x = 0; x <= 1280; x += 80) {
        const y =
          base + Math.sin(x * 0.009 + base) * amplitude + Math.sin(x * 0.021) * amplitude * 0.25;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(1280, 720);
      ctx.closePath();
      ctx.fill();
    };
    hill(410, location === 'fen' ? '#52645b' : location === 'cliffs' ? '#344e58' : '#292d4b', 48);
    hill(485, location === 'fen' ? '#3e554e' : location === 'cliffs' ? '#263f49' : '#202641', 38);

    // Water / sea with hand-drawn highlights.
    const water = ctx.createLinearGradient(0, 480, 0, 720);
    water.addColorStop(
      0,
      location === 'fen' ? '#526f68' : location === 'cliffs' ? '#294c5b' : '#252c4c',
    );
    water.addColorStop(
      1,
      location === 'fen' ? '#263f43' : location === 'cliffs' ? '#172f40' : '#171c35',
    );
    ctx.fillStyle = water;
    ctx.fillRect(0, 490, 1280, 230);
    for (let index = 0; index < 100; index += 1) {
      const y = random.range(500, 710);
      const x = random.range(0, 1280);
      const length = random.range(10, 100);
      ctx.strokeStyle =
        location === 'moon'
          ? `rgba(174,158,230,${random.range(0.05, 0.2)})`
          : `rgba(197,220,198,${random.range(0.04, 0.18)})`;
      ctx.lineWidth = random.range(1, 3);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + length, y + random.range(-2, 2));
      ctx.stroke();
    }

    if (location === 'fen') this.drawFen(ctx, random);
    if (location === 'cliffs') this.drawCliffs(ctx, random);
    if (location === 'moon') this.drawMoon(ctx, random);

    // Fine deterministic grain gives the flat shapes a painted surface.
    for (let index = 0; index < 1500; index += 1) {
      ctx.fillStyle = `rgba(255,244,214,${random.range(0.008, 0.035)})`;
      ctx.fillRect(random.range(0, 1280), random.range(0, 720), 1, 1);
    }
    scene.textures.addCanvas(key, canvas);
    return key;
  }

  private drawFen(ctx: CanvasRenderingContext2D, random: SeededRandom): void {
    ctx.fillStyle = '#2d4540';
    for (let index = 0; index < 22; index += 1) {
      const x = random.range(0, 1280);
      const y = random.range(405, 490);
      const h = random.range(25, 85);
      ctx.fillRect(x, y - h, 4, h);
      ctx.beginPath();
      ctx.ellipse(x + 2, y - h, 5, 14, -0.2, 0, Math.PI * 2);
      ctx.fill();
    }
    // Crooked wooden jetty.
    ctx.fillStyle = '#6d4d3b';
    ctx.fillRect(40, 565, 300, 18);
    ctx.fillRect(70, 580, 13, 100);
    ctx.fillRect(285, 580, 13, 100);
    ctx.strokeStyle = '#a27a52';
    ctx.lineWidth = 3;
    for (let x = 50; x < 335; x += 35) {
      ctx.beginPath();
      ctx.moveTo(x, 565);
      ctx.lineTo(x + 10, 582);
      ctx.stroke();
    }
    ctx.fillStyle = '#233b37';
    for (let index = 0; index < 65; index += 1) {
      const x = random.range(0, 1280);
      const y = random.range(570, 730);
      const h = random.range(20, 100);
      ctx.strokeStyle = index % 3 === 0 ? '#819064' : '#4f6b51';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 8, y - h * 0.5, x + random.range(-15, 15), y - h);
      ctx.stroke();
    }
  }

  private drawCliffs(ctx: CanvasRenderingContext2D, random: SeededRandom): void {
    ctx.fillStyle = '#1c303a';
    ctx.beginPath();
    ctx.moveTo(930, 720);
    ctx.lineTo(1010, 370);
    ctx.lineTo(1100, 315);
    ctx.lineTo(1280, 350);
    ctx.lineTo(1280, 720);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#31464b';
    ctx.beginPath();
    ctx.moveTo(0, 720);
    ctx.lineTo(0, 540);
    ctx.lineTo(180, 465);
    ctx.lineTo(330, 520);
    ctx.lineTo(430, 720);
    ctx.closePath();
    ctx.fill();
    // Lighthouse silhouette and beam.
    ctx.fillStyle = '#d7d0b7';
    ctx.beginPath();
    ctx.moveTo(1080, 340);
    ctx.lineTo(1135, 340);
    ctx.lineTo(1150, 160);
    ctx.lineTo(1065, 160);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a85750';
    ctx.fillRect(1070, 230, 75, 28);
    ctx.fillRect(1063, 285, 86, 25);
    ctx.fillStyle = '#263b43';
    ctx.fillRect(1055, 145, 95, 18);
    ctx.fillRect(1070, 105, 65, 42);
    ctx.fillStyle = '#ffe6a0';
    ctx.fillRect(1080, 112, 45, 27);
    const beam = ctx.createLinearGradient(1100, 125, 500, 60);
    beam.addColorStop(0, 'rgba(255,230,160,.2)');
    beam.addColorStop(1, 'rgba(255,230,160,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(1100, 115);
    ctx.lineTo(400, 20);
    ctx.lineTo(400, 180);
    ctx.closePath();
    ctx.fill();
    for (let index = 0; index < 25; index += 1) {
      const x = random.range(0, 1280);
      const y = random.range(520, 710);
      ctx.strokeStyle = 'rgba(174,218,214,.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 20, y - 8, x + 45, y);
      ctx.stroke();
    }
  }

  private drawMoon(ctx: CanvasRenderingContext2D, random: SeededRandom): void {
    // Twisted trees and luminous plants.
    for (let index = 0; index < 14; index += 1) {
      const x = random.range(0, 1280);
      const y = random.range(470, 590);
      const h = random.range(70, 180);
      ctx.strokeStyle = '#171b32';
      ctx.lineWidth = random.range(5, 12);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + 30, y - h * 0.5, x - 10, y - h);
      ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x + 8, y - h * 0.55);
      ctx.lineTo(x + 45, y - h * 0.8);
      ctx.stroke();
    }
    for (let index = 0; index < 55; index += 1) {
      const x = random.range(0, 1280);
      const y = random.range(540, 720);
      const glow = ctx.createRadialGradient(x, y, 0, x, y, 18);
      glow.addColorStop(0, 'rgba(174,255,208,.35)');
      glow.addColorStop(1, 'rgba(174,255,208,0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 18, y - 18, 36, 36);
      ctx.fillStyle = '#b9f5cf';
      ctx.fillRect(x - 1, y - 1, 3, 3);
    }
  }

  private makeMidTexture(scene: Phaser.Scene, key: string, location: LocationId): string {
    if (scene.textures.exists(key)) return key;
    const canvas = document.createElement('canvas');
    canvas.width = 1280;
    canvas.height = 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return key;
    const random = new SeededRandom(location === 'fen' ? 441 : location === 'cliffs' ? 882 : 1291);
    // Transparent middle-ground silhouettes create real parallax depth.
    for (let index = 0; index < 34; index += 1) {
      const side = index % 2 === 0 ? random.range(-30, 180) : random.range(1100, 1310);
      const x = side;
      const y = random.range(480, 690);
      const h = random.range(45, 150);
      ctx.strokeStyle =
        location === 'moon' ? '#171b31' : location === 'cliffs' ? '#1d343c' : '#2c493e';
      ctx.lineWidth = random.range(3, 8);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(
        x + random.range(-25, 25),
        y - h * 0.5,
        x + random.range(-20, 20),
        y - h,
      );
      ctx.stroke();
      if (index % 4 === 0) {
        ctx.fillStyle = location === 'moon' ? '#9ce6bd' : '#8c9b65';
        ctx.beginPath();
        ctx.ellipse(x, y - h, 6, 18, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    scene.textures.addCanvas(key, canvas);
    return key;
  }

  private drawForeground(): void {
    const g = this.foreground;
    const color =
      this.location === 'moon' ? 0x171b31 : this.location === 'cliffs' ? 0x1b333b : 0x29483c;
    // Large foreground reeds frame the playfield without covering the center.
    for (let side = 0; side < 2; side += 1) {
      for (let index = 0; index < 13; index += 1) {
        const x = side === 0 ? 12 + index * 10 : 1268 - index * 10;
        const y = 720;
        const h = 85 + (index % 5) * 24;
        g.lineStyle(5 + (index % 3), color, 1);
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (side === 0 ? 18 : -18), y - h * 0.5);
        g.lineTo(x + (side === 0 ? 5 : -5), y - h);
        g.strokePath();
        if (index % 3 === 0) {
          g.fillStyle(this.location === 'moon' ? 0x9ce6bd : 0x819064, 0.85);
          g.fillEllipse(x + (side === 0 ? 5 : -5), y - h, 8, 25);
        }
      }
    }
    g.fillStyle(color, 1);
    g.fillTriangle(0, 720, 0, 650, 150, 720);
    g.fillTriangle(1280, 720, 1280, 650, 1130, 720);
  }
}
