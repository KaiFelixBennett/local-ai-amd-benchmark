import Phaser from 'phaser';
import type { EventKind, MapId, ModeId, TargetKind } from '../types';
import { getSpawnRule, makeFlightPath } from '../logic/spawn';
import type { SeededRandom } from '../logic/rng';
import { TargetEntity } from './entities';

export interface TargetHooks {
  onHit: (target: TargetEntity, killed: boolean) => void;
}

export class TargetManager {
  readonly targets: TargetEntity[] = [];
  private readonly scene: Phaser.Scene;
  private readonly rng: SeededRandom;
  private readonly mode: ModeId;
  private readonly map: MapId;
  private readonly hooks: TargetHooks;
  private spawnTimer = .4;
  private nextId = 1;
  private formationCounter = 1;
  private bossEventActive = false;

  constructor(scene: Phaser.Scene, rng: SeededRandom, mode: ModeId, map: MapId, hooks: TargetHooks) {
    this.scene = scene;
    this.rng = rng;
    this.mode = mode;
    this.map = map;
    this.hooks = hooks;
  }

  update(delta: number, time: number, elapsed: number, event: EventKind | null, difficulty: number, wind = 0): void {
    const rule = getSpawnRule(this.mode, this.map, elapsed, event, difficulty);
    this.spawnTimer -= delta;
    if (this.spawnTimer <= 0 && this.targets.length < rule.maxTargets && !this.bossEventActive) {
      this.spawnTimer = rule.interval * this.rng.range(.72, 1.25);
      if (event === 'mass-start' || (rule.formationChance > 0 && this.rng.chance(rule.formationChance))) this.spawnFormation(event === 'golden-flock' ? 4 : 5, event === 'golden-flock');
      else if (event === 'storm' || event === 'featherstorm') this.spawn(this.rng.chance(.65) ? 'sturmvogel' : this.rng.pick(rule.allowed));
      else this.spawn(this.chooseKind(rule.allowed, rule.rareChance, event));
    }
    for (const target of this.targets) target.update(delta, time, wind);
    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const target = this.targets[i];
      if (target.dead) {
        target.destroy(); this.targets.splice(i, 1);
      }
    }
    if (event !== 'boss') this.bossEventActive = false;
  }

  private chooseKind(allowed: TargetKind[], rareChance: number, event: EventKind | null): TargetKind {
    if (event === 'golden-flock' && this.rng.chance(.65)) return 'goldschnabel';
    if (this.rng.chance(rareChance)) return this.rng.chance(.7) ? 'goldschnabel' : 'taeuscher';
    const ordinary = allowed.filter((kind) => kind !== 'goldschnabel' && kind !== 'taeuscher');
    return this.rng.pick(ordinary.length ? ordinary : allowed);
  }

  spawn(kind?: TargetKind, formationId = 0, formationIndex = 0): TargetEntity {
    const selected = kind ?? this.rng.pick(['moorflatterer', 'schnellfeder', 'korkenzieher', 'kurvensegler'] as TargetKind[]);
    const path = makeFlightPath(selected, this.rng, formationIndex);
    if (selected.startsWith('boss-')) {
      path.start = { x: 640, y: 160 };
      path.end = { x: 640, y: 300 };
      path.type = 'stop';
      path.amplitude = 35;
      path.depth = 1;
    }
    const target = new TargetEntity(this.scene, this.nextId += 1, selected, path, formationId || this.formationCounter);
    this.targets.push(target);
    return target;
  }

  spawnFormation(count = 5, golden = false): TargetEntity[] {
    const id = this.formationCounter += 1;
    const kind: TargetKind = golden ? 'goldschnabel' : 'schwarmvoegel';
    const created: TargetEntity[] = [];
    for (let i = 0; i < count; i += 1) created.push(this.spawn(kind, id, i));
    return created;
  }

  spawnBoss(kind: TargetKind): TargetEntity {
    this.bossEventActive = true;
    const target = this.spawn(kind);
    target.introRemaining = .45;
    return target;
  }

  hitTest(x: number, y: number): TargetEntity | null {
    for (let i = this.targets.length - 1; i >= 0; i -= 1) {
      const target = this.targets[i];
      if (!target.dead && Math.hypot(x - target.sprite.x, y - target.sprite.y) <= target.radius) return target;
    }
    return null;
  }

  damage(target: TargetEntity): boolean {
    if (target.dead) return false;
    const killed = target.damage();
    this.hooks.onHit(target, killed);
    return killed;
  }

  fleeAll(): void { for (const target of this.targets) target.flee(); }

  get boss(): TargetEntity | null { return this.targets.find((target) => target.kind.startsWith('boss-') && !target.dead) ?? null; }
  get activeCount(): number { return this.targets.length; }

  destroy(): void {
    for (const target of this.targets) target.destroy();
    this.targets.length = 0;
  }
}
