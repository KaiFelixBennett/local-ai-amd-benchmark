import type { MapId, ModeId } from '../types';

/** Freischaltungen: Levelkurve, Modi/Karten-Freigaben, Kosmetik (rein intern). */

export interface CosmeticDef {
  id: string;
  slot: 'crosshair' | 'hud' | 'gun';
  price: number; // Münzen; 0 = Level-Freischaltung
  unlockLevel: number;
  /** Stilparameter für prozedurale Erzeugung */
  style: 'default' | 'ring' | 'cross' | 'dot' | 'ornate';
  hudTone?: 'classic' | 'neon' | 'parchment';
  gunTone?: 'wood' | 'brass' | 'rune';
}

export const COSMETICS: CosmeticDef[] = [
  { id: 'cross_default', slot: 'crosshair', price: 0, unlockLevel: 1, style: 'default' },
  { id: 'cross_ring', slot: 'crosshair', price: 150, unlockLevel: 1, style: 'ring' },
  { id: 'cross_cross', slot: 'crosshair', price: 220, unlockLevel: 3, style: 'cross' },
  { id: 'cross_dot', slot: 'crosshair', price: 120, unlockLevel: 2, style: 'dot' },
  { id: 'cross_ornate', slot: 'crosshair', price: 420, unlockLevel: 6, style: 'ornate' },
  { id: 'hud_default', slot: 'hud', price: 0, unlockLevel: 1, style: 'default', hudTone: 'classic' },
  { id: 'hud_neon', slot: 'hud', price: 300, unlockLevel: 4, style: 'default', hudTone: 'neon' },
  { id: 'hud_parchment', slot: 'hud', price: 260, unlockLevel: 4, style: 'default', hudTone: 'parchment' },
  { id: 'gun_default', slot: 'gun', price: 0, unlockLevel: 1, style: 'default', gunTone: 'wood' },
  { id: 'gun_brass', slot: 'gun', price: 280, unlockLevel: 3, style: 'default', gunTone: 'brass' },
  { id: 'gun_rune', slot: 'gun', price: 520, unlockLevel: 7, style: 'default', gunTone: 'rune' },
];

export interface UnlockCheck {
  kind: 'map' | 'mode';
  id: MapId | ModeId;
  level: number;
}

/** Alle Level-abhängigen Freischaltregeln (Modi/Karten kommen aus Configs). */
export function unlockRules(modes: Record<ModeId, number>, maps: Record<MapId, number>): UnlockCheck[] {
  return [
    ...Object.entries(modes).map(([id, level]) => ({ kind: 'mode' as const, id: id as ModeId, level })),
    ...Object.entries(maps).map(([id, level]) => ({ kind: 'map' as const, id: id as MapId, level })),
  ];
}

export function newlyUnlocked(
  rules: UnlockCheck[],
  unlockedModes: readonly ModeId[],
  unlockedMaps: readonly MapId[],
  level: number,
): UnlockCheck[] {
  return rules.filter((r) => {
    if (r.level > level) return false;
    if (r.kind === 'mode') return !unlockedModes.includes(r.id as ModeId);
    return !unlockedMaps.includes(r.id as MapId);
  });
}

export function cosmeticsForSlot(slot: CosmeticDef['slot']): CosmeticDef[] {
  return COSMETICS.filter((c) => c.slot === slot);
}

export function isCosmeticUnlocked(c: CosmeticDef, unlocked: readonly string[], level: number): boolean {
  return unlocked.includes(c.id) || (c.price === 0 && level >= c.unlockLevel);
}
