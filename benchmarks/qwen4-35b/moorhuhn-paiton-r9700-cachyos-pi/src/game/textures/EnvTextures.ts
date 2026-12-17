/**
 * Procedural textures for interactive environment objects. Each kind gets a
 * hand-drawn-looking cartoon sprite on a transparent canvas. The windmill
 * blades and some other parts are separate textures so the scene can
 * animate them (rotation, sway).
 */

type Ctx2D = CanvasRenderingContext2D;

function make(w: number, h: number): [HTMLCanvasElement, Ctx2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function outline(ctx: Ctx2D, width = 2.5): void {
  ctx.strokeStyle = "rgba(25,18,10,0.6)";
  ctx.lineWidth = width;
  ctx.stroke();
}

function wood(ctx: Ctx2D, x: number, y: number, w: number, h: number, color = "#8a5a33"): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 3);
  ctx.fill();
  outline(ctx, 2);
  ctx.strokeStyle = "rgba(60,35,15,0.35)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x + 3, y + h * 0.35);
  ctx.lineTo(x + w - 3, y + h * 0.4);
  ctx.moveTo(x + 3, y + h * 0.7);
  ctx.lineTo(x + w - 3, y + h * 0.66);
  ctx.stroke();
}

export function generateEnvTextures(scene: Phaser.Scene): void {
  const tm = scene.textures;
  const add = (key: string, canvas: HTMLCanvasElement): void => {
    if (!tm.exists(key)) tm.addCanvas(key, canvas);
  };

  /* Windmill: body + separate blades */
  {
    const [c, ctx] = make(90, 150);
    ctx.translate(45, 150);
    ctx.fillStyle = "#7a4f2e";
    ctx.beginPath();
    ctx.moveTo(-22, 0);
    ctx.lineTo(-12, -110);
    ctx.lineTo(12, -110);
    ctx.lineTo(22, 0);
    ctx.closePath();
    ctx.fill();
    outline(ctx);
    ctx.fillStyle = "#5a3a20";
    ctx.beginPath();
    ctx.roundRect(-8, -34, 16, 34, 3);
    ctx.fill();
    add("env_windmill_body", c);
  }
  {
    const [c, ctx] = make(130, 130);
    ctx.translate(65, 65);
    ctx.fillStyle = "#e8d9b8";
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 2);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(10, -14);
      ctx.lineTo(56, -46);
      ctx.lineTo(50, -12);
      ctx.closePath();
      ctx.fill();
      outline(ctx, 2);
      ctx.restore();
    }
    ctx.fillStyle = "#4a3020";
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    add("env_windmill_blades", c);
  }

  /* Lantern on a post */
  {
    const [c, ctx] = make(60, 120);
    ctx.translate(30, 120);
    wood(ctx, -4, -84, 8, 84, "#6d4426");
    const g = ctx.createRadialGradient(0, -92, 3, 0, -92, 26);
    g.addColorStop(0, "rgba(255,220,120,0.9)");
    g.addColorStop(1, "rgba(255,220,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -92, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.roundRect(-9, -102, 18, 22, 4);
    ctx.fill();
    outline(ctx, 2);
    ctx.fillStyle = "#3a2a18";
    ctx.beginPath();
    ctx.moveTo(-12, -102);
    ctx.lineTo(0, -112);
    ctx.lineTo(12, -102);
    ctx.closePath();
    ctx.fill();
    add("env_lantern", c);
  }

  /* Cans on a fence rail */
  {
    const [c, ctx] = make(110, 80);
    ctx.translate(0, 80);
    wood(ctx, 0, -26, 110, 8, "#7a5230");
    ctx.fillStyle = "#6d4426";
    ctx.fillRect(10, -26, 7, 26);
    ctx.fillRect(93, -26, 7, 26);
    const canColors = ["#b8bec6", "#d9a45f", "#9fb4c2"];
    for (let i = 0; i < 3; i++) {
      const x = 26 + i * 28;
      ctx.fillStyle = canColors[i];
      ctx.beginPath();
      ctx.roundRect(x - 9, -48, 18, 22, 3);
      ctx.fill();
      outline(ctx, 1.8);
      ctx.fillStyle = "rgba(255,255,255,0.35)";
      ctx.fillRect(x - 6, -45, 3, 16);
    }
    add("env_cans", c);
  }

  /* Rotten sign */
  {
    const [c, ctx] = make(100, 110);
    ctx.translate(50, 110);
    wood(ctx, -5, -60, 10, 60, "#6d4426");
    ctx.save();
    ctx.translate(0, -66);
    ctx.rotate(-0.08);
    ctx.fillStyle = "#a8794a";
    ctx.beginPath();
    ctx.roundRect(-42, -20, 84, 34, 5);
    ctx.fill();
    outline(ctx);
    ctx.strokeStyle = "rgba(50,30,12,0.7)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-30, -8);
    ctx.lineTo(24, -8);
    ctx.moveTo(-30, 2);
    ctx.lineTo(10, 2);
    ctx.stroke();
    ctx.restore();
    add("env_sign", c);
  }

  /* Bell on a frame */
  {
    const [c, ctx] = make(90, 120);
    ctx.translate(45, 120);
    wood(ctx, -34, -96, 8, 96, "#6d4426");
    wood(ctx, 26, -96, 8, 96, "#6d4426");
    wood(ctx, -38, -100, 76, 9, "#7a5230");
    const g = ctx.createLinearGradient(0, -88, 0, -40);
    g.addColorStop(0, "#e8c15a");
    g.addColorStop(1, "#b8892f");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-20, -44);
    ctx.quadraticCurveTo(-22, -84, 0, -88);
    ctx.quadraticCurveTo(22, -84, 20, -44);
    ctx.closePath();
    ctx.fill();
    outline(ctx);
    ctx.fillStyle = "#8a6420";
    ctx.beginPath();
    ctx.arc(0, -40, 5, 0, Math.PI * 2);
    ctx.fill();
    add("env_bell", c);
  }

  /* Scarecrow */
  {
    const [c, ctx] = make(100, 150);
    ctx.translate(50, 150);
    wood(ctx, -4, -90, 8, 90, "#6d4426");
    wood(ctx, -40, -78, 80, 7, "#6d4426");
    // Straw arms
    ctx.strokeStyle = "#d9b45f";
    ctx.lineWidth = 3;
    for (const sx of [-40, 40]) {
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(sx, -74);
        ctx.lineTo(sx + i * 3, -60);
        ctx.stroke();
      }
    }
    // Head
    ctx.fillStyle = "#e8c98a";
    ctx.beginPath();
    ctx.arc(0, -98, 16, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx, 2);
    ctx.fillStyle = "#241a10";
    ctx.beginPath();
    ctx.arc(-6, -100, 2.4, 0, Math.PI * 2);
    ctx.arc(6, -100, 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#241a10";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -92, 6, 0.2, Math.PI - 0.2);
    ctx.stroke();
    // Hat
    ctx.fillStyle = "#5a4a3a";
    ctx.beginPath();
    ctx.ellipse(0, -110, 24, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-12, -126, 24, 18, 4);
    ctx.fill();
    add("env_scarecrow", c);
  }

  /* Pumpkin */
  {
    const [c, ctx] = make(80, 66);
    ctx.translate(40, 66);
    const g = ctx.createRadialGradient(-8, -26, 6, 0, -22, 34);
    g.addColorStop(0, "#f5a04a");
    g.addColorStop(1, "#d97b28");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -22, 32, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx);
    ctx.strokeStyle = "rgba(140,70,20,0.5)";
    ctx.lineWidth = 2;
    for (const rx of [-14, 0, 14]) {
      ctx.beginPath();
      ctx.ellipse(rx, -22, 8, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.fillStyle = "#5a7a3a";
    ctx.beginPath();
    ctx.roundRect(-3, -50, 6, 12, 2);
    ctx.fill();
    add("env_pumpkin", c);
  }

  /* Mushroom with spore dots */
  {
    const [c, ctx] = make(70, 66);
    ctx.translate(35, 66);
    ctx.fillStyle = "#e8dcc8";
    ctx.beginPath();
    ctx.roundRect(-9, -30, 18, 30, 5);
    ctx.fill();
    outline(ctx, 2);
    const g = ctx.createLinearGradient(0, -56, 0, -26);
    g.addColorStop(0, "#d95f4a");
    g.addColorStop(1, "#b8432f");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -30, 30, 17, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    outline(ctx, 2);
    ctx.fillStyle = "#f5e8d8";
    for (const [dx, dy, r] of [
      [-14, -36, 4],
      [2, -42, 5],
      [15, -34, 3.5],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    add("env_mushroom", c);
  }

  /* Water patch */
  {
    const [c, ctx] = make(150, 46);
    ctx.translate(75, 23);
    const g = ctx.createLinearGradient(0, -20, 0, 20);
    g.addColorStop(0, "#7fb2c9");
    g.addColorStop(1, "#4a7d99");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, 70, 19, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.5)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(-16, -4, 22, 5, 0, 0.3, Math.PI - 0.6);
    ctx.stroke();
    add("env_water", c);
  }

  /* Bucket */
  {
    const [c, ctx] = make(60, 60);
    ctx.translate(30, 60);
    ctx.fillStyle = "#8a5a33";
    ctx.beginPath();
    ctx.moveTo(-20, -40);
    ctx.lineTo(-15, 0);
    ctx.lineTo(15, 0);
    ctx.lineTo(20, -40);
    ctx.closePath();
    ctx.fill();
    outline(ctx);
    ctx.strokeStyle = "#5d666f";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-18, -30);
    ctx.lineTo(18, -30);
    ctx.moveTo(-16, -12);
    ctx.lineTo(16, -12);
    ctx.stroke();
    ctx.strokeStyle = "#4a4f56";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, -40, 18, Math.PI, 0);
    ctx.stroke();
    add("env_bucket", c);
  }

  /* Rope on a post */
  {
    const [c, ctx] = make(80, 110);
    ctx.translate(40, 110);
    wood(ctx, -5, -80, 10, 80, "#6d4426");
    ctx.strokeStyle = "#c9a86a";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -74);
    ctx.quadraticCurveTo(26, -60, 30, -30);
    ctx.stroke();
    ctx.strokeStyle = "rgba(90,60,20,0.5)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(4, -70);
    ctx.quadraticCurveTo(28, -56, 31, -30);
    ctx.stroke();
    add("env_rope", c);
  }

  /* Tree with hollow */
  {
    const [c, ctx] = make(120, 170);
    ctx.translate(60, 170);
    ctx.fillStyle = "#5a3a22";
    ctx.beginPath();
    ctx.moveTo(-24, 0);
    ctx.quadraticCurveTo(-16, -80, -10, -120);
    ctx.lineTo(12, -120);
    ctx.quadraticCurveTo(18, -70, 26, 0);
    ctx.closePath();
    ctx.fill();
    outline(ctx);
    ctx.fillStyle = "#241a10";
    ctx.beginPath();
    ctx.ellipse(0, -66, 11, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#3d5a33";
    ctx.beginPath();
    ctx.ellipse(-20, -128, 26, 20, -0.3, 0, Math.PI * 2);
    ctx.ellipse(18, -132, 28, 22, 0.25, 0, Math.PI * 2);
    ctx.ellipse(0, -146, 24, 18, 0, 0, Math.PI * 2);
    ctx.fill();
    add("env_treehole", c);
  }

  /* Reeds bundle */
  {
    const [c, ctx] = make(90, 120);
    ctx.translate(45, 120);
    for (let i = -3; i <= 3; i++) {
      const x = i * 9;
      const h = 70 + Math.abs(i) * -6 + 20;
      ctx.strokeStyle = i % 2 === 0 ? "#6d8a4a" : "#8aa85f";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.quadraticCurveTo(x + i * 2, -h * 0.6, x + i * 4, -h);
      ctx.stroke();
      if (i % 2 === 0) {
        ctx.fillStyle = "#8a5a33";
        ctx.beginPath();
        ctx.ellipse(x + i * 4, -h - 6, 4, 10, i * 0.06, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    add("env_reeds", c);
  }

  /* Abandoned cart */
  {
    const [c, ctx] = make(150, 90);
    ctx.translate(0, 90);
    wood(ctx, 10, -52, 120, 26, "#7a5230");
    wood(ctx, 14, -66, 8, 16, "#6d4426");
    wood(ctx, 118, -66, 8, 16, "#6d4426");
    for (const wx of [38, 112]) {
      ctx.fillStyle = "#4a3020";
      ctx.beginPath();
      ctx.arc(wx, -13, 15, 0, Math.PI * 2);
      ctx.fill();
      outline(ctx, 2);
      ctx.strokeStyle = "#8a6a4a";
      ctx.lineWidth = 2;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(wx, -13);
        const a = (i * Math.PI) / 2 + 0.4;
        ctx.lineTo(wx + Math.cos(a) * 13, -13 + Math.sin(a) * 13);
        ctx.stroke();
      }
    }
    add("env_cart", c);
  }

  /* Weathervane rooster */
  {
    const [c, ctx] = make(90, 100);
    ctx.translate(45, 100);
    ctx.fillStyle = "#4a4f56";
    ctx.fillRect(-2.5, -70, 5, 70);
    ctx.fillStyle = "#2f333a";
    ctx.beginPath();
    ctx.ellipse(0, -78, 16, 9, -0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-14, -80);
    ctx.quadraticCurveTo(-26, -92, -18, -96);
    ctx.quadraticCurveTo(-12, -88, -8, -84);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(14, -84, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d9a45f";
    ctx.beginPath();
    ctx.moveTo(19, -86);
    ctx.lineTo(27, -83);
    ctx.lineTo(19, -80);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#b8432f";
    ctx.beginPath();
    ctx.arc(15, -90, 2.5, 0, Math.PI * 2);
    ctx.fill();
    add("env_weathervane", c);
  }

  /* Bottle (hidden treasure) */
  {
    const [c, ctx] = make(36, 70);
    ctx.translate(18, 70);
    ctx.fillStyle = "rgba(120,180,140,0.85)";
    ctx.beginPath();
    ctx.roundRect(-10, -34, 20, 34, 6);
    ctx.fill();
    ctx.beginPath();
    ctx.roundRect(-4, -48, 8, 16, 3);
    ctx.fill();
    outline(ctx, 2);
    ctx.fillStyle = "rgba(255,255,255,0.5)";
    ctx.fillRect(-6, -30, 3, 24);
    ctx.fillStyle = "#c9a86a";
    ctx.beginPath();
    ctx.roundRect(-5, -52, 10, 6, 2);
    ctx.fill();
    add("env_bottle", c);
  }

  /* Firefly cluster */
  {
    const [c, ctx] = make(90, 70);
    ctx.translate(45, 35);
    for (const [dx, dy, r] of [
      [-22, 6, 3],
      [-6, -12, 4],
      [10, 4, 3.5],
      [24, -8, 2.5],
      [0, 14, 3],
    ]) {
      const g = ctx.createRadialGradient(dx, dy, 0.5, dx, dy, r * 4);
      g.addColorStop(0, "rgba(220,255,150,0.95)");
      g.addColorStop(0.4, "rgba(190,240,110,0.4)");
      g.addColorStop(1, "rgba(190,240,110,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, r * 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#f2ffd0";
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    add("env_fireflies", c);
  }

  /* Ghost wisps */
  {
    const [c, ctx] = make(80, 90);
    ctx.translate(40, 45);
    for (const [dx, dy, s] of [
      [-14, 8, 1],
      [8, -6, 1.3],
      [16, 16, 0.8],
    ]) {
      const g = ctx.createRadialGradient(dx, dy, 1, dx, dy, 18 * s);
      g.addColorStop(0, "rgba(190,220,255,0.9)");
      g.addColorStop(0.5, "rgba(140,170,240,0.35)");
      g.addColorStop(1, "rgba(140,170,240,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(dx, dy, 18 * s, 0, Math.PI * 2);
      ctx.fill();
    }
    add("env_wisps", c);
  }

  /* Lighthouse lamp room */
  {
    const [c, ctx] = make(110, 130);
    ctx.translate(55, 130);
    ctx.fillStyle = "#d8dde3";
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-16, -70);
    ctx.lineTo(16, -70);
    ctx.lineTo(26, 0);
    ctx.closePath();
    ctx.fill();
    outline(ctx);
    ctx.fillStyle = "#b8432f";
    ctx.fillRect(-21, -46, 42, 12);
    ctx.fillRect(-25, -20, 50, 12);
    const g = ctx.createRadialGradient(0, -84, 4, 0, -84, 34);
    g.addColorStop(0, "rgba(255,235,150,0.95)");
    g.addColorStop(1, "rgba(255,235,150,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -84, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffe08a";
    ctx.beginPath();
    ctx.roundRect(-13, -96, 26, 24, 4);
    ctx.fill();
    outline(ctx, 2);
    ctx.fillStyle = "#3a4a5a";
    ctx.beginPath();
    ctx.moveTo(-17, -96);
    ctx.lineTo(0, -110);
    ctx.lineTo(17, -96);
    ctx.closePath();
    ctx.fill();
    add("env_lighthouse_lamp", c);
  }

  /* Rowboat */
  {
    const [c, ctx] = make(140, 60);
    ctx.translate(70, 60);
    ctx.fillStyle = "#7a5230";
    ctx.beginPath();
    ctx.moveTo(-60, -18);
    ctx.quadraticCurveTo(-40, 6, 0, 6);
    ctx.quadraticCurveTo(40, 6, 60, -18);
    ctx.quadraticCurveTo(30, -8, 0, -8);
    ctx.quadraticCurveTo(-30, -8, -60, -18);
    ctx.closePath();
    ctx.fill();
    outline(ctx);
    ctx.strokeStyle = "#5a3a20";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-20, -10);
    ctx.lineTo(30, -34);
    ctx.stroke();
    add("env_boat", c);
  }

  /* Cauldron */
  {
    const [c, ctx] = make(90, 80);
    ctx.translate(45, 80);
    ctx.fillStyle = "#2f333a";
    ctx.beginPath();
    ctx.ellipse(0, -26, 32, 24, 0, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(0, -26, 32, 9, 0, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx, 2);
    ctx.fillStyle = "#69d98e";
    ctx.beginPath();
    ctx.ellipse(0, -27, 26, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    for (const [dx, dy, r] of [
      [-10, -38, 3],
      [4, -44, 4],
      [12, -36, 2.5],
    ]) {
      ctx.fillStyle = "rgba(140,230,170,0.8)";
      ctx.beginPath();
      ctx.arc(dx, dy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#241a10";
    ctx.fillRect(-26, -6, 6, 8);
    ctx.fillRect(20, -6, 6, 8);
    add("env_cauldron", c);
  }

  /* Bonus balloon */
  {
    const [c, ctx] = make(60, 100);
    ctx.translate(30, 100);
    const g = ctx.createRadialGradient(-6, -66, 4, 0, -60, 30);
    g.addColorStop(0, "#ff9d7a");
    g.addColorStop(1, "#d95f4a");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, -60, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    outline(ctx, 2);
    ctx.strokeStyle = "rgba(60,40,20,0.6)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -34);
    ctx.quadraticCurveTo(6, -18, 0, -2);
    ctx.stroke();
    add("env_balloon", c);
  }
}