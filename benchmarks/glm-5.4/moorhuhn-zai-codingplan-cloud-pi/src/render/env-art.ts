/**
 * Prozedurale Grafiken für interaktive Umgebungsobjekte.
 */
import { makeCanvas, rr } from './textures';

type Ctx = CanvasRenderingContext2D;

function wood(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  light: string,
  dark: string,
  r = 4,
): void {
  const g = ctx.createLinearGradient(x, y, x, y + h);
  g.addColorStop(0, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = '#2b1a0c';
  ctx.lineWidth = 3;
  ctx.stroke();
}

function metal(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  light: string,
  dark: string,
  r = 4,
): void {
  const g = ctx.createLinearGradient(x, y, x + w, y);
  g.addColorStop(0, dark);
  g.addColorStop(0.4, light);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  rr(ctx, x, y, w, h, r);
  ctx.fill();
  ctx.strokeStyle = '#1c1e22';
  ctx.lineWidth = 3;
  ctx.stroke();
}

export type EnvArt = {
  key: string;
  canvas: HTMLCanvasElement;
  /** Ankerpunkt relativ (0..1) für Positionierung am Boden. */
  originX: number;
  originY: number;
  /** Trefferradius in px. */
  radius: number;
};

const builders: Record<string, () => EnvArt> = {
  windmill_tower: () => {
    const W = 220;
    const H = 520;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.beginPath();
    ctx.moveTo(60, H);
    ctx.lineTo(88, 120);
    ctx.lineTo(132, 120);
    ctx.lineTo(170, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(60, 0, 170, 0);
    g.addColorStop(0, '#6b4423');
    g.addColorStop(0.5, '#9c6b3c');
    g.addColorStop(1, '#5a3a1e');
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Bretter
    ctx.strokeStyle = 'rgba(43,26,12,0.5)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 6; i++) {
      const y = 120 + i * 66;
      ctx.beginPath();
      ctx.moveTo(88 - i * 4 + 8, y);
      ctx.lineTo(132 + i * 4 + 8, y);
      ctx.stroke();
    }
    // Tür & Fenster
    ctx.fillStyle = '#2b1a0c';
    rr(ctx, 96, H - 110, 48, 110, 10);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(112, 220, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Kappe
    ctx.fillStyle = '#7a2e2e';
    ctx.beginPath();
    ctx.moveTo(76, 120);
    ctx.lineTo(110, 70);
    ctx.lineTo(146, 120);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    return { key: 'windmill_tower', canvas, originX: 0.5, originY: 1, radius: 90 };
  },
  windmill_blades: () => {
    const S = 460;
    const { canvas, ctx } = makeCanvas(S, S);
    ctx.translate(S / 2, S / 2);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.fillStyle = '#d8c9a3';
      ctx.strokeStyle = '#2b1a0c';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-8, -20);
      ctx.lineTo(-34, -200);
      ctx.lineTo(34, -200);
      ctx.lineTo(8, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = 'rgba(43,26,12,0.5)';
      ctx.lineWidth = 2;
      for (let j = 1; j < 6; j++) {
        const y = -20 - j * 30;
        ctx.beginPath();
        ctx.moveTo(-12 - j * 3.5, y);
        ctx.lineTo(12 + j * 3.5, y);
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.fillStyle = '#4a2c10';
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();
    return { key: 'windmill_blades', canvas, originX: 0.5, originY: 0.5, radius: 0 };
  },
  weathervane: () => {
    const S = 180;
    const { canvas, ctx } = makeCanvas(S, S);
    ctx.translate(S / 2, S - 10);
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(0, -120);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-40, -120);
    ctx.lineTo(40, -120);
    ctx.moveTo(0, -140);
    ctx.lineTo(0, -100);
    ctx.stroke();
    // Pfeil
    ctx.fillStyle = '#b8472d';
    ctx.beginPath();
    ctx.moveTo(-56, -150);
    ctx.lineTo(60, -150);
    ctx.lineTo(44, -136);
    ctx.lineTo(-40, -136);
    ctx.lineTo(-56, -150);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(60, -150);
    ctx.lineTo(80, -143);
    ctx.lineTo(60, -136);
    ctx.closePath();
    ctx.fillStyle = '#2b2c30';
    ctx.fill();
    // Hahn-Silhouette
    ctx.fillStyle = '#e6b422';
    ctx.beginPath();
    ctx.arc(-30, -160, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-38, -168);
    ctx.lineTo(-44, -178);
    ctx.lineTo(-34, -172);
    ctx.closePath();
    ctx.fill();
    return { key: 'weathervane', canvas, originX: 0.5, originY: 1, radius: 70 };
  },
  lantern: () => {
    const W = 80;
    const H = 300;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(40, H);
    ctx.lineTo(40, 70);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(40, 70);
    ctx.quadraticCurveTo(40, 40, 70, 40);
    ctx.stroke();
    metal(ctx, 58, 40, 18, 10, '#777', '#333');
    // Lampe
    ctx.fillStyle = 'rgba(255,200,110,0.95)';
    ctx.beginPath();
    ctx.moveTo(66, 52);
    ctx.lineTo(66, 96);
    ctx.moveTo(0, 0);
    ctx.closePath();
    const g = ctx.createRadialGradient(67, 75, 2, 67, 75, 24);
    g.addColorStop(0, '#fff3c4');
    g.addColorStop(0.6, '#ffc23d');
    g.addColorStop(1, 'rgba(255,150,40,0.2)');
    ctx.fillStyle = g;
    ctx.fillRect(52, 52, 30, 44);
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 3;
    ctx.strokeRect(52, 52, 30, 44);
    ctx.beginPath();
    ctx.moveTo(50, 52);
    ctx.lineTo(67, 40);
    ctx.lineTo(84, 52);
    ctx.stroke();
    return { key: 'lantern', canvas, originX: 0.5, originY: 1, radius: 40 };
  },
  can: () => {
    const W = 40;
    const H = 60;
    const { canvas, ctx } = makeCanvas(W, H);
    metal(ctx, 4, 8, 32, 48, '#c0c6cc', '#6a7076', 5);
    ctx.fillStyle = '#d94f3a';
    rr(ctx, 4, 22, 32, 20, 0);
    ctx.fill();
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath();
    ctx.ellipse(20, 8, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 2;
    ctx.stroke();
    return { key: 'can', canvas, originX: 0.5, originY: 1, radius: 28 };
  },
  fence: () => {
    const W = 520;
    const H = 140;
    const { canvas, ctx } = makeCanvas(W, H);
    for (let i = 0; i < 6; i++) {
      const x = 20 + i * 96;
      wood(ctx, x, 30, 22, 110, '#a0754a', '#5a3a1e');
      ctx.beginPath();
      ctx.moveTo(x, 30);
      ctx.lineTo(x + 11, 14);
      ctx.lineTo(x + 22, 30);
      ctx.closePath();
      ctx.fillStyle = '#a0754a';
      ctx.fill();
      ctx.strokeStyle = '#2b1a0c';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    wood(ctx, 0, 50, W, 14, '#b58755', '#6b4423', 2);
    wood(ctx, 0, 96, W, 14, '#b58755', '#6b4423', 2);
    return { key: 'fence', canvas, originX: 0.5, originY: 1, radius: 0 };
  },
  sign: () => {
    const W = 160;
    const H = 200;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 70, 80, 20, 120, '#7a5230', '#3e2814');
    wood(ctx, 10, 20, 140, 70, '#c9a06a', '#7a5230', 6);
    ctx.strokeStyle = '#3e2814';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(30, 42);
    ctx.lineTo(130, 42);
    ctx.moveTo(30, 60);
    ctx.lineTo(110, 60);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(62,40,20,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(100, 22);
    ctx.lineTo(90, 88);
    ctx.stroke();
    return { key: 'sign', canvas, originX: 0.5, originY: 1, radius: 70 };
  },
  bell: () => {
    const W = 90;
    const H = 120;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(45, 0);
    ctx.lineTo(45, 20);
    ctx.stroke();
    const g = ctx.createLinearGradient(10, 20, 80, 110);
    g.addColorStop(0, '#ffe08a');
    g.addColorStop(0.5, '#e6b422');
    g.addColorStop(1, '#8a6408');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(45, 20);
    ctx.bezierCurveTo(20, 24, 14, 60, 10, 96);
    ctx.lineTo(80, 96);
    ctx.bezierCurveTo(76, 60, 70, 24, 45, 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#5a4108';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#5a4108';
    rr(ctx, 6, 92, 78, 10, 4);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(45, 110, 7, 0, Math.PI * 2);
    ctx.fill();
    return { key: 'bell', canvas, originX: 0.5, originY: 0, radius: 56 };
  },
  scarecrow: () => {
    const W = 200;
    const H = 300;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 92, 60, 16, 240, '#8a5a2b', '#4a2c10');
    wood(ctx, 20, 100, 160, 14, '#8a5a2b', '#4a2c10');
    // Hemd
    ctx.fillStyle = '#7a2e5a';
    ctx.beginPath();
    ctx.moveTo(40, 112);
    ctx.lineTo(160, 112);
    ctx.lineTo(150, 200);
    ctx.lineTo(50, 200);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#3b1428';
    ctx.lineWidth = 3;
    ctx.stroke();
    // Kopf (Sack)
    ctx.fillStyle = '#d9b98a';
    ctx.beginPath();
    ctx.ellipse(100, 70, 42, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#6b4a24';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#2b1a0c';
    ctx.beginPath();
    ctx.arc(84, 64, 6, 0, Math.PI * 2);
    ctx.arc(116, 64, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(84, 90);
    ctx.quadraticCurveTo(100, 100, 116, 90);
    ctx.stroke();
    // Hut
    ctx.fillStyle = '#b8472d';
    ctx.beginPath();
    ctx.ellipse(100, 36, 56, 12, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a2214';
    ctx.stroke();
    rr(ctx, 70, 4, 60, 34, 10);
    ctx.fillStyle = '#c9563a';
    ctx.fill();
    ctx.stroke();
    // Stroh
    ctx.strokeStyle = '#e6c35a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      ctx.beginPath();
      ctx.moveTo(50 + i * 11, 200);
      ctx.lineTo(44 + i * 12, 230);
      ctx.stroke();
    }
    return { key: 'scarecrow', canvas, originX: 0.5, originY: 1, radius: 90 };
  },
  pumpkin: () => {
    const W = 130;
    const H = 110;
    const { canvas, ctx } = makeCanvas(W, H);
    for (const dx of [-26, 0, 26]) {
      const g = ctx.createRadialGradient(65 + dx - 6, 62, 4, 65 + dx, 62, 44);
      g.addColorStop(0, '#ffae5c');
      g.addColorStop(1, dx === 0 ? '#e8652b' : '#c94f1e');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(65 + dx, 64, dx === 0 ? 34 : 24, 40, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6b2a08';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(65, 64, 58, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    wood(ctx, 58, 8, 14, 24, '#6b8a3a', '#3a5218', 4);
    // Gesicht
    ctx.fillStyle = '#3b1404';
    ctx.beginPath();
    ctx.moveTo(44, 56);
    ctx.lineTo(58, 62);
    ctx.lineTo(46, 68);
    ctx.closePath();
    ctx.moveTo(86, 56);
    ctx.lineTo(72, 62);
    ctx.lineTo(84, 68);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(44, 82);
    ctx.lineTo(54, 90);
    ctx.lineTo(65, 84);
    ctx.lineTo(76, 90);
    ctx.lineTo(86, 82);
    ctx.lineTo(65, 78);
    ctx.closePath();
    ctx.fill();
    return { key: 'pumpkin', canvas, originX: 0.5, originY: 1, radius: 60 };
  },
  mushroom: () => {
    const W = 110;
    const H = 100;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#f1e6cc';
    rr(ctx, 44, 50, 22, 46, 8);
    ctx.fill();
    ctx.strokeStyle = '#5a4a30';
    ctx.lineWidth = 3;
    ctx.stroke();
    const g = ctx.createRadialGradient(55, 30, 4, 55, 38, 50);
    g.addColorStop(0, '#ff7b6b');
    g.addColorStop(1, '#c93b2e');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(55, 40, 50, 34, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff5e0';
    const dots: [number, number, number][] = [
      [30, 26, 6],
      [58, 16, 7],
      [80, 30, 5],
    ];
    for (const [x, y, r] of dots) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return { key: 'mushroom', canvas, originX: 0.5, originY: 1, radius: 52 };
  },
  glowShroom: () => {
    const W = 110;
    const H = 100;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#cfe9ff';
    rr(ctx, 44, 50, 22, 46, 8);
    ctx.fill();
    ctx.strokeStyle = '#2b4a66';
    ctx.lineWidth = 3;
    ctx.stroke();
    const g = ctx.createRadialGradient(55, 30, 4, 55, 38, 50);
    g.addColorStop(0, '#c8fbff');
    g.addColorStop(1, '#2bb8d9');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(55, 40, 50, 34, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#9df5ff';
    for (const [x, y, r] of [
      [30, 26, 6],
      [58, 16, 7],
      [80, 30, 5],
    ] as [number, number, number][]) {
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    return { key: 'glowShroom', canvas, originX: 0.5, originY: 1, radius: 52 };
  },
  bucket: () => {
    const W = 70;
    const H = 90;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.strokeStyle = '#5a4a30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(35, 28, 28, Math.PI, 0);
    ctx.stroke();
    const g = ctx.createLinearGradient(8, 0, 62, 0);
    g.addColorStop(0, '#4a4e52');
    g.addColorStop(0.5, '#9aa0a6');
    g.addColorStop(1, '#3e4246');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(8, 28);
    ctx.lineTo(62, 28);
    ctx.lineTo(56, 88);
    ctx.lineTo(14, 88);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(10, 44);
    ctx.lineTo(60, 44);
    ctx.stroke();
    return { key: 'bucket', canvas, originX: 0.5, originY: 0, radius: 40 };
  },
  tree: () => {
    const W = 520;
    const H = 760;
    const { canvas, ctx } = makeCanvas(W, H);
    // Stamm
    const g = ctx.createLinearGradient(120, 0, 360, 0);
    g.addColorStop(0, '#3e2814');
    g.addColorStop(0.5, '#7a5230');
    g.addColorStop(1, '#3e2814');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(110, H);
    ctx.bezierCurveTo(140, 500, 150, 360, 200, 240);
    ctx.lineTo(300, 240);
    ctx.bezierCurveTo(340, 380, 380, 520, 420, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 5;
    ctx.stroke();
    // Ast
    ctx.beginPath();
    ctx.moveTo(280, 260);
    ctx.bezierCurveTo(380, 200, 440, 160, 500, 120);
    ctx.lineWidth = 36;
    ctx.strokeStyle = '#5a3a1e';
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#2b1a0c';
    ctx.stroke();
    // Höhle
    ctx.fillStyle = '#140c05';
    ctx.beginPath();
    ctx.ellipse(250, 470, 54, 76, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Rinde
    ctx.strokeStyle = 'rgba(43,26,12,0.45)';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(150 + i * 28, 560);
      ctx.quadraticCurveTo(160 + i * 28, 660, 150 + i * 32, H);
      ctx.stroke();
    }
    return { key: 'tree', canvas, originX: 0.5, originY: 1, radius: 0 };
  },
  canopy: () => {
    const S = 600;
    const { canvas, ctx } = makeCanvas(S, S);
    const blobs: [number, number, number, string][] = [
      [300, 300, 230, '#2f6b2a'],
      [170, 330, 150, '#3a7d32'],
      [430, 320, 160, '#2a6126'],
      [300, 180, 170, '#44903a'],
      [220, 220, 130, '#3f8634'],
      [390, 230, 140, '#357a2e'],
    ];
    for (const [x, y, r, c] of blobs) {
      ctx.fillStyle = c;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,230,150,0.18)';
    ctx.beginPath();
    ctx.arc(220, 170, 120, 0, Math.PI * 2);
    ctx.fill();
    return { key: 'canopy', canvas, originX: 0.5, originY: 0.5, radius: 0 };
  },
  reeds: () => {
    const W = 260;
    const H = 380;
    const { canvas, ctx } = makeCanvas(W, H);
    for (let i = 0; i < 18; i++) {
      const x = 20 + i * 13 + (i % 3) * 4;
      const h = 200 + ((i * 53) % 150);
      const lean = ((i % 5) - 2) * 14;
      ctx.strokeStyle = i % 2 ? '#5f7a2e' : '#7a9a3a';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x, H);
      ctx.quadraticCurveTo(x + lean * 0.5, H - h * 0.6, x + lean, H - h);
      ctx.stroke();
      ctx.fillStyle = '#6b4423';
      rr(ctx, x + lean - 6, H - h - 34, 12, 36, 6);
      ctx.fill();
    }
    return { key: 'reeds', canvas, originX: 0.5, originY: 1, radius: 0 };
  },
  cart: () => {
    const W = 300;
    const H = 190;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 20, 60, 200, 80, '#a0754a', '#5a3a1e', 6);
    for (let i = 1; i < 4; i++) {
      ctx.strokeStyle = 'rgba(43,26,12,0.5)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(20, 60 + i * 20);
      ctx.lineTo(220, 60 + i * 20);
      ctx.stroke();
    }
    wood(ctx, 10, 50, 220, 14, '#b58755', '#6b4423', 2);
    // Deichsel
    wood(ctx, 220, 90, 80, 12, '#8a5a2b', '#4a2c10', 2);
    // Rad
    ctx.fillStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.arc(90, 150, 38, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(90, 150, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(90, 150);
      ctx.lineTo(90 + Math.cos(a) * 26, 150 + Math.sin(a) * 26);
      ctx.stroke();
    }
    return { key: 'cart', canvas, originX: 0.5, originY: 1, radius: 100 };
  },
  wheel: () => {
    const S = 90;
    const { canvas, ctx } = makeCanvas(S, S);
    ctx.fillStyle = '#5a3a1e';
    ctx.beginPath();
    ctx.arc(45, 45, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(45, 45, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 3;
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(45, 45);
      ctx.lineTo(45 + Math.cos(a) * 28, 45 + Math.sin(a) * 28);
      ctx.stroke();
    }
    return { key: 'wheel', canvas, originX: 0.5, originY: 0.5, radius: 40 };
  },
  bottle: () => {
    const W = 36;
    const H = 100;
    const { canvas, ctx } = makeCanvas(W, H);
    const g = ctx.createLinearGradient(4, 0, 32, 0);
    g.addColorStop(0, '#2b6b3a');
    g.addColorStop(0.5, '#6fd36f');
    g.addColorStop(1, '#1e4a28');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(13, 0);
    ctx.lineTo(23, 0);
    ctx.lineTo(23, 34);
    ctx.quadraticCurveTo(32, 44, 32, 60);
    ctx.lineTo(32, 94);
    ctx.quadraticCurveTo(32, 100, 26, 100);
    ctx.lineTo(10, 100);
    ctx.quadraticCurveTo(4, 100, 4, 94);
    ctx.lineTo(4, 60);
    ctx.quadraticCurveTo(4, 44, 13, 34);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#0f2e18';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#e8dcc0';
    rr(ctx, 6, 60, 24, 20, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    rr(ctx, 8, 40, 4, 50, 2);
    ctx.fill();
    return { key: 'bottle', canvas, originX: 0.5, originY: 1, radius: 24 };
  },
  firefly: () => {
    const S = 32;
    const { canvas, ctx } = makeCanvas(S, S);
    const g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,200,1)');
    g.addColorStop(0.4, 'rgba(220,255,120,0.8)');
    g.addColorStop(1, 'rgba(220,255,120,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, S, S);
    return { key: 'firefly', canvas, originX: 0.5, originY: 0.5, radius: 22 };
  },
  ghostlight: () => {
    const W = 80;
    const H = 120;
    const { canvas, ctx } = makeCanvas(W, H);
    const g = ctx.createRadialGradient(40, 50, 4, 40, 60, 50);
    g.addColorStop(0, 'rgba(200,255,255,0.95)');
    g.addColorStop(0.5, 'rgba(120,220,255,0.55)');
    g.addColorStop(1, 'rgba(120,180,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(40, 4);
    ctx.bezierCurveTo(70, 30, 76, 80, 60, 116);
    ctx.bezierCurveTo(50, 100, 30, 100, 20, 116);
    ctx.bezierCurveTo(4, 80, 10, 30, 40, 4);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,40,80,0.8)';
    ctx.beginPath();
    ctx.ellipse(30, 56, 5, 9, 0, 0, Math.PI * 2);
    ctx.ellipse(50, 56, 5, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    return { key: 'ghostlight', canvas, originX: 0.5, originY: 0.5, radius: 40 };
  },
  lighthouse: () => {
    const W = 300;
    const H = 760;
    const { canvas, ctx } = makeCanvas(W, H);
    // Turm
    ctx.beginPath();
    ctx.moveTo(80, H);
    ctx.lineTo(112, 160);
    ctx.lineTo(188, 160);
    ctx.lineTo(220, H);
    ctx.closePath();
    const g = ctx.createLinearGradient(80, 0, 220, 0);
    g.addColorStop(0, '#c9c3b8');
    g.addColorStop(0.5, '#f3efe6');
    g.addColorStop(1, '#b2aba0');
    ctx.fillStyle = g;
    ctx.fill();
    // Rote Streifen
    ctx.save();
    ctx.clip();
    ctx.fillStyle = '#c94b3a';
    for (let i = 0; i < 3; i++) ctx.fillRect(60, 240 + i * 180, 200, 60);
    ctx.restore();
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 4;
    ctx.stroke();
    // Galerie
    ctx.fillStyle = '#3b3c40';
    rr(ctx, 96, 150, 108, 14, 3);
    ctx.fill();
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 3;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.moveTo(102 + i * 20, 150);
      ctx.lineTo(102 + i * 20, 120);
      ctx.stroke();
    }
    rr(ctx, 96, 116, 108, 6, 2);
    ctx.fill();
    // Laterne
    ctx.fillStyle = '#ffe08a';
    rr(ctx, 118, 70, 64, 50, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b3c40';
    for (let i = 0; i < 3; i++) {
      ctx.fillRect(130 + i * 18, 70, 4, 50);
    }
    // Dach
    ctx.fillStyle = '#c94b3a';
    ctx.beginPath();
    ctx.moveTo(104, 70);
    ctx.lineTo(150, 20);
    ctx.lineTo(196, 70);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Tür
    ctx.fillStyle = '#2b1a0c';
    rr(ctx, 128, H - 100, 44, 100, 12);
    ctx.fill();
    return { key: 'lighthouse', canvas, originX: 0.5, originY: 1, radius: 90 };
  },
  beam: () => {
    const W = 900;
    const H = 260;
    const { canvas, ctx } = makeCanvas(W, H);
    const g = ctx.createLinearGradient(0, 0, W, 0);
    g.addColorStop(0, 'rgba(255,240,180,0.9)');
    g.addColorStop(1, 'rgba(255,240,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, H / 2 - 20);
    ctx.lineTo(W, 0);
    ctx.lineTo(W, H);
    ctx.lineTo(0, H / 2 + 20);
    ctx.closePath();
    ctx.fill();
    return { key: 'beam', canvas, originX: 0, originY: 0.5, radius: 0 };
  },
  foghorn: () => {
    const W = 160;
    const H = 120;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#5a6066';
    rr(ctx, 10, 70, 60, 44, 6);
    ctx.fill();
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(60, 80);
    ctx.lineTo(150, 20);
    ctx.lineTo(150, 50);
    ctx.lineTo(60, 108);
    ctx.closePath();
    ctx.fillStyle = '#8a9096';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#2b2c30';
    ctx.beginPath();
    ctx.arc(150, 35, 0, 0, 0);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(150, 35, 6, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    return { key: 'foghorn', canvas, originX: 0.5, originY: 1, radius: 60 };
  },
  buoy: () => {
    const W = 90;
    const H = 150;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(45, 10);
    ctx.lineTo(45, 50);
    ctx.stroke();
    const g = ctx.createLinearGradient(10, 0, 80, 0);
    g.addColorStop(0, '#8f2d2d');
    g.addColorStop(0.5, '#ff6b6b');
    g.addColorStop(1, '#8f2d2d');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(20, 50);
    ctx.lineTo(70, 50);
    ctx.lineTo(80, 140);
    ctx.lineTo(10, 140);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b2c30';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#f3efe6';
    ctx.fillRect(14, 90, 62, 18);
    ctx.strokeRect(14, 90, 62, 18);
    return { key: 'buoy', canvas, originX: 0.5, originY: 1, radius: 56 };
  },
  crates: () => {
    const W = 180;
    const H = 160;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 10, 70, 80, 80, '#b58755', '#6b4423', 4);
    wood(ctx, 96, 90, 76, 60, '#a0754a', '#5a3a1e', 4);
    wood(ctx, 40, 10, 80, 60, '#c9a06a', '#7a5230', 4);
    ctx.strokeStyle = 'rgba(43,26,12,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(14, 74);
    ctx.lineTo(86, 146);
    ctx.moveTo(100, 94);
    ctx.lineTo(168, 146);
    ctx.stroke();
    return { key: 'crates', canvas, originX: 0.5, originY: 1, radius: 90 };
  },
  stone: () => {
    const W = 100;
    const H = 200;
    const { canvas, ctx } = makeCanvas(W, H);
    const g = ctx.createLinearGradient(10, 0, 90, 0);
    g.addColorStop(0, '#4a4e58');
    g.addColorStop(0.5, '#8a9099');
    g.addColorStop(1, '#3b3f48');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(14, H);
    ctx.lineTo(10, 60);
    ctx.lineTo(30, 10);
    ctx.lineTo(70, 6);
    ctx.lineTo(92, 70);
    ctx.lineTo(86, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.strokeStyle = 'rgba(157,245,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(30, 40);
    ctx.lineTo(40, 70);
    ctx.lineTo(32, 100);
    ctx.moveTo(66, 30);
    ctx.lineTo(60, 60);
    ctx.stroke();
    return { key: 'stone', canvas, originX: 0.5, originY: 1, radius: 56 };
  },
  well: () => {
    const W = 240;
    const H = 260;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#6a7076';
    ctx.beginPath();
    ctx.ellipse(120, 200, 110, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#3b3f48';
    ctx.fillRect(14, 130, 212, 70);
    ctx.strokeStyle = '#1c1e22';
    ctx.strokeRect(14, 130, 212, 70);
    ctx.strokeStyle = 'rgba(28,30,34,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.moveTo(20 + i * 44, 130);
      ctx.lineTo(20 + i * 44, 200);
      ctx.stroke();
    }
    // Wasser
    ctx.fillStyle = '#2b5f7a';
    ctx.beginPath();
    ctx.ellipse(120, 200, 90, 24, 0, 0, Math.PI * 2);
    ctx.fill();
    // Dach
    wood(ctx, 30, 40, 12, 100, '#8a5a2b', '#4a2c10');
    wood(ctx, 198, 40, 12, 100, '#8a5a2b', '#4a2c10');
    ctx.fillStyle = '#7a2e2e';
    ctx.beginPath();
    ctx.moveTo(0, 48);
    ctx.lineTo(120, 0);
    ctx.lineTo(240, 48);
    ctx.lineTo(220, 60);
    ctx.lineTo(20, 60);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.stroke();
    wood(ctx, 30, 76, 180, 10, '#a0754a', '#5a3a1e');
    return { key: 'well', canvas, originX: 0.5, originY: 1, radius: 100 };
  },
  nestBox: () => {
    const W = 90;
    const H = 140;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 38, 60, 14, 80, '#8a5a2b', '#4a2c10');
    wood(ctx, 14, 10, 62, 60, '#a0754a', '#5a3a1e', 6);
    ctx.fillStyle = '#140c05';
    ctx.beginPath();
    ctx.arc(45, 36, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#7a2e2e';
    ctx.beginPath();
    ctx.moveTo(4, 14);
    ctx.lineTo(45, -4);
    ctx.lineTo(86, 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 3;
    ctx.stroke();
    return { key: 'nestBox', canvas, originX: 0.5, originY: 1, radius: 50 };
  },
  gate: () => {
    const W = 260;
    const H = 180;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 10, 40, 18, 140, '#a0754a', '#5a3a1e');
    wood(ctx, 232, 40, 18, 140, '#a0754a', '#5a3a1e');
    for (let i = 0; i < 5; i++) {
      const x = 44 + i * 36;
      wood(ctx, x, 70, 14, 110, '#b58755', '#6b4423', 3);
      ctx.beginPath();
      ctx.moveTo(x, 70);
      ctx.lineTo(x + 7, 58);
      ctx.lineTo(x + 14, 70);
      ctx.closePath();
      ctx.fillStyle = '#b58755';
      ctx.fill();
      ctx.strokeStyle = '#2b1a0c';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    wood(ctx, 30, 96, 200, 12, '#c9a06a', '#7a5230', 2);
    wood(ctx, 30, 140, 200, 12, '#c9a06a', '#7a5230', 2);
    return { key: 'gate', canvas, originX: 0.5, originY: 1, radius: 0 };
  },
  hut: () => {
    const W = 420;
    const H = 380;
    const { canvas, ctx } = makeCanvas(W, H);
    wood(ctx, 40, 160, 340, 220, '#8a7a6a', '#4a3e33', 4);
    ctx.strokeStyle = 'rgba(43,26,12,0.4)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(40 + i * 42, 160);
      ctx.lineTo(40 + i * 42, 380);
      ctx.stroke();
    }
    ctx.fillStyle = '#5a4a3a';
    ctx.beginPath();
    ctx.moveTo(10, 170);
    ctx.lineTo(210, 40);
    ctx.lineTo(410, 170);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#2b1a0c';
    rr(ctx, 180, 240, 60, 140, 8);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    rr(ctx, 80, 220, 60, 60, 6);
    ctx.fill();
    ctx.strokeStyle = '#2b1a0c';
    ctx.lineWidth = 3;
    ctx.strokeRect(80, 220, 60, 60);
    ctx.beginPath();
    ctx.moveTo(110, 220);
    ctx.lineTo(110, 280);
    ctx.moveTo(80, 250);
    ctx.lineTo(140, 250);
    ctx.stroke();
    return { key: 'hut', canvas, originX: 0.5, originY: 1, radius: 0 };
  },
  owl: () => {
    const W = 120;
    const H = 130;
    const { canvas, ctx } = makeCanvas(W, H);
    ctx.fillStyle = '#8a6a4a';
    ctx.beginPath();
    ctx.ellipse(60, 80, 44, 50, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#3e2814';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#d9c3a0';
    ctx.beginPath();
    ctx.ellipse(60, 92, 28, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const dx of [-18, 18]) {
      ctx.fillStyle = '#fff5e0';
      ctx.beginPath();
      ctx.arc(60 + dx, 56, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#1d1410';
      ctx.beginPath();
      ctx.arc(60 + dx, 56, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#f2b135';
    ctx.beginPath();
    ctx.moveTo(60, 60);
    ctx.lineTo(52, 74);
    ctx.lineTo(68, 74);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8a6a4a';
    for (const dx of [-24, 24]) {
      ctx.beginPath();
      ctx.moveTo(60 + dx - 10, 36);
      ctx.lineTo(60 + dx, 16);
      ctx.lineTo(60 + dx + 10, 36);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    return { key: 'owl', canvas, originX: 0.5, originY: 1, radius: 50 };
  },
  dock: () => {
    const W = 900;
    const H = 200;
    const { canvas, ctx } = makeCanvas(W, H);
    for (let i = 0; i < 10; i++) {
      wood(ctx, i * 90, 60 + (i % 2) * 3, 86, 26, i % 2 ? '#a0754a' : '#b58755', '#5a3a1e', 3);
    }
    for (const x of [60, 300, 560, 820]) {
      wood(ctx, x, 80, 22, 120, '#6b4423', '#2b1a0c');
    }
    return { key: 'dock', canvas, originX: 0.5, originY: 0.2, radius: 0 };
  },
  rock: () => {
    const W = 300;
    const H = 200;
    const { canvas, ctx } = makeCanvas(W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#7a8088');
    g.addColorStop(1, '#2f3438');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(10, H);
    ctx.lineTo(30, 120);
    ctx.lineTo(90, 40);
    ctx.lineTo(180, 20);
    ctx.lineTo(260, 90);
    ctx.lineTo(290, H);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1c1e22';
    ctx.lineWidth = 4;
    ctx.stroke();
    return { key: 'rock', canvas, originX: 0.5, originY: 1, radius: 0 };
  },
};

export function buildEnvArt(): EnvArt[] {
  return Object.values(builders).map((b) => b());
}
