/**
 * Menu backdrop: birds keep flying across the current map while menus are open.
 * Uses the regular spawn director with a relaxed, event-free context.
 */
import { SPAWN } from '../config/balance';
import { STANDARD_PHASES } from '../config/modes';
import type { TargetManager } from '../entities/TargetManager';
import { SpawnDirector, type SpawnContext, type SpawnOrder } from '../systems/spawnDirector';
import type { MapId } from '../types';

export class AttractDirector {
  private director: SpawnDirector;
  private readonly ctx: SpawnContext;
  private readonly orders: SpawnOrder[] = [];
  private time = 0;

  constructor(map: MapId) {
    this.director = new SpawnDirector(Math.floor(Math.random() * 1e9), { ...SPAWN, maxActive: 9 }, 0.2);
    this.ctx = {
      time: 0,
      map,
      phase: STANDARD_PHASES[1]!,
      difficulty: 0.9,
      activeEvents: new Set(),
      spawnRateMul: 0.55,
      speedMul: 0.9,
      typeWeights: { taeuscher: 0, panzerpelz: 0.6 },
    };
  }

  setMap(map: MapId): void {
    this.ctx.map = map;
    this.time = 0;
    this.director = new SpawnDirector(Math.floor(Math.random() * 1e9), { ...SPAWN, maxActive: 9 }, 0.2);
  }

  update(dt: number, targets: TargetManager): void {
    // Keep the clock within the phase table's "ramp" window so rules stay permissive.
    this.time += dt;
    this.ctx.time = 30 + this.time;
    this.director.update(this.ctx, this.orders);
    for (const order of this.orders) targets.spawn(order);
    this.orders.length = 0;
  }
}
