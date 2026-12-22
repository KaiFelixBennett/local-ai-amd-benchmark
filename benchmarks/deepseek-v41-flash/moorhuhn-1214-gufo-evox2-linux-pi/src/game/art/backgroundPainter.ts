import type { MapId } from '../../config/maps';
import { SeededRng } from '../../core/rng';
import {
  MAP_PALETTES,
  cloudBank,
  ellipse,
  glow,
  hexToRgba,
  linearGradient,
  mixHex,
  radialGradient,
  reeds,
  smoothPath,
  star,
  waveStroke,
} from './common';

export type BackgroundLayerKind = 'sky' | 'mid' | 'fore' | 'fog';

export function paintMapLayer(
  ctx: CanvasRenderingContext2D,
  mapId: MapId,
  layer: BackgroundLayerKind,
  width: number,
  height: number,
): void {
  ctx.clearRect(0, 0, width, height);
  if (mapId === 'nebelmoor') paintNebelLayer(ctx, layer, width, height);
  else if (mapId === 'sturmklippen') paintCliffLayer(ctx, layer, width, height);
  else paintMoonLayer(ctx, layer, width, height);
}

function paintNebelLayer(ctx: CanvasRenderingContext2D, layer: BackgroundLayerKind, w: number, h: number): void {
  const p = MAP_PALETTES.nebelmoor;
  const horizon = h * 0.65;
  if (layer === 'sky') {
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h, [
      [0, p.skyTop],
      [0.36, '#555d78'],
      [0.58, '#b9766d'],
      [0.78, p.skyBottom],
      [1, '#ffe1aa'],
    ]);
    ctx.fillRect(0, 0, w, h);

    const sunX = w * 0.67;
    const sunY = h * 0.555;
    glow(ctx, sunX, sunY, 250, '#ffd58a', 0.72);
    glow(ctx, sunX, sunY, 130, '#fff1bd', 0.88);
    ellipse(ctx, sunX, sunY, 64, 64, radialGradient(ctx, sunX - 14, sunY - 18, 4, 80, [[0, '#fffceb'], [0.55, '#ffe292'], [1, '#ffb458']]));
    ellipse(ctx, sunX - 16, sunY - 8, 17, 16, hexToRgba('#ffd076', 0.45));

    cloudBank(ctx, w * 0.2, h * 0.19, 1.45, '#35465c', 0.62);
    cloudBank(ctx, w * 0.52, h * 0.11, 1.05, '#44516b', 0.5);
    cloudBank(ctx, w * 0.83, h * 0.25, 1.25, '#7c6074', 0.48);
    cloudBank(ctx, w * 0.31, h * 0.38, 1.2, '#f4b382', 0.34);
    cloudBank(ctx, w * 0.76, h * 0.43, 1.3, '#ffc38e', 0.3);
    cloudBank(ctx, w * 0.08, h * 0.43, 1.1, '#d18b74', 0.36);

    // Ferne Hügel mit kleinen Baum- und Windrad-Silhouetten.
    smoothPath(
      ctx,
      [
        [0, horizon - 8],
        [w * 0.13, horizon - 32],
        [w * 0.26, horizon - 12],
        [w * 0.37, horizon - 28],
        [w * 0.49, horizon - 6],
        [w * 0.64, horizon - 20],
        [w * 0.78, horizon - 9],
        [w * 0.92, horizon - 34],
        [w, horizon - 16],
      ],
      hexToRgba('#425769', 0.62),
      true,
      h * 0.75,
    );
    const farRng = new SeededRng(77);
    for (let i = 0; i < 22; i++) {
      const x = farRng.range(0, w);
      const base = horizon - 10 - farRng.range(0, 14);
      ctx.strokeStyle = hexToRgba('#304653', 0.72);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, base);
      ctx.lineTo(x, base - farRng.range(12, 28));
      ctx.stroke();
      if (i % 3 === 0) {
        ellipse(ctx, x, base - 24, farRng.range(7, 12), farRng.range(6, 10), hexToRgba('#304653', 0.76));
      }
    }
    const millX = w * 0.26;
    const millY = horizon - 44;
    ctx.save();
    ctx.globalAlpha = 0.6;
    ctx.strokeStyle = '#2f4552';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(millX, millY + 48);
    ctx.lineTo(millX - 6, millY + 10);
    ctx.lineTo(millX + 6, millY + 10);
    ctx.closePath();
    ctx.fillStyle = '#2f4552';
    ctx.fill();
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + 0.45;
      ctx.beginPath();
      ctx.moveTo(millX, millY + 10);
      ctx.lineTo(millX + Math.cos(a) * 28, millY + 10 + Math.sin(a) * 28);
      ctx.stroke();
    }
    ctx.restore();

    // Warme Wolkenbänder.
    for (let i = 0; i < 7; i++) {
      cloudBank(ctx, w * (0.1 + i * 0.14), h * (0.49 + (i % 2) * 0.035), 0.9, '#ffdca4', 0.18);
    }
    return;
  }

  if (layer === 'mid') {
    // Wasser und Marschland.
    const waterGradient = linearGradient(ctx, 0, horizon, 0, h, [
      [0, mixHex(p.water, '#b67e62', 0.38)],
      [0.15, p.water],
      [0.55, '#173f44'],
      [1, '#0a2429'],
    ]);
    ctx.fillStyle = waterGradient;
    ctx.fillRect(0, horizon, w, h - horizon);

    // Warme Sonnenreflexion.
    for (let i = 0; i < 22; i++) {
      const y = horizon + 8 + i * 10;
      const spread = 24 + i * 7;
      const x = w * 0.67 + Math.sin(i * 1.7) * 18;
      ctx.strokeStyle = hexToRgba('#ffd795', 0.5 - i * 0.017);
      ctx.lineWidth = 3 + (i % 3);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x - spread, y);
      ctx.quadraticCurveTo(x, y - 2, x + spread, y + 1);
      ctx.stroke();
    }

    const shore = smoothPath(
      ctx,
      [
        [0, horizon - 4],
        [w * 0.15, horizon + 22],
        [w * 0.28, horizon + 6],
        [w * 0.39, horizon + 38],
        [w * 0.55, horizon + 24],
        [w * 0.71, horizon + 46],
        [w * 0.88, horizon + 16],
        [w, horizon + 34],
      ],
      '#1b3638',
      true,
      h * 0.84,
    );
    void shore;

    // Schlickige Inseln und Uferstreifen.
    smoothPath(ctx, [[0, h * 0.82], [w * 0.12, h * 0.75], [w * 0.28, h * 0.79], [w * 0.34, h]], '#102d2f', true, h);
    smoothPath(ctx, [[w, h * 0.78], [w * 0.9, h * 0.72], [w * 0.82, h * 0.79], [w * 0.78, h]], '#102d2f', true, h);

    const rng = new SeededRng(199);
    for (let i = 0; i < 28; i++) {
      const x = rng.range(20, w - 20);
      const y = horizon + rng.range(24, h * 0.42);
      waveStroke(ctx, x, y, rng.range(28, 82), rng.range(2, 5), i % 4 === 0 ? '#ffd091' : '#84b8aa', rng.range(0.14, 0.32), 2);
    }

    // Schilfinseln am Horizont.
    for (let i = 0; i < 9; i++) {
      const x = 90 + i * (w / 9.3);
      reeds(ctx, x, horizon + rng.range(8, 24), rng.range(22, 42), 12, '#213e3c', 0.72, 500 + i, true);
    }
    // Kleine Holzpfähle im Wasser.
    for (let i = 0; i < 5; i++) {
      const x = w * (0.18 + i * 0.15);
      const y = horizon + 44 + i * 6;
      ctx.strokeStyle = hexToRgba('#152a27', 0.85);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(x, y + 28);
      ctx.lineTo(x + (i % 2 === 0 ? 4 : -3), y);
      ctx.stroke();
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x - 9, y + 8);
      ctx.lineTo(x + 10, y + 5);
      ctx.stroke();
    }
    // Warme Dunstschleier über dem Wasser.
    for (let i = 0; i < 4; i++) {
      cloudBank(ctx, w * (0.15 + i * 0.24), horizon + 24 + i * 12, 1.8, p.haze, 0.1);
    }
    return;
  }

  if (layer === 'fore') {
    // Ufer- und Schilfsilhouetten als Vordergrund.
    smoothPath(ctx, [[0, h * 0.56], [w * 0.06, h * 0.6], [w * 0.1, h * 0.78], [w * 0.16, h]], p.foreground, true, h);
    smoothPath(ctx, [[w, h * 0.58], [w * 0.95, h * 0.64], [w * 0.9, h * 0.78], [w * 0.84, h]], p.foreground, true, h);
    smoothPath(
      ctx,
      [
        [0, h],
        [0, h * 0.93],
        [w * 0.2, h * 0.95],
        [w * 0.37, h * 0.975],
        [w * 0.58, h * 0.95],
        [w * 0.78, h * 0.98],
        [w, h * 0.93],
        [w, h],
      ],
      p.foreground,
      false,
    );
    reeds(ctx, w * 0.025, h * 0.94, h * 0.56, 22, p.foreground, 0.94, 11, true);
    reeds(ctx, w * 0.078, h * 0.91, h * 0.46, 16, '#14332f', 0.9, 12, true);
    reeds(ctx, w * 0.975, h * 0.93, h * 0.52, 22, p.foreground, 0.94, 13, true);
    reeds(ctx, w * 0.92, h * 0.9, h * 0.4, 14, '#14332f', 0.92, 14, true);
    reeds(ctx, w * 0.18, h * 0.99, h * 0.24, 15, p.foreground, 0.92, 15, false);
    reeds(ctx, w * 0.72, h * 0.995, h * 0.22, 16, p.foreground, 0.92, 16, false);
    // Ein paar warme Glühpunkte im Schilf.
    const rng = new SeededRng(810);
    for (let i = 0; i < 12; i++) {
      const x = rng.range(20, w - 20);
      const y = rng.range(h * 0.76, h * 0.9);
      glow(ctx, x, y, 13, '#ffe38d', 0.45);
    }
    return;
  }

  // Fog-Layer (transparent).
  const fogRng = new SeededRng(909);
  for (let i = 0; i < 18; i++) {
    const x = fogRng.range(-100, w + 100);
    const y = fogRng.range(h * 0.45, h * 0.9);
    const rx = fogRng.range(150, 360);
    const ry = fogRng.range(24, 72);
    ctx.save();
    ctx.globalAlpha = fogRng.range(0.08, 0.2);
    ctx.fillStyle = radialGradient(ctx, x, y, 0, rx, [
      [0, '#e5f2e8'],
      [0.55, hexToRgba('#b8d8cc', 0.65)],
      [1, hexToRgba('#b8d8cc', 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintCliffLayer(ctx: CanvasRenderingContext2D, layer: BackgroundLayerKind, w: number, h: number): void {
  const p = MAP_PALETTES.sturmklippen;
  const horizon = h * 0.6;
  if (layer === 'sky') {
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h, [
      [0, '#10212e'],
      [0.28, p.skyTop],
      [0.52, '#435d70'],
      [0.72, '#7b9dab'],
      [0.86, '#b0ccd3'],
      [1, '#d8e6e5'],
    ]);
    ctx.fillRect(0, 0, w, h);

    // Dramatische Wolkenbänke.
    cloudBank(ctx, w * 0.18, h * 0.16, 2.3, '#192c3b', 0.9);
    cloudBank(ctx, w * 0.45, h * 0.08, 2.6, '#213848', 0.82);
    cloudBank(ctx, w * 0.77, h * 0.19, 2.4, '#1a2e3e', 0.9);
    cloudBank(ctx, w * 0.92, h * 0.35, 1.8, '#324f61', 0.8);
    cloudBank(ctx, w * 0.3, h * 0.31, 2.1, '#5e7f8d', 0.55);
    cloudBank(ctx, w * 0.62, h * 0.34, 2.3, '#89a8b2', 0.42);
    cloudBank(ctx, w * 0.1, h * 0.4, 1.6, '#b7d0d6', 0.32);
    // Fernes Licht am Horizont.
    glow(ctx, w * 0.63, horizon - 10, 230, '#eff8f0', 0.34);
    for (let i = 0; i < 7; i++) {
      cloudBank(ctx, w * (0.12 + i * 0.13), h * (0.47 + (i % 3) * 0.025), 1.4, '#d3e5e4', 0.2);
    }
    // Vögelchen in der Ferne.
    ctx.strokeStyle = hexToRgba('#1c313d', 0.62);
    ctx.lineWidth = 2;
    for (let i = 0; i < 5; i++) {
      const bx = w * 0.37 + i * 28;
      const by = h * 0.27 + (i % 2) * 14;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by - 3);
      ctx.quadraticCurveTo(bx, by - 7, bx, by);
      ctx.quadraticCurveTo(bx, by - 7, bx + 8, by - 4);
      ctx.stroke();
    }
    return;
  }
  if (layer === 'mid') {
    ctx.fillStyle = linearGradient(ctx, 0, horizon, 0, h, [
      [0, '#7fa2ae'],
      [0.08, '#58879a'],
      [0.28, p.water],
      [0.64, '#173d54'],
      [1, '#0a2131'],
    ]);
    ctx.fillRect(0, horizon, w, h - horizon);
    // Silberner Horizontschimmer.
    for (let i = 0; i < 30; i++) {
      const x = (i / 30) * w + Math.sin(i * 2.1) * 24;
      ctx.strokeStyle = hexToRgba('#e5f4f0', 0.12 + (i % 3) * 0.05);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(x - 36, horizon + 2);
      ctx.lineTo(x + 42, horizon + 2);
      ctx.stroke();
    }
    // Wellenlinien.
    const rng = new SeededRng(404);
    for (let i = 0; i < 34; i++) {
      const y = horizon + 14 + rng.range(0, h * 0.44);
      const x = rng.range(-30, w);
      const depth = (y - horizon) / (h - horizon);
      waveStroke(ctx, x, y, rng.range(50, 150), 5 + depth * 12, i % 3 === 0 ? '#eef7f2' : '#8ab7c3', 0.16 + depth * 0.26, 2 + depth * 2);
    }
    // Gischtkronen.
    for (let i = 0; i < 16; i++) {
      const x = rng.range(0, w);
      const y = rng.range(horizon + 24, h * 0.9);
      const r = rng.range(7, 18);
      ellipse(ctx, x, y, r, r * 0.38, hexToRgba('#dceceb', 0.4));
    }
    // Klippen links und rechts.
    smoothPath(
      ctx,
      [[0, h * 0.57], [w * 0.06, h * 0.55], [w * 0.1, h * 0.6], [w * 0.15, h * 0.86], [w * 0.18, h]],
      '#132b33',
      true,
      h,
    );
    smoothPath(
      ctx,
      [[w, h * 0.57], [w * 0.93, h * 0.58], [w * 0.89, h * 0.63], [w * 0.86, h * 0.68], [w * 0.84, h]],
      '#132b33',
      true,
      h,
    );
    smoothPath(
      ctx,
      [[w * 0.86, h * 0.68], [w * 0.91, h * 0.64], [w * 0.95, h * 0.62], [w, h * 0.61], [w, h * 0.72], [w * 0.94, h * 0.75]],
      '#1b3a42',
      false,
    );
    reeds(ctx, w * 0.055, h * 0.61, 54, 16, '#203e40', 0.85, 71, false);
    reeds(ctx, w * 0.94, h * 0.635, 46, 14, '#203e40', 0.82, 72, false);
    // Ein paar Felsen im Meer.
    for (let i = 0; i < 4; i++) {
      const x = w * (0.3 + i * 0.12);
      const y = horizon + 18 + i * 8;
      smoothPath(ctx, [[x - 34, y + 20], [x - 16, y], [x + 10, y - 8], [x + 28, y + 4], [x + 38, y + 20]], '#16333e', true, y + 22);
    }
    return;
  }
  if (layer === 'fore') {
    smoothPath(ctx, [[0, h * 0.8], [w * 0.07, h * 0.76], [w * 0.15, h * 0.82], [w * 0.21, h]], p.foreground, true, h);
    smoothPath(ctx, [[w, h * 0.79], [w * 0.93, h * 0.81], [w * 0.87, h * 0.88], [w * 0.83, h]], p.foreground, true, h);
    smoothPath(
      ctx,
      [[0, h], [0, h * 0.95], [w * 0.22, h * 0.975], [w * 0.43, h * 0.95], [w * 0.7, h * 0.985], [w, h * 0.95], [w, h]],
      p.foreground,
      false,
    );
    reeds(ctx, w * 0.03, h * 0.85, h * 0.35, 24, p.foreground, 0.95, 31, false);
    reeds(ctx, w * 0.97, h * 0.85, h * 0.33, 24, p.foreground, 0.95, 32, false);
    reeds(ctx, w * 0.18, h * 0.985, h * 0.2, 18, p.foreground, 0.94, 33, false);
    reeds(ctx, w * 0.55, h * 0.99, h * 0.15, 12, p.foreground, 0.9, 34, false);
    // Gischtspritzer im Vordergrund.
    const rng = new SeededRng(333);
    for (let i = 0; i < 20; i++) {
      const x = rng.range(w * 0.1, w * 0.95);
      const y = rng.range(h * 0.82, h * 0.95);
      ellipse(ctx, x, y, rng.range(3, 8), rng.range(2, 4), hexToRgba('#dceceb', 0.34));
    }
    return;
  }
  // Seeregen-Dunst.
  const rng = new SeededRng(505);
  for (let i = 0; i < 14; i++) {
    const x = rng.range(-80, w + 80);
    const y = rng.range(h * 0.55, h * 0.92);
    const rx = rng.range(160, 360);
    const ry = rng.range(28, 64);
    ctx.save();
    ctx.globalAlpha = rng.range(0.08, 0.18);
    ctx.fillStyle = radialGradient(ctx, x, y, 0, rx, [
      [0, '#e8f4f5'],
      [0.5, hexToRgba('#b7d2da', 0.45)],
      [1, hexToRgba('#b7d2da', 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function paintMoonLayer(ctx: CanvasRenderingContext2D, layer: BackgroundLayerKind, w: number, h: number): void {
  const p = MAP_PALETTES.mondbruch;
  const horizon = h * 0.65;
  if (layer === 'sky') {
    ctx.fillStyle = linearGradient(ctx, 0, 0, 0, h, [
      [0, p.skyTop],
      [0.36, '#151d45'],
      [0.58, '#35336f'],
      [0.78, '#665594'],
      [1, '#a47fa8'],
    ]);
    ctx.fillRect(0, 0, w, h);

    const rng = new SeededRng(2026);
    for (let i = 0; i < 120; i++) {
      const x = rng.range(0, w);
      const y = rng.range(0, h * 0.62);
      const alpha = rng.range(0.25, 0.88);
      const r = rng.range(0.7, 2.1);
      ctx.fillStyle = hexToRgba(i % 7 === 0 ? '#ffe7b1' : '#e7edff', alpha);
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
      if (i % 19 === 0) star(ctx, x, y, 4, 6, 1.5, hexToRgba('#f4f1ff', 0.85), 0);
    }

    const moonX = w * 0.72;
    const moonY = h * 0.225;
    glow(ctx, moonX, moonY, 290, '#a9bcff', 0.52);
    glow(ctx, moonX, moonY, 165, '#e6ecff', 0.72);
    ellipse(ctx, moonX, moonY, 92, 92, radialGradient(ctx, moonX - 28, moonY - 30, 8, 110, [[0, '#fffdf2'], [0.55, '#dfe8ff'], [0.86, '#b5c5ee'], [1, '#96a8dc']]));
    // Krater.
    const craters: Array<[number, number, number, number, number]> = [
      [-34, -24, 17, 14, 0.22],
      [18, -38, 10, 9, 0.2],
      [34, 12, 21, 18, 0.22],
      [-8, 34, 13, 12, 0.25],
      [-48, 24, 8, 7, 0.2],
      [6, 4, 8, 10, 0.16],
      [52, -18, 7, 6, 0.18],
    ];
    for (const [dx, dy, rx, ry, a] of craters) {
      ellipse(ctx, moonX + dx, moonY + dy, rx, ry, hexToRgba('#7088c4', a));
      ellipse(ctx, moonX + dx - 2, moonY + dy - 2, rx * 0.7, ry * 0.7, hexToRgba('#f5f6ff', a * 0.45));
    }
    cloudBank(ctx, w * 0.53, h * 0.22, 2.3, '#232a5c', 0.72);
    cloudBank(ctx, w * 0.84, h * 0.28, 1.9, '#1b214f', 0.78);
    cloudBank(ctx, w * 0.66, h * 0.37, 2.2, '#645c92', 0.34);
    cloudBank(ctx, w * 0.24, h * 0.31, 2.0, '#3c3c74', 0.5);
    cloudBank(ctx, w * 0.92, h * 0.46, 1.6, '#8d7ba8', 0.3);
    // Verzauberte Nordlichtbänder.
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.globalAlpha = 0.1 + i * 0.03;
      ctx.strokeStyle = i === 0 ? '#8debd8' : i === 1 ? '#b79cff' : '#92c6ff';
      ctx.lineWidth = 54 - i * 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(w * (0.08 + i * 0.2), h * 0.17);
      ctx.bezierCurveTo(w * 0.32, h * 0.03, w * 0.46, h * 0.35, w * 0.62, h * 0.18);
      ctx.stroke();
      ctx.restore();
    }
    smoothPath(
      ctx,
      [
        [0, horizon - 16],
        [w * 0.11, horizon - 34],
        [w * 0.23, horizon - 18],
        [w * 0.36, horizon - 42],
        [w * 0.47, horizon - 20],
        [w * 0.61, horizon - 32],
        [w * 0.74, horizon - 12],
        [w * 0.86, horizon - 28],
        [w, horizon - 16],
      ],
      hexToRgba('#161e46', 0.82),
      true,
      h * 0.77,
    );
    return;
  }
  if (layer === 'mid') {
    ctx.fillStyle = linearGradient(ctx, 0, horizon, 0, h, [
      [0, '#4d4a86'],
      [0.12, '#2d3770'],
      [0.36, p.water],
      [0.7, '#111c47'],
      [1, '#080f2a'],
    ]);
    ctx.fillRect(0, horizon, w, h - horizon);
    // Mondpfad auf dem Wasser.
    for (let i = 0; i < 28; i++) {
      const y = horizon + 4 + i * 9;
      const spread = 18 + i * 8;
      const x = w * 0.72 + Math.sin(i * 1.4) * 12;
      ctx.strokeStyle = hexToRgba(i % 3 === 0 ? '#dbe7ff' : '#9fb7ff', 0.46 - i * 0.014);
      ctx.lineWidth = 3 + (i % 4) * 0.7;
      ctx.beginPath();
      ctx.moveTo(x - spread, y);
      ctx.quadraticCurveTo(x, y - 2.5, x + spread, y + 1);
      ctx.stroke();
    }
    // Leuchtende Uferpunkte.
    const rng = new SeededRng(636);
    for (let i = 0; i < 34; i++) {
      const x = rng.range(20, w - 20);
      const y = horizon + rng.range(28, 180);
      const color = i % 3 === 0 ? '#b6fff0' : i % 3 === 1 ? '#b09aff' : '#ffe58d';
      glow(ctx, x, y, rng.range(7, 16), color, 0.4);
    }
    // Dunkle Schlickbänke.
    smoothPath(ctx, [[0, h * 0.8], [w * 0.13, h * 0.76], [w * 0.27, h * 0.82], [w * 0.34, h]], '#111737', true, h);
    smoothPath(ctx, [[w, h * 0.82], [w * 0.88, h * 0.75], [w * 0.79, h * 0.82], [w * 0.75, h]], '#111737', true, h);
    // Tote Bäume am Horizont.
    drawDeadTree(ctx, w * 0.11, horizon + 4, 82, '#111837', 1);
    drawDeadTree(ctx, w * 0.42, horizon - 4, 56, '#131a3b', 0.85);
    drawDeadTree(ctx, w * 0.58, horizon + 8, 68, '#111837', 0.92);
    drawDeadTree(ctx, w * 0.9, horizon - 6, 74, '#111837', 0.95);
    // Schilf am Ufer.
    for (let i = 0; i < 8; i++) {
      reeds(ctx, 80 + i * (w / 8.2), horizon + rng.range(10, 28), rng.range(20, 40), 12, '#141b42', 0.85, 800 + i, i % 2 === 0);
    }
    // Wasserlinien.
    for (let i = 0; i < 26; i++) {
      const x = rng.range(0, w);
      const y = horizon + rng.range(22, h * 0.35);
      waveStroke(ctx, x, y, rng.range(34, 100), rng.range(2, 5), i % 4 === 0 ? '#c6d8ff' : '#6d8de0', rng.range(0.12, 0.3), 2);
    }
    return;
  }
  if (layer === 'fore') {
    smoothPath(ctx, [[0, h * 0.5], [w * 0.055, h * 0.61], [w * 0.1, h * 0.78], [w * 0.16, h]], p.foreground, true, h);
    smoothPath(ctx, [[w, h * 0.53], [w * 0.955, h * 0.62], [w * 0.91, h * 0.79], [w * 0.84, h]], p.foreground, true, h);
    smoothPath(
      ctx,
      [[0, h], [0, h * 0.94], [w * 0.22, h * 0.975], [w * 0.46, h * 0.955], [w * 0.7, h * 0.985], [w, h * 0.945], [w, h]],
      p.foreground,
      false,
    );
    // Verdrehte Vordergrundäste.
    ctx.strokeStyle = p.foreground;
    ctx.lineCap = 'round';
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(-20, h * 0.12);
    ctx.bezierCurveTo(w * 0.09, h * 0.16, w * 0.14, h * 0.26, w * 0.19, h * 0.34);
    ctx.stroke();
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(w * 0.12, h * 0.23);
    ctx.bezierCurveTo(w * 0.17, h * 0.2, w * 0.2, h * 0.27, w * 0.24, h * 0.31);
    ctx.stroke();
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(w + 20, h * 0.14);
    ctx.bezierCurveTo(w * 0.92, h * 0.17, w * 0.88, h * 0.27, w * 0.84, h * 0.4);
    ctx.stroke();
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(w * 0.91, h * 0.22);
    ctx.quadraticCurveTo(w * 0.87, h * 0.3, w * 0.8, h * 0.33);
    ctx.stroke();
    // Hängende Ranken.
    for (let i = 0; i < 6; i++) {
      const x = w * (0.25 + i * 0.09);
      ctx.strokeStyle = p.foreground;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 14, 48, x - 10, 92, x + 6, 128 + i * 8);
      ctx.stroke();
      ellipse(ctx, x + 4, 112 + i * 8, 7, 11, p.foreground);
    }
    reeds(ctx, w * 0.025, h * 0.9, h * 0.55, 22, p.foreground, 0.94, 81, true);
    reeds(ctx, w * 0.076, h * 0.9, h * 0.44, 16, '#101733', 0.9, 82, true);
    reeds(ctx, w * 0.97, h * 0.9, h * 0.52, 22, p.foreground, 0.94, 83, true);
    reeds(ctx, w * 0.915, h * 0.9, h * 0.4, 14, '#101733', 0.9, 84, true);
    reeds(ctx, w * 0.2, h * 0.985, h * 0.22, 16, p.foreground, 0.92, 85, false);
    reeds(ctx, w * 0.72, h * 0.99, h * 0.2, 16, p.foreground, 0.92, 86, false);
    const rng = new SeededRng(818);
    for (let i = 0; i < 16; i++) {
      const x = rng.range(10, w - 10);
      const y = rng.range(h * 0.77, h * 0.92);
      glow(ctx, x, y, rng.range(8, 18), i % 2 === 0 ? '#b8fff0' : '#b7a3ff', 0.5);
      ellipse(ctx, x, y, 2.4, 2.4, '#f7fffb');
    }
    return;
  }
  // Magischer Nachtnebel.
  const rng = new SeededRng(1010);
  for (let i = 0; i < 16; i++) {
    const x = rng.range(-100, w + 100);
    const y = rng.range(h * 0.5, h * 0.92);
    const rx = rng.range(150, 340);
    const ry = rng.range(24, 66);
    ctx.save();
    ctx.globalAlpha = rng.range(0.07, 0.16);
    ctx.fillStyle = radialGradient(ctx, x, y, 0, rx, [
      [0, '#d7ccff'],
      [0.55, hexToRgba('#9da8ec', 0.4)],
      [1, hexToRgba('#9da8ec', 0)],
    ]);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawDeadTree(ctx: CanvasRenderingContext2D, x: number, baseY: number, height: number, color: string, alpha: number): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineCap = 'round';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(x, baseY + 10);
  ctx.quadraticCurveTo(x + height * 0.08, baseY - height * 0.5, x - height * 0.05, baseY - height);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(x + 2, baseY - height * 0.52);
  ctx.quadraticCurveTo(x + height * 0.28, baseY - height * 0.7, x + height * 0.42, baseY - height * 0.74);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, baseY - height * 0.7);
  ctx.quadraticCurveTo(x - height * 0.26, baseY - height * 0.8, x - height * 0.34, baseY - height * 0.98);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + height * 0.22, baseY - height * 0.64);
  ctx.lineTo(x + height * 0.3, baseY - height * 0.56);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - height * 0.2, baseY - height * 0.78);
  ctx.lineTo(x - height * 0.26, baseY - height * 0.68);
  ctx.stroke();
  ctx.restore();
}
