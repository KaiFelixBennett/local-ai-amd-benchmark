/**
 * Dev-only art lab for the world painters.
 *   ?map=nebelmoor&pan=0.5        composite of all layers + objects + decor
 *   &state=1                      show objects in their alternate state
 *   &layers=sky,far               only these layers
 *   &objects=0 / &decor=0         hide objects / decor
 *   &zones=1                      outline invisible zones and ground lines
 *   ?sheet=1                      every ENV_ART kind, all states x frames
 */
import { paintLayer } from '../../src/game/render/art/world/layers';
import { paintEnv } from '../../src/game/render/art/world/env/index';
import { ENV_ART, ENV_ART_KINDS } from '../../src/game/config/envArt';
import type { EnvArtKind, EnvArtSpec } from '../../src/game/config/envArt';
import { MAPS, groundYAt } from '../../src/game/config/maps';
import type { EnvObjectPlacement } from '../../src/game/config/maps';
import { LAYER_IDS, LAYER_SCROLL, VIEW_H, VIEW_W, WORLD_W, layerWidth } from '../../src/game/config/world';
import type { LayerId } from '../../src/game/config/world';
import type { MapId } from '../../src/game/types';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('view') as HTMLCanvasElement;
const hud = document.getElementById('hud') as HTMLDivElement;
const log: string[] = [];
if (params.get('shot') === '1') document.body.classList.add('shot');

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

function note(line: string): void {
  log.push(line);
  console.info(line);
  hud.textContent = log.slice(-24).join('\n');
}

function spec(kind: EnvArtKind): EnvArtSpec {
  return ENV_ART[kind];
}

// ------------------------------------------------------------ layers

function bakeLayer(map: MapId, layer: LayerId): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = layerWidth(layer);
  c.height = VIEW_H;
  const ctx = c.getContext('2d')!;
  const t0 = performance.now();
  paintLayer(ctx, {
    map,
    layer,
    width: c.width,
    height: c.height,
    rand: mulberry32(hash(`${map}:${layer}`)),
  });
  // force the (possibly GPU-deferred) raster work so the timing is honest
  ctx.getImageData(0, 0, 1, 1);
  note(`[paint] ${map}/${layer} ${c.width}x${c.height} ${(performance.now() - t0).toFixed(1)} ms`);
  return c;
}

// ------------------------------------------------------------ sprites

const spriteCache = new Map<string, HTMLCanvasElement>();
let envMs = 0;

function sprite(kind: EnvArtKind, state: number, frame: number): HTMLCanvasElement {
  const s = spec(kind);
  const st = Math.min(state, s.states - 1);
  const fr = Math.min(frame, s.frames - 1);
  const key = `${kind}:${st}:${fr}`;
  const hit = spriteCache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = s.frameW;
  c.height = s.frameH;
  const ctx = c.getContext('2d')!;
  const t0 = performance.now();
  paintEnv(ctx, { kind, state: st, frame: fr, w: s.frameW, h: s.frameH });
  envMs += performance.now() - t0;
  spriteCache.set(key, c);
  return c;
}

interface Place {
  x: number;
  y: number;
  scale: number;
  flip: boolean;
}

function drawSprite(
  ctx: CanvasRenderingContext2D,
  kind: EnvArtKind,
  state: number,
  frame: number,
  p: Place,
  rot = 0,
): void {
  const s = spec(kind);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(rot);
  ctx.scale(p.flip ? -p.scale : p.scale, p.scale);
  ctx.drawImage(sprite(kind, state, frame), -s.originX * s.frameW, -s.originY * s.frameH);
  ctx.restore();
}

function anchor(kind: EnvArtKind, name: string, p: Place): Place {
  const a = spec(kind).anchors?.[name];
  if (!a) {
    console.warn(`missing anchor ${kind}.${name}`);
    return p;
  }
  return { ...p, x: p.x + a.x * p.scale * (p.flip ? -1 : 1), y: p.y + a.y * p.scale };
}

function placeObject(
  ctx: CanvasRenderingContext2D,
  o: EnvObjectPlacement,
  map: MapId,
  pan: number,
  state: number,
): void {
  const m = MAPS[map];
  const off = -(pan * (WORLD_W - VIEW_W)) * LAYER_SCROLL[o.layer];
  const profile = o.layer === 'mid' ? m.midGroundProfile : m.groundProfile;
  const p: Place = {
    x: o.x + off,
    y: o.y ?? groundYAt(profile, o.x),
    scale: o.scale ?? 1,
    flip: o.flipX ?? false,
  };
  const v = o.variant ?? 0;
  switch (o.kind) {
    case 'windmill':
      drawSprite(ctx, 'windmill', state, 0, p);
      drawSprite(ctx, 'windmillBlades', 0, 0, anchor('windmill', 'hub', p), 0.3);
      break;
    case 'lantern':
      drawSprite(ctx, 'lantern', state, v, p);
      break;
    case 'canFence': {
      drawSprite(ctx, 'fence', state, 0, p);
      if (state === 0) {
        const l = anchor('fence', 'railLeft', p);
        const r = anchor('fence', 'railRight', p);
        for (let i = 0; i < 5; i++) {
          const t = i / 4;
          drawSprite(ctx, 'can', 0, i % 3, { ...p, x: l.x + (r.x - l.x) * t, y: l.y + (r.y - l.y) * t });
        }
      }
      break;
    }
    case 'sign':
      drawSprite(ctx, 'sign', state, 0, p);
      break;
    case 'ropeBucket': {
      drawSprite(ctx, 'rope', state, 0, p);
      const len = state === 0 ? spec('rope').frameH : 40;
      drawSprite(ctx, 'bucket', state, 0, { ...p, y: p.y + (state === 0 ? len * p.scale : 460) });
      break;
    }
    case 'bell':
      drawSprite(ctx, 'bellPost', 0, 0, p);
      drawSprite(ctx, 'bellBody', 0, 0, anchor('bellPost', 'hook', p));
      break;
    case 'scarecrow':
      drawSprite(ctx, 'scarecrow', state, 0, p);
      if (state === 0) drawSprite(ctx, 'scarecrowHat', 0, 0, anchor('scarecrow', 'hat', p));
      break;
    case 'pumpkin':
      drawSprite(ctx, 'pumpkin', state, v, p);
      break;
    case 'mushroom':
      drawSprite(ctx, 'mushroom', state, v, p);
      break;
    case 'deadTree':
      drawSprite(ctx, 'deadTree', 0, v, p);
      break;
    case 'reeds':
      drawSprite(ctx, 'reeds', state, 0, p);
      break;
    case 'cart': {
      drawSprite(ctx, 'cart', state, 0, p);
      if (state === 0) {
        drawSprite(ctx, 'cartWheel', 0, 0, anchor('cart', 'wheelL', p), 0.2);
        drawSprite(ctx, 'cartWheel', 0, 0, anchor('cart', 'wheelR', p), 1.1);
      }
      break;
    }
    case 'bottle':
      drawSprite(ctx, 'bottle', 0, v, p);
      break;
    case 'lighthouse':
      drawSprite(ctx, 'lighthouse', state, 0, p);
      break;
    case 'weathervane':
      drawSprite(ctx, 'weathervane', 0, 0, p);
      drawSprite(ctx, 'vaneArrow', 0, 0, anchor('weathervane', 'pivot', p));
      break;
    case 'buoyBell':
      drawSprite(ctx, 'buoyBell', 0, 0, p);
      break;
    case 'ropeTrap': {
      drawSprite(ctx, 'crane', 0, 0, p);
      const tip = anchor('crane', 'armTip', p);
      drawSprite(ctx, 'rope', state, 0, tip);
      if (state === 0) drawSprite(ctx, 'trap', 0, 0, { ...tip, y: tip.y + spec('rope').frameH * p.scale });
      else drawSprite(ctx, 'trap', 1, 0, { ...p, x: tip.x, y: p.y - 70 });
      break;
    }
    case 'crate':
      drawSprite(ctx, 'crate', state, 0, p);
      break;
    case 'flag':
      drawSprite(ctx, 'flagPole', 0, 0, p);
      drawSprite(ctx, 'flag', 0, 1, anchor('flagPole', 'flag', p));
      break;
    case 'crab':
      drawSprite(ctx, 'crab', state, 0, p);
      break;
    case 'wisp':
      drawSprite(ctx, 'wisp', 0, 1, p);
      break;
    case 'runestone':
      drawSprite(ctx, 'runestone', state, v, p);
      break;
    case 'chapelBell':
      drawSprite(ctx, 'chapelArch', 0, 0, p);
      drawSprite(ctx, 'bellBody', 0, 0, anchor('chapelArch', 'hook', p));
      break;
    case 'pond':
    case 'fireflies':
      if (params.get('zones') === '1' && o.zone) {
        ctx.strokeStyle = 'rgba(255,0,255,0.8)';
        ctx.lineWidth = 2;
        ctx.strokeRect(p.x - o.zone.w / 2, p.y - o.zone.h / 2, o.zone.w, o.zone.h);
      }
      break;
  }
}

// ------------------------------------------------------------ views

function composite(): void {
  const map = (params.get('map') ?? 'nebelmoor') as MapId;
  const m = MAPS[map];
  const pan = Math.max(0, Math.min(1, Number(params.get('pan') ?? '0.5')));
  const state = Number(params.get('state') ?? '0');
  const only = params.get('layers')?.split(',') ?? null;
  canvas.width = VIEW_W;
  canvas.height = VIEW_H;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ff00ff';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const off = (l: LayerId): number => -(pan * (WORLD_W - VIEW_W)) * LAYER_SCROLL[l];
  const t0 = performance.now();
  for (const layer of LAYER_IDS) {
    if (layer === 'front' || (only && !only.includes(layer))) continue;
    const baked = bakeLayer(map, layer);
    ctx.drawImage(baked, off(layer), 0);
    const showObjects = params.get('objects') !== '0';
    if (showObjects && (layer === 'mid' || layer === 'near')) {
      for (const o of m.objects) if (o.layer === layer) placeObject(ctx, o, map, pan, state);
    }
    if (params.get('decor') !== '0') drawDecor(ctx, map, layer, off(layer));
  }
  if (!only || only.includes('front')) {
    ctx.drawImage(bakeLayer(map, 'front'), off('front'), 0);
    if (params.get('decor') !== '0') drawDecor(ctx, map, 'front', off('front'));
  }
  if (params.get('zones') === '1') {
    ctx.strokeStyle = 'rgba(0,255,255,0.9)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    m.groundProfile.forEach(([x, y], i) =>
      i ? ctx.lineTo(x + off('near'), y) : ctx.moveTo(x + off('near'), y),
    );
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,0,0.9)';
    ctx.beginPath();
    m.midGroundProfile.forEach(([x, y], i) =>
      i ? ctx.lineTo(x + off('mid'), y) : ctx.moveTo(x + off('mid'), y),
    );
    ctx.stroke();
  }
  note(`[env] sprites baked: ${spriteCache.size} in ${envMs.toFixed(1)} ms`);
  note(`[total] ${(performance.now() - t0).toFixed(1)} ms`);
}

function drawDecor(ctx: CanvasRenderingContext2D, map: MapId, layer: LayerId, off: number): void {
  for (const d of MAPS[map].decor) {
    if (d.layer !== layer) continue;
    ctx.globalAlpha = d.alpha ?? 1;
    drawSprite(ctx, d.kind, 0, d.frame ?? 0, {
      x: d.x + off,
      y: d.y,
      scale: d.scale ?? 1,
      flip: d.flipX ?? false,
    });
    ctx.globalAlpha = 1;
  }
}

function sheet(): void {
  const pad = 14;
  const maxW = 1920;
  const bg = Number(params.get('bg') ?? '0');
  interface Block {
    kind: EnvArtKind;
    x: number;
    y: number;
    w: number;
    h: number;
  }
  const blocks: Block[] = [];
  let x = pad;
  let y = pad;
  let rowH = 0;
  for (const kind of ENV_ART_KINDS) {
    const s = spec(kind);
    let cols = s.frames;
    let rows = s.states;
    if (s.frameW * cols > maxW - pad * 2) {
      cols = 1;
      rows = s.states * s.frames;
    }
    const w = cols * (s.frameW + 6);
    const h = rows * (s.frameH + 6) + 18;
    if (x + w > maxW - pad) {
      x = pad;
      y += rowH + pad;
      rowH = 0;
    }
    blocks.push({ kind, x, y, w, h });
    x += w + pad;
    rowH = Math.max(rowH, h);
  }
  canvas.width = maxW;
  canvas.height = y + rowH + pad;
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#26262e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const t0 = performance.now();
  for (const b of blocks) {
    const s = spec(b.kind);
    ctx.fillStyle = '#ddd';
    ctx.font = '13px system-ui';
    ctx.fillText(`${b.kind} ${s.frameW}x${s.frameH} s${s.states} f${s.frames}`, b.x, b.y + 12);
    const cols = s.frameW * s.frames > maxW - pad * 2 ? 1 : s.frames;
    let i = 0;
    for (let st = 0; st < s.states; st++) {
      for (let fr = 0; fr < s.frames; fr++, i++) {
        const cx = b.x + (i % cols) * (s.frameW + 6);
        const cy = b.y + 18 + Math.floor(i / cols) * (s.frameH + 6);
        const colors =
          bg === 1 ? ['#6f8d6a', '#66835f'] : bg === 2 ? ['#18203a', '#141a31'] : ['#8a8a8a', '#6e6e6e'];
        for (let yy = 0; yy < s.frameH; yy += 12) {
          for (let xx = 0; xx < s.frameW; xx += 12) {
            ctx.fillStyle = colors[((xx + yy) / 12) % 2]!;
            ctx.fillRect(cx + xx, cy + yy, Math.min(12, s.frameW - xx), Math.min(12, s.frameH - yy));
          }
        }
        ctx.drawImage(sprite(b.kind, st, fr), cx, cy);
        const ox = cx + s.originX * s.frameW;
        const oy = cy + s.originY * s.frameH;
        ctx.strokeStyle = 'rgba(255,0,80,0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(ox - 10, oy);
        ctx.lineTo(ox + 10, oy);
        ctx.moveTo(ox, oy - 10);
        ctx.lineTo(ox, oy + 10);
        ctx.stroke();
        for (const a of Object.values(s.anchors ?? {})) {
          ctx.fillStyle = 'rgba(0,255,200,0.95)';
          ctx.beginPath();
          ctx.arc(ox + a.x, oy + a.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  }
  note(
    `[sheet] ${spriteCache.size} cells painted in ${(performance.now() - t0).toFixed(1)} ms (env ${envMs.toFixed(1)} ms)`,
  );
}

try {
  if (params.get('sheet') === '1') sheet();
  else composite();
} catch (err) {
  console.error(err);
  note(`ERROR ${String(err)}`);
}
(window as unknown as { __artlabDone: boolean }).__artlabDone = true;
