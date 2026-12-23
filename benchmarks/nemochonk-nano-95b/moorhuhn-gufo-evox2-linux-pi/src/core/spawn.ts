import { MODES, TARGETS } from './config';
import type { EventKind, LocationId, ModeId, SpawnSpec, TargetKind } from './types';
import { SeededRandom } from './rng';

export interface SpawnContext {
  elapsed: number;
  delta: number;
  activeCount: number;
  difficulty: number;
  event: EventKind | null;
  phase: number;
}

const BOSS_SCHEDULES: Record<ModeId, number[]> = {
  classic: [52000, 96000],
  blitz: [27000, 49000],
  precision: [42000, 78000],
  endless: [38000, 82000, 126000, 170000],
  daily: [52000, 96000],
  zen: [45000, 90000],
};

export class SpawnDirector {
  private readonly random: SeededRandom;
  private readonly mode: ModeId;
  private readonly location: LocationId;
  private countdown = 650;
  private group = 1;
  private bossIndex = 0;

  constructor(seed: number, mode: ModeId, location: LocationId) {
    this.random = new SeededRandom(seed);
    this.mode = mode;
    this.location = location;
  }

  update(context: SpawnContext): SpawnSpec[] {
    if (context.activeCount >= 14 || (context.phase >= 1 && context.elapsed < 2500)) return [];
    this.countdown -= context.delta;
    const specs: SpawnSpec[] = [];
    const bossTime = BOSS_SCHEDULES[this.mode][this.bossIndex];
    if (bossTime !== undefined && context.elapsed >= bossTime && context.activeCount < 5) {
      this.bossIndex += 1;
      const kind: TargetKind =
        this.location === 'cliffs'
          ? 'bossAcrobat'
          : this.location === 'moon' || this.random.next() > 0.55
            ? 'bossNight'
            : 'bossArmor';
      specs.push(this.makeSpec(kind, context, true));
      this.countdown = 1800;
      return specs;
    }
    if (this.countdown > 0) return specs;

    const mode = MODES[this.mode];
    const phaseRamp = 1 - Math.min(0.38, context.phase * 0.38);
    const endlessRamp = this.mode === 'endless' ? Math.max(0.48, 1 - context.elapsed / 240000) : 1;
    this.countdown =
      mode.spawnInterval *
      phaseRamp *
      endlessRamp *
      (1.12 - context.difficulty * 0.12) *
      this.random.range(0.78, 1.22);

    if (context.event === 'goldenFlock') {
      return this.formation('gold', 5, context, true);
    }
    if (context.event === 'massStart') {
      return this.formation('flock', 6, context, true);
    }
    if (context.event === 'storm' && this.random.next() < 0.58) {
      specs.push(this.makeSpec('storm', context, true));
      if (this.random.next() < 0.35) specs.push(this.makeSpec('storm', context, true));
      return specs;
    }
    if (context.event === 'featherstorm' && this.random.next() < 0.65) {
      return this.formation(
        this.random.pick(['moor', 'swift', 'corkscrew'] as const),
        5,
        context,
        true,
      );
    }
    if (context.event === 'balloons' && this.random.next() < 0.3) {
      return this.formation('gold', 3, context, true);
    }

    const kind = this.chooseKind(context);
    if (kind === 'flock') return this.formation(kind, this.random.int(3, 5), context, false);
    specs.push(this.makeSpec(kind, context, false));
    return specs;
  }

  spawnNow(kind: TargetKind, context: SpawnContext, count = 1, boost = true): SpawnSpec[] {
    if (count > 1) return this.formation(kind, count, context, boost);
    return [this.makeSpec(kind, context, boost)];
  }

  private chooseKind(context: SpawnContext): TargetKind {
    const candidates = (Object.values(TARGETS) as Array<(typeof TARGETS)[TargetKind]>)
      .filter((target) => !target.kind.startsWith('boss') && target.kind !== 'storm')
      .map((target) => {
        let weight = target.weight;
        if (context.phase < target.minPhase) weight = 0;
        if (target.kind === 'fog')
          weight *= this.location === 'fen' ? 1.8 : this.location === 'moon' ? 1.25 : 0.45;
        if (target.kind === 'glider') weight *= this.location === 'cliffs' ? 2.1 : 0.8;
        if (target.kind === 'corkscrew') weight *= this.location === 'moon' ? 1.35 : 1;
        if (target.kind === 'swift') weight *= 0.85 + context.difficulty * 0.2;
        if (target.kind === 'gold') weight *= 0.75 + context.difficulty * 0.35;
        if (context.event === 'fog' && target.kind === 'fog') weight *= 4;
        if (context.event === 'moon' && (target.kind === 'fog' || target.kind === 'corkscrew'))
          weight *= 2;
        return { ...target, weight };
      });
    return this.random.weighted(candidates).kind;
  }

  private formation(
    kind: TargetKind,
    count: number,
    context: SpawnContext,
    boost: boolean,
  ): SpawnSpec[] {
    const groupId = this.group;
    this.group += 1;
    const base = this.makeSpec(kind, context, boost);
    return Array.from({ length: count }, (_, index) => ({
      ...base,
      groupId,
      x: base.x - index * 54 * (base.targetX >= base.x ? 1 : -1),
      y: base.y + (index % 2 === 0 ? -1 : 1) * Math.ceil(index / 2) * 34,
      phase: index * 0.12,
    }));
  }

  private makeSpec(kind: TargetKind, context: SpawnContext, boost: boolean): SpawnSpec {
    const config = TARGETS[kind];
    const side = this.random.int(0, 3);
    const margin = 75;
    let x = -margin;
    let y = this.random.range(110, 570);
    let targetX = 1280 + margin;
    let targetY = this.random.range(100, 580);
    if (side === 1) {
      x = 1280 + margin;
      targetX = -margin;
    } else if (side === 2) {
      x = this.random.range(100, 1180);
      y = -margin;
      targetX = this.random.range(100, 1180);
      targetY = 720 + margin;
    } else if (side === 3) {
      x = this.random.range(100, 1180);
      y = 720 + margin;
      targetX = this.random.range(100, 1180);
      targetY = -margin;
    }
    if (kind.startsWith('boss')) {
      x = side % 2 === 0 ? -130 : 1410;
      y = this.random.range(190, 420);
      targetX = x < 0 ? 1410 : -130;
      targetY = this.random.range(170, 500);
    }
    const path = this.random.pick(config.paths);
    const controlX = (x + targetX) / 2 + this.random.range(-130, 130);
    const controlY = this.random.range(80, 610);
    const depth =
      kind === 'glider' || kind === 'gold' || kind === 'bossNight'
        ? this.random.range(0.15, 1)
        : this.random.range(0.25, 0.85);
    const scale = config.size * (0.72 + depth * 0.48);
    const speed = config.speed * (0.88 + context.difficulty * 0.12) * this.random.range(0.88, 1.14);
    const distance = Math.hypot(targetX - x, targetY - y);
    const duration = Math.max(1800, (distance / Math.max(40, speed)) * 1000);
    return {
      kind,
      path,
      x,
      y,
      targetX,
      targetY,
      controlX,
      controlY,
      speed,
      scale,
      depth,
      duration: path === 'stop' ? duration * 1.35 : duration,
      groupId: 0,
      phase: this.random.range(0, Math.PI * 2),
      eventBoost: boost || context.event === 'storm' || context.event === 'goldenFlock',
    };
  }
}
