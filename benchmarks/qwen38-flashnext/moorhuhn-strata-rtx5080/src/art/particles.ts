/** Kleine FX-/Partikel-Texturen (Federn, Puffs, Funken, Regen, Tropfen …). */

export function drawParticleTexture(ctx: CanvasRenderingContext2D, kind: ParticleKind, size: number): void {
  const cx = size / 2;
  ctx.save();
  switch (kind) {
    case 'feather': {
      ctx.fillStyle = '#f2e8d0';
      ctx.beginPath();
      ctx.ellipse(cx, cx, size * 0.16, size * 0.34, 0.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(60,50,30,0.5)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx - size * 0.1, cx + size * 0.28);
      ctx.lineTo(cx + size * 0.12, cx - size * 0.3);
      ctx.stroke();
      break;
    }
    case 'puff': {
      const g = ctx.createRadialGradient(cx, cx, size * 0.05, cx, cx, size * 0.45);
      g.addColorStop(0, 'rgba(240,240,240,0.9)');
      g.addColorStop(1, 'rgba(240,240,240,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.45, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'smoke': {
      const g = ctx.createRadialGradient(cx, cx, size * 0.08, cx, cx, size * 0.4);
      g.addColorStop(0, 'rgba(120,120,120,0.55)');
      g.addColorStop(1, 'rgba(120,120,120,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.4, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'sparkle': {
      ctx.fillStyle = '#ffe9a8';
      ctx.shadowColor = '#ffe9a8';
      ctx.shadowBlur = size * 0.3;
      ctx.beginPath();
      ctx.moveTo(cx, cx - size * 0.3);
      ctx.lineTo(cx + size * 0.08, cx - size * 0.08);
      ctx.lineTo(cx + size * 0.3, cx);
      ctx.lineTo(cx + size * 0.08, cx + size * 0.08);
      ctx.lineTo(cx, cx + size * 0.3);
      ctx.lineTo(cx - size * 0.08, cx + size * 0.08);
      ctx.lineTo(cx - size * 0.3, cx);
      ctx.lineTo(cx - size * 0.08, cx - size * 0.08);
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'rain': {
      const g = ctx.createLinearGradient(cx, size * 0.1, cx, size * 0.9);
      g.addColorStop(0, 'rgba(180,210,235,0)');
      g.addColorStop(1, 'rgba(180,210,235,0.85)');
      ctx.strokeStyle = g;
      ctx.lineWidth = Math.max(1.5, size * 0.05);
      ctx.beginPath();
      ctx.moveTo(cx + size * 0.08, size * 0.1);
      ctx.lineTo(cx - size * 0.08, size * 0.9);
      ctx.stroke();
      break;
    }
    case 'drop': {
      ctx.fillStyle = '#9fcfe8';
      ctx.beginPath();
      ctx.moveTo(cx, size * 0.22);
      ctx.quadraticCurveTo(cx + size * 0.24, size * 0.55, cx, size * 0.74);
      ctx.quadraticCurveTo(cx - size * 0.24, size * 0.55, cx, size * 0.22);
      ctx.fill();
      break;
    }
    case 'confetti': {
      ctx.fillStyle = '#e8644a';
      ctx.fillRect(size * 0.32, size * 0.32, size * 0.36, size * 0.24);
      break;
    }
    case 'leaf': {
      ctx.fillStyle = '#7a9a4a';
      ctx.beginPath();
      ctx.ellipse(cx, cx, size * 0.14, size * 0.3, 0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'ring': {
      ctx.strokeStyle = 'rgba(255,240,200,0.9)';
      ctx.lineWidth = size * 0.06;
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.34, 0, Math.PI * 2);
      ctx.stroke();
      break;
    }
    case 'star': {
      ctx.fillStyle = '#ffd75e';
      ctx.beginPath();
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        const b = a + Math.PI / 5;
        ctx.lineTo(cx + Math.cos(a) * size * 0.32, cx + Math.sin(a) * size * 0.32);
        ctx.lineTo(cx + Math.cos(b) * size * 0.14, cx + Math.sin(b) * size * 0.14);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }
    case 'firefly': {
      const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, size * 0.3);
      g.addColorStop(0, 'rgba(240,255,150,0.95)');
      g.addColorStop(1, 'rgba(240,255,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'wisp': {
      const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, size * 0.32);
      g.addColorStop(0, 'rgba(170,240,220,0.9)');
      g.addColorStop(1, 'rgba(170,240,220,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.32, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'gear': {
      ctx.fillStyle = '#c9a24a';
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8a6b2e';
      ctx.lineWidth = 2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * size * 0.18, cx + Math.sin(a) * size * 0.18);
        ctx.lineTo(cx + Math.cos(a) * size * 0.3, cx + Math.sin(a) * size * 0.3);
        ctx.stroke();
      }
      break;
    }
    case 'flash': {
      const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, size * 0.48);
      g.addColorStop(0, 'rgba(255,255,235,1)');
      g.addColorStop(0.4, 'rgba(255,220,150,0.7)');
      g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cx, size * 0.48, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

export type ParticleKind =
  | 'feather'
  | 'puff'
  | 'smoke'
  | 'sparkle'
  | 'rain'
  | 'drop'
  | 'confetti'
  | 'leaf'
  | 'ring'
  | 'star'
  | 'firefly'
  | 'wisp'
  | 'gear'
  | 'flash';

/** Mündungsfeuer-Textur (sternförmiger Blitz) */
export function drawMuzzle(ctx: CanvasRenderingContext2D, size: number): void {
  const cx = size / 2;
  ctx.save();
  const g = ctx.createRadialGradient(cx, cx, 1, cx, cx, size * 0.5);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,214,120,0.9)');
  g.addColorStop(1, 'rgba(255,150,60,0)');
  ctx.fillStyle = g;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const r = i % 2 === 0 ? size * 0.5 : size * 0.3;
    if (i === 0) ctx.beginPath();
    ctx.lineTo(cx + Math.cos(a) * r, cx + Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
