import { Rng } from './rng';
import type { TargetTypeId } from '../types';

/** Reine Spawn-Regeln: Intervalle, gewichtete Zielwahl, Formationen. */

export interface SpawnIntervalConfig {
  baseMs: number;
  minMs: number;
  maxMs: number;
}

export function nextSpawnDelay(
  cfg: SpawnIntervalConfig,
  difficultyFactor: number,
  phaseMul: number,
  rng: Rng,
): number {
  const jitter = rng.range(0.8, 1.25);
  const raw = (cfg.baseMs * jitter) / (difficultyFactor * phaseMul);
  return Math.round(clamp(raw, cfg.minMs, cfg.maxMs));
}

export interface WeightedTargetEntry {
  item: TargetTypeId;
  weight: number;
}

/**
 * Zieltyp-Auswahl mit Anti-Duplikat-Regel: bereits oft aktive Typen
 * werden gedämpft, damit die Runde abwechslungsreich bleibt.
 */
export function chooseTargetType(
  entries: readonly WeightedTargetEntry[],
  activeCounts: Readonly<Partial<Record<TargetTypeId, number>>>,
  maxConsecutiveSameType: number,
  lastType: TargetTypeId | null,
  rng: Rng,
): TargetTypeId {
  const adjusted = entries.map((e) => {
    let w = e.weight;
    const active = activeCounts[e.item] ?? 0;
    if (active > 0) w *= 1 / (1 + active * 0.45);
    if (lastType && e.item === lastType) w *= 0.25;
    return { item: e.item, weight: w };
  });
  const total = adjusted.reduce((s, e) => s + e.weight, 0);
  if (total <= 0) return entries[0].item;
  if (maxConsecutiveSameType <= 0) return rng.weighted(adjusted);
  // Fallback: Falls Auswahl scheitert, nimm ersten Eintrag.
  try {
    return rng.weighted(adjusted);
  } catch {
    return entries[0].item;
  }
}

export type FormationShape = 'v' | 'line' | 'cluster' | 'ring';

export interface FormationOffset {
  dx: number;
  dy: number;
}

export function formationOffsets(shape: FormationShape, n: number, spacing: number): FormationOffset[] {
  const out: FormationOffset[] = [];
  for (let i = 0; i < n; i++) {
    switch (shape) {
      case 'v': {
        const k = Math.floor(i / 2) + 1;
        const side = i % 2 === 0 ? -1 : 1;
        out.push({ dx: k * spacing, dy: side * k * spacing * 0.8 });
        break;
      }
      case 'line':
        out.push({ dx: i * spacing, dy: 0 });
        break;
      case 'ring': {
        const a = (i / n) * Math.PI * 2;
        out.push({ dx: Math.cos(a) * spacing, dy: Math.sin(a) * spacing });
        break;
      }
      case 'cluster':
      default:
        out.push({ dx: (i % 3) * spacing - spacing, dy: Math.floor(i / 3) * spacing - spacing });
        break;
    }
  }
  return out;
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}
