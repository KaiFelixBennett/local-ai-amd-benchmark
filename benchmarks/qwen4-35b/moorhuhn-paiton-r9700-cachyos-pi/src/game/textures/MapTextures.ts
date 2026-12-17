/**
 * Procedural parallax layer + sky textures per map. Layers are wide
 * (1920 px) tileable strips; the scene scrolls them at different speeds for
 * depth. Everything is drawn with gradients and blob shapes for a soft,
 * hand-painted cartoon look.
 */

import { MAPS, type MapDef } from "../../config/maps";

type Ctx2D = CanvasRenderingContext2D;
const LAYER_W = 1920;

function hex(c: number): string {
  return `#${c.toString(16).padStart(6, "0")}`;
}

function mix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 0xff, ag = (a >> 8) & 0xff, ab = a & 0xff;
  const br = (b >> 16) & 0xff, bg = (b >> 8) & 0xff, bb = b & 0xff;
  const r = Math.round(ar + (br - ar) * t);
  const g = Math.round(ag + (bg - ag) * t);
  const bl = Math.round(ab + (bb - ab) * t);
  return (r << 16) | (g << 8) | bl;
}

function blobHill(
  ctx: Ctx2D,
  color: string,
  baseY: number,
  amp: number,
  seedOffset: number,
  w = LAYER_W,
): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, baseY + 200);
  for (let x = 0; x <= w; x += 8) {
    const y =
      baseY -
      Math.sin(x * 0.004 + seedOffset) * amp -
      Math.sin(x * 0.011 + seedOffset * 2.3) * amp * 0.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(w, baseY + 200);
  ctx.closePath();
  ctx.fill();
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, Ctx2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return [c, c.getContext("2d")!];
}

function drawSky(map: MapDef, canvasKey: string, scene: Phaser.Scene): void {
  const [c, ctx] = makeCanvas(960, 540);
  const g = ctx.createLinearGradient(0, 0, 0, 540);
  g.addColorStop(0, hex(map.palette.skyTop));
  g.addColorStop(1, hex(map.palette.skyBottom));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 960, 540);

  if (map.id === "nebelmoor") {
    // Low warm sun
    const sg = ctx.createRadialGradient(700, 400, 10, 700, 400, 180);
    sg.addColorStop(0, "rgba(255,235,170,0.95)");
    sg.addColorStop(0.25, "rgba(255,210,120,0.5)");
    sg.addColorStop(1, "rgba(255,210,120,0)");
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, 960, 540);
    // Soft clouds
    ctx.fillStyle = "rgba(255,225,190,0.35)";
    for (const [cx, cy, r] of [
      [180, 120, 60],
      [260, 135, 44],
      [520, 90, 70],
      [600, 105, 48],
      [840, 160, 55],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.42, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (map.id === "sturmklippen") {
    // Heavy storm clouds
    ctx.fillStyle = "rgba(70,85,100,0.5)";
    for (const [cx, cy, r] of [
      [140, 90, 90],
      [320, 70, 70],
      [560, 110, 100],
      [780, 80, 80],
      [900, 130, 60],
    ]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy, r, r * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "rgba(220,230,240,0.12)";
    ctx.fillRect(0, 300, 960, 240);
  } else {
    // Night: stars + moon glow handled by layer; sprinkle stars
    ctx.fillStyle = "rgba(255,255,255,0.85)";
    let s = 7;
    for (let i = 0; i < 90; i++) {
      s = (s * 16807) % 2147483647;
      const x = (s % 960);
      s = (s * 16807) % 2147483647;
      const y = (s % 380);
      const r = (s % 10) / 10 + 0.4;
      ctx.globalAlpha = 0.3 + (s % 7) / 10;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  if (!scene.textures.exists(canvasKey)) scene.textures.addCanvas(canvasKey, c);
}

function layerHills(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  const p = map.palette;
  blobHill(ctx, hex(mix(p.farHill, p.skyBottom, 0.35)), h * 0.42, h * 0.16, 1.2);
  blobHill(ctx, hex(p.farHill), h * 0.55, h * 0.2, 3.7);
  blobHill(ctx, hex(mix(p.midHill, p.farHill, 0.4)), h * 0.72, h * 0.18, 5.1);
  return c;
}

function layerTrees(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  const p = map.palette;
  const dark = hex(mix(p.midHill, 0x000000, 0.25));
  let s = 11;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 42; i++) {
    const x = rnd() * LAYER_W;
    const th = 85 + rnd() * 115;
    const y = h - 20 - rnd() * 30;
    ctx.fillStyle = dark;
    ctx.beginPath();
    ctx.moveTo(x - 4, y);
    ctx.lineTo(x - 2, y - th * 0.5);
    ctx.lineTo(x + 2, y - th * 0.5);
    ctx.lineTo(x + 4, y);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x, y - th * 0.62, th * 0.34, th * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x - th * 0.2, y - th * 0.45, th * 0.22, th * 0.26, 0, 0, Math.PI * 2);
    ctx.ellipse(x + th * 0.22, y - th * 0.5, th * 0.2, th * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function layerReeds(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  const p = map.palette;
  const col = hex(mix(p.nearHill, 0x3d5a33, map.id === "nebelmoor" ? 0.4 : 0.15));
  let s = 23;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  ctx.strokeStyle = col;
  for (let i = 0; i < 240; i++) {
    const x = rnd() * LAYER_W;
    const rh = 40 + rnd() * (h * 0.55);
    const bend = (rnd() - 0.5) * 30;
    ctx.lineWidth = 2 + rnd() * 2;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.quadraticCurveTo(x + bend * 0.4, h - rh * 0.6, x + bend, h - rh);
    ctx.stroke();
    if (rnd() > 0.6) {
      ctx.fillStyle = hex(mix(p.nearHill, 0x000000, 0.3));
      ctx.beginPath();
      ctx.ellipse(x + bend, h - rh - 6, 3.4, 9, bend * 0.01, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  return c;
}

function layerWater(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  const p = map.palette;
  const g = ctx.createLinearGradient(0, 0, 0, h);
  const top = map.id === "mondbruch" ? mix(p.skyBottom, 0x1b2140, 0.5) : mix(p.skyBottom, p.ground, 0.35);
  g.addColorStop(0, hex(top));
  g.addColorStop(1, hex(mix(p.ground, 0x000000, 0.25)));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, LAYER_W, h);
  ctx.strokeStyle = "rgba(255,255,255,0.3)";
  let s = 31;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * LAYER_W;
    const y = rnd() * h;
    const w = 24 + rnd() * 80;
    ctx.lineWidth = 1.2 + rnd() * 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(x + w / 2, y - 4, x + w, y);
    ctx.stroke();
  }
  // Sky reflection band near the top.
  const rg = ctx.createLinearGradient(0, 0, 0, h * 0.4);
  rg.addColorStop(0, "rgba(255,220,180,0.22)");
  rg.addColorStop(1, "rgba(255,220,180,0)");
  ctx.fillStyle = rg;
  ctx.fillRect(0, 0, LAYER_W, h * 0.4);
  return c;
}

function layerCliffs(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  const p = map.palette;
  ctx.fillStyle = hex(p.midHill);
  ctx.beginPath();
  ctx.moveTo(0, h);
  let s = 41;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  let x = 0;
  ctx.lineTo(0, h * 0.5);
  while (x < LAYER_W) {
    x += 60 + rnd() * 120;
    const y = h * (0.25 + rnd() * 0.4);
    ctx.lineTo(x, y);
    ctx.lineTo(x + 30 + rnd() * 40, h * (0.3 + rnd() * 0.45));
  }
  ctx.lineTo(LAYER_W, h);
  ctx.closePath();
  ctx.fill();
  // Foam at the bottom
  ctx.fillStyle = "rgba(235,242,248,0.5)";
  for (let i = 0; i < 40; i++) {
    const fx = rnd() * LAYER_W;
    ctx.beginPath();
    ctx.ellipse(fx, h - 8 - rnd() * 10, 14 + rnd() * 22, 4 + rnd() * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function layerLighthouse(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  // The lighthouse itself sits at x≈1500; the rest is distant cliff.
  layerCliffs(map, h);
  const lx = 1500;
  ctx.fillStyle = "#e8e2d8";
  ctx.beginPath();
  ctx.moveTo(lx - 34, h);
  ctx.lineTo(lx - 20, h - 260);
  ctx.lineTo(lx + 20, h - 260);
  ctx.lineTo(lx + 34, h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#b8432f";
  ctx.fillRect(lx - 28, h - 210, 56, 26);
  ctx.fillRect(lx - 32, h - 130, 64, 26);
  const g = ctx.createRadialGradient(lx, h - 285, 6, lx, h - 285, 90);
  g.addColorStop(0, "rgba(255,235,150,0.95)");
  g.addColorStop(1, "rgba(255,235,150,0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(lx, h - 285, 90, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#ffe08a";
  ctx.fillRect(lx - 16, h - 300, 32, 30);
  ctx.fillStyle = "#3a4a5a";
  ctx.beginPath();
  ctx.moveTo(lx - 22, h - 300);
  ctx.lineTo(lx, h - 322);
  ctx.lineTo(lx + 22, h - 300);
  ctx.closePath();
  ctx.fill();
  return c;
}

function layerRuins(map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  const p = map.palette;
  ctx.fillStyle = hex(mix(p.nearHill, 0x000000, 0.2));
  let s = 53;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 9; i++) {
    const x = 80 + rnd() * (LAYER_W - 160);
    const ph = 70 + rnd() * 150;
    const pw = 16 + rnd() * 18;
    ctx.fillRect(x, h - ph, pw, ph);
    if (rnd() > 0.5) {
      ctx.beginPath();
      ctx.arc(x + pw / 2, h - ph, pw / 2 + 4, Math.PI, 0);
      ctx.fill();
    }
    // Broken top edge
    ctx.clearRect(x + rnd() * pw * 0.5, h - ph - 6, pw * 0.4, 10);
  }
  return c;
}

function layerGlowPlants(_map: MapDef, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(LAYER_W, h);
  let s = 67;
  const rnd = (): number => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  for (let i = 0; i < 60; i++) {
    const x = rnd() * LAYER_W;
    const y = h - 6 - rnd() * 26;
    const r = 2 + rnd() * 4;
    const g = ctx.createRadialGradient(x, y, 0.5, x, y, r * 5);
    g.addColorStop(0, "rgba(157,242,200,0.9)");
    g.addColorStop(0.4, "rgba(120,220,180,0.35)");
    g.addColorStop(1, "rgba(120,220,180,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#d8ffe8";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function layerMoon(scene: Phaser.Scene): void {
  const [c, ctx] = makeCanvas(420, 420);
  ctx.translate(210, 210);
  const halo = ctx.createRadialGradient(0, 0, 60, 0, 0, 200);
  halo.addColorStop(0, "rgba(242,236,208,0.5)");
  halo.addColorStop(1, "rgba(242,236,208,0)");
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(0, 0, 200, 0, Math.PI * 2);
  ctx.fill();
  const g = ctx.createRadialGradient(-30, -30, 20, 0, 0, 120);
  g.addColorStop(0, "#fdf8e0");
  g.addColorStop(1, "#e8dfb8");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, 110, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "rgba(190,180,140,0.5)";
  for (const [cx, cy, r] of [
    [-35, -20, 18],
    [30, 35, 14],
    [10, -50, 10],
    [-50, 45, 9],
    [55, -15, 12],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  if (!scene.textures.exists("layer_moon")) scene.textures.addCanvas("layer_moon", c);
}

const LAYER_HEIGHTS: Record<string, number> = {
  hills: 340,
  trees: 380,
  reeds: 240,
  water: 300,
  cliffs: 460,
  lighthouse: 460,
  ruins: 400,
  glowplants: 220,
  moon: 420,
};

export function generateMapTextures(scene: Phaser.Scene): void {
  for (const map of Object.values(MAPS)) {
    drawSky(map, `sky_${map.id}`, scene);
    for (const layer of map.layers) {
      const key = `layer_${map.id}_${layer.kind}`;
      if (scene.textures.exists(key)) continue;
      const h = LAYER_HEIGHTS[layer.kind] ?? 300;
      let canvas: HTMLCanvasElement;
      switch (layer.kind) {
        case "hills":
          canvas = layerHills(map, h);
          break;
        case "trees":
          canvas = layerTrees(map, h);
          break;
        case "reeds":
          canvas = layerReeds(map, h);
          break;
        case "water":
          canvas = layerWater(map, h);
          break;
        case "cliffs":
          canvas = layerCliffs(map, h);
          break;
        case "lighthouse":
          canvas = layerLighthouse(map, h);
          break;
        case "ruins":
          canvas = layerRuins(map, h);
          break;
        case "glowplants":
          canvas = layerGlowPlants(map, h);
          break;
        case "moon":
          layerMoon(scene);
          continue;
      }
      scene.textures.addCanvas(key, canvas);
    }
  }
}