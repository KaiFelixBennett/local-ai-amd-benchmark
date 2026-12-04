export type ChainAction = 'fx' | 'sound' | 'spawn' | 'text' | 'event' | 'bonus' | 'shake' | 'flash';

export interface ChainStep {
  /** delay after the trigger in milliseconds */
  at: number;
  action: ChainAction;
  sound?: string;
  effect?: string;
  spawn?: { kind: string; count: number };
  textKey?: string;
  event?: string;
  bonus?: { points?: number; multiplier?: number; time?: number };
}

export interface ChainDef {
  id: string;
  nameKey: string;
  trigger: string;
  stations: number;
  reward: number;
  steps: ChainStep[];
  maps: string[];
}

/**
 * Each chain is a small scripted play: a prop is shot, it triggers another prop, and the
 * finale pays out. `stations` counts the visible beats and drives the chain challenge.
 */
export const CHAINS: ChainDef[] = [
  {
    id: 'bucketbell',
    nameKey: 'chain.bucketbell',
    trigger: 'bucket',
    stations: 5,
    reward: 1500,
    maps: ['nebelfog', 'sturmklippen'],
    steps: [
      { at: 0, action: 'sound', sound: 'chain' },
      { at: 260, action: 'fx', effect: 'ropeSnap' },
      { at: 700, action: 'fx', effect: 'bucketFall' },
      { at: 1200, action: 'sound', sound: 'bell' },
      { at: 1240, action: 'fx', effect: 'bellRing' },
      { at: 1750, action: 'spawn', spawn: { kind: 'swarm', count: 5 } },
      { at: 1850, action: 'text', textKey: 'hint.swarm' },
      { at: 2200, action: 'bonus', bonus: { points: 1500 } },
    ],
  },
  {
    id: 'scarecrowpumpkin',
    nameKey: 'chain.scarecrowpumpkin',
    trigger: 'scarecrow',
    stations: 5,
    reward: 1800,
    maps: ['nebelfog', 'mondbruch'],
    steps: [
      { at: 0, action: 'sound', sound: 'chain' },
      { at: 200, action: 'fx', effect: 'hatFly' },
      { at: 620, action: 'fx', effect: 'pumpkinPop' },
      { at: 980, action: 'fx', effect: 'frogJump' },
      { at: 1280, action: 'spawn', spawn: { kind: 'golden', count: 1 } },
      { at: 1500, action: 'text', textKey: 'hint.trickshot' },
      { at: 1900, action: 'bonus', bonus: { points: 1800, multiplier: 1.5 } },
    ],
  },
  {
    id: 'lanternmushroom',
    nameKey: 'chain.lanternmushroom',
    trigger: 'lantern',
    stations: 5,
    reward: 1200,
    maps: ['nebelfog', 'sturmklippen'],
    steps: [
      { at: 0, action: 'sound', sound: 'chain' },
      { at: 180, action: 'fx', effect: 'lanternSwing' },
      { at: 520, action: 'fx', effect: 'spores' },
      { at: 900, action: 'event', event: 'fogbank' },
      { at: 1200, action: 'spawn', spawn: { kind: 'mist', count: 2 } },
      { at: 1600, action: 'text', textKey: 'hint.chain' },
      { at: 2000, action: 'bonus', bonus: { points: 1200, time: 5 } },
    ],
  },
  {
    id: 'wagonflask',
    nameKey: 'chain.wagonflask',
    trigger: 'wagon',
    stations: 5,
    reward: 1600,
    maps: ['nebelfog', 'mondbruch'],
    steps: [
      { at: 0, action: 'sound', sound: 'chain' },
      { at: 220, action: 'fx', effect: 'wheelRoll' },
      { at: 560, action: 'fx', effect: 'bottleDrop' },
      { at: 900, action: 'sound', sound: 'splash' },
      { at: 940, action: 'fx', effect: 'shatter' },
      { at: 1300, action: 'bonus', bonus: { points: 900, multiplier: 2 } },
      { at: 1500, action: 'text', textKey: 'hint.chain' },
      { at: 2100, action: 'spawn', spawn: { kind: 'golden', count: 1 } },
    ],
  },
  {
    id: 'bellstorm',
    nameKey: 'chain.bellstorm',
    trigger: 'bell',
    stations: 5,
    reward: 2200,
    maps: ['sturmklippen', 'mondbruch'],
    steps: [
      { at: 0, action: 'sound', sound: 'bell' },
      { at: 150, action: 'fx', effect: 'bellRing' },
      { at: 700, action: 'event', event: 'thunder' },
      { at: 1000, action: 'flash' },
      { at: 1300, action: 'spawn', spawn: { kind: 'storm', count: 2 } },
      { at: 1700, action: 'spawn', spawn: { kind: 'golden', count: 2 } },
      { at: 2100, action: 'text', textKey: 'hint.chain' },
      { at: 2400, action: 'bonus', bonus: { points: 2200 } },
    ],
  },
  {
    id: 'signwind',
    nameKey: 'chain.signwind',
    trigger: 'sign',
    stations: 4,
    reward: 900,
    maps: ['sturmklippen', 'nebelfog'],
    steps: [
      { at: 0, action: 'sound', sound: 'chain' },
      { at: 220, action: 'fx', effect: 'signBreak' },
      { at: 620, action: 'fx', effect: 'windmillSpin' },
      { at: 900, action: 'event', event: 'sidewind' },
      { at: 1400, action: 'bonus', bonus: { points: 900 } },
    ],
  },
  {
    id: 'ghostchain',
    nameKey: 'chain.ghostchain',
    trigger: 'ghostlight',
    stations: 5,
    reward: 2000,
    maps: ['mondbruch'],
    steps: [
      { at: 0, action: 'sound', sound: 'rare' },
      { at: 200, action: 'fx', effect: 'ghostPulse' },
      { at: 620, action: 'event', event: 'fogbank' },
      { at: 1000, action: 'spawn', spawn: { kind: 'deceiver', count: 3 } },
      { at: 1400, action: 'event', event: 'fullmoon' },
      { at: 1800, action: 'spawn', spawn: { kind: 'mist', count: 2 } },
      { at: 2300, action: 'bonus', bonus: { points: 2000, time: 6 } },
    ],
  },
];

export function chainsForMap(mapId: string): ChainDef[] {
  return CHAINS.filter((chain) => chain.maps.includes(mapId));
}

export function chainById(id: string): ChainDef | undefined {
  return CHAINS.find((chain) => chain.id === id);
}
