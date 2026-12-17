/**
 * Small procedural particle textures: feathers, smoke puffs, sparks,
 * water droplets, rings, muzzle flash, hit flash and confetti.
 */

type Ctx2D = CanvasRenderingContext2D;

function make(w: number, h: number): [HTMLCanvasElement, Ctx2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

export function generateParticleTextures(scene: Phaser.Scene): void {
  const tm = scene.textures;
  const add = (key: string, canvas: HTMLCanvasElement): void => {
    if (!tm.exists(key)) tm.addCanvas(key, canvas);
  };

  // Feather: curved teardrop with a spine
  {
    const [c, ctx] = make(28, 28);
    ctx.translate(14, 14);
    ctx.rotate(0.6);
    const g = ctx.createLinearGradient(-10, 0, 10, 0);
    g.addColorStop(0, "rgba(255,255,255,0.95)");
    g.addColorStop(1, "rgba(230,220,200,0.75)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.quadraticCurveTo(0, -8, 11, 0);
    ctx.quadraticCurveTo(0, 8, -11, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(120,110,90,0.6)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-11, 0);
    ctx.lineTo(11, 0);
    ctx.stroke();
    add("p_feather", c);
  }

  // Soft puff (smoke / fog / poof)
  {
    const [c, ctx] = make(48, 48);
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, "rgba(255,255,255,0.85)");
    g.addColorStop(0.55, "rgba(255,255,255,0.35)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(24, 24, 22, 0, Math.PI * 2);
    ctx.fill();
    add("p_puff", c);
  }

  // Spark: bright core + streak
  {
    const [c, ctx] = make(16, 16);
    const g = ctx.createRadialGradient(8, 8, 0.5, 8, 8, 7);
    g.addColorStop(0, "rgba(255,255,220,1)");
    g.addColorStop(0.4, "rgba(255,200,90,0.9)");
    g.addColorStop(1, "rgba(255,160,60,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(8, 8, 7, 0, Math.PI * 2);
    ctx.fill();
    add("p_spark", c);
  }

  // Water droplet
  {
    const [c, ctx] = make(12, 16);
    const g = ctx.createLinearGradient(0, 0, 0, 16);
    g.addColorStop(0, "rgba(210,240,255,0.95)");
    g.addColorStop(1, "rgba(120,180,220,0.8)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.quadraticCurveTo(11, 9, 6, 15);
    ctx.quadraticCurveTo(1, 9, 6, 0);
    ctx.closePath();
    ctx.fill();
    add("p_drop", c);
  }

  // Ring (shockwave / perfect hit)
  {
    const [c, ctx] = make(64, 64);
    ctx.strokeStyle = "rgba(255,255,255,0.9)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(32, 32, 28, 0, Math.PI * 2);
    ctx.stroke();
    add("p_ring", c);
  }

  // Muzzle flash star
  {
    const [c, ctx] = make(64, 64);
    ctx.translate(32, 32);
    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
    g.addColorStop(0, "rgba(255,250,210,1)");
    g.addColorStop(0.35, "rgba(255,200,90,0.85)");
    g.addColorStop(1, "rgba(255,140,40,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const r = i % 2 === 0 ? 30 : 12;
      ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fill();
    add("p_flash", c);
  }

  // Hit flash cross
  {
    const [c, ctx] = make(48, 48);
    ctx.translate(24, 24);
    ctx.fillStyle = "rgba(255,255,255,0.95)";
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.lineTo(4, -4);
    ctx.lineTo(20, 0);
    ctx.lineTo(4, 4);
    ctx.lineTo(0, 20);
    ctx.lineTo(-4, 4);
    ctx.lineTo(-20, 0);
    ctx.lineTo(-4, -4);
    ctx.closePath();
    ctx.fill();
    add("p_hitflash", c);
  }

  // Confetti strip (tinted at runtime)
  {
    const [c, ctx] = make(10, 14);
    ctx.fillStyle = "rgba(255,255,255,1)";
    ctx.fillRect(0, 0, 10, 14);
    add("p_confetti", c);
  }

  // Rain streak
  {
    const [c, ctx] = make(6, 26);
    const g = ctx.createLinearGradient(0, 0, 0, 26);
    g.addColorStop(0, "rgba(200,220,240,0)");
    g.addColorStop(0.5, "rgba(200,220,240,0.7)");
    g.addColorStop(1, "rgba(200,220,240,0)");
    ctx.fillStyle = g;
    ctx.fillRect(1, 0, 3, 26);
    add("p_rain", c);
  }

  // Smoke trail for the crosshair recoil
  {
    const [c, ctx] = make(24, 24);
    const g = ctx.createRadialGradient(12, 12, 1, 12, 12, 11);
    g.addColorStop(0, "rgba(200,200,200,0.55)");
    g.addColorStop(1, "rgba(200,200,200,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(12, 12, 11, 0, Math.PI * 2);
    ctx.fill();
    add("p_smoke", c);
  }
}