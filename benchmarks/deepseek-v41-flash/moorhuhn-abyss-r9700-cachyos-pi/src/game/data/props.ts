import type { MapId } from '../../core/config';

export type PropKind =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'bucket'
  | 'wagon'
  | 'bottle'
  | 'vane'
  | 'hollow'
  | 'reeds'
  | 'ghostlight'
  | 'frog'
  | 'water'
  | 'balloon';

export interface PropDef {
  id: string;
  kind: PropKind;
  /** normalised 0..1 positions inside the design area */
  x: number;
  y: number;
  scale: number;
  /** 0 = background, 1 = foreground; used for parallax and hit order */
  depth: number;
  points: number;
  hidden: boolean;
  chain?: string;
  labelKey: string;
}

const prop = (
  id: string,
  kind: PropKind,
  x: number,
  y: number,
  scale: number,
  depth: number,
  points: number,
  extra: Partial<PropDef> = {},
): PropDef => ({
  id,
  kind,
  x,
  y,
  scale,
  depth,
  points,
  hidden: false,
  labelKey: `prop.${kind}`,
  ...extra,
});

export const PROPS_BY_MAP: Record<MapId, PropDef[]> = {
  nebelfog: [
    prop('windmill', 'windmill', 0.18, 0.46, 1.15, 0.25, 220, { chain: 'signwind' }),
    prop('vane', 'vane', 0.29, 0.5, 0.9, 0.3, 180),
    prop('reeds-left', 'reeds', 0.06, 0.7, 1.4, 0.55, 80),
    prop('reeds-right', 'reeds', 0.94, 0.73, 1.6, 0.58, 80),
    prop('lantern', 'lantern', 0.12, 0.72, 1, 0.6, 260, { chain: 'lanternmushroom' }),
    prop('cans', 'cans', 0.23, 0.8, 1, 0.7, 200),
    prop('bucket', 'bucket', 0.34, 0.64, 1, 0.62, 240, { chain: 'bucketbell' }),
    prop('bell', 'bell', 0.43, 0.58, 1.1, 0.5, 300, { chain: 'bellstorm' }),
    prop('scarecrow', 'scarecrow', 0.62, 0.71, 1.15, 0.66, 280, { chain: 'scarecrowpumpkin' }),
    prop('pumpkin', 'pumpkin', 0.7, 0.82, 0.9, 0.78, 160),
    prop('mushroom', 'mushroom', 0.78, 0.78, 0.85, 0.74, 140, { chain: 'lanternmushroom' }),
    prop('sign', 'sign', 0.87, 0.66, 1, 0.68, 200, { chain: 'signwind' }),
    prop('wagon', 'wagon', 0.54, 0.86, 1.1, 0.82, 320, { chain: 'wagonflask' }),
    prop('bottle', 'bottle', 0.9, 0.88, 0.8, 0.9, 240, { hidden: true }),
    prop('hollow', 'hollow', 0.15, 0.63, 1, 0.5, 180, { hidden: true }),
    prop('water', 'water', 0.5, 0.82, 1.5, 0.9, 60),
  ],
  sturmklippen: [
    prop('windmill', 'windmill', 0.86, 0.48, 1.05, 0.24, 220, { chain: 'signwind' }),
    prop('vane', 'vane', 0.74, 0.48, 0.9, 0.3, 180),
    prop('reeds-left', 'reeds', 0.05, 0.7, 1.3, 0.55, 80),
    prop('reeds-right', 'reeds', 0.2, 0.74, 1.1, 0.6, 80),
    prop('lantern', 'lantern', 0.14, 0.72, 1, 0.6, 260, { chain: 'lanternmushroom' }),
    prop('cans', 'cans', 0.3, 0.8, 1, 0.7, 200),
    prop('bucket', 'bucket', 0.5, 0.68, 1, 0.6, 240, { chain: 'bucketbell' }),
    prop('bell', 'bell', 0.58, 0.62, 1.1, 0.5, 300, { chain: 'bellstorm' }),
    prop('sign', 'sign', 0.66, 0.66, 1, 0.66, 200, { chain: 'signwind' }),
    prop('wagon', 'wagon', 0.4, 0.84, 1, 0.8, 320, { chain: 'wagonflask' }),
    prop('bottle', 'bottle', 0.82, 0.86, 0.8, 0.9, 240, { hidden: true }),
    prop('hollow', 'hollow', 0.22, 0.66, 1, 0.55, 180, { hidden: true }),
    prop('mushroom', 'mushroom', 0.95, 0.78, 0.8, 0.72, 140),
    prop('scarecrow', 'scarecrow', 0.7, 0.78, 1.05, 0.72, 280),
    prop('pumpkin', 'pumpkin', 0.78, 0.84, 0.9, 0.8, 160),
    prop('water', 'water', 0.45, 0.85, 1.4, 0.9, 60),
  ],
  mondbruch: [
    prop('vane', 'vane', 0.78, 0.5, 0.9, 0.3, 180),
    prop('reeds-left', 'reeds', 0.05, 0.72, 1.4, 0.58, 80),
    prop('reeds-right', 'reeds', 0.95, 0.75, 1.5, 0.6, 80),
    prop('lantern', 'lantern', 0.2, 0.7, 1, 0.6, 260, { chain: 'lanternmushroom' }),
    prop('cans', 'cans', 0.92, 0.8, 0.9, 0.7, 200),
    prop('bell', 'bell', 0.86, 0.64, 1, 0.5, 300, { chain: 'bellstorm' }),
    prop('scarecrow', 'scarecrow', 0.42, 0.72, 1.1, 0.66, 280, { chain: 'scarecrowpumpkin' }),
    prop('pumpkin', 'pumpkin', 0.5, 0.82, 0.9, 0.78, 160),
    prop('mushroom', 'mushroom', 0.6, 0.78, 0.9, 0.74, 140),
    prop('wagon', 'wagon', 0.7, 0.86, 1.05, 0.82, 320, { chain: 'wagonflask' }),
    prop('bottle', 'bottle', 0.82, 0.88, 0.8, 0.9, 240, { hidden: true }),
    prop('hollow', 'hollow', 0.3, 0.64, 1, 0.5, 180, { hidden: true }),
    prop('ghostlight', 'ghostlight', 0.12, 0.6, 0.9, 0.55, 260, { chain: 'ghostchain', hidden: true }),
    prop('frog', 'frog', 0.36, 0.88, 0.8, 0.9, 120),
    prop('sign', 'sign', 0.9, 0.7, 0.9, 0.68, 200),
    prop('water', 'water', 0.5, 0.85, 1.4, 0.9, 60),
  ],
};

export function propsForMap(mapId: MapId): PropDef[] {
  return PROPS_BY_MAP[mapId] ?? PROPS_BY_MAP.nebelfog;
}

export function hiddenCountForMap(mapId: MapId): number {
  return propsForMap(mapId).filter((entry) => entry.hidden).length;
}

export function propById(mapId: MapId, id: string): PropDef | undefined {
  return propsForMap(mapId).find((entry) => entry.id === id);
}
