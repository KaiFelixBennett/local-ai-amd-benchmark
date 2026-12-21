/**
 * Builds the interactive objects of a map, routes shots to them, runs the
 * environment clock for chain reactions and tracks chain progress.
 */
import type Phaser from 'phaser';
import type { MapConfig, EnvBehaviorKind, EnvObjectPlacement } from '../../config/maps';
import type { EnvContext, ChainRun } from './EnvObject';
import type { EnvObject } from './EnvObject';
import {
  BellObject,
  BottleObject,
  CanFenceObject,
  CartObject,
  DeadTreeObject,
  LanternObject,
  MushroomObject,
  PondObject,
  PumpkinObject,
  ReedsObject,
  RopeBucketObject,
  ScarecrowObject,
  SignObject,
  WindmillObject,
} from './moorObjects';
import {
  BuoyBellObject,
  CrabObject,
  CrateObject,
  FlagObject,
  LighthouseObject,
  RopeTrapObject,
  WeathervaneObject,
} from './coastObjects';
import { ChapelBellObject, FirefliesObject, RunestoneObject, WispObject } from './nightObjects';

type Factory = new (ctx: EnvContext, placement: EnvObjectPlacement) => EnvObject;

const FACTORIES: Record<EnvBehaviorKind, Factory> = {
  windmill: WindmillObject,
  lantern: LanternObject,
  canFence: CanFenceObject,
  sign: SignObject,
  ropeBucket: RopeBucketObject,
  bell: BellObject,
  scarecrow: ScarecrowObject,
  pumpkin: PumpkinObject,
  mushroom: MushroomObject,
  pond: PondObject,
  deadTree: DeadTreeObject,
  reeds: ReedsObject,
  cart: CartObject,
  bottle: BottleObject,
  lighthouse: LighthouseObject,
  weathervane: WeathervaneObject,
  buoyBell: BuoyBellObject,
  ropeTrap: RopeTrapObject,
  crate: CrateObject,
  flag: FlagObject,
  crab: CrabObject,
  wisp: WispObject,
  fireflies: FirefliesObject,
  runestone: RunestoneObject,
  chapelBell: ChapelBellObject,
};

interface Scheduled {
  at: number;
  fn: () => void;
}

export type EnvContextBase = Omit<EnvContext, 'byId' | 'schedule' | 'startChain' | 'shared' | 'map'>;

export class EnvObjectManager {
  private readonly scene: Phaser.Scene;
  private readonly base: EnvContextBase;
  private objects: EnvObject[] = [];
  private readonly byIdMap = new Map<string, EnvObject>();
  private scheduled: Scheduled[] = [];
  private clock = 0;
  private map: MapConfig | null = null;
  private readonly shared = new Map<string, unknown>();
  private sorted: EnvObject[] = [];

  constructor(scene: Phaser.Scene, base: EnvContextBase) {
    this.scene = scene;
    this.base = base;
  }

  get count(): number {
    return this.objects.length;
  }

  build(map: MapConfig): void {
    this.clear();
    this.map = map;
    const ctx: EnvContext = {
      ...this.base,
      map,
      shared: this.shared,
      byId: (id) => this.byIdMap.get(id),
      schedule: (ms, fn) => this.scheduled.push({ at: this.clock + ms / 1000, fn }),
      startChain: (chainId) => this.startChain(chainId),
    };
    for (const placement of map.objects) {
      const Ctor = FACTORIES[placement.kind];
      const obj = new Ctor(ctx, placement);
      try {
        obj.build();
      } catch (err) {
        console.error(`[env] failed to build ${placement.id}`, err);
        continue;
      }
      this.objects.push(obj);
      this.byIdMap.set(obj.id, obj);
    }
    // Near plane first, small / high priority objects first.
    this.sorted = [...this.objects].sort((a, b) => {
      if (a.sf !== b.sf) return b.sf - a.sf;
      return a.hitPriority - b.hitPriority;
    });
  }

  private startChain(chainId: string): ChainRun | null {
    const def = this.map?.chains.find((c) => c.id === chainId);
    if (!def) return null;
    return { def, stations: 0, finished: false };
  }

  /** Find the object under a screen point. */
  pick(screenX: number, screenY: number): { obj: EnvObject; lx: number; ly: number } | null {
    const cam = this.scene.cameras.main;
    for (const obj of this.sorted) {
      const lx = screenX + cam.scrollX * obj.sf;
      const ly = screenY + cam.scrollY;
      if (obj.hitTest(lx, ly)) return { obj, lx, ly };
    }
    return null;
  }

  /** Route a shot. Returns whether an object absorbed it. */
  shoot(screenX: number, screenY: number): EnvObject | null {
    const hit = this.pick(screenX, screenY);
    if (!hit) return null;
    return hit.obj.onShot(hit.lx, hit.ly) ? hit.obj : null;
  }

  inSpotlight(x: number, y: number): boolean {
    for (const obj of this.objects) if (obj instanceof LighthouseObject && obj.inBeam(x, y)) return true;
    return false;
  }

  update(dt: number): void {
    this.clock += dt;
    if (this.scheduled.length > 0) {
      const due = this.scheduled.filter((s) => s.at <= this.clock);
      if (due.length > 0) {
        this.scheduled = this.scheduled.filter((s) => s.at > this.clock);
        for (const s of due) s.fn();
      }
    }
    for (const obj of this.objects) obj.update(dt);
  }

  clear(): void {
    for (const obj of this.objects) obj.destroy();
    this.objects = [];
    this.sorted = [];
    this.byIdMap.clear();
    this.scheduled = [];
    this.shared.clear();
    this.clock = 0;
  }

  /** Rebuild the same map (fresh state for a new round). */
  reset(): void {
    if (this.map) this.build(this.map);
  }
}
