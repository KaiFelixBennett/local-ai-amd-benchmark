/**
 * Interaktive Umgebung: Umgebungsobjekte, Reaktionen, Kettenreaktionen und
 * versteckte Objekte. Die Logik ist datengetrieben über maps.ts.
 */
import Phaser from 'phaser';
import { tLoose } from '../core/localization';
import { GAME_HEIGHT, GAME_WIDTH, type EnvironmentKind } from '../core/types';
import type { RoundSim } from '../core/round';
import type { AudioManager, SfxName } from '../audio/audio-manager';
import type { ChainDef, EnvPlacement, MapDef } from './maps';
import { buildEnvArt, type EnvArt } from './env-art';
import type { Fx } from './fx';
import type { Backdrop } from './background';

export type EnvObject = {
  id: string;
  kind: EnvironmentKind;
  x: number;
  y: number;
  radius: number;
  points: number;
  hidden: boolean;
  consumed: boolean;
  hits: number;
  sprite: Phaser.GameObjects.Image | null;
  extras: Phaser.GameObjects.GameObject[];
  data: Record<string, number>;
};

type ChainState = {
  def: ChainDef;
  progress: number;
  lastAtMs: number;
};

const SOUND: Record<EnvironmentKind, SfxName> = {
  windmill: 'envWood',
  lantern: 'envClink',
  cans: 'envClink',
  sign: 'envWood',
  bell: 'envBell',
  scarecrow: 'envScare',
  pumpkin: 'envPumpkin',
  mushroom: 'envSpore',
  water: 'envSplash',
  bucketRope: 'envClink',
  treeHole: 'envWood',
  reeds: 'whoosh',
  cart: 'envWood',
  weathervane: 'gust',
  bottle: 'envGlass',
  firefly: 'envFirefly',
  ghostlight: 'envGhost',
  lighthouse: 'envChain',
  foghorn: 'whoosh',
  buoy: 'envSplash',
  crates: 'envWood',
  stoneCircle: 'envChain',
  glowShroom: 'envSpore',
  nestBox: 'envWood',
  well: 'envSplash',
  fenceGate: 'envWood',
};

function artKey(p: EnvPlacement): string {
  if (p.id === 'hut') return 'hut';
  if (p.id.startsWith('rock')) return 'rock';
  if (p.id === 'fence') return 'fence';
  if (p.id === 'gate') return 'gate';
  if (p.id === 'water') return '';
  switch (p.kind) {
    case 'windmill':
      return 'windmill_tower';
    case 'lantern':
      return 'lantern';
    case 'cans':
      return 'can';
    case 'sign':
      return 'sign';
    case 'bell':
      return 'bell';
    case 'scarecrow':
      return 'scarecrow';
    case 'pumpkin':
      return 'pumpkin';
    case 'mushroom':
      return 'mushroom';
    case 'bucketRope':
      return p.id === 'rope' ? '' : 'bucket';
    case 'treeHole':
      return 'tree';
    case 'reeds':
      return 'reeds';
    case 'cart':
      return 'cart';
    case 'weathervane':
      return 'weathervane';
    case 'bottle':
      return 'bottle';
    case 'firefly':
      return 'firefly';
    case 'ghostlight':
      return 'ghostlight';
    case 'lighthouse':
      return 'lighthouse';
    case 'foghorn':
      return 'foghorn';
    case 'buoy':
      return 'buoy';
    case 'crates':
      return 'crates';
    case 'stoneCircle':
      return 'stone';
    case 'glowShroom':
      return 'glowShroom';
    case 'nestBox':
      return 'nestBox';
    case 'well':
      return 'well';
    case 'fenceGate':
      return 'gate';
    default:
      return '';
  }
}

function chainLabel(o: EnvObject): string {
  const id = o.id;
  const k = o.kind;
  if (id.startsWith('rope')) return tLoose('chain.rope');
  if (id.startsWith('bucket')) return tLoose('chain.bucket');
  if (k === 'bell') return tLoose('chain.bell');
  if (k === 'cart') return tLoose('chain.cart');
  if (k === 'cans' || k === 'fenceGate' || id === 'fence') return tLoose('chain.cans');
  if (k === 'sign') return tLoose('chain.sign');
  if (k === 'bottle') return tLoose('chain.bottle');
  if (k === 'ghostlight') return tLoose('chain.ghost');
  if (k === 'lantern') return tLoose('chain.lanterns');
  if (k === 'lighthouse') return tLoose('chain.lighthouse');
  if (k === 'foghorn') return tLoose('chain.foghorn');
  if (k === 'buoy') return tLoose('chain.buoy');
  if (k === 'crates') return tLoose('chain.crates');
  if (k === 'nestBox') return tLoose('chain.nest');
  if (k === 'stoneCircle') return tLoose('chain.stone');
  if (k === 'weathervane') return tLoose('chain.weathervane');
  if (k === 'scarecrow') return tLoose('chain.scarecrow');
  if (k === 'mushroom' || k === 'glowShroom') return tLoose('chain.mushroom');
  if (k === 'well') return tLoose('chain.well');
  if (k === 'pumpkin') return tLoose('chain.pumpkin');
  if (k === 'reeds') return tLoose('chain.reeds');
  return tLoose(`env.${k}`);
}

export class Environment {
  readonly objects = new Map<string, EnvObject>();
  private scene: Phaser.Scene;
  private map: MapDef;
  private sim: RoundSim;
  private fx: Fx;
  private audio: AudioManager;
  private backdrop: Backdrop;
  private chains: ChainState[];
  private now = 0;
  private firefliesHit = 0;
  private stonesLit = 0;
  private animated: { obj: EnvObject; update: (dtMs: number) => void }[] = [];
  private extraObjects: EnvObject[] = [];

  constructor(
    scene: Phaser.Scene,
    map: MapDef,
    sim: RoundSim,
    fx: Fx,
    audio: AudioManager,
    backdrop: Backdrop,
  ) {
    this.scene = scene;
    this.map = map;
    this.sim = sim;
    this.fx = fx;
    this.audio = audio;
    this.backdrop = backdrop;
    this.chains = map.chains.map((def) => ({ def, progress: 0, lastAtMs: -1e9 }));
    this.registerArt();
    for (const p of map.env) this.createObject(p);
  }

  private registerArt(): void {
    const tex = this.scene.textures;
    if (tex.exists('env_can')) return;
    for (const art of buildEnvArt()) {
      if (!tex.exists(art.key)) tex.addCanvas(art.key, art.canvas);
    }
  }

  private depthFor(y: number): number {
    return 10 + Math.round((y / GAME_HEIGHT) * 80);
  }

  private createObject(p: EnvPlacement): EnvObject {
    const obj: EnvObject = {
      id: p.id,
      kind: p.kind,
      x: p.x,
      y: p.y,
      radius: p.radius ?? 40,
      points: p.points ?? 20,
      hidden: !!p.hidden,
      consumed: false,
      hits: 0,
      sprite: null,
      extras: [],
      data: {},
    };
    this.objects.set(p.id, obj);
    const key = artKey(p);
    const depth = this.depthFor(p.y);
    switch (p.kind) {
      case 'water':
        break;
      case 'windmill': {
        const tower = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDepth(depth);
        const blades = this.scene.add.image(p.x, p.y - 420, 'windmill_blades').setDepth(depth + 1);
        obj.sprite = tower;
        obj.extras.push(blades);
        obj.data.angle = 0;
        obj.data.speed = 0.35;
        this.animated.push({
          obj,
          update: (dt) => {
            obj.data.angle = (obj.data.angle ?? 0) + (obj.data.speed ?? 0.35) * (dt / 1000);
            blades.setRotation(obj.data.angle);
            obj.data.speed = Phaser.Math.Linear(
              obj.data.speed ?? 0.35,
              0.35,
              Math.min(1, dt / 6000),
            );
          },
        });
        break;
      }
      case 'treeHole': {
        const scale = 0.9;
        const tree = this.scene.add
          .image(p.x + (260 - 250) * scale, p.y + (760 - 470) * scale, 'tree')
          .setOrigin(0.5, 1)
          .setScale(scale)
          .setDepth(depth);
        const canopy = this.scene.add
          .image(tree.x - 40, tree.y - 760 * scale + 120, 'canopy')
          .setOrigin(0.5, 0.5)
          .setScale(scale)
          .setDepth(depth + 1)
          .setAlpha(0.96);
        obj.sprite = tree;
        obj.extras.push(canopy);
        obj.data.scale = scale;
        break;
      }
      case 'bucketRope': {
        if (p.id === 'rope') {
          const g = this.scene.add.graphics().setDepth(depth);
          g.lineStyle(14, 0x4a2c10);
          g.lineBetween(p.x - 140, p.y - 60, p.x + 140, p.y - 60);
          g.lineStyle(4, 0xd9c3a0);
          g.lineBetween(p.x, p.y - 60, p.x, p.y + 60);
          obj.extras.push(g);
        } else {
          const s = this.scene.add
            .image(p.x, p.y, key)
            .setOrigin(0.5, 0)
            .setDepth(depth + 2);
          obj.sprite = s;
        }
        break;
      }
      case 'lighthouse': {
        const s = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDepth(depth);
        const beam = this.scene.add
          .image(p.x, p.y - 665, 'beam')
          .setOrigin(0, 0.5)
          .setDepth(depth + 1)
          .setVisible(false);
        const glow = this.scene.add
          .image(p.x, p.y - 665, 'glow_warm')
          .setScale(1.6)
          .setDepth(depth + 1)
          .setAlpha(0.5);
        obj.sprite = s;
        obj.extras.push(beam, glow);
        break;
      }
      case 'lantern': {
        const s = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDepth(depth);
        const glow = this.scene.add
          .image(p.x + 27, p.y - 225, 'glow_warm')
          .setScale(p.hidden ? 0 : 0.9)
          .setDepth(depth + 1)
          .setAlpha(0.75);
        obj.sprite = s;
        obj.extras.push(glow);
        break;
      }
      case 'firefly':
      case 'ghostlight': {
        const s = this.scene.add.image(p.x, p.y, key).setDepth(depth);
        obj.sprite = s;
        obj.data.phase = Math.random() * Math.PI * 2;
        obj.data.baseX = p.x;
        obj.data.baseY = p.y;
        const isGhost = p.kind === 'ghostlight';
        this.animated.push({
          obj,
          update: () => {
            if (obj.consumed) return;
            const ph = (obj.data.phase ?? 0) + this.now / 1000;
            s.x =
              (obj.data.baseX ?? 0) + Math.sin(ph * (isGhost ? 0.6 : 1.3)) * (isGhost ? 50 : 36);
            s.y =
              (obj.data.baseY ?? 0) + Math.cos(ph * (isGhost ? 0.9 : 0.8)) * (isGhost ? 24 : 20);
            s.setAlpha(0.55 + 0.45 * Math.sin(ph * (isGhost ? 2 : 3)));
            obj.x = s.x;
            obj.y = s.y;
          },
        });
        break;
      }
      case 'bell': {
        const s = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, 0).setDepth(depth);
        const g = this.scene.add.graphics().setDepth(depth);
        g.lineStyle(10, 0x4a2c10);
        g.lineBetween(p.x - 70, p.y - 4, p.x + 70, p.y - 4);
        obj.sprite = s;
        obj.extras.push(g);
        break;
      }
      case 'cart': {
        const s = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDepth(depth);
        const wheel = this.scene.add.image(p.x - 60, p.y - 40, 'wheel').setDepth(depth + 1);
        obj.sprite = s;
        obj.extras.push(wheel);
        break;
      }
      case 'reeds': {
        const s = this.scene.add
          .image(p.x, p.y, key)
          .setOrigin(0.5, 1)
          .setDepth(depth)
          .setScale(0.9 + (p.x % 3) * 0.1);
        obj.sprite = s;
        this.animated.push({
          obj,
          update: () => {
            const sway = Math.sin((this.now / 1000) * 1.1 + p.x) * 0.02;
            s.setRotation(sway);
          },
        });
        break;
      }
      case 'weathervane': {
        const s = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, 1).setDepth(depth);
        obj.sprite = s;
        break;
      }
      default: {
        if (key) {
          const origin = key === 'bucket' ? 0 : 1;
          obj.sprite = this.scene.add.image(p.x, p.y, key).setOrigin(0.5, origin).setDepth(depth);
        }
        break;
      }
    }
    if (obj.hidden) this.setVisibility(obj, false);
    return obj;
  }

  private setVisibility(obj: EnvObject, visible: boolean): void {
    obj.hidden = !visible;
    obj.sprite?.setVisible(visible);
    for (const e of obj.extras)
      (e as Phaser.GameObjects.GameObject & { setVisible?: (v: boolean) => unknown }).setVisible?.(
        visible,
      );
  }

  /** Lässt versteckte Objekte in der Nähe erscheinen. */
  private revealNear(
    x: number,
    y: number,
    predicate: (o: EnvObject) => boolean,
    range = 160,
  ): void {
    for (const o of this.objects.values()) {
      if (!o.hidden || o.consumed) continue;
      if (!predicate(o)) continue;
      if (Math.hypot(o.x - x, o.y - y) > range) continue;
      this.setVisibility(o, true);
      o.sprite?.setAlpha(0);
      this.scene.tweens.add({ targets: o.sprite, alpha: 1, duration: 400, yoyo: true, repeat: 3 });
      this.fx.popup(o.x, o.y - 40, '?', '#9df5ff', 44, true);
    }
  }

  /** Spawnt ein temporäres Zusatzobjekt (z. B. Eule aus der Baumhöhle). */
  private spawnExtra(
    id: string,
    kind: EnvironmentKind,
    x: number,
    y: number,
    radius: number,
    points: number,
    art: string,
    lifeMs: number,
  ): EnvObject {
    const obj: EnvObject = {
      id,
      kind,
      x,
      y,
      radius,
      points,
      hidden: false,
      consumed: false,
      hits: 0,
      sprite: this.scene.add
        .image(x, y + 60, art)
        .setOrigin(0.5, 1)
        .setDepth(this.depthFor(y) + 3)
        .setAlpha(0),
      extras: [],
      data: { until: this.now + lifeMs },
    };
    this.scene.tweens.add({
      targets: obj.sprite,
      y,
      alpha: 1,
      duration: 300,
      ease: 'Back.easeOut',
    });
    this.extraObjects.push(obj);
    return obj;
  }

  /** Vorderstes treffbares Objekt unter dem Punkt (Wasser zuletzt). */
  hitAt(x: number, y: number): EnvObject | null {
    let best = null as EnvObject | null;
    const consider = (o: EnvObject): void => {
      if (o.hidden || o.consumed || o.radius <= 0) return;
      if (o.data.until && o.data.until < this.now) return;
      const dx = x - o.x;
      const dy = y - o.y;
      // Ellipsen-Trefffläche (etwas höher als breit)
      if ((dx * dx) / (o.radius * o.radius) + (dy * dy) / (o.radius * 1.15 * (o.radius * 1.15)) > 1)
        return;
      if (!best || o.y > best.y) best = o;
    };
    for (const o of this.objects.values()) if (o.kind !== 'water') consider(o);
    for (const o of this.extraObjects) consider(o);
    if (best) return best;
    const water = this.map.env.find((e) => e.kind === 'water');
    if (water && y >= this.map.waterTop && y <= GAME_HEIGHT) {
      return this.objects.get(water.id) ?? null;
    }
    return null;
  }

  /** Direkter Treffer durch Spieler. */
  hit(obj: EnvObject, direct = true): void {
    if (obj.consumed || obj.hidden) return;
    obj.hits++;
    const first = obj.hits === 1;
    const label = tLoose(`env.${obj.kind}`);
    this.audio.play(SOUND[obj.kind], { pitch: 0.95 + Math.random() * 0.1 });

    // Punkte (Wasser & mehrfach treffbar: nur beim ersten Mal volle Punkte)
    if (obj.kind === 'water') {
      this.sim.registerEnvHit(5, obj.x, obj.y, 'water');
    } else if (
      obj.kind === 'windmill' ||
      obj.kind === 'bell' ||
      obj.kind === 'buoy' ||
      obj.kind === 'reeds' ||
      obj.kind === 'scarecrow' ||
      obj.kind === 'weathervane' ||
      obj.kind === 'lantern'
    ) {
      const pts = first ? obj.points : Math.round(obj.points * 0.25);
      this.sim.registerEnvHit(pts, obj.x, obj.y - 30, obj.kind);
      this.fx.popup(obj.x, obj.y - 70, `+${pts}`, '#9df5ff', 32);
    } else {
      this.sim.registerEnvHit(obj.points, obj.x, obj.y - 30, obj.kind);
      this.fx.popup(obj.x, obj.y - 70, `+${obj.points}`, '#9df5ff', 34);
      this.fx.popup(obj.x, obj.y - 110, label, '#e8f6ff', 22);
    }
    this.fx.hitmarker(obj.x, obj.y, 'env');
    this.notify(obj);
    this.react(obj, direct);
  }

  /** Programmatische Aktivierung (z. B. durch Kettenreaktion). */
  activate(id: string): void {
    const o = this.objects.get(id) ?? this.extraObjects.find((e) => e.id === id);
    if (!o || o.consumed || o.hidden) return;
    this.hit(o, false);
  }

  private react(obj: EnvObject, direct: boolean): void {
    const s = obj.sprite;
    const tw = this.scene.tweens;
    const T = (ms: number, fn: () => void): void => {
      this.scene.time.delayedCall(ms, fn);
    };
    switch (obj.kind) {
      case 'water':
        this.fx.splash(obj.x, obj.y, false);
        break;
      case 'windmill':
        obj.data.speed = 4;
        tw.add({ targets: s, scaleX: 1.04, duration: 90, yoyo: true });
        this.fx.woodChips(obj.x, obj.y - 200);
        break;
      case 'weathervane':
        tw.add({ targets: s, angle: (s?.angle ?? 0) + 180, duration: 900, ease: 'Back.easeOut' });
        this.sim.gust(obj.x, obj.y, 220);
        this.backdrop.setWind(this.map.windBase + 180);
        T(3000, () => {
          this.backdrop.setWind(this.map.windBase);
        });
        this.fx.leavesBlow(obj.x, obj.y - 100, 12);
        break;
      case 'lantern': {
        const glow = obj.extras[0] as Phaser.GameObjects.Image | undefined;
        if (glow)
          tw.add({ targets: glow, scale: 1.6, alpha: 1, duration: 200, yoyo: true, repeat: 1 });
        this.fx.hitSparks(obj.x + 27, obj.y - 225, false);
        break;
      }
      case 'cans':
        obj.consumed = true;
        tw.add({
          targets: s,
          y: obj.y + 220,
          angle: (Math.random() < 0.5 ? -1 : 1) * 160,
          alpha: 0,
          duration: 700,
          ease: 'Quad.easeIn',
          onComplete: () => s?.setVisible(false),
        });
        this.fx.hitSparks(obj.x, obj.y - 30, false);
        break;
      case 'sign':
        obj.consumed = true;
        tw.add({ targets: s, angle: 78, duration: 700, ease: 'Bounce.easeOut' });
        this.fx.smokePuff(obj.x + 50, obj.y, 4);
        this.revealNear(obj.x, obj.y, (o) => o.kind === 'bottle');
        break;
      case 'bell':
        tw.add({
          targets: s,
          angle: { from: -14, to: 14 },
          duration: 90,
          yoyo: true,
          repeat: 7,
          onComplete: () => s?.setAngle(0),
        });
        this.fx.hitSparks(obj.x, obj.y + 50, true);
        this.sim.stunAt(obj.x, obj.y + 50, 380, 1400);
        this.fx.popup(obj.x, obj.y + 120, tLoose('chain.bell'), '#ffd93b', 30);
        break;
      case 'scarecrow':
        obj.consumed = true;
        tw.add({ targets: s, angle: 85, x: obj.x + 60, duration: 800, ease: 'Bounce.easeOut' });
        this.sim.scareAll(obj.x, obj.y - 100);
        this.fx.leavesBlow(obj.x, obj.y - 120, 10);
        break;
      case 'pumpkin':
        obj.consumed = true;
        tw.add({
          targets: s,
          scaleX: 1.3,
          scaleY: 0.4,
          alpha: 0,
          duration: 160,
          onComplete: () => s?.setVisible(false),
        });
        this.fx.confettiBurst(obj.x, obj.y - 40);
        this.fx.splash(obj.x, obj.y - 30, false);
        this.sim.stunAt(obj.x, obj.y, 220, 700);
        break;
      case 'mushroom':
      case 'glowShroom':
        tw.add({ targets: s, scaleX: 1.25, scaleY: 0.75, duration: 120, yoyo: true, repeat: 1 });
        this.fx.spores(obj.x, obj.y - 40);
        this.sim.stunAt(obj.x, obj.y, 340, 2000);
        break;
      case 'bucketRope':
        if (obj.id === 'rope') {
          obj.consumed = true;
          const g = obj.extras[0];
          if (g)
            tw.add({
              targets: g,
              alpha: 0,
              duration: 200,
              onComplete: () => {
                g.destroy();
              },
            });
          const bucket = [...this.objects.values()].find(
            (o) => o.kind === 'bucketRope' && o.id !== 'rope',
          );
          if (bucket && !bucket.consumed) this.dropBucket(bucket, direct);
        } else {
          obj.consumed = true;
          if (direct && obj.hits === 1 && !this.objects.get('rope')?.consumed) {
            // Eimer direkt aus der Luft geschossen: Trickshot-Bonus
            this.sim.addScore(Math.round(obj.points * 1.5), obj.x, obj.y, 'trickshot');
            this.fx.popup(obj.x, obj.y - 90, 'Trickshot!', '#ff6b9d', 34, true);
          }
          this.dropBucket(obj, direct);
        }
        break;
      case 'treeHole': {
        obj.consumed = true;
        const sx = obj.x;
        const sy = obj.y;
        this.audio.playVoice('cry', 1);
        const owl = this.spawnExtra(`owl_${obj.id}`, 'treeHole', sx, sy + 20, 46, 200, 'owl', 4500);
        owl.data.until = this.now + 4500;
        this.fx.popup(sx, sy - 90, '!', '#ffd93b', 56, true);
        T(4500, () => {
          if (!owl.consumed) {
            tw.add({
              targets: owl.sprite,
              y: sy + 80,
              alpha: 0,
              duration: 250,
              onComplete: () => owl.sprite?.destroy(),
            });
            owl.consumed = true;
          }
        });
        break;
      }
      case 'reeds':
        tw.add({
          targets: s,
          angle: { from: -6, to: 6 },
          duration: 110,
          yoyo: true,
          repeat: 3,
          onComplete: () => s?.setAngle(0),
        });
        this.sim.spawnBurst('flockling', 2, { x: obj.x, y: obj.y - 160 }, 'reeds');
        this.audio.playVoice('chirp');
        break;
      case 'cart': {
        obj.consumed = true;
        const wheel = obj.extras[0] as Phaser.GameObjects.Image | undefined;
        tw.add({ targets: s, angle: -3, duration: 100, yoyo: true, repeat: 2 });
        const target = [...this.objects.values()].find((o) => o.id === 'fence' || o.id === 'gate');
        if (wheel && target) {
          const dir = target.x > obj.x ? 1 : -1;
          tw.add({
            targets: wheel,
            x: target.x - dir * 60,
            y: target.y - 40,
            angle: dir * 900,
            duration: 1100,
            ease: 'Quad.easeIn',
            onComplete: () => {
              wheel.destroy();
              this.activate(target.id);
            },
          });
        }
        break;
      }
      case 'bottle':
        obj.consumed = true;
        if (obj.hits === 1 && obj.points >= 100) {
          this.sim.registerHidden(obj.x, obj.y);
          this.fx.popup(obj.x, obj.y - 150, tLoose('announce.hidden'), '#9df5ff', 30, true);
        }
        tw.add({ targets: s, alpha: 0, duration: 120, onComplete: () => s?.setVisible(false) });
        this.fx.glassShards(obj.x, obj.y - 40);
        if (
          obj.id.startsWith('bottle_sign') ||
          obj.id.startsWith('bottle_crates') ||
          obj.id.startsWith('bottle_well')
        ) {
          const ghost = [...this.objects.values()].find((o) => o.kind === 'ghostlight' && o.hidden);
          if (ghost) {
            T(300, () => {
              this.revealNear(obj.x, obj.y, (o) => o.kind === 'ghostlight', 900);
            });
          }
        }
        break;
      case 'firefly':
        obj.consumed = true;
        tw.add({
          targets: s,
          scale: 2.2,
          alpha: 0,
          duration: 260,
          onComplete: () => s?.setVisible(false),
        });
        this.fx.hitSparks(obj.x, obj.y, true);
        this.firefliesHit++;
        if (this.firefliesHit === 3) {
          this.sim.addScore(100, obj.x, obj.y, 'fireflies');
          this.fx.popup(obj.x, obj.y - 100, tLoose('chain.fireflies'), '#d6ff7a', 30, true);
        }
        break;
      case 'ghostlight':
        obj.consumed = true;
        tw.add({
          targets: s,
          scale: 1.8,
          alpha: 0,
          duration: 500,
          ease: 'Sine.easeOut',
          onComplete: () => s?.setVisible(false),
        });
        this.fx.ghostWisps(obj.x, obj.y);
        if (obj.hits === 1) this.sim.registerHidden(obj.x, obj.y);
        this.fx.screenFlash(0x9df5ff, 0.12);
        break;
      case 'lighthouse': {
        const beam = obj.extras[0] as Phaser.GameObjects.Image;
        const glow = obj.extras[1] as Phaser.GameObjects.Image;
        beam.setVisible(true).setAlpha(0.85).setAngle(-20);
        glow.setScale(3).setAlpha(1);
        tw.add({
          targets: beam,
          angle: 160,
          duration: 2200,
          ease: 'Sine.easeInOut',
          onComplete: () => beam.setVisible(false),
        });
        tw.add({ targets: glow, scale: 1.6, alpha: 0.5, duration: 2200 });
        this.fx.screenFlash(0xfff1c4, 0.25);
        T(900, () => {
          this.activate('foghorn');
        });
        break;
      }
      case 'foghorn':
        tw.add({ targets: s, scaleX: 1.15, duration: 120, yoyo: true, repeat: 3 });
        this.fx.smokePuff(obj.x + 60, obj.y - 60, 6);
        this.sim.scareAll(obj.x, obj.y);
        T(700, () => {
          this.activate('buoy');
        });
        break;
      case 'buoy':
        tw.add({
          targets: s,
          angle: { from: -22, to: 22 },
          duration: 300,
          yoyo: true,
          repeat: 3,
          onComplete: () => s?.setAngle(0),
        });
        this.fx.splash(obj.x, obj.y + 10, true);
        break;
      case 'crates':
        tw.add({ targets: s, x: obj.x + 8, duration: 60, yoyo: true, repeat: 3 });
        this.revealNear(obj.x, obj.y, (o) => o.kind === 'bottle');
        break;
      case 'stoneCircle':
        if (!obj.data.lit) {
          obj.data.lit = 1;
          s?.setTint(0x9df5ff);
          const glow = this.scene.add
            .image(obj.x, obj.y - 100, 'glow_cyan')
            .setScale(1.4)
            .setDepth((s?.depth ?? 10) + 1)
            .setAlpha(0);
          obj.extras.push(glow);
          tw.add({ targets: glow, alpha: 0.85, duration: 500 });
          this.stonesLit++;
          if (this.stonesLit >= 3) {
            this.backdrop.setMoonBoost(true);
            this.sim.triggerEvent('fireflyNight');
            this.fx.screenFlash(0xc8fbff, 0.3);
            T(25000, () => {
              this.backdrop.setMoonBoost(false);
            });
          }
        }
        break;
      case 'nestBox':
        obj.consumed = true;
        tw.add({ targets: s, scaleX: 1.2, scaleY: 0.8, duration: 120, yoyo: true, repeat: 1 });
        this.sim.spawnBurst('flockling', 3, { x: obj.x, y: obj.y - 90 }, 'nest');
        this.audio.playVoice('peep');
        this.audio.playVoice('peep', 1.2);
        break;
      case 'well':
        this.fx.splash(obj.x, obj.y - 60, true);
        tw.add({ targets: s, scaleX: 1.04, duration: 100, yoyo: true });
        this.revealNear(obj.x, obj.y, (o) => o.kind === 'bottle');
        break;
      case 'fenceGate': {
        for (const o of this.objects.values()) {
          if (o.kind !== 'cans' || o.consumed) continue;
          if (Math.abs(o.x - obj.x) > 260) continue;
          T(80 + Math.abs(o.x - obj.x), () => {
            this.activate(o.id);
          });
        }
        tw.add({ targets: s, angle: 2, duration: 80, yoyo: true, repeat: 3 });
        break;
      }
    }
  }

  private dropBucket(bucket: EnvObject, direct: boolean): void {
    const s = bucket.sprite;
    if (!s) return;
    const bell = [...this.objects.values()].find(
      (o) => o.kind === 'bell' && !o.consumed && Math.abs(o.x - bucket.x) < 120,
    );
    const targetY = bell ? bell.y - 30 : bucket.y + 300;
    this.scene.tweens.add({
      targets: s,
      y: targetY,
      angle: 20,
      duration: 520,
      ease: 'Quad.easeIn',
      onComplete: () => {
        this.fx.hitSparks(s.x, s.y + 40, false);
        if (bell) {
          this.audio.play('envBell');
          this.activate(bell.id);
        } else {
          this.fx.smokePuff(s.x, s.y + 40, 3);
        }
        this.scene.tweens.add({
          targets: s,
          y: s.y + 80,
          alpha: 0,
          duration: 500,
          delay: 300,
          onComplete: () => s.setVisible(false),
        });
      },
    });
    if (!direct) this.fx.popup(bucket.x, bucket.y - 50, tLoose('chain.bucket'), '#ffd93b', 30);
  }

  /** Meldet eine Objektaktivierung an die Kettenreaktionen. */
  private notify(obj: EnvObject): void {
    for (const c of this.chains) {
      if (c.progress > 0 && this.now - c.lastAtMs > c.def.windowSec * 1000) c.progress = 0;
      const stepId = c.def.steps[c.progress];
      if (!stepId) continue;
      const expected = this.objects.get(stepId);
      const sameStone = expected?.kind === 'stoneCircle' && obj.kind === 'stoneCircle';
      if (stepId !== obj.id && !sameStone) continue;
      c.progress++;
      c.lastAtMs = this.now;
      const complete = c.progress >= c.def.steps.length;
      const label = chainLabel(obj);
      this.sim.registerChain(
        c.def.id,
        c.progress,
        label,
        complete,
        complete ? c.def.bonus : 0,
        obj.x,
        obj.y - 40,
      );
      this.fx.popup(obj.x, obj.y - 140, label, '#5df2c8', 26);
      if (complete) {
        this.fx.confettiBurst(obj.x, obj.y - 80);
        this.fx.popup(obj.x, obj.y - 160, tLoose(c.def.nameKey), '#ffd93b', 40, true);
        c.progress = 0;
      }
      break;
    }
  }

  /** Schilf raschelt lassen (Schilf-Event). */
  rustleReeds(): void {
    for (const o of this.objects.values()) {
      if (o.kind !== 'reeds' || !o.sprite) continue;
      this.scene.tweens.add({
        targets: o.sprite,
        angle: { from: -7, to: 7 },
        duration: 120,
        yoyo: true,
        repeat: 6,
        onComplete: () => o.sprite?.setAngle(0),
      });
    }
  }

  /** Aktuelle Kettenfortschritte für die HUD-Anzeige. */
  activeChain(): { nameKey: string; progress: number; total: number } | null {
    for (const c of this.chains) {
      if (c.progress > 0 && this.now - c.lastAtMs <= c.def.windowSec * 1000) {
        return { nameKey: c.def.nameKey, progress: c.progress, total: c.def.steps.length };
      }
    }
    return null;
  }

  update(dtMs: number): void {
    this.now += dtMs;
    for (const a of this.animated) a.update(dtMs);
    for (let i = this.extraObjects.length - 1; i >= 0; i--) {
      const o = this.extraObjects[i];
      if (!o) continue;
      if (o.consumed && !o.sprite?.visible) this.extraObjects.splice(i, 1);
    }
  }

  destroy(): void {
    for (const o of this.objects.values()) {
      o.sprite?.destroy();
      for (const e of o.extras) e.destroy();
    }
    for (const o of this.extraObjects) {
      o.sprite?.destroy();
      for (const e of o.extras) e.destroy();
    }
    this.objects.clear();
    this.extraObjects = [];
    this.animated = [];
  }
}

export const GAME_SIZE = { width: GAME_WIDTH, height: GAME_HEIGHT };
export type { EnvArt };
