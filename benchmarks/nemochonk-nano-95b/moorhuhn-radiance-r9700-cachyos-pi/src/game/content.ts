import type { EventKind, MapId } from '../types';

export interface EnvironmentLayout {
  id: string;
  kind: string;
  x: number;
  y: number;
  scale?: number;
  hidden?: boolean;
}

export interface ChainStep {
  objectId: string;
  action?: 'bonus' | 'time' | 'multiplier' | 'flock' | 'slow' | 'scare' | 'secret';
}

export const ENVIRONMENT_LAYOUTS: Record<MapId, EnvironmentLayout[]> = {
  bog: [
    { id: 'bog-windmill', kind: 'windmill', x: 125, y: 490, scale: .9 },
    { id: 'bog-lantern', kind: 'lantern', x: 260, y: 350 },
    { id: 'bog-cans', kind: 'cans', x: 405, y: 585 },
    { id: 'bog-sign', kind: 'sign', x: 565, y: 565 },
    { id: 'bog-bell', kind: 'bell', x: 770, y: 500 },
    { id: 'bog-scarecrow', kind: 'scarecrow', x: 1010, y: 475 },
    { id: 'bog-pumpkin', kind: 'pumpkin', x: 1130, y: 620 },
    { id: 'bog-mushroom', kind: 'mushroom', x: 185, y: 650 },
    { id: 'bog-water', kind: 'water', x: 640, y: 650, scale: 1.3 },
    { id: 'bog-bucket', kind: 'bucket', x: 875, y: 600 },
    { id: 'bog-treehole', kind: 'treehole', x: 1130, y: 300 },
    { id: 'bog-reeds', kind: 'reeds', x: 320, y: 650 },
    { id: 'bog-wagon', kind: 'wagon', x: 1040, y: 650 },
    { id: 'bog-weathervane', kind: 'weathervane', x: 720, y: 250 },
    { id: 'bog-bottle', kind: 'bottle', x: 480, y: 650 },
    { id: 'bog-firefly', kind: 'firefly', x: 900, y: 300, scale: .55, hidden: true },
    { id: 'bog-ghost', kind: 'ghost', x: 1150, y: 180, scale: .6, hidden: true },
  ],
  cliffs: [
    { id: 'cliff-lighthouse', kind: 'lighthouse', x: 1080, y: 350, scale: 1.1 },
    { id: 'cliff-vane', kind: 'weathervane', x: 720, y: 250 },
    { id: 'cliff-bell', kind: 'bell', x: 770, y: 500 },
    { id: 'cliff-cans', kind: 'cans', x: 405, y: 585 },
    { id: 'cliff-bucket', kind: 'bucket', x: 875, y: 600 },
    { id: 'cliff-wagon', kind: 'wagon', x: 1040, y: 650 },
    { id: 'cliff-lantern', kind: 'lantern', x: 260, y: 350 },
    { id: 'cliff-water', kind: 'water', x: 640, y: 650, scale: 1.3 },
    { id: 'cliff-reeds', kind: 'reeds', x: 320, y: 650 },
    { id: 'cliff-sign', kind: 'sign', x: 565, y: 565 },
    { id: 'cliff-bottle', kind: 'bottle', x: 480, y: 650 },
    { id: 'cliff-windmill', kind: 'windmill', x: 125, y: 490, scale: .9 },
    { id: 'cliff-firefly', kind: 'firefly', x: 900, y: 300, scale: .55, hidden: true },
    { id: 'cliff-ghost', kind: 'ghost', x: 1150, y: 180, scale: .6, hidden: true },
  ],
  moon: [
    { id: 'moon-crystal', kind: 'crystal', x: 1080, y: 350, scale: 1.1 },
    { id: 'moon-mushroom', kind: 'mushroom', x: 185, y: 650 },
    { id: 'moon-ghost', kind: 'ghost', x: 1150, y: 180, scale: .6, hidden: true },
    { id: 'moon-firefly', kind: 'firefly', x: 900, y: 300, scale: .55, hidden: true },
    { id: 'moon-treehole', kind: 'treehole', x: 1130, y: 300 },
    { id: 'moon-lantern', kind: 'lantern', x: 260, y: 350 },
    { id: 'moon-pumpkin', kind: 'pumpkin', x: 1130, y: 620 },
    { id: 'moon-water', kind: 'water', x: 640, y: 650, scale: 1.3 },
    { id: 'moon-reeds', kind: 'reeds', x: 320, y: 650 },
    { id: 'moon-bell', kind: 'bell', x: 770, y: 500 },
    { id: 'moon-bottle', kind: 'bottle', x: 480, y: 650 },
    { id: 'moon-sign', kind: 'sign', x: 565, y: 565 },
    { id: 'moon-scarecrow', kind: 'scarecrow', x: 1010, y: 475 },
    { id: 'moon-bucket', kind: 'bucket', x: 875, y: 600 },
    { id: 'moon-cans', kind: 'cans', x: 405, y: 585 },
  ],
};

export const CHAINS: Record<MapId, ChainStep[][]> = {
  bog: [
    [{ objectId: 'bog-reeds' }, { objectId: 'bog-bucket' }, { objectId: 'bog-bell' }, { objectId: 'bog-firefly' }, { objectId: 'bog-ghost', action: 'flock' }],
    [{ objectId: 'bog-lantern' }, { objectId: 'bog-mushroom' }, { objectId: 'bog-scarecrow', action: 'scare' }],
    [{ objectId: 'bog-pumpkin' }, { objectId: 'bog-wagon' }, { objectId: 'bog-bell', action: 'bonus' }],
    [{ objectId: 'bog-weathervane' }, { objectId: 'bog-water', action: 'slow' }],
  ],
  cliffs: [
    [{ objectId: 'cliff-vane' }, { objectId: 'cliff-lighthouse', action: 'multiplier' }],
    [{ objectId: 'cliff-reeds' }, { objectId: 'cliff-bucket' }, { objectId: 'cliff-bell', action: 'flock' }],
    [{ objectId: 'cliff-cans' }, { objectId: 'cliff-wagon' }, { objectId: 'cliff-water', action: 'time' }],
    [{ objectId: 'cliff-lantern' }, { objectId: 'cliff-bottle', action: 'secret' }],
  ],
  moon: [
    [{ objectId: 'moon-mushroom' }, { objectId: 'moon-firefly', action: 'slow' }],
    [{ objectId: 'moon-treehole' }, { objectId: 'moon-ghost', action: 'secret' }],
    [{ objectId: 'moon-reeds' }, { objectId: 'moon-bucket' }, { objectId: 'moon-bell', action: 'flock' }],
    [{ objectId: 'moon-crystal' }, { objectId: 'moon-water', action: 'multiplier' }],
  ],
};

export const EVENT_SCHEDULES: Record<MapId, { at: number; kind: EventKind }[]> = {
  bog: [
    { at: 12, kind: 'fog' }, { at: 32, kind: 'mass-start' }, { at: 52, kind: 'boss' },
    { at: 76, kind: 'golden-flock' }, { at: 98, kind: 'featherstorm' },
  ],
  cliffs: [
    { at: 10, kind: 'wind' }, { at: 30, kind: 'rain-front' }, { at: 50, kind: 'boss' },
    { at: 72, kind: 'storm' }, { at: 96, kind: 'featherstorm' },
  ],
  moon: [
    { at: 12, kind: 'fireflies' }, { at: 32, kind: 'moon' }, { at: 52, kind: 'boss' },
    { at: 74, kind: 'time-rift' }, { at: 96, kind: 'featherstorm' },
  ],
};
