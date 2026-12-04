import type { ModeDef } from '../config/modes';
import { TARGET_DEFS } from '../config/targetTypes';
import type { RoundEventDef } from '../config/roundEvents';
import type { MapDef } from '../config/maps';
import type { DifficultyDirector } from '../core/difficulty';
import type { Rng } from '../core/rng';
import {
  chooseTargetType,
  nextSpawnDelay,
  type FormationShape,
  type WeightedTargetEntry,
} from '../core/spawnRules';
import type { TargetTypeId } from '../types';

/**
 * Spawn-Planung: wählt Zeitpunkt, Zieltyp, Formation und Tiefenebene.
 * Nutzt die reine spawnRules-Logik; Phaser-frei und testbar.
 */

export interface SpawnPlan {
  typeId: TargetTypeId;
  count: number;
  shape: FormationShape;
  spacing: number;
  depthBand: number;
  speedMul: number;
  edge: 'left' | 'right' | 'top' | 'bottom';
}

export class SpawnDirector {
  private nextAt = 0;
  private lastType: TargetTypeId | null = null;
  private lastTypeRun = 0;
  activeCounts: Partial<Record<TargetTypeId, number>> = {};

  constructor(
    private mode: ModeDef,
    private map: MapDef,
    private difficulty: DifficultyDirector,
    private rng: Rng,
  ) {}

  reset(now: number, firstDelayMs = 900): void {
    this.nextAt = now + firstDelayMs;
    this.lastType = null;
    this.lastTypeRun = 0;
  }

  due(now: number): boolean {
    return now >= this.nextAt;
  }

  scheduleNext(now: number, phaseSpawnMul: number, ev: RoundEventDef | null): void {
    const rateMul = ev?.rateMul ?? 1;
    const phase = (phaseSpawnMul * this.difficulty.spawnIntervalMul) / rateMul;
    const delay = nextSpawnDelay(this.mode.spawn, this.difficulty.factor, phase, this.rng);
    this.nextAt = now + Math.max(this.mode.spawn.minMs, delay);
  }

  private entries(ev: RoundEventDef | null): WeightedTargetEntry[] {
    const list: WeightedTargetEntry[] = [];
    for (const def of Object.values(TARGET_DEFS)) {
      // Karten-Exklusives nur auf der eigenen Karte
      if (def.mapExclusive && def.mapExclusive !== this.map.id) continue;
      if (def.weight === 0) continue; // nur über Events/Explicits
      if (def.eventOnly && def.eventOnly.length > 0) {
        const active = ev && def.eventOnly.includes(ev.id);
        if (!active) continue;
      }
      let w = def.weight;
      // schwerere Ziele bei hoher Difficulty etwas gewichteter
      w *= this.difficulty.weightMul ** (def.armor > 0 || def.speed > 380 ? 1 : 0.3);
      if (ev?.spawnBias) w += ev.spawnBias[def.id] ?? 0;
      if (w > 0) list.push({ item: def.id, weight: w });
    }
    if (ev?.exclusive) {
      const ex = list.filter((e) => ev.exclusive?.includes(e.item));
      if (ex.length > 0) return ex;
    }
    if (list.length === 0) return [{ item: this.map.exclusiveTarget, weight: 1 }];
    return list;
  }

  plan(_now: number, ev: RoundEventDef | null): SpawnPlan {
    const typeId = chooseTargetType(this.entries(ev), this.activeCounts, 3, this.lastType, this.rng);

    if (typeId === this.lastType) this.lastTypeRun++;
    else {
      this.lastType = typeId;
      this.lastTypeRun = 1;
    }

    let count = 1;
    let shape: FormationShape = 'line';
    let spacing = 0;
    if (typeId === 'swarm') {
      count = this.rng.int(4, 7);
      shape = this.rng.pick(['v', 'ring', 'cluster'] as const);
      spacing = this.rng.range(46, 72);
    } else if (this.rng.chance(0.16)) {
      count = this.rng.int(2, 3);
      shape = this.rng.pick(['line', 'v'] as const);
      spacing = this.rng.range(50, 90);
    }

    const edge = this.rng.pick(['left', 'right', 'top', 'bottom'] as const);
    const depthBand = this.rng.weighted([
      { item: 0, weight: 3 },
      { item: 1, weight: 5 },
      { item: 2, weight: 3 },
      { item: 3, weight: 1 },
    ]);

    const speedMul = this.difficulty.speedMul * (1 + Math.min(0.35, this.lastTypeRun * 0.05));

    return {
      typeId,
      count,
      shape,
      spacing,
      depthBand,
      speedMul,
      edge,
    };
  }

  noteSpawn(typeId: TargetTypeId): void {
    this.activeCounts[typeId] = (this.activeCounts[typeId] ?? 0) + 1;
  }

  noteDespawn(typeId: TargetTypeId): void {
    this.activeCounts[typeId] = Math.max(0, (this.activeCounts[typeId] ?? 0) - 1);
  }
}
