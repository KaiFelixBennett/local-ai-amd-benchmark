/**
 * Procedural weapon (barrel) textures per skin. The gun sits at the bottom
 * of the screen, aims at the crosshair and recoils on every shot.
 */

import { SKINS } from "../../config/cosmetics";

export function generateGunTextures(scene: Phaser.Scene): void {
  const tm = scene.textures;
  for (const skin of SKINS) {
    const key = `gun_${skin.id}`;
    if (tm.exists(key)) continue;
    const c = document.createElement("canvas");
    c.width = 220;
    c.height = 90;
    const ctx = c.getContext("2d")!;
    ctx.translate(10, 80);

    const body = `#${skin.body.toString(16).padStart(6, "0")}`;
    const accent = `#${skin.accent.toString(16).padStart(6, "0")}`;

    // Barrel
    const grad = ctx.createLinearGradient(0, -40, 0, 0);
    grad.addColorStop(0, accent);
    grad.addColorStop(0.35, body);
    grad.addColorStop(1, "#1c130a");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(0, -46, 170, 34, 8);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,12,6,0.7)";
    ctx.lineWidth = 3;
    ctx.stroke();

    // Muzzle ring
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.roundRect(160, -50, 18, 42, 5);
    ctx.fill();
    ctx.stroke();

    // Stock
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.moveTo(6, -14);
    ctx.quadraticCurveTo(-8, 4, 26, 8);
    ctx.lineTo(70, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Decorative band + sight
    ctx.fillStyle = "rgba(255,255,255,0.25)";
    ctx.fillRect(40, -44, 6, 30);
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(150, -52, 4, 0, Math.PI * 2);
    ctx.fill();

    tm.addCanvas(key, c);
  }

  // Crosshair styles drawn as small textures (one per style, tinted at runtime).
  const styles: [string, (ctx: CanvasRenderingContext2D) => void][] = [
    [
      "classic",
      (ctx) => {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(24, 0); ctx.lineTo(44, 0);
        ctx.moveTo(-24, 0); ctx.lineTo(-44, 0);
        ctx.moveTo(0, 24); ctx.lineTo(0, 44);
        ctx.moveTo(0, -24); ctx.lineTo(0, -44);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      },
    ],
    [
      "duo",
      (ctx) => {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(0, 0, 20, -0.5, 0.5);
        ctx.arc(0, 0, 20, Math.PI - 0.5, Math.PI + 0.5);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(0, 0, 3.4, 0, Math.PI * 2);
        ctx.fill();
      },
    ],
    [
      "ring",
      (ctx) => {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#fff";
        ctx.beginPath();
        ctx.arc(0, 0, 3, 0, Math.PI * 2);
        ctx.fill();
      },
    ],
    [
      "skull",
      (ctx) => {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2 + Math.PI / 4;
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
          ctx.lineTo(Math.cos(a) * 30, Math.sin(a) * 30);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(0, 0, 8, 0, Math.PI * 2);
        ctx.stroke();
      },
    ],
    [
      "feather",
      (ctx) => {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(-16, 16);
        ctx.quadraticCurveTo(0, -6, 18, -18);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-6, 4);
        ctx.quadraticCurveTo(4, -8, 14, -14);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 2.6, 0, Math.PI * 2);
        ctx.fillStyle = "#fff";
        ctx.fill();
      },
    ],
    [
      "neon",
      (ctx) => {
        ctx.strokeStyle = "#fff";
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(0, 0, 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, 26, 0, Math.PI * 2);
        ctx.stroke();
      },
    ],
  ];

  for (const [style, draw] of styles) {
    const key = `cross_${style}`;
    if (tm.exists(key)) continue;
    const c = document.createElement("canvas");
    c.width = 100;
    c.height = 100;
    const ctx = c.getContext("2d")!;
    ctx.translate(50, 50);
    draw(ctx);
    tm.addCanvas(key, c);
  }
}