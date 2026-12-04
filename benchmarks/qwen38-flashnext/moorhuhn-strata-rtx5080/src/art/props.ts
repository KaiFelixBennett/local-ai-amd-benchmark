import type { InteractableKind } from '../config/maps';
import { shade } from './palette';

/** Prozedural gezeichnete, interaktive Umgebungsobjekte (Cartoon-Stil). */

const OUTLINE = '#241d14';

/** Originelle Sprüche auf Wegweisern – pro Instanz determinisch ausgewählt */
const SIGN_GAGS = [
  'ZIEL IN 5 MIN',
  'MOORHUHN-SAI-SON',
  'ACHTUNG KURVE!',
  'RUHE, FORDE!',
  'FREIE FLÜGELSCHAU',
  'GOCKEL-TÜV OK',
  'NUR NICHT STREKN!',
  'WATTEN VERBOTEN',
];

function line(ctx: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number, color: string, width: number): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function shape(ctx: CanvasRenderingContext2D, fill: string, outline = OUTLINE, lw = 2): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (outline !== '') {
    ctx.strokeStyle = outline;
    ctx.lineWidth = lw;
    ctx.stroke();
  }
}

export function drawProp(ctx: CanvasRenderingContext2D, kind: InteractableKind, w: number, h: number): void {
  ctx.save();
  ctx.lineJoin = 'round';
  const cx = w / 2;
  switch (kind) {
    case 'windmill': {
      // Turm – Flügel separately (key windmill_blades)
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.16, h);
      ctx.lineTo(cx - w * 0.1, h * 0.35);
      ctx.lineTo(cx + w * 0.1, h * 0.35);
      ctx.lineTo(cx + w * 0.16, h);
      ctx.closePath();
      shape(ctx, '#b8ac92');
      ctx.beginPath();
      ctx.arc(cx, h * 0.32, w * 0.06, 0, Math.PI * 2);
      shape(ctx, '#6b5a42');
      break;
    }
    case 'lamp': {
      line(ctx, cx, h, cx, h * 0.3, '#4a3d2c', w * 0.06);
      ctx.beginPath();
      ctx.arc(cx, h * 0.24, w * 0.13, 0, Math.PI * 2);
      shape(ctx, '#f2d27c');
      line(ctx, cx - w * 0.09, h * 0.14, cx + w * 0.09, h * 0.14, '#4a3d2c', w * 0.05);
      break;
    }
    case 'cans': {
      line(ctx, w * 0.1, h * 0.95, w * 0.9, h * 0.95, '#6b5638', w * 0.08);
      for (let i = 0; i < 3; i++) {
        const x = cx - w * 0.24 + i * w * 0.24;
        ctx.beginPath();
        ctx.roundRect(x - w * 0.07, h * 0.6, w * 0.14, h * 0.32, 3);
        shape(ctx, i === 1 ? '#c86b4a' : '#9fb0a5');
      }
      break;
    }
    case 'sign': {
      line(ctx, cx, h, cx, h * 0.3, '#5c4a30', w * 0.07);
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.32, h * 0.26, w * 0.64, h * 0.34, 5);
      shape(ctx, '#a8875a');
      const gagIdx = Math.abs(Math.round(w * 7 + h * 13)) % SIGN_GAGS.length;
      ctx.fillStyle = '#3a2c17';
      ctx.font = `900 ${Math.max(8, Math.round(h * 0.075))}px "Baloo 2", "Comic Sans MS", cursive`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(SIGN_GAGS[gagIdx], cx, h * 0.43, w * 0.56);
      break;
    }
    case 'bell': {
      line(ctx, w * 0.15, h * 0.15, w * 0.85, h * 0.15, '#5c4a30', w * 0.07);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.2, h * 0.62);
      ctx.quadraticCurveTo(cx, h * 0.12, cx + w * 0.2, h * 0.62);
      ctx.closePath();
      shape(ctx, '#c9a24a');
      ctx.beginPath();
      ctx.arc(cx, h * 0.68, w * 0.05, 0, Math.PI * 2);
      shape(ctx, '#8a6b2e');
      break;
    }
    case 'scarecrow': {
      line(ctx, cx, h, cx, h * 0.2, '#6b5638', w * 0.06);
      line(ctx, w * 0.2, h * 0.42, w * 0.8, h * 0.42, '#6b5638', w * 0.05);
      ctx.beginPath();
      ctx.arc(cx, h * 0.24, w * 0.14, 0, Math.PI * 2);
      shape(ctx, '#c9b26b');
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.14, h * 0.16);
      ctx.lineTo(cx + w * 0.16, h * 0.12);
      ctx.lineTo(cx + w * 0.06, h * 0.2);
      ctx.closePath();
      shape(ctx, '#a03b2e');
      ctx.fillStyle = '#241d14';
      ctx.fillRect(cx - w * 0.06, h * 0.2, w * 0.03, h * 0.03);
      ctx.fillRect(cx + w * 0.03, h * 0.2, w * 0.03, h * 0.03);
      break;
    }
    case 'pumpkin': {
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.68, w * 0.32, h * 0.28, 0, 0, Math.PI * 2);
      shape(ctx, '#d97b2e');
      ctx.strokeStyle = '#a85a1c';
      ctx.lineWidth = 2;
      for (const dx of [-0.16, 0, 0.16]) {
        ctx.beginPath();
        ctx.ellipse(cx + w * dx, h * 0.68, w * 0.08, h * 0.27, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      line(ctx, cx, h * 0.4, cx, h * 0.3, '#4a6b2e', w * 0.05);
      break;
    }
    case 'mushroom': {
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.07, h * 0.5, w * 0.14, h * 0.45, 4);
      shape(ctx, '#e8dcb8');
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.5, w * 0.3, h * 0.22, 0, Math.PI, 0);
      shape(ctx, '#c0453a');
      ctx.fillStyle = '#f2e8d0';
      for (const [dx, dy] of [[-0.14, 0.42], [0.04, 0.36], [0.16, 0.44]]) {
        ctx.beginPath();
        ctx.arc(cx + w * dx, h * dy, w * 0.035, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'water': {
      // Wasserfläche mit SPRitzern – Ring-Textur, im Spiel dezent
      ctx.strokeStyle = '#bfe3ee';
      ctx.lineWidth = 3;
      for (let i = 0; i < 3; i++) {
        ctx.globalAlpha = 0.8 - i * 0.22;
        ctx.beginPath();
        ctx.ellipse(cx, h * 0.55, w * (0.18 + i * 0.12), h * (0.1 + i * 0.06), 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'bucket': {
      line(ctx, cx, h * 0.15, cx, h * 0.35, '#8a7a5c', 3);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.18, h * 0.38);
      ctx.lineTo(cx + w * 0.18, h * 0.38);
      ctx.lineTo(cx + w * 0.13, h * 0.72);
      ctx.lineTo(cx - w * 0.13, h * 0.72);
      ctx.closePath();
      shape(ctx, '#7a8894');
      ctx.strokeStyle = '#4a545c';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, h * 0.38, w * 0.16, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      break;
    }
    case 'treehollow': {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.22, h);
      ctx.quadraticCurveTo(cx - w * 0.26, h * 0.3, cx - w * 0.1, h * 0.12);
      ctx.lineTo(cx + w * 0.12, h * 0.14);
      ctx.quadraticCurveTo(cx + w * 0.28, h * 0.45, cx + w * 0.2, h);
      ctx.closePath();
      shape(ctx, '#6b5238');
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.55, w * 0.11, h * 0.16, 0, 0, Math.PI * 2);
      shape(ctx, '#1e150c', '');
      break;
    }
    case 'reeds': {
      for (let i = 0; i < 7; i++) {
        const x = w * 0.2 + i * w * 0.09;
        line(ctx, x, h, x + (i - 3) * 3, h * (0.18 + (i % 3) * 0.1), '#77813f', 3);
        ctx.fillStyle = '#8a7238';
        ctx.beginPath();
        ctx.ellipse(x + (i - 3) * 3, h * (0.16 + (i % 3) * 0.1), 3, h * 0.06, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'wagon': {
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.3, h * 0.42, w * 0.6, h * 0.28, 4);
      shape(ctx, '#8a5f38');
      ctx.fillStyle = '#3a2c1a';
      ctx.beginPath();
      ctx.arc(cx - w * 0.18, h * 0.78, w * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx + w * 0.18, h * 0.78, w * 0.11, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a8875a';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx - w * 0.18, h * 0.78, w * 0.06, 0, Math.PI * 2);
      ctx.moveTo(cx + w * 0.24, h * 0.78);
      ctx.arc(cx + w * 0.18, h * 0.78, w * 0.06, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'weathervane': {
      line(ctx, cx, h * 0.9, cx, h * 0.25, '#3a4450', 4);
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.22, h * 0.3);
      ctx.lineTo(cx + w * 0.14, h * 0.3);
      ctx.lineTo(cx + w * 0.24, h * 0.24);
      ctx.lineTo(cx + w * 0.24, h * 0.38);
      ctx.lineTo(cx + w * 0.14, h * 0.32);
      ctx.lineTo(cx - w * 0.22, h * 0.36);
      ctx.closePath();
      shape(ctx, '#5a6674');
      break;
    }
    case 'bottle': {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.09, h * 0.9);
      ctx.lineTo(cx - w * 0.09, h * 0.5);
      ctx.lineTo(cx - w * 0.03, h * 0.36);
      ctx.lineTo(cx - w * 0.03, h * 0.18);
      ctx.lineTo(cx + w * 0.03, h * 0.18);
      ctx.lineTo(cx + w * 0.03, h * 0.36);
      ctx.lineTo(cx + w * 0.09, h * 0.5);
      ctx.lineTo(cx + w * 0.09, h * 0.9);
      ctx.closePath();
      shape(ctx, '#4a8a5c');
      break;
    }
    case 'fireflies': {
      ctx.fillStyle = '#1e2a20';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(w * (0.25 + i * 0.12), h * (0.4 + (i % 2) * 0.25), w * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = '#e8f28a';
      for (const [fx, fy] of [[0.3, 0.35], [0.5, 0.55], [0.66, 0.3], [0.42, 0.7], [0.72, 0.62]]) {
        ctx.beginPath();
        ctx.arc(w * fx, h * fy, w * 0.025, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'wisp': {
      ctx.shadowColor = '#9fe8d8';
      ctx.shadowBlur = w * 0.3;
      ctx.fillStyle = '#bdf5e4';
      ctx.beginPath();
      ctx.arc(cx, h * 0.45, w * 0.16, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8fff6';
      ctx.beginPath();
      ctx.arc(cx - w * 0.04, h * 0.41, w * 0.07, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'lighthouse': {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.2, h);
      ctx.lineTo(cx - w * 0.12, h * 0.3);
      ctx.lineTo(cx + w * 0.12, h * 0.3);
      ctx.lineTo(cx + w * 0.2, h);
      ctx.closePath();
      shape(ctx, '#e8e2cc');
      ctx.fillStyle = '#c0453a';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(cx - w * 0.2 + i, h * (0.45 + i * 0.18), w * 0.4 - i * 2, h * 0.09);
      }
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.13, h * 0.16, w * 0.26, h * 0.15, 3);
      shape(ctx, '#3a4450');
      ctx.fillStyle = '#ffe9a8';
      ctx.fillRect(cx - w * 0.09, h * 0.19, w * 0.18, h * 0.09);
      break;
    }
    case 'boat': {
      ctx.beginPath();
      ctx.moveTo(w * 0.12, h * 0.62);
      ctx.quadraticCurveTo(cx, h * 0.9, w * 0.88, h * 0.62);
      ctx.lineTo(w * 0.72, h * 0.52);
      ctx.lineTo(w * 0.28, h * 0.52);
      ctx.closePath();
      shape(ctx, '#8a5f38');
      line(ctx, cx, h * 0.52, cx, h * 0.2, '#5c4a30', 4);
      ctx.beginPath();
      ctx.moveTo(cx, h * 0.22);
      ctx.lineTo(cx + w * 0.2, h * 0.44);
      ctx.lineTo(cx, h * 0.44);
      ctx.closePath();
      shape(ctx, '#d8d2ba');
      break;
    }
    case 'gullnest': {
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.72, w * 0.3, h * 0.18, 0, 0, Math.PI * 2);
      shape(ctx, '#7a6444');
      for (const dx of [-0.1, 0.06]) {
        ctx.beginPath();
        ctx.ellipse(cx + w * dx, h * 0.62, w * 0.07, h * 0.09, 0, 0, Math.PI * 2);
        shape(ctx, '#cfc4a8');
      }
      break;
    }
    case 'glowplant': {
      ctx.shadowColor = '#8fd6c8';
      ctx.shadowBlur = w * 0.25;
      for (let i = -1; i <= 1; i++) {
        line(ctx, cx + i * w * 0.1, h, cx + i * w * 0.16, h * 0.2, '#3a6b5c', 4);
        ctx.fillStyle = '#8fd6c8';
        ctx.beginPath();
        ctx.arc(cx + i * w * 0.16, h * 0.18, w * 0.05, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }
    case 'gravestone': {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.18, h);
      ctx.lineTo(cx - w * 0.18, h * 0.32);
      ctx.arc(cx, h * 0.32, w * 0.18, Math.PI, 0);
      ctx.lineTo(cx + w * 0.18, h);
      ctx.closePath();
      shape(ctx, '#8a909a');
      line(ctx, cx - w * 0.08, h * 0.45, cx + w * 0.08, h * 0.45, '#4a4f58', 4);
      line(ctx, cx, h * 0.36, cx, h * 0.56, '#4a4f58', 4);
      break;
    }
    case 'feeder': {
      line(ctx, cx, h, cx, h * 0.5, '#5c4a30', 5);
      ctx.beginPath();
      ctx.roundRect(cx - w * 0.2, h * 0.28, w * 0.4, h * 0.26, 4);
      shape(ctx, '#8a5f38');
      ctx.fillStyle = '#1e150c';
      ctx.beginPath();
      ctx.arc(cx - w * 0.06, h * 0.42, w * 0.05, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.24, h * 0.28);
      ctx.lineTo(cx, h * 0.14);
      ctx.lineTo(cx + w * 0.24, h * 0.28);
      ctx.closePath();
      shape(ctx, '#6b7a4a');
      break;
    }
    case 'barrel': {
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.62, w * 0.22, h * 0.3, 0, 0, Math.PI * 2);
      shape(ctx, '#8a5f38');
      ctx.strokeStyle = '#5c4a30';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.45, w * 0.2, h * 0.07, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.78, w * 0.18, h * 0.06, 0, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'targetroundel': {
      line(ctx, cx, h, cx, h * 0.62, '#6b5638', w * 0.06);
      ctx.save();
      ctx.translate(cx, h * 0.42);
      ctx.rotate(0.35);
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, w * (0.34 - i * 0.1), 0, Math.PI * 2);
        shape(ctx, i % 2 === 0 ? '#e8e4da' : '#c25b4a');
      }
      ctx.beginPath();
      ctx.arc(0, 0, w * 0.05, 0, Math.PI * 2);
      shape(ctx, '#3a2c17');
      ctx.restore();
      break;
    }
    case 'banner': {
      line(ctx, 0, h * 0.1, w, h * 0.14, '#5c4a30', w * 0.02);
      const cols = ['#c25b4a', '#5a8f4f', '#3f7fae', '#e8b73c', '#9a5b8e'];
      for (let i = 0; i < 5; i++) {
        const x = w * (0.08 + i * 0.21);
        ctx.beginPath();
        ctx.moveTo(x, h * 0.11 + i * 0.008 * h);
        ctx.lineTo(x + w * 0.09, h * 0.12 + i * 0.008 * h);
        ctx.lineTo(x + w * 0.045, h * 0.34 + i * 0.008 * h);
        ctx.closePath();
        shape(ctx, cols[i]);
      }
      ctx.fillStyle = '#3a2c17';
      ctx.font = `900 ${Math.max(10, Math.round(h * 0.16))}px "Baloo 2", "Comic Sans MS", cursive`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('MOORLAND', cx, h * 0.62);
      ctx.fillText('MAYHEM', cx, h * 0.82);
      break;
    }
    case 'hootch': {
      ctx.beginPath();
      ctx.moveTo(cx - w * 0.3, h);
      ctx.lineTo(cx - w * 0.22, h * 0.3);
      ctx.lineTo(cx + w * 0.22, h * 0.3);
      ctx.lineTo(cx + w * 0.3, h);
      ctx.closePath();
      shape(ctx, '#b5a26b');
      line(ctx, cx - w * 0.26, h * 0.5, cx + w * 0.26, h * 0.5, '#8a7a4a', w * 0.03);
      ctx.fillStyle = '#3a2c17';
      ctx.font = `900 ${Math.max(7, Math.round(h * 0.1))}px "Baloo 2", "Comic Sans MS", cursive`;
      ctx.textAlign = 'center';
      ctx.fillText('10', cx, h * 0.68);
      break;
    }
    case 'haybale': {
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.7, w * 0.32, h * 0.26, 0, 0, Math.PI * 2);
      shape(ctx, '#d9b95b');
      ctx.strokeStyle = '#a8873c';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx, h * 0.7, w * (0.1 + i * 0.1), 0, Math.PI * 2);
        ctx.stroke();
      }
      break;
    }
    case 'campfire': {
      line(ctx, cx - w * 0.2, h * 0.9, cx + w * 0.2, h * 0.72, '#6b4a2c', w * 0.07);
      line(ctx, cx + w * 0.2, h * 0.9, cx - w * 0.2, h * 0.72, '#6b4a2c', w * 0.07);
      ctx.beginPath();
      ctx.moveTo(cx, h * 0.2);
      ctx.quadraticCurveTo(cx + w * 0.2, h * 0.55, cx, h * 0.74);
      ctx.quadraticCurveTo(cx - w * 0.2, h * 0.55, cx, h * 0.2);
      shape(ctx, '#e8783c');
      ctx.beginPath();
      ctx.moveTo(cx, h * 0.38);
      ctx.quadraticCurveTo(cx + w * 0.1, h * 0.58, cx, h * 0.72);
      ctx.quadraticCurveTo(cx - w * 0.1, h * 0.58, cx, h * 0.38);
      shape(ctx, '#f2c14e');
      break;
    }
    case 'gnarledtree': {
      line(ctx, cx, h, cx, h * 0.35, '#3f3630', w * 0.16);
      for (const [dx, dy] of [[-0.22, -0.12], [0.2, -0.06], [-0.1, -0.22], [0.14, -0.24]] as const) {
        line(ctx, cx, h * 0.45, cx + w * dx, h * (0.45 + dy), '#3f3630', w * 0.05);
      }
      ctx.beginPath();
      ctx.arc(cx, h * 0.2, w * 0.08, 0, Math.PI * 2);
      shape(ctx, '#6f7a8a');
      break;
    }
    default:
      break;
  }
  ctx.restore();
}

/** separater Windmühlen-Flügel (wird im Spiel rotiert) */
export function drawWindmillBlades(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.fillStyle = '#c9b892';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.roundRect(-w * 0.04, -w * 0.46, w * 0.08, w * 0.42, 3);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#6b5a42';
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** Cartoon-Waffe (Bottom-Right, skinabhängig) für Game-Feel. */
export function drawGun(ctx: CanvasRenderingContext2D, w: number, h: number, tone: 'wood' | 'brass' | 'rune'): void {
  ctx.save();
  const stock = tone === 'wood' ? '#6b4a2c' : tone === 'brass' ? '#8a6a34' : '#3a3550';
  const barrel = tone === 'wood' ? '#4a4f58' : tone === 'brass' ? '#c9a24a' : '#5f5880';
  ctx.translate(w * 0.12, h * 0.92);
  ctx.rotate(-0.62);
  // Kolben
  ctx.beginPath();
  ctx.roundRect(-w * 0.3, -h * 0.06, w * 0.34, h * 0.12, 10);
  ctx.fillStyle = stock;
  ctx.fill();
  ctx.strokeStyle = '#241d14';
  ctx.lineWidth = 3;
  ctx.stroke();
  // Lauf
  ctx.beginPath();
  ctx.roundRect(w * 0.02, -h * 0.045, w * 0.42, h * 0.09, 6);
  ctx.fillStyle = barrel;
  ctx.fill();
  ctx.stroke();
  // Mündungstrichter
  ctx.beginPath();
  ctx.moveTo(w * 0.4, -h * 0.05);
  ctx.quadraticCurveTo(w * 0.52, -h * 0.11, w * 0.56, -h * 0.07);
  ctx.lineTo(w * 0.56, h * 0.07);
  ctx.quadraticCurveTo(w * 0.52, h * 0.11, w * 0.4, h * 0.05);
  ctx.closePath();
  ctx.fillStyle = shade(barrel, -0.1);
  ctx.fill();
  ctx.stroke();
  if (tone === 'rune') {
    ctx.strokeStyle = '#9fe8d8';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(w * (0.1 + i * 0.1), 0, h * 0.03, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}
