import type { PropKind, TargetKind } from '../core/types';

export type ChainStation = PropKind | 'flock' | 'gold' | 'storm' | 'bonus';

export const CHAIN_RECIPES: Record<string, ChainStation[]> = {
  windmill: ['cans', 'bucket', 'bell', 'flock'],
  cans: ['bucket', 'bell', 'flock'],
  lantern: ['firefly', 'ghostLight', 'bonus'],
  mushroom: ['pumpkin', 'scarecrow', 'reeds', 'flock'],
  weatherVane: ['storm', 'wagon', 'gold'],
  treeHole: ['ghostLight', 'moonwell', 'gold'],
  bucket: ['bell', 'flock'],
  bell: ['flock'],
};

export function chainTarget(station: ChainStation): TargetKind | null {
  if (station === 'flock') return 'flock';
  if (station === 'gold') return 'gold';
  if (station === 'storm') return 'storm';
  return null;
}
