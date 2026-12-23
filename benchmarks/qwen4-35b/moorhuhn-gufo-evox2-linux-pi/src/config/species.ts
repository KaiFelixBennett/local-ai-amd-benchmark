/**
 * Target species definitions – fully data driven. Each species owns its look,
 * silhouette, animation flavor, movement repertoire, spawn rules, sounds,
 * score values, hitboxes and a humorous reaction id.
 */
import type { FlightStyleId, MapId, SpeciesId } from '../core/types';

export interface ArmorConfig {
  hp: number;
  plateCount: number;
  /** score awarded per plate break before the kill */
  plateScore: number;
}

export interface SpeciesConfig {
  id: SpeciesId;
  nameKey: string;
  descKey: string;
  baseScore: number;
  /** base speed px/s at scale 1 (range picks per spawn) */
  speed: [number, number];
  /** rendered scale range */
  scale: [number, number];
  /** depth 0 (far, small) .. 1 (near, big) */
  depth: [number, number];
  /** hitbox ellipse radii in px at scale 1 (x, y) */
  hitbox: [number, number];
  /** perfect inner-hitbox fraction */
  perfectRatio: number;
  spawnWeight: number;
  /** rounds phase (0..5) this species may appear in */
  phases: number[];
  /** limited to these maps; undefined = all maps */
  maps?: MapId[];
  flightStyles: FlightStyleId[];
  armor?: ArmorConfig;
  decoy?: boolean;
  boss?: boolean;
  /** boss max hp (hits) */
  bossHp?: number;
  /** probability multiplier during specific events */
  eventAffinity?: Partial<Record<string, number>>;
  /** how startled the bird gets when a shot misses nearby */
  fleeiness: number;
  /** humor reaction identifier used by effects + text */
  reactionKey: string;
  /** palette used by the texture factory */
  palette: {
    body: string;
    belly: string;
    wing: string;
    accent: string;
    beak: string;
    eye: string;
    outline: string;
  };
  art: {
    bodyShape: 'round' | 'sleek' | 'long' | 'chunky' | 'ghost' | 'acrobat';
    beak: 'short' | 'long' | 'golden' | 'hooked' | 'wide';
    wings: 'broad' | 'pointy' | 'small' | 'tattered' | 'huge';
    extras: Array<
      | 'armorPlates'
      | 'topHat'
      | 'glow'
      | 'stripe'
      | 'crown'
      | 'goggles'
      | 'sparkle'
      | 'lantern'
      | 'leafHat'
    >;
    size: number; // relative canvas size 0.6..2.2
  };
  sounds: {
    flapPitch: number;
    hitPitch: number;
    cawKey: 'caw' | 'squeak' | 'chime' | 'gong' | 'whisper' | 'ribbit';
  };
}

export const SPECIES: Record<SpeciesId, SpeciesConfig> = {
  flapper: {
    id: 'flapper',
    nameKey: 'species.flapper.name',
    descKey: 'species.flapper.desc',
    baseScore: 50,
    speed: [70, 120],
    scale: [0.9, 1.15],
    depth: [0.35, 0.8],
    hitbox: [34, 26],
    perfectRatio: 0.42,
    spawnWeight: 30,
    phases: [0, 1, 2, 3, 4, 5],
    flightStyles: ['linear', 'sine', 'bezier'],
    fleeiness: 0.25,
    reactionKey: 'reaction.flapper',
    palette: {
      body: '#8a5a3b',
      belly: '#d9a066',
      wing: '#6e442a',
      accent: '#c97b4a',
      beak: '#e8b23f',
      eye: '#221610',
      outline: '#3a2317',
    },
    art: { bodyShape: 'round', beak: 'short', wings: 'broad', extras: [], size: 1 },
    sounds: { flapPitch: 1, hitPitch: 1, cawKey: 'caw' },
  },
  dartfeather: {
    id: 'dartfeather',
    nameKey: 'species.dartfeather.name',
    descKey: 'species.dartfeather.desc',
    baseScore: 90,
    speed: [220, 320],
    scale: [0.55, 0.75],
    depth: [0.3, 0.9],
    hitbox: [22, 16],
    perfectRatio: 0.36,
    spawnWeight: 16,
    phases: [1, 2, 3, 4, 5],
    flightStyles: ['zigzag', 'dive', 'linear'],
    fleeiness: 0.85,
    reactionKey: 'reaction.dartfeather',
    palette: {
      body: '#4fa3c7',
      belly: '#cfeef7',
      wing: '#2e7ba1',
      accent: '#8fd6ee',
      beak: '#f2c14e',
      eye: '#10222b',
      outline: '#173c4f',
    },
    art: { bodyShape: 'sleek', beak: 'short', wings: 'pointy', extras: ['stripe'], size: 0.7 },
    sounds: { flapPitch: 1.5, hitPitch: 1.3, cawKey: 'squeak' },
  },
  corkscrew: {
    id: 'corkscrew',
    nameKey: 'species.corkscrew.name',
    descKey: 'species.corkscrew.desc',
    baseScore: 80,
    speed: [120, 180],
    scale: [0.8, 1.05],
    depth: [0.3, 0.85],
    hitbox: [30, 22],
    perfectRatio: 0.4,
    spawnWeight: 14,
    phases: [1, 2, 3, 4, 5],
    flightStyles: ['spiral', 'sine', 'bezier'],
    fleeiness: 0.4,
    reactionKey: 'reaction.corkscrew',
    palette: {
      body: '#9b6fb0',
      belly: '#e6d3ef',
      wing: '#7a4d92',
      accent: '#d9a8f0',
      beak: '#e8944a',
      eye: '#241226',
      outline: '#3d2447',
    },
    art: { bodyShape: 'long', beak: 'long', wings: 'broad', extras: [], size: 0.95 },
    sounds: { flapPitch: 1.1, hitPitch: 1.05, cawKey: 'caw' },
  },
  ironfur: {
    id: 'ironfur',
    nameKey: 'species.ironfur.name',
    descKey: 'species.ironfur.desc',
    baseScore: 130,
    speed: [60, 100],
    scale: [1.05, 1.3],
    depth: [0.4, 0.9],
    hitbox: [38, 30],
    perfectRatio: 0.4,
    spawnWeight: 12,
    phases: [2, 3, 4, 5],
    flightStyles: ['linear', 'hover', 'bezier'],
    armor: { hp: 3, plateCount: 3, plateScore: 40 },
    fleeiness: 0.15,
    reactionKey: 'reaction.ironfur',
    palette: {
      body: '#6d7b8a',
      belly: '#aab6c2',
      wing: '#4c5866',
      accent: '#8f9dab',
      beak: '#d9b13f',
      eye: '#141a20',
      outline: '#242e38',
    },
    art: {
      bodyShape: 'chunky',
      beak: 'short',
      wings: 'broad',
      extras: ['armorPlates'],
      size: 1.15,
    },
    sounds: { flapPitch: 0.7, hitPitch: 0.75, cawKey: 'gong' },
  },
  goldbeak: {
    id: 'goldbeak',
    nameKey: 'species.goldbeak.name',
    descKey: 'species.goldbeak.desc',
    baseScore: 500,
    speed: [240, 330],
    scale: [0.6, 0.8],
    depth: [0.3, 0.9],
    hitbox: [24, 18],
    perfectRatio: 0.34,
    spawnWeight: 2.5,
    phases: [1, 2, 3, 4, 5],
    flightStyles: ['zigzag', 'dive', 'bezier'],
    fleeiness: 1,
    reactionKey: 'reaction.goldbeak',
    eventAffinity: { storm: 2.5, goldenswarm: 3 },
    palette: {
      body: '#3b3b46',
      belly: '#5a5a68',
      wing: '#2a2a33',
      accent: '#ffd75e',
      beak: '#ffd23e',
      eye: '#fff2c4',
      outline: '#191920',
    },
    art: {
      bodyShape: 'sleek',
      beak: 'golden',
      wings: 'pointy',
      extras: ['sparkle', 'crown'],
      size: 0.8,
    },
    sounds: { flapPitch: 1.6, hitPitch: 1.4, cawKey: 'chime' },
  },
  mistwhisper: {
    id: 'mistwhisper',
    nameKey: 'species.mistwhisper.name',
    descKey: 'species.mistwhisper.desc',
    baseScore: 160,
    speed: [90, 140],
    scale: [0.85, 1.1],
    depth: [0.25, 0.7],
    hitbox: [30, 24],
    perfectRatio: 0.4,
    spawnWeight: 8,
    phases: [1, 2, 3, 4, 5],
    flightStyles: ['sine', 'hover', 'bezier'],
    fleeiness: 0.3,
    reactionKey: 'reaction.mistwhisper',
    eventAffinity: { fog: 3, moonlight: 1.8 },
    palette: {
      body: '#9fb8c9',
      belly: '#d7e6ef',
      wing: '#7e9cb0',
      accent: '#eaf6ff',
      beak: '#b8ccd9',
      eye: '#31424e',
      outline: '#51708236',
    },
    art: { bodyShape: 'ghost', beak: 'short', wings: 'tattered', extras: ['glow'], size: 1 },
    sounds: { flapPitch: 0.9, hitPitch: 1.2, cawKey: 'whisper' },
  },
  deceiver: {
    id: 'deceiver',
    nameKey: 'species.deceiver.name',
    descKey: 'species.deceiver.desc',
    baseScore: 520,
    speed: [200, 280],
    scale: [0.62, 0.82],
    depth: [0.3, 0.9],
    hitbox: [25, 19],
    perfectRatio: 0.34,
    spawnWeight: 4,
    phases: [2, 3, 4, 5],
    flightStyles: ['zigzag', 'bezier', 'sine'],
    decoy: true,
    fleeiness: 0.9,
    reactionKey: 'reaction.deceiver',
    palette: {
      body: '#41414e',
      belly: '#63637a',
      wing: '#31313c',
      accent: '#ffd75e',
      beak: '#f4c33c',
      eye: '#fff2c4',
      outline: '#1c1c24',
    },
    art: {
      bodyShape: 'sleek',
      beak: 'golden',
      wings: 'pointy',
      extras: ['sparkle', 'topHat'],
      size: 0.82,
    },
    sounds: { flapPitch: 1.5, hitPitch: 0.6, cawKey: 'squeak' },
  },
  swarmlet: {
    id: 'swarmlet',
    nameKey: 'species.swarmlet.name',
    descKey: 'species.swarmlet.desc',
    baseScore: 30,
    speed: [180, 260],
    scale: [0.42, 0.55],
    depth: [0.3, 0.8],
    hitbox: [16, 12],
    perfectRatio: 0.38,
    spawnWeight: 0, // spawned via formations only
    phases: [1, 2, 3, 4, 5],
    flightStyles: ['formation'],
    fleeiness: 0.6,
    reactionKey: 'reaction.swarmlet',
    palette: {
      body: '#54432f',
      belly: '#8a7354',
      wing: '#3c2f20',
      accent: '#a08663',
      beak: '#d9b13f',
      eye: '#171008',
      outline: '#241a0f',
    },
    art: { bodyShape: 'round', beak: 'short', wings: 'small', extras: [], size: 0.55 },
    sounds: { flapPitch: 1.8, hitPitch: 1.5, cawKey: 'squeak' },
  },
  glider: {
    id: 'glider',
    nameKey: 'species.glider.name',
    descKey: 'species.glider.desc',
    baseScore: 70,
    speed: [90, 150],
    scale: [0.5, 1.6],
    depth: [0.1, 1],
    hitbox: [40, 18],
    perfectRatio: 0.42,
    spawnWeight: 10,
    phases: [0, 1, 2, 3, 4, 5],
    flightStyles: ['depthShift', 'linear', 'bezier'],
    fleeiness: 0.2,
    reactionKey: 'reaction.glider',
    palette: {
      body: '#c9b28a',
      belly: '#efe3c8',
      wing: '#a3865c',
      accent: '#e8d9b0',
      beak: '#d9863f',
      eye: '#2b2114',
      outline: '#4d3c22',
    },
    art: { bodyShape: 'long', beak: 'wide', wings: 'huge', extras: [], size: 1.1 },
    sounds: { flapPitch: 0.6, hitPitch: 0.9, cawKey: 'caw' },
  },
  stormwing: {
    id: 'stormwing',
    nameKey: 'species.stormwing.name',
    descKey: 'species.stormwing.desc',
    baseScore: 110,
    speed: [260, 380],
    scale: [0.7, 1],
    depth: [0.3, 0.9],
    hitbox: [28, 20],
    perfectRatio: 0.36,
    spawnWeight: 0, // storm events only
    phases: [1, 2, 3, 4, 5],
    maps: ['cliffs', 'moor', 'moon'],
    flightStyles: ['windRide', 'zigzag', 'dive'],
    eventAffinity: { storm: 10, wind: 4, rain: 3 },
    fleeiness: 0.7,
    reactionKey: 'reaction.stormwing',
    palette: {
      body: '#39404f',
      belly: '#707c92',
      wing: '#2b3140',
      accent: '#9fd8ff',
      beak: '#e8e2d0',
      eye: '#cfe9ff',
      outline: '#171c26',
    },
    art: {
      bodyShape: 'sleek',
      beak: 'hooked',
      wings: 'huge',
      extras: ['stripe', 'glow'],
      size: 0.95,
    },
    sounds: { flapPitch: 1.2, hitPitch: 1.1, cawKey: 'caw' },
  },
  bossIronbeak: {
    id: 'bossIronbeak',
    nameKey: 'species.bossIronbeak.name',
    descKey: 'species.bossIronbeak.desc',
    baseScore: 2500,
    speed: [55, 90],
    scale: [2.1, 2.4],
    depth: [0.55, 0.8],
    hitbox: [64, 48],
    perfectRatio: 0.4,
    spawnWeight: 0,
    phases: [2, 3, 4, 5],
    flightStyles: ['hover', 'bezier', 'dive'],
    armor: { hp: 14, plateCount: 4, plateScore: 60 },
    boss: true,
    bossHp: 14,
    fleeiness: 0.05,
    reactionKey: 'reaction.bossIronbeak',
    palette: {
      body: '#5d6a52',
      belly: '#9aa88a',
      wing: '#42503a',
      accent: '#c9a23f',
      beak: '#d9b13f',
      eye: '#f4e6b0',
      outline: '#20291a',
    },
    art: {
      bodyShape: 'chunky',
      beak: 'hooked',
      wings: 'huge',
      extras: ['armorPlates', 'crown'],
      size: 2.1,
    },
    sounds: { flapPitch: 0.45, hitPitch: 0.55, cawKey: 'gong' },
  },
  bossAcrobat: {
    id: 'bossAcrobat',
    nameKey: 'species.bossAcrobat.name',
    descKey: 'species.bossAcrobat.desc',
    baseScore: 2000,
    speed: [330, 430],
    scale: [1.1, 1.35],
    depth: [0.4, 0.9],
    hitbox: [36, 26],
    perfectRatio: 0.36,
    spawnWeight: 0,
    phases: [2, 3, 4, 5],
    flightStyles: ['zigzag', 'spiral', 'dive'],
    armor: { hp: 9, plateCount: 0, plateScore: 0 },
    boss: true,
    bossHp: 9,
    fleeiness: 0.9,
    reactionKey: 'reaction.bossAcrobat',
    palette: {
      body: '#d05a6e',
      belly: '#f2b8c4',
      wing: '#a83a52',
      accent: '#ffd75e',
      beak: '#f2c14e',
      eye: '#3d1020',
      outline: '#571c2e',
    },
    art: {
      bodyShape: 'acrobat',
      beak: 'long',
      wings: 'pointy',
      extras: ['goggles', 'stripe'],
      size: 1.2,
    },
    sounds: { flapPitch: 1.7, hitPitch: 1.25, cawKey: 'squeak' },
  },
  bossNightshade: {
    id: 'bossNightshade',
    nameKey: 'species.bossNightshade.name',
    descKey: 'species.bossNightshade.desc',
    baseScore: 2200,
    speed: [110, 170],
    scale: [1.7, 2],
    depth: [0.3, 0.7],
    hitbox: [52, 40],
    perfectRatio: 0.38,
    spawnWeight: 0,
    phases: [2, 3, 4, 5],
    flightStyles: ['hover', 'sine', 'bezier'],
    armor: { hp: 11, plateCount: 0, plateScore: 0 },
    boss: true,
    bossHp: 11,
    fleeiness: 0.4,
    reactionKey: 'reaction.bossNightshade',
    eventAffinity: { moonlight: 3 },
    palette: {
      body: '#2c2440',
      belly: '#4a3f66',
      wing: '#1f1830',
      accent: '#8fe3ff',
      beak: '#b8a8e0',
      eye: '#a8f0ff',
      outline: '#120e1e',
    },
    art: {
      bodyShape: 'ghost',
      beak: 'hooked',
      wings: 'tattered',
      extras: ['glow', 'lantern'],
      size: 1.8,
    },
    sounds: { flapPitch: 0.8, hitPitch: 0.9, cawKey: 'whisper' },
  },
};

export const SPECIES_LIST: SpeciesConfig[] = Object.values(SPECIES);

export function speciesAvailableFor(id: SpeciesId, mapId: MapId): boolean {
  const s = SPECIES[id];
  if (!s.maps) return true;
  return s.maps.includes(mapId);
}
