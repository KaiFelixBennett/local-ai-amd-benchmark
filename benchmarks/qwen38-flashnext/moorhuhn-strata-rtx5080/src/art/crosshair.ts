import type { CosmeticDef } from '../config/unlocks';

/** Fadenkreuz-Texturen: Stil + Farbe + Größe zur Laufzeit generierbar. */
export function drawCrosshair(
  ctx: CanvasRenderingContext2D,
  size: number,
  style: CosmeticDef['style'],
  color: string,
  highContrast: boolean,
): void {
  const cx = size / 2;
  ctx.save();
  const lw = Math.max(2, size * 0.035);
  ctx.lineCap = 'round';
  const stroke = (c: string, width = lw): void => {
    ctx.strokeStyle = c;
    ctx.lineWidth = width;
  };
  const outlineColor = 'rgba(10,10,14,0.85)';

  const drawShape = (color2: string, width: number): void => {
    stroke(color2, width);
    switch (style) {
      case 'ring': {
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.05, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'cross': {
        ctx.beginPath();
        for (const a1 of [0, 1, 2, 3] as const) {
          const horiz = a1 % 2 === 0;
          const off = size * 0.1;
          const len = size * 0.32;
          if (horiz) {
            ctx.moveTo(cx + (a1 === 0 ? off : -len), cx + (a1 === 0 ? 0 : 0));
            ctx.lineTo(cx + (a1 === 0 ? len : -off), cx);
          } else {
            ctx.moveTo(cx, cx + (a1 === 1 ? off : -len));
            ctx.lineTo(cx, cx + (a1 === 1 ? len : -off));
          }
        }
        ctx.stroke();
        break;
      }
      case 'dot': {
        ctx.fillStyle = color2;
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.09, 0, Math.PI * 2);
        ctx.fill();
        stroke(color2, lw * 0.6);
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.26, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'ornate': {
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.22, 0, Math.PI * 1.5);
        ctx.stroke();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * size * 0.12, cx + Math.sin(a) * size * 0.12);
          ctx.lineTo(cx + Math.cos(a) * size * 0.34, cx + Math.sin(a) * size * 0.34);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.04, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
      case 'default':
      default: {
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * Math.PI * 2;
          ctx.moveTo(cx + Math.cos(a) * size * 0.16, cx + Math.sin(a) * size * 0.16);
          ctx.lineTo(cx + Math.cos(a) * size * 0.4, cx + Math.sin(a) * size * 0.4);
        }
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cx, size * 0.045, 0, Math.PI * 2);
        ctx.stroke();
        break;
      }
    }
  };

  // dunkler Contrast-Outline + Hauptfarbe
  drawShape(highContrast ? '#ffffff' : outlineColor, lw + 2.5);
  drawShape(highContrast ? '#ffe14d' : color, lw);
  ctx.restore();
}
