/**
 * Procedural bird sprite generation. Every target type gets its own
 * silhouette, palette and animation frames drawn on an offscreen canvas:
 *   - 3 wing phases (up / mid / down) for the flap animation
 *   - armor states for armored birds (plates break off step by step)
 *   - a "dead" pose used for the humorous death spin
 * All textures are generated once in the Boot scene and pooled afterwards.
 */

import type { BossDef, BirdDef } from "../../config/birds";

export const BIRD_TEX_W = 160;
export const BIRD_TEX_H = 120;
export const BIRD_CX = 80;
export const BIRD_CY = 62;

type Ctx2D = CanvasRenderingContext2D;

function hex(c: number): string {
  return `#${c.toString(16).padStart(6, "0")}`;
}

function shade(c: number, amt: number): number {
  const r = Math.min(255, Math.max(0, ((c >> 16) & 0xff) + amt));
  const g = Math.min(255, Math.max(0, ((c >> 8) & 0xff) + amt));
  const b = Math.min(255, Math.max(0, (c & 0xff) + amt));
  return (r << 16) | (g << 8) | b;
}

function drawWing(
  ctx: Ctx2D,
  color: string,
  accent: string,
  size: number,
  phase: number,
  far: boolean,
): void {
  // Wing anchored at the shoulder, rotated by phase.
  const angles = [-0.9, -0.1, 0.75];
  const ang = angles[phase] ?? 0;
  ctx.save();
  ctx.translate(far ? -6 : 4, -6);
  ctx.rotate(far ? -ang * 0.7 : ang);
  const span = 46 * size;
  const grad = ctx.createLinearGradient(0, 0, -span, 0);
  grad.addColorStop(0, color);
  grad.addColorStop(1, far ? hex(shade(parseInt(color.slice(1), 16), -30)) : accent);
  ctx.fillStyle = far ? hex(shade(parseInt(color.slice(1), 16), -40)) : grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(-span * 0.5, -14 * size, -span, -4 * size);
  ctx.quadraticCurveTo(-span * 0.75, 6 * size, -span * 0.35, 10 * size);
  ctx.quadraticCurveTo(-span * 0.15, 8 * size, 0, 6 * size);
  ctx.closePath();
  ctx.fill();
  // Feather lines
  ctx.strokeStyle = "rgba(0,0,0,0.18)";
  ctx.lineWidth = 1.5;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.moveTo(-span * (0.25 + i * 0.18), 2 + i);
    ctx.lineTo(-span * (0.3 + i * 0.18), 9);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTail(ctx: Ctx2D, def: BirdDef, color: string): void {
  const t = def.shape.tail;
  if (t === "none") return;
  ctx.save();
  ctx.translate(30, -2);
  ctx.fillStyle = hex(shade(parseInt(color.slice(1), 16), -20));
  ctx.beginPath();
  if (t === "short") {
    ctx.moveTo(0, 0);
    ctx.lineTo(20, -8);
    ctx.lineTo(22, 4);
    ctx.closePath();
  } else if (t === "long") {
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(30, -14, 40, -4);
    ctx.quadraticCurveTo(28, 2, 0, 6);
    ctx.closePath();
  } else {
    // fan
    ctx.moveTo(0, 0);
    ctx.lineTo(26, -14);
    ctx.lineTo(30, -2);
    ctx.lineTo(26, 10);
    ctx.closePath();
  }
  ctx.fill();
  ctx.restore();
}

function drawBody(ctx: Ctx2D, def: BirdDef): void {
  const p = def.palette;
  const r = def.shape.bodyRound;
  const bw = 34 + r * 8;
  const bh = 24 + r * 8;
  // Body blob
  const grad = ctx.createRadialGradient(-6, -8, 6, 0, 0, bw + 8);
  grad.addColorStop(0, hex(shade(p.body, 30)));
  grad.addColorStop(1, hex(p.body));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, bw, bh, -0.12, 0, Math.PI * 2);
  ctx.fill();
  // Belly
  ctx.fillStyle = hex(p.belly);
  ctx.beginPath();
  ctx.ellipse(-4, bh * 0.35, bw * 0.62, bh * 0.5, -0.1, 0, Math.PI * 2);
  ctx.fill();
  // Outline for cartoon readability
  ctx.strokeStyle = "rgba(30,20,10,0.55)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.ellipse(0, 0, bw, bh, -0.12, 0, Math.PI * 2);
  ctx.stroke();
}

function drawHead(ctx: Ctx2D, def: BirdDef, dead: boolean): void {
  const p = def.palette;
  const hx = -30;
  const hy = -20;
  const hr = 17;
  // Head
  const grad = ctx.createRadialGradient(hx - 4, hy - 6, 3, hx, hy, hr + 4);
  grad.addColorStop(0, hex(shade(p.body, 40)));
  grad.addColorStop(1, hex(p.body));
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(hx, hy, hr, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "rgba(30,20,10,0.55)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Crest
  if (def.shape.crest) {
    ctx.fillStyle = hex(p.accent);
    ctx.beginPath();
    ctx.moveTo(hx - 2, hy - hr + 2);
    ctx.quadraticCurveTo(hx + 4, hy - hr - 14, hx + 12, hy - hr - 6);
    ctx.quadraticCurveTo(hx + 6, hy - hr - 2, hx + 8, hy - hr + 4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(30,20,10,0.4)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  // Beak
  const bl = 14 * def.shape.beakLength;
  ctx.fillStyle = hex(p.beak);
  ctx.beginPath();
  ctx.moveTo(hx - hr + 2, hy - 3);
  ctx.lineTo(hx - hr - bl, hy + 1);
  ctx.lineTo(hx - hr + 2, hy + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "rgba(30,20,10,0.5)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Eye
  if (dead) {
    // X eye — cartoon KO
    ctx.strokeStyle = "#241a10";
    ctx.lineWidth = 2.5;
    const ex = hx - 4;
    const ey = hy - 4;
    ctx.beginPath();
    ctx.moveTo(ex - 4, ey - 4);
    ctx.lineTo(ex + 4, ey + 4);
    ctx.moveTo(ex + 4, ey - 4);
    ctx.lineTo(ex - 4, ey + 4);
    ctx.stroke();
  } else {
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(hx - 4, hy - 4, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(30,20,10,0.5)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = "#241a10";
    ctx.beginPath();
    ctx.arc(hx - 6, hy - 4, 2.8, 0, Math.PI * 2);
    ctx.fill();
    // glint
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(hx - 7, hy - 5.5, 1, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawArmor(ctx: Ctx2D, plates: number): void {
  if (plates <= 0) return;
  const plateColors = ["#9aa4ae", "#8b95a0", "#7d8792"];
  const spots = [
    { x: -8, y: -14, w: 26, h: 12, rot: -0.2 },
    { x: 6, y: -2, w: 30, h: 13, rot: 0.1 },
    { x: -14, y: 8, w: 24, h: 11, rot: -0.15 },
  ];
  for (let i = 0; i < Math.min(plates, 3); i++) {
    const s = spots[i];
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.rot);
    ctx.fillStyle = plateColors[i % plateColors.length];
    ctx.beginPath();
    ctx.roundRect(-s.w / 2, -s.h / 2, s.w, s.h, 4);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,25,30,0.6)";
    ctx.lineWidth = 1.5;
    ctx.stroke();
    // rivets
    ctx.fillStyle = "#5d666f";
    for (const rx of [-s.w / 2 + 4, s.w / 2 - 4]) {
      ctx.beginPath();
      ctx.arc(rx, 0, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

function drawBirdFrame(
  def: BirdDef,
  phase: number,
  opts: { dead?: boolean; armor?: number; scale?: number } = {},
): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = BIRD_TEX_W;
  canvas.height = BIRD_TEX_H;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(BIRD_CX, BIRD_CY);
  const scale = opts.scale ?? 1;
  ctx.scale(scale, scale);

  const p = def.palette;
  // Glow aura for rare targets
  if (def.shape.glow && def.shape.glow > 0) {
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, 66);
    g.addColorStop(0, `rgba(255,225,120,${0.35 * def.shape.glow})`);
    g.addColorStop(1, "rgba(255,225,120,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 66, 0, Math.PI * 2);
    ctx.fill();
  }

  drawTail(ctx, def, hex(p.body));
  drawWing(ctx, hex(p.wing), hex(p.accent), def.shape.wingSize, phase, true);
  drawBody(ctx, def);
  drawHead(ctx, def, Boolean(opts.dead));
  drawArmor(ctx, opts.armor ?? def.shape.armor ?? 0);
  drawWing(ctx, hex(p.wing), hex(p.accent), def.shape.wingSize, phase, false);

  return canvas;
}

/** Register all bird textures into the Phaser texture manager. */
export function generateBirdTextures(
  scene: Phaser.Scene,
  defs: BirdDef[],
): void {
  const tm = scene.textures;
  for (const def of defs) {
    for (let phase = 0; phase < 3; phase++) {
      const key = `bird_${def.id}_${phase}`;
      if (tm.exists(key)) continue;
      tm.addCanvas(key, drawBirdFrame(def, phase));
    }
    // Dead pose (wing mid, X eye)
    const deadKey = `bird_${def.id}_dead`;
    if (!tm.exists(deadKey)) {
      tm.addCanvas(deadKey, drawBirdFrame(def, 1, { dead: true }));
    }
    // Armor states for multi-hit birds: plates 3,2,1
    if ((def.shape.armor ?? 0) > 0) {
      for (let plates = 1; plates <= (def.shape.armor ?? 0); plates++) {
        const aKey = `bird_${def.id}_armor${plates}`;
        if (!tm.exists(aKey)) {
          tm.addCanvas(aKey, drawBirdFrame(def, 1, { armor: plates }));
        }
      }
    }
  }
}

export function generateBossTextures(scene: Phaser.Scene, defs: BossDef[]): void {
  const tm = scene.textures;
  // Bosses reuse the bird drawing code through a synthetic BirdDef.
  for (const boss of defs) {
    const fake: BirdDef = {
      id: "moorflatterer",
      nameKey: boss.nameKey,
      basePoints: boss.basePoints,
      scale: 1,
      hitbox: boss.hitbox,
      speed: [100, 100],
      pattern: "straight",
      palette: boss.palette,
      shape: boss.shape,
      hp: boss.hp,
      humor: "spin",
      sound: "clank",
    };
    for (let phase = 0; phase < 3; phase++) {
      const key = `boss_${boss.id}_${phase}`;
      if (tm.exists(key)) continue;
      tm.addCanvas(key, drawBirdFrame(fake, phase, { scale: boss.scale * 0.55 }));
    }
    const deadKey = `boss_${boss.id}_dead`;
    if (!tm.exists(deadKey)) {
      tm.addCanvas(deadKey, drawBirdFrame(fake, 1, { dead: true, scale: boss.scale * 0.55 }));
    }
    if ((boss.shape.armor ?? 0) > 0) {
      for (let plates = 1; plates <= (boss.shape.armor ?? 0); plates++) {
        const aKey = `boss_${boss.id}_armor${plates}`;
        if (!tm.exists(aKey)) {
          tm.addCanvas(
            aKey,
            drawBirdFrame(fake, 1, { armor: plates, scale: boss.scale * 0.55 }),
          );
        }
      }
    }
  }
}