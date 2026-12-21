/**
 * Dev-only art lab: renders every creature / boss / gun skin / particle painter on a dark and a
 * light background plus a copy with hitbox and anchor overlays.
 * URL params: ?only=moorflatterer,bosses,gun,particles  &zoom=2
 */
import { TARGETS, TARGET_IDS } from '../../src/game/config/targets';
import { BOSSES, BOSS_IDS } from '../../src/game/config/bosses';
import { paintCreature } from '../../src/game/render/art/creatures';
import { paintBoss } from '../../src/game/render/art/bosses';
import { GUN_ART, GUN_SKINS, paintGunBody, paintGunPump } from '../../src/game/render/art/gun';
import { PARTICLE_ART, paintParticle } from '../../src/game/render/art/particles';
import type { BossPose, CreaturePose, Ctx2D, ParticleTextureId } from '../../src/game/render/art/contracts';

const params = new URLSearchParams(location.search);
const only = (params.get('only') ?? '').split(',').filter(Boolean);
const zoom = Number(params.get('zoom') ?? '1') || 1;
const show = (key: string, group: string): boolean =>
  only.length === 0 || only.includes(key) || only.includes(group);

const DARK = '#1d2230';
const LIGHT = '#e4ecf1';

interface Stats {
  maxMs: number;
  edge: number;
  errors: number;
}

const app = document.getElementById('app') as HTMLDivElement;
const nav = document.getElementById('nav') as HTMLElement;
const summary: string[] = [];

function ctx2d(c: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('no 2d context');
  return ctx;
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, cls: string, text = ''): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
}

function section(id: string, title: string, sub: string): HTMLElement {
  const s = el('section', '');
  s.id = id;
  s.append(el('h2', '', title), el('div', 'sub', sub));
  app.append(s);
  const a = el('a', '', id);
  a.href = `?only=${id}&zoom=${zoom}`;
  nav.append(a);
  return s;
}

/** Paint one cell on a transparent canvas; measure time and edge contact. */
function paintCell(
  w: number,
  h: number,
  centre: boolean,
  fn: (ctx: Ctx2D) => void,
  stats: Stats,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * zoom);
  c.height = Math.ceil(h * zoom);
  const ctx = ctx2d(c);
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.beginPath();
  ctx.rect(0, 0, w, h);
  ctx.clip();
  if (centre) ctx.translate(w / 2, h / 2);
  const t0 = performance.now();
  try {
    fn(ctx);
  } catch (e) {
    stats.errors++;
    console.error(e);
  }
  const ms = performance.now() - t0;
  ctx.restore();
  stats.maxMs = Math.max(stats.maxMs, ms / (zoom * zoom));
  const probe = ctx.getImageData(0, 0, c.width, c.height).data;
  const m = Math.max(1, Math.round(2 * zoom));
  let edge = 0;
  for (let y = 0; y < c.height; y++) {
    const border = y < m || y >= c.height - m;
    for (let x = 0; x < c.width; x++) {
      if (!border && x >= m && x < c.width - m) continue;
      if ((probe[(y * c.width + x) * 4 + 3] ?? 0) > 60) edge++;
    }
  }
  stats.edge += edge;
  return c;
}

/** Stack the cell on dark, light and overlay backgrounds. */
function column(
  cell: HTMLCanvasElement,
  w: number,
  h: number,
  overlay: (ctx: CanvasRenderingContext2D) => void,
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  const cw = cell.width;
  const ch = cell.height;
  c.width = cw;
  c.height = ch * 3;
  const ctx = ctx2d(c);
  ctx.fillStyle = DARK;
  ctx.fillRect(0, 0, cw, ch);
  ctx.drawImage(cell, 0, 0);
  ctx.fillStyle = LIGHT;
  ctx.fillRect(0, ch, cw, ch);
  ctx.drawImage(cell, 0, ch);
  const size = 10 * zoom;
  for (let y = 0; y < ch; y += size) {
    for (let x = 0; x < cw; x += size) {
      ctx.fillStyle = ((x + y) / size) % 2 === 0 ? '#8a927f' : '#7b836f';
      ctx.fillRect(x, ch * 2 + y, size, size);
    }
  }
  ctx.drawImage(cell, 0, ch * 2);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, ch * 2, cw, ch);
  ctx.clip();
  ctx.translate(0, ch * 2);
  ctx.scale(zoom, zoom);
  overlay(ctx);
  ctx.restore();
  ctx.save();
  ctx.scale(zoom, zoom);
  ctx.strokeStyle = 'rgba(255,255,255,0.15)';
  ctx.setLineDash([3, 3]);
  ctx.strokeRect(0.5, h + 0.5, w - 1, h - 1);
  ctx.restore();
  return c;
}

function hitboxOverlay(
  w: number,
  h: number,
  hb: { rx: number; ry: number; offsetX: number; offsetY: number; perfectRatio: number },
): (ctx: CanvasRenderingContext2D) => void {
  return (ctx) => {
    const cx = w / 2 + hb.offsetX;
    const cy = h / 2 + hb.offsetY;
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#ff2d7a';
    ctx.beginPath();
    ctx.ellipse(cx, cy, hb.rx, hb.ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#fff04d';
    ctx.beginPath();
    ctx.ellipse(cx, cy, hb.rx * hb.perfectRatio, hb.ry * hb.perfectRatio, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(0,255,255,0.8)';
    ctx.beginPath();
    ctx.moveTo(w / 2 - 5, h / 2);
    ctx.lineTo(w / 2 + 5, h / 2);
    ctx.moveTo(w / 2, h / 2 - 5);
    ctx.lineTo(w / 2, h / 2 + 5);
    ctx.stroke();
  };
}

function rowLabel(parent: HTMLElement, text: string, stats: Stats): void {
  const label = el('div', 'row-label', `${text} — max ${stats.maxMs.toFixed(2)} ms/frame`);
  if (stats.edge > 0) label.append(el('span', 'warn', `  edge px: ${stats.edge}`));
  if (stats.errors > 0) label.append(el('span', 'warn', `  ERRORS: ${stats.errors}`));
  parent.append(label);
}

function renderCreatures(): void {
  for (const id of TARGET_IDS) {
    if (!show(id, 'creatures')) continue;
    const t = TARGETS[id];
    const { art, hitbox } = t;
    const s = section(
      id,
      id,
      `${art.frameW}x${art.frameH}, reaction ${t.reaction}, tint #${t.tint.toString(16)}`,
    );
    const poses: Array<[CreaturePose, number]> = [
      ['fly', art.flyFrames],
      ['hit', art.hitFrames],
      ['perch', art.perchFrames],
    ];
    let worst = 0;
    for (let variant = 0; variant < art.variants; variant++) {
      for (const [pose, frames] of poses) {
        if (frames <= 0) continue;
        const stats: Stats = { maxMs: 0, edge: 0, errors: 0 };
        const strip = el('div', 'strip');
        for (let frame = 0; frame < frames; frame++) {
          const cell = paintCell(
            art.frameW,
            art.frameH,
            true,
            (ctx) => paintCreature(ctx, { id, pose, frame, frames, variant }),
            stats,
          );
          strip.append(column(cell, art.frameW, art.frameH, hitboxOverlay(art.frameW, art.frameH, hitbox)));
        }
        worst = Math.max(worst, stats.maxMs);
        rowLabel(s, `variant ${variant} · ${pose} (${frames})`, stats);
        s.append(strip);
        if (stats.errors > 0) console.error(`[artlab] ${id} ${pose} v${variant}: ${stats.errors} errors`);
      }
    }
    summary.push(`${id}: ${worst.toFixed(2)}ms`);
  }
}

function renderBosses(): void {
  for (const id of BOSS_IDS) {
    if (!show(id, 'bosses')) continue;
    const b = BOSSES[id];
    const { art, hitbox } = b;
    const s = section(id, id, `${art.frameW}x${art.frameH}, boss`);
    const poses: Array<[BossPose, number]> = [
      ['fly', art.flyFrames],
      ['hurt', art.hurtFrames],
    ];
    let worst = 0;
    for (let variant = 0; variant < art.variants; variant++) {
      for (const [pose, frames] of poses) {
        const stats: Stats = { maxMs: 0, edge: 0, errors: 0 };
        const strip = el('div', 'strip');
        for (let frame = 0; frame < frames; frame++) {
          const cell = paintCell(
            art.frameW,
            art.frameH,
            true,
            (ctx) => paintBoss(ctx, { id, pose, frame, frames, variant }),
            stats,
          );
          strip.append(column(cell, art.frameW, art.frameH, hitboxOverlay(art.frameW, art.frameH, hitbox)));
        }
        worst = Math.max(worst, stats.maxMs);
        rowLabel(s, `variant ${variant} · ${pose} (${frames})`, stats);
        s.append(strip);
      }
    }
    summary.push(`${id}: ${worst.toFixed(2)}ms`);
  }
}

function marker(ctx: CanvasRenderingContext2D, x: number, y: number, color: string): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 6, 0, Math.PI * 2);
  ctx.moveTo(x - 10, y);
  ctx.lineTo(x + 10, y);
  ctx.moveTo(x, y - 10);
  ctx.lineTo(x, y + 10);
  ctx.stroke();
}

function renderGun(): void {
  if (!show('gun', 'gun')) return;
  const s = section('gun', 'gun skins', 'green = pivot, red = muzzle, blue = pumpRest (pump top-left)');
  const { body, pump } = GUN_ART;
  for (const skin of GUN_SKINS) {
    const stats: Stats = { maxMs: 0, edge: 0, errors: 0 };
    const strip = el('div', 'strip');
    const cell = paintCell(
      body.w,
      body.h,
      false,
      (ctx) => {
        paintGunBody(ctx, { skin, w: body.w, h: body.h });
        ctx.save();
        ctx.translate(body.pumpRest.x, body.pumpRest.y);
        paintGunPump(ctx, { skin, w: pump.w, h: pump.h });
        ctx.restore();
      },
      stats,
    );
    strip.append(
      column(cell, body.w, body.h, (ctx) => {
        marker(ctx, body.pivot.x, body.pivot.y, '#3dff6e');
        marker(ctx, body.muzzle.x, body.muzzle.y, '#ff3d3d');
        marker(ctx, body.pumpRest.x, body.pumpRest.y, '#3db5ff');
        ctx.strokeStyle = '#3db5ff';
        ctx.strokeRect(body.pumpRest.x, body.pumpRest.y, pump.w, pump.h);
      }),
    );
    const pumpCell = paintCell(
      pump.w,
      pump.h,
      false,
      (ctx) => paintGunPump(ctx, { skin, w: pump.w, h: pump.h }),
      stats,
    );
    strip.append(column(pumpCell, pump.w, pump.h, () => undefined));
    rowLabel(s, `skin ${skin}`, stats);
    s.append(strip);
    summary.push(`gun ${skin}: ${stats.maxMs.toFixed(2)}ms`);
  }
}

function renderParticles(): void {
  if (!show('particles', 'particles')) return;
  const s = section('particles', 'particles', 'dark / light / tinted (#e0613a multiply) – shown enlarged');
  const strip = el('div', 'strip');
  const stats: Stats = { maxMs: 0, edge: 0, errors: 0 };
  for (const id of Object.keys(PARTICLE_ART) as ParticleTextureId[]) {
    const { w, h } = PARTICLE_ART[id];
    const cell = paintCell(w, h, false, (ctx) => paintParticle(ctx, id, w, h), stats);
    const scale = Math.max(1, Math.min(4, Math.floor(110 / Math.max(w, h))));
    const box = el('div', '');
    box.append(el('div', 'sub', `${id} ${w}x${h}`));
    const c = document.createElement('canvas');
    c.width = cell.width * scale;
    c.height = cell.height * scale * 3;
    const ctx = ctx2d(c);
    ctx.imageSmoothingEnabled = true;
    ctx.fillStyle = DARK;
    ctx.fillRect(0, 0, c.width, cell.height * scale);
    ctx.drawImage(cell, 0, 0, c.width, cell.height * scale);
    ctx.fillStyle = LIGHT;
    ctx.fillRect(0, cell.height * scale, c.width, cell.height * scale);
    ctx.drawImage(cell, 0, cell.height * scale, c.width, cell.height * scale);
    const tint = document.createElement('canvas');
    tint.width = cell.width;
    tint.height = cell.height;
    const tctx = ctx2d(tint);
    tctx.drawImage(cell, 0, 0);
    tctx.globalCompositeOperation = 'multiply';
    tctx.fillStyle = '#e0613a';
    tctx.fillRect(0, 0, tint.width, tint.height);
    tctx.globalCompositeOperation = 'destination-in';
    tctx.drawImage(cell, 0, 0);
    ctx.fillStyle = '#556070';
    ctx.fillRect(0, cell.height * scale * 2, c.width, cell.height * scale);
    ctx.drawImage(tint, 0, cell.height * scale * 2, c.width, cell.height * scale);
    box.append(c);
    strip.append(box);
  }
  rowLabel(s, 'all particles', stats);
  s.append(strip);
  summary.push(`particles: ${stats.maxMs.toFixed(2)}ms`);
}

renderCreatures();
renderBosses();
renderGun();
renderParticles();
console.info(`[artlab] done – ${summary.join(' | ')}`);
(window as unknown as { __artlabDone: boolean }).__artlabDone = true;
