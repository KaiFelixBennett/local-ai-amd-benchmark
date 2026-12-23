/**
 * Zentrale Balancing-Konfiguration. Alle Zahlenwerte, die Spielgefühl und
 * Schwierigkeit beeinflussen, leben hier – niemals verstreut im Spielcode.
 */
import type { BossId, EventId, MapId, ModeId, PathKind, RoundPhaseId, TargetId } from './types';

export type TargetDef = {
  id: TargetId;
  /** Basispunkte für einen tödlichen Treffer. */
  baseScore: number;
  /** Trefferradius in Pixeln bei Skalierung 1. */
  hitRadius: number;
  /** Geschwindigkeit in px/s (Bereich). */
  speed: [number, number];
  /** Treffer bis zum Abschuss (inkl. Rüstung). */
  hp: number;
  /** Anzahl Rüstungsstufen, die sichtbar zerbrechen. */
  armorStages: number;
  /** Basisgröße des Sprites. */
  size: number;
  /** Anteil des Trefferradius, der als Perfect Hit zählt. */
  perfectFraction: number;
  /** Standard-Spawngewicht. */
  weight: number;
  /** Ab welcher Phase das Ziel erscheinen darf. */
  minPhase: number;
  /** Tiefenbereich (Skala) – kleinere Werte wirken weiter entfernt. */
  depth: [number, number];
  /** Punkte-Multiplikator bei geringer Tiefe (weiter entfernt). */
  depthBonus: number;
  /** Flügelschlag-Frequenz (Hz). */
  wingHz: number;
  /** Bevorzugte Flugbahnen. */
  paths: PathKind[];
  /** Verhaltensmerkmale. */
  traits: TargetTrait[];
  /** Soundvariante. */
  voice:
    | 'coo'
    | 'chirp'
    | 'honk'
    | 'clank'
    | 'chime'
    | 'whisper'
    | 'laugh'
    | 'peep'
    | 'cry'
    | 'howl'
    | 'pop';
  /** Farbschema (Körper, Bauch, Schnabel, Flügel, Extra). */
  colors: {
    body: string;
    bodyDark: string;
    belly: string;
    beak: string;
    wing: string;
    extra: string;
    eye: string;
  };
  /** Silhouette: Kopfform, Federhaube, Zubehör. */
  look: {
    crest: 'none' | 'tuft' | 'horn' | 'crown' | 'antenna';
    tail: 'fan' | 'forked' | 'long' | 'stub';
    beak: 'short' | 'long' | 'hooked' | 'wide';
    gear: 'none' | 'pot' | 'goggles' | 'bell' | 'lantern' | 'scarf';
    width: number;
    height: number;
  };
  /** Humorvolle Reaktion beim Treffer (Text-Key). */
  quipKey: string;
  /** Nur während bestimmter Ereignisse aktiv. */
  onlyDuringEvents: EventId[];
};

export type TargetTrait =
  | 'fleesOnMiss'
  | 'fogVeiled'
  | 'trickster'
  | 'formation'
  | 'depthShifter'
  | 'windRider'
  | 'armored'
  | 'hovers'
  | 'erratic'
  | 'golden'
  | 'boss'
  | 'balloon';

export const TARGETS: Record<TargetId, TargetDef> = {
  moorflatter: {
    id: 'moorflatter',
    baseScore: 50,
    hitRadius: 48,
    speed: [170, 250],
    hp: 1,
    armorStages: 0,
    size: 1.0,
    perfectFraction: 0.35,
    weight: 30,
    minPhase: 0,
    depth: [0.85, 1.15],
    depthBonus: 1,
    wingHz: 2.6,
    paths: ['linear', 'sine', 'bezier'],
    traits: [],
    voice: 'coo',
    colors: {
      body: '#8a5a3c',
      bodyDark: '#4b2e1c',
      belly: '#e8c9a0',
      beak: '#f2b135',
      wing: '#6b4027',
      extra: '#d97b2b',
      eye: '#1d1410',
    },
    look: { crest: 'tuft', tail: 'fan', beak: 'short', gear: 'none', width: 120, height: 96 },
    quipKey: 'quip.moorflatter',
    onlyDuringEvents: [],
  },
  swiftfeather: {
    id: 'swiftfeather',
    baseScore: 120,
    hitRadius: 26,
    speed: [480, 640],
    hp: 1,
    armorStages: 0,
    size: 0.62,
    perfectFraction: 0.3,
    weight: 12,
    minPhase: 1,
    depth: [0.8, 1.1],
    depthBonus: 1,
    wingHz: 7.5,
    paths: ['zigzag', 'linear', 'dive'],
    traits: ['erratic'],
    voice: 'chirp',
    colors: {
      body: '#4f7fbf',
      bodyDark: '#233c63',
      belly: '#eef5ff',
      beak: '#1d1410',
      wing: '#2f5d99',
      extra: '#ffd166',
      eye: '#0b0b0b',
    },
    look: { crest: 'none', tail: 'forked', beak: 'short', gear: 'goggles', width: 90, height: 60 },
    quipKey: 'quip.swiftfeather',
    onlyDuringEvents: [],
  },
  corkscrew: {
    id: 'corkscrew',
    baseScore: 100,
    hitRadius: 36,
    speed: [240, 320],
    hp: 1,
    armorStages: 0,
    size: 0.82,
    perfectFraction: 0.3,
    weight: 12,
    minPhase: 1,
    depth: [0.85, 1.15],
    depthBonus: 1,
    wingHz: 4.2,
    paths: ['spiral', 'bezier'],
    traits: [],
    voice: 'coo',
    colors: {
      body: '#6aa84f',
      bodyDark: '#2f5527',
      belly: '#f3e9c6',
      beak: '#f6a623',
      wing: '#4c7f3a',
      extra: '#c0629a',
      eye: '#1d1410',
    },
    look: { crest: 'horn', tail: 'long', beak: 'long', gear: 'scarf', width: 100, height: 80 },
    quipKey: 'quip.corkscrew',
    onlyDuringEvents: [],
  },
  armorplume: {
    id: 'armorplume',
    baseScore: 180,
    hitRadius: 54,
    speed: [140, 200],
    hp: 4,
    armorStages: 3,
    size: 1.12,
    perfectFraction: 0.3,
    weight: 8,
    minPhase: 1,
    depth: [0.9, 1.2],
    depthBonus: 1,
    wingHz: 2.0,
    paths: ['linear', 'hover', 'sine'],
    traits: ['armored'],
    voice: 'clank',
    colors: {
      body: '#7d7f85',
      bodyDark: '#3b3c40',
      belly: '#c9cbd1',
      beak: '#f2b135',
      wing: '#5a5c61',
      extra: '#b8472d',
      eye: '#1d1410',
    },
    look: { crest: 'none', tail: 'fan', beak: 'hooked', gear: 'pot', width: 130, height: 104 },
    quipKey: 'quip.armorplume',
    onlyDuringEvents: [],
  },
  goldbeak: {
    id: 'goldbeak',
    baseScore: 500,
    hitRadius: 42,
    speed: [300, 380],
    hp: 1,
    armorStages: 0,
    size: 0.92,
    perfectFraction: 0.3,
    weight: 2.5,
    minPhase: 1,
    depth: [0.85, 1.1],
    depthBonus: 1,
    wingHz: 5,
    paths: ['bezier', 'sine', 'dive'],
    traits: ['golden', 'fleesOnMiss'],
    voice: 'chime',
    colors: {
      body: '#f4c542',
      bodyDark: '#9a6a0c',
      belly: '#fff1b8',
      beak: '#ff8c1a',
      wing: '#e0a51e',
      extra: '#fff6d6',
      eye: '#1d1410',
    },
    look: { crest: 'crown', tail: 'long', beak: 'long', gear: 'none', width: 110, height: 88 },
    quipKey: 'quip.goldbeak',
    onlyDuringEvents: [],
  },
  mistwhisper: {
    id: 'mistwhisper',
    baseScore: 160,
    hitRadius: 38,
    speed: [200, 280],
    hp: 1,
    armorStages: 0,
    size: 0.86,
    perfectFraction: 0.3,
    weight: 6,
    minPhase: 2,
    depth: [0.85, 1.1],
    depthBonus: 1,
    wingHz: 3.1,
    paths: ['sine', 'hover', 'bezier'],
    traits: ['fogVeiled'],
    voice: 'whisper',
    colors: {
      body: '#9fb3c8',
      bodyDark: '#4e5d70',
      belly: '#e6eef5',
      beak: '#d0d6dc',
      wing: '#7f93a8',
      extra: '#dbe7f3',
      eye: '#27313d',
    },
    look: { crest: 'antenna', tail: 'fan', beak: 'short', gear: 'none', width: 104, height: 84 },
    quipKey: 'quip.mistwhisper',
    onlyDuringEvents: [],
  },
  trickster: {
    id: 'trickster',
    baseScore: -150,
    hitRadius: 42,
    speed: [260, 340],
    hp: 1,
    armorStages: 0,
    size: 0.92,
    perfectFraction: 0.3,
    weight: 3,
    minPhase: 2,
    depth: [0.85, 1.1],
    depthBonus: 1,
    wingHz: 4.5,
    paths: ['bezier', 'zigzag'],
    traits: ['trickster', 'erratic'],
    voice: 'laugh',
    colors: {
      body: '#f4c542',
      bodyDark: '#9a6a0c',
      belly: '#fff1b8',
      beak: '#ff8c1a',
      wing: '#b07ad6',
      extra: '#6f2da8',
      eye: '#6a1b9a',
    },
    look: { crest: 'crown', tail: 'long', beak: 'long', gear: 'none', width: 110, height: 88 },
    quipKey: 'quip.trickster',
    onlyDuringEvents: [],
  },
  flockling: {
    id: 'flockling',
    baseScore: 40,
    hitRadius: 25,
    speed: [300, 400],
    hp: 1,
    armorStages: 0,
    size: 0.58,
    perfectFraction: 0.3,
    weight: 10,
    minPhase: 1,
    depth: [0.9, 1.15],
    depthBonus: 1,
    wingHz: 8,
    paths: ['formation', 'linear'],
    traits: ['formation'],
    voice: 'peep',
    colors: {
      body: '#5d4b8a',
      bodyDark: '#2e2544',
      belly: '#d9d2ef',
      beak: '#f2b135',
      wing: '#463a6b',
      extra: '#e3b23c',
      eye: '#0b0b0b',
    },
    look: { crest: 'none', tail: 'forked', beak: 'short', gear: 'none', width: 80, height: 56 },
    quipKey: 'quip.flockling',
    onlyDuringEvents: [],
  },
  curvesailer: {
    id: 'curvesailer',
    baseScore: 90,
    hitRadius: 40,
    speed: [260, 330],
    hp: 1,
    armorStages: 0,
    size: 1.0,
    perfectFraction: 0.3,
    weight: 8,
    minPhase: 1,
    depth: [0.55, 1.3],
    depthBonus: 1.4,
    wingHz: 3.4,
    paths: ['depth', 'bezier'],
    traits: ['depthShifter'],
    voice: 'cry',
    colors: {
      body: '#2e8b8b',
      bodyDark: '#14504f',
      belly: '#dff4f1',
      beak: '#ffb347',
      wing: '#1f6f6f',
      extra: '#f0e14a',
      eye: '#0b0b0b',
    },
    look: { crest: 'tuft', tail: 'long', beak: 'wide', gear: 'none', width: 118, height: 84 },
    quipKey: 'quip.curvesailer',
    onlyDuringEvents: [],
  },
  stormbird: {
    id: 'stormbird',
    baseScore: 140,
    hitRadius: 36,
    speed: [380, 520],
    hp: 1,
    armorStages: 0,
    size: 0.78,
    perfectFraction: 0.3,
    weight: 1,
    minPhase: 0,
    depth: [0.85, 1.2],
    depthBonus: 1,
    wingHz: 6,
    paths: ['linear', 'sine', 'dive'],
    traits: ['windRider'],
    voice: 'howl',
    colors: {
      body: '#3d4f5f',
      bodyDark: '#1a222b',
      belly: '#c3ccd4',
      beak: '#f2b135',
      wing: '#2a3743',
      extra: '#ffd166',
      eye: '#f5f5f5',
    },
    look: { crest: 'horn', tail: 'forked', beak: 'hooked', gear: 'scarf', width: 100, height: 76 },
    quipKey: 'quip.stormbird',
    onlyDuringEvents: ['wind', 'storm', 'rainFront', 'featherStorm'],
  },
  balloon: {
    id: 'balloon',
    baseScore: 100,
    hitRadius: 44,
    speed: [70, 110],
    hp: 1,
    armorStages: 0,
    size: 0.9,
    perfectFraction: 0.4,
    weight: 0,
    minPhase: 0,
    depth: [0.9, 1.1],
    depthBonus: 1,
    wingHz: 0,
    paths: ['linear'],
    traits: ['balloon'],
    voice: 'peep',
    colors: {
      body: '#ff6b6b',
      bodyDark: '#8f2d2d',
      belly: '#ffd3d3',
      beak: '#cccccc',
      wing: '#ff6b6b',
      extra: '#fff1b8',
      eye: '#1d1410',
    },
    look: { crest: 'none', tail: 'stub', beak: 'short', gear: 'none', width: 90, height: 110 },
    quipKey: 'quip.balloon',
    onlyDuringEvents: [],
  },
  bossIronmoor: {
    id: 'bossIronmoor',
    baseScore: 2200,
    hitRadius: 120,
    speed: [110, 150],
    hp: 14,
    armorStages: 3,
    size: 2.1,
    perfectFraction: 0.3,
    weight: 0,
    minPhase: 0,
    depth: [1.1, 1.2],
    depthBonus: 1,
    wingHz: 1.6,
    paths: ['hover', 'sine'],
    traits: ['boss', 'armored'],
    voice: 'clank',
    colors: {
      body: '#5f6b73',
      bodyDark: '#262c31',
      belly: '#aeb7bd',
      beak: '#f2b135',
      wing: '#434c52',
      extra: '#b8472d',
      eye: '#ffcc00',
    },
    look: { crest: 'horn', tail: 'fan', beak: 'hooked', gear: 'pot', width: 150, height: 120 },
    quipKey: 'quip.bossIronmoor',
    onlyDuringEvents: [],
  },
  bossAcrobat: {
    id: 'bossAcrobat',
    baseScore: 2600,
    hitRadius: 70,
    speed: [520, 700],
    hp: 8,
    armorStages: 0,
    size: 1.3,
    perfectFraction: 0.3,
    weight: 0,
    minPhase: 0,
    depth: [0.9, 1.1],
    depthBonus: 1,
    wingHz: 9,
    paths: ['zigzag', 'spiral', 'bezier'],
    traits: ['boss', 'erratic'],
    voice: 'chirp',
    colors: {
      body: '#e24d4d',
      bodyDark: '#7a1f1f',
      belly: '#ffe9d6',
      beak: '#ffd166',
      wing: '#b43232',
      extra: '#ffffff',
      eye: '#0b0b0b',
    },
    look: {
      crest: 'crown',
      tail: 'forked',
      beak: 'short',
      gear: 'goggles',
      width: 110,
      height: 80,
    },
    quipKey: 'quip.bossAcrobat',
    onlyDuringEvents: [],
  },
  bossNightshade: {
    id: 'bossNightshade',
    baseScore: 3000,
    hitRadius: 92,
    speed: [220, 280],
    hp: 12,
    armorStages: 0,
    size: 1.7,
    perfectFraction: 0.3,
    weight: 0,
    minPhase: 0,
    depth: [0.95, 1.1],
    depthBonus: 1,
    wingHz: 2.4,
    paths: ['bezier', 'sine', 'hover'],
    traits: ['boss', 'fogVeiled'],
    voice: 'whisper',
    colors: {
      body: '#3b2a5a',
      bodyDark: '#150d23',
      belly: '#8f7bb5',
      beak: '#c9b7ff',
      wing: '#2a1c42',
      extra: '#9df5ff',
      eye: '#9df5ff',
    },
    look: {
      crest: 'antenna',
      tail: 'long',
      beak: 'long',
      gear: 'lantern',
      width: 130,
      height: 100,
    },
    quipKey: 'quip.bossNightshade',
    onlyDuringEvents: [],
  },
};

export const BOSS_IDS: BossId[] = ['bossIronmoor', 'bossAcrobat', 'bossNightshade'];

export type BossDef = {
  id: BossId;
  hp: number;
  reward: number;
  /** HP-Anteile, bei denen eine neue Phase beginnt (absteigend). */
  phaseThresholds: number[];
  /** Dauer der Einführung in Sekunden. */
  introSec: number;
  /** Maximale Aufenthaltsdauer in Sekunden (danach flieht der Boss). */
  maxStaySec: number;
  nameKey: string;
};

export const BOSSES: Record<BossId, BossDef> = {
  bossIronmoor: {
    id: 'bossIronmoor',
    hp: 14,
    reward: 2200,
    phaseThresholds: [0.66, 0.33],
    introSec: 2.2,
    maxStaySec: 28,
    nameKey: 'boss.ironmoor',
  },
  bossAcrobat: {
    id: 'bossAcrobat',
    hp: 8,
    reward: 2600,
    phaseThresholds: [0.5],
    introSec: 2.2,
    maxStaySec: 22,
    nameKey: 'boss.acrobat',
  },
  bossNightshade: {
    id: 'bossNightshade',
    hp: 12,
    reward: 3000,
    phaseThresholds: [0.66, 0.33],
    introSec: 2.4,
    maxStaySec: 26,
    nameKey: 'boss.nightshade',
  },
};

export type PhaseDef = {
  id: RoundPhaseId;
  /** Anteil an der Gesamtdauer. */
  share: number;
  /** Basis-Spawnintervall in Sekunden. */
  spawnInterval: number;
  /** Punkte-Multiplikator der Phase. */
  scoreMul: number;
  /** Schwierigkeits-Anpassung der Phase. */
  difficultyBias: number;
  /** Maximal gleichzeitig aktive Ziele. */
  maxActive: number;
  /** Wahrscheinlichkeit für Formationen. */
  formationChance: number;
};

export const PHASES: PhaseDef[] = [
  {
    id: 'intro',
    share: 0.17,
    spawnInterval: 1.55,
    scoreMul: 1.0,
    difficultyBias: -0.15,
    maxActive: 5,
    formationChance: 0,
  },
  {
    id: 'buildup',
    share: 0.2,
    spawnInterval: 1.05,
    scoreMul: 1.1,
    difficultyBias: 0,
    maxActive: 7,
    formationChance: 0.12,
  },
  {
    id: 'midEvent',
    share: 0.13,
    spawnInterval: 0.95,
    scoreMul: 1.2,
    difficultyBias: 0.05,
    maxActive: 8,
    formationChance: 0.2,
  },
  {
    id: 'recover',
    share: 0.1,
    spawnInterval: 1.35,
    scoreMul: 1.1,
    difficultyBias: -0.1,
    maxActive: 5,
    formationChance: 0.08,
  },
  {
    id: 'finale',
    share: 0.23,
    spawnInterval: 0.72,
    scoreMul: 1.35,
    difficultyBias: 0.15,
    maxActive: 10,
    formationChance: 0.25,
  },
  {
    id: 'grandFinale',
    share: 0.17,
    spawnInterval: 0.48,
    scoreMul: 1.6,
    difficultyBias: 0.25,
    maxActive: 14,
    formationChance: 0.3,
  },
];

export type MissPenalty = 'reset' | 'halve' | 'soft';

export type ModeDef = {
  id: ModeId;
  durationSec: number | null;
  magazine: number;
  reloadSec: number;
  autoReload: boolean;
  totalAmmo: number | null;
  comboWindowSec: number;
  comboWindowMinSec: number;
  comboStep: number;
  comboMax: number;
  missPenalty: MissPenalty;
  spawnRateMul: number;
  scoreMul: number;
  difficultyBase: number;
  parScore: number;
  perfectMul: number;
  eventIntensity: number;
  zen: boolean;
  nameKey: string;
  descKey: string;
  /** Par-Score wächst pro Sekunde (Endless). */
  parPerSec: number;
};

export const MODES: Record<ModeId, ModeDef> = {
  classic: {
    id: 'classic',
    durationSec: 120,
    magazine: 6,
    reloadSec: 1.25,
    autoReload: true,
    totalAmmo: null,
    comboWindowSec: 3.0,
    comboWindowMinSec: 1.6,
    comboStep: 5,
    comboMax: 99,
    missPenalty: 'reset',
    spawnRateMul: 1,
    scoreMul: 1,
    difficultyBase: 1,
    parScore: 3200,
    perfectMul: 1.5,
    eventIntensity: 1,
    zen: false,
    nameKey: 'mode.classic',
    descKey: 'mode.classic.desc',
    parPerSec: 0,
  },
  blitz: {
    id: 'blitz',
    durationSec: 60,
    magazine: 6,
    reloadSec: 0.95,
    autoReload: true,
    totalAmmo: null,
    comboWindowSec: 1.7,
    comboWindowMinSec: 1.0,
    comboStep: 3,
    comboMax: 99,
    missPenalty: 'reset',
    spawnRateMul: 1.6,
    scoreMul: 1.25,
    difficultyBase: 1.1,
    parScore: 3600,
    perfectMul: 1.5,
    eventIntensity: 1.2,
    zen: false,
    nameKey: 'mode.blitz',
    descKey: 'mode.blitz.desc',
    parPerSec: 0,
  },
  precision: {
    id: 'precision',
    durationSec: 90,
    magazine: 6,
    reloadSec: 1.6,
    autoReload: false,
    totalAmmo: 48,
    comboWindowSec: 4.0,
    comboWindowMinSec: 2.4,
    comboStep: 4,
    comboMax: 99,
    missPenalty: 'halve',
    spawnRateMul: 0.85,
    scoreMul: 1.1,
    difficultyBase: 0.9,
    parScore: 3000,
    perfectMul: 2.2,
    eventIntensity: 0.8,
    zen: false,
    nameKey: 'mode.precision',
    descKey: 'mode.precision.desc',
    parPerSec: 0,
  },
  endless: {
    id: 'endless',
    durationSec: 600,
    magazine: 6,
    reloadSec: 1.2,
    autoReload: true,
    totalAmmo: null,
    comboWindowSec: 3.0,
    comboWindowMinSec: 1.4,
    comboStep: 5,
    comboMax: 99,
    missPenalty: 'reset',
    spawnRateMul: 1,
    scoreMul: 1,
    difficultyBase: 1,
    parScore: 1200,
    perfectMul: 1.5,
    eventIntensity: 1.1,
    zen: false,
    nameKey: 'mode.endless',
    descKey: 'mode.endless.desc',
    parPerSec: 40,
  },
  daily: {
    id: 'daily',
    durationSec: 120,
    magazine: 6,
    reloadSec: 1.25,
    autoReload: true,
    totalAmmo: null,
    comboWindowSec: 3.0,
    comboWindowMinSec: 1.6,
    comboStep: 5,
    comboMax: 99,
    missPenalty: 'reset',
    spawnRateMul: 1,
    scoreMul: 1.1,
    difficultyBase: 1,
    parScore: 3400,
    perfectMul: 1.5,
    eventIntensity: 1,
    zen: false,
    nameKey: 'mode.daily',
    descKey: 'mode.daily.desc',
    parPerSec: 0,
  },
  zen: {
    id: 'zen',
    durationSec: 240,
    magazine: 8,
    reloadSec: 1.0,
    autoReload: true,
    totalAmmo: null,
    comboWindowSec: 5.5,
    comboWindowMinSec: 3.5,
    comboStep: 4,
    comboMax: 99,
    missPenalty: 'soft',
    spawnRateMul: 0.7,
    scoreMul: 1,
    difficultyBase: 0.75,
    parScore: 3800,
    perfectMul: 1.5,
    eventIntensity: 0.5,
    zen: true,
    nameKey: 'mode.zen',
    descKey: 'mode.zen.desc',
    parPerSec: 0,
  },
  chaos: {
    id: 'chaos',
    durationSec: 100,
    magazine: 6,
    reloadSec: 1.1,
    autoReload: true,
    totalAmmo: null,
    comboWindowSec: 2.2,
    comboWindowMinSec: 1.2,
    comboStep: 4,
    comboMax: 99,
    missPenalty: 'halve',
    spawnRateMul: 1.45,
    scoreMul: 1.45,
    difficultyBase: 1.15,
    parScore: 6500,
    perfectMul: 1.6,
    eventIntensity: 2.2,
    zen: false,
    nameKey: 'mode.chaos',
    descKey: 'mode.chaos.desc',
    parPerSec: 0,
  },
};

export const MODE_ORDER: ModeId[] = [
  'classic',
  'blitz',
  'precision',
  'endless',
  'daily',
  'zen',
  'chaos',
];
export const MAP_ORDER: MapId[] = ['mistmoor', 'stormcliffs', 'moonmarsh', 'frostmoor'];

export type RankDef = {
  id: 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';
  minRatio: number;
  xpBonus: number;
  coinBonus: number;
};

export const RANKS: RankDef[] = [
  { id: 'D', minRatio: 0, xpBonus: 0, coinBonus: 0 },
  { id: 'C', minRatio: 0.3, xpBonus: 10, coinBonus: 5 },
  { id: 'B', minRatio: 0.55, xpBonus: 25, coinBonus: 12 },
  { id: 'A', minRatio: 0.85, xpBonus: 50, coinBonus: 22 },
  { id: 'S', minRatio: 1.15, xpBonus: 90, coinBonus: 40 },
  { id: 'SS', minRatio: 1.5, xpBonus: 140, coinBonus: 60 },
  { id: 'SSS', minRatio: 2.0, xpBonus: 200, coinBonus: 100 },
];

export type EventDef = {
  id: EventId;
  durationSec: number;
  nameKey: string;
  descKey: string;
  /** Spawnraten-Multiplikator während des Events. */
  spawnMul: number;
  scoreMul: number;
  /** Horizontaler Wind in px/s, der auf Ziele wirkt. */
  wind: number;
  /** Nebeldichte 0..1. */
  fog: number;
  rain: boolean;
  lightning: boolean;
  /** Zeitlupe (1 = normal). */
  timeScale: number;
  /** Spezialverhalten, das die Szene auswertet. */
  special:
    | 'none'
    | 'goldSwarm'
    | 'reedRush'
    | 'balloons'
    | 'boss'
    | 'featherStorm'
    | 'moon'
    | 'frogConcert'
    | 'fireflies'
    | 'timeRift';
  /** In welchen Karten das Event möglich ist (leer = überall). */
  maps: MapId[];
  weight: number;
  /** Ab welcher Phase (Index) das Event auftreten darf. */
  minPhase: number;
  zenOk: boolean;
  /** Musik-Intensität während des Events. */
  musicIntensity: number;
};

export const EVENTS: Record<EventId, EventDef> = {
  fog: {
    id: 'fog',
    durationSec: 18,
    nameKey: 'event.fog',
    descKey: 'event.fog.desc',
    spawnMul: 1,
    scoreMul: 1.2,
    wind: 0,
    fog: 0.85,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'none',
    maps: [],
    weight: 10,
    minPhase: 1,
    zenOk: true,
    musicIntensity: 0.6,
  },
  wind: {
    id: 'wind',
    durationSec: 16,
    nameKey: 'event.wind',
    descKey: 'event.wind.desc',
    spawnMul: 1.1,
    scoreMul: 1.2,
    wind: 180,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'none',
    maps: [],
    weight: 10,
    minPhase: 1,
    zenOk: false,
    musicIntensity: 0.9,
  },
  storm: {
    id: 'storm',
    durationSec: 20,
    nameKey: 'event.storm',
    descKey: 'event.storm.desc',
    spawnMul: 1.15,
    scoreMul: 1.35,
    wind: 260,
    fog: 0.1,
    rain: true,
    lightning: true,
    timeScale: 1,
    special: 'none',
    maps: [],
    weight: 7,
    minPhase: 2,
    zenOk: false,
    musicIntensity: 1,
  },
  goldSwarm: {
    id: 'goldSwarm',
    durationSec: 14,
    nameKey: 'event.goldSwarm',
    descKey: 'event.goldSwarm.desc',
    spawnMul: 1,
    scoreMul: 1,
    wind: 0,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'goldSwarm',
    maps: [],
    weight: 6,
    minPhase: 2,
    zenOk: true,
    musicIntensity: 0.9,
  },
  fullMoon: {
    id: 'fullMoon',
    durationSec: 22,
    nameKey: 'event.fullMoon',
    descKey: 'event.fullMoon.desc',
    spawnMul: 1.2,
    scoreMul: 1.3,
    wind: 0,
    fog: 0.15,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'moon',
    maps: ['moonmarsh'],
    weight: 12,
    minPhase: 1,
    zenOk: true,
    musicIntensity: 0.8,
  },
  reedRush: {
    id: 'reedRush',
    durationSec: 10,
    nameKey: 'event.reedRush',
    descKey: 'event.reedRush.desc',
    spawnMul: 1.4,
    scoreMul: 1.1,
    wind: 0,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'reedRush',
    maps: ['mistmoor'],
    weight: 12,
    minPhase: 1,
    zenOk: true,
    musicIntensity: 0.9,
  },
  balloons: {
    id: 'balloons',
    durationSec: 12,
    nameKey: 'event.balloons',
    descKey: 'event.balloons.desc',
    spawnMul: 1,
    scoreMul: 1,
    wind: 20,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'balloons',
    maps: [],
    weight: 7,
    minPhase: 1,
    zenOk: true,
    musicIntensity: 0.7,
  },
  rainFront: {
    id: 'rainFront',
    durationSec: 18,
    nameKey: 'event.rainFront',
    descKey: 'event.rainFront.desc',
    spawnMul: 1.1,
    scoreMul: 1.2,
    wind: 140,
    fog: 0.2,
    rain: true,
    lightning: false,
    timeScale: 1,
    special: 'none',
    maps: [],
    weight: 8,
    minPhase: 1,
    zenOk: false,
    musicIntensity: 0.8,
  },
  frogConcert: {
    id: 'frogConcert',
    durationSec: 14,
    nameKey: 'event.frogConcert',
    descKey: 'event.frogConcert.desc',
    spawnMul: 1.2,
    scoreMul: 1.15,
    wind: 0,
    fog: 0.1,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'frogConcert',
    maps: ['mistmoor'],
    weight: 8,
    minPhase: 0,
    zenOk: true,
    musicIntensity: 0.5,
  },
  fireflyNight: {
    id: 'fireflyNight',
    durationSec: 20,
    nameKey: 'event.fireflyNight',
    descKey: 'event.fireflyNight.desc',
    spawnMul: 1.1,
    scoreMul: 1.25,
    wind: 0,
    fog: 0.1,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'fireflies',
    maps: ['moonmarsh'],
    weight: 10,
    minPhase: 1,
    zenOk: true,
    musicIntensity: 0.6,
  },
  timeRift: {
    id: 'timeRift',
    durationSec: 8,
    nameKey: 'event.timeRift',
    descKey: 'event.timeRift.desc',
    spawnMul: 1.5,
    scoreMul: 1.3,
    wind: 0,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 0.55,
    special: 'timeRift',
    maps: [],
    weight: 5,
    minPhase: 3,
    zenOk: false,
    musicIntensity: 1,
  },
  miniBoss: {
    id: 'miniBoss',
    durationSec: 30,
    nameKey: 'event.miniBoss',
    descKey: 'event.miniBoss.desc',
    spawnMul: 0.5,
    scoreMul: 1,
    wind: 0,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'boss',
    maps: [],
    weight: 6,
    minPhase: 4,
    zenOk: false,
    musicIntensity: 1,
  },
  featherStorm: {
    id: 'featherStorm',
    durationSec: 15,
    nameKey: 'event.featherStorm',
    descKey: 'event.featherStorm.desc',
    spawnMul: 2.2,
    scoreMul: 1.25,
    wind: 120,
    fog: 0,
    rain: false,
    lightning: false,
    timeScale: 1,
    special: 'featherStorm',
    maps: [],
    weight: 6,
    minPhase: 4,
    zenOk: false,
    musicIntensity: 1,
  },
  snowStorm: {
    id: 'snowStorm',
    durationSec: 18,
    nameKey: 'event.snowStorm',
    descKey: 'event.snowStorm.desc',
    spawnMul: 1.15,
    scoreMul: 1.35,
    wind: 220,
    fog: 0.3,
    rain: true,
    lightning: false,
    timeScale: 1,
    special: 'none',
    maps: ['frostmoor'],
    weight: 14,
    minPhase: 1,
    zenOk: false,
    musicIntensity: 1,
  },
};

export const DIFFICULTY = {
  min: 0.6,
  max: 1.6,
  /** Maximale Änderung pro Sekunde. */
  slewPerSec: 0.12,
  weightAccuracy: 0.9,
  weightCombo: 0.35,
  weightReaction: 0.4,
  weightMisses: -0.3,
  weightTimeLeft: 0.1,
  weightScore: 0.2,
  goodReactionMs: 650,
  badReactionMs: 1600,
} as const;

export const SCORING = {
  speedRef: 300,
  speedMaxMul: 1.6,
  sizeRef: 1,
  sizeMulPerStep: 0.6,
  precisionMaxMul: 1.25,
  timeBonusLastSec: 15,
  timeBonusMul: 1.25,
  streakStep: 10,
  streakBonus: 25,
  multiKillWindowMs: 350,
  multiKillBonusPerExtra: 40,
  swarmClearWindowSec: 3,
  swarmBonus: 300,
  longshotDepthBelow: 0.7,
  longshotBonus: 60,
  trickshotBonus: 80,
  armorHitScore: 15,
  reactionFastMs: 500,
  reactionFastBonus: 30,
} as const;

export const WEAPON = {
  recoilPx: 14,
  recoilRecoverMs: 160,
  muzzleFlashMs: 70,
  hitstopPerfectMs: 45,
  hitstopKillMs: 18,
  slowMoGoldScale: 0.45,
  slowMoGoldMs: 380,
  screenShakeShot: 0.35,
  screenShakeKill: 0.25,
  screenShakeBoss: 0.9,
} as const;

export const PROGRESS = {
  maxLevel: 30,
  /** Kumulative XP für Level n: xpForLevel(n) = 50 * (n-1) * n */
  xpForLevel: (level: number): number => Math.round(50 * (level - 1) * level),
  xpPerScore: 1 / 40,
  xpPerBoss: 40,
  coinsPerScore: 1 / 120,
  coinsPerAchievement: 50,
  coinsPerChallenge: 40,
  bossXpBonus: 40,
} as const;

export const UNLOCKS: UnlockDef[] = [
  { id: 'cross_classic', type: 'crosshair', level: 1, cost: 0, nameKey: 'cosmetic.cross_classic' },
  { id: 'cross_dot', type: 'crosshair', level: 1, cost: 0, nameKey: 'cosmetic.cross_dot' },
  { id: 'cross_ring', type: 'crosshair', level: 1, cost: 120, nameKey: 'cosmetic.cross_ring' },
  { id: 'cross_wing', type: 'crosshair', level: 3, cost: 0, nameKey: 'cosmetic.cross_wing' },
  { id: 'cross_fang', type: 'crosshair', level: 6, cost: 0, nameKey: 'cosmetic.cross_fang' },
  { id: 'cross_moon', type: 'crosshair', level: 8, cost: 200, nameKey: 'cosmetic.cross_moon' },
  { id: 'hud_amber', type: 'hud', level: 1, cost: 0, nameKey: 'cosmetic.hud_amber' },
  { id: 'hud_moss', type: 'hud', level: 2, cost: 150, nameKey: 'cosmetic.hud_moss' },
  { id: 'hud_ice', type: 'hud', level: 5, cost: 220, nameKey: 'cosmetic.hud_ice' },
  { id: 'hud_ink', type: 'hud', level: 7, cost: 300, nameKey: 'cosmetic.hud_ink' },
  { id: 'skin_oak', type: 'weapon', level: 1, cost: 0, nameKey: 'cosmetic.skin_oak' },
  { id: 'skin_rust', type: 'weapon', level: 2, cost: 140, nameKey: 'cosmetic.skin_rust' },
  { id: 'skin_sea', type: 'weapon', level: 4, cost: 180, nameKey: 'cosmetic.skin_sea' },
  { id: 'skin_gold', type: 'weapon', level: 9, cost: 400, nameKey: 'cosmetic.skin_gold' },
  { id: 'map_frostmoor', type: 'map', level: 3, cost: 0, nameKey: 'map.frostmoor' },
  { id: 'mode_chaos', type: 'mode', level: 4, cost: 0, nameKey: 'mode.chaos' },
];

export type UnlockDef = {
  id: string;
  type: 'crosshair' | 'hud' | 'weapon' | 'map' | 'mode';
  level: number;
  cost: number;
  nameKey: string;
};

export const CHALLENGE_POOL: ChallengeDef[] = [
  {
    id: 'streak20',
    nameKey: 'challenge.streak20',
    descKey: 'challenge.streak20.desc',
    metric: 'maxStreakNoMiss',
    target: 20,
    reward: 60,
  },
  {
    id: 'perfect5',
    nameKey: 'challenge.perfect5',
    descKey: 'challenge.perfect5.desc',
    metric: 'maxPerfectStreak',
    target: 5,
    reward: 60,
  },
  {
    id: 'swarm3s',
    nameKey: 'challenge.swarm3s',
    descKey: 'challenge.swarm3s.desc',
    metric: 'swarmClears',
    target: 1,
    reward: 50,
    requireFastSwarm: true,
  },
  {
    id: 'bossClean',
    nameKey: 'challenge.bossClean',
    descKey: 'challenge.bossClean.desc',
    metric: 'bossNoMiss',
    target: 1,
    reward: 80,
  },
  {
    id: 'hiddenAll',
    nameKey: 'challenge.hiddenAll',
    descKey: 'challenge.hiddenAll.desc',
    metric: 'hiddenObjectsFound',
    target: 6,
    reward: 70,
  },
  {
    id: 'acc80',
    nameKey: 'challenge.acc80',
    descKey: 'challenge.acc80.desc',
    metric: 'accuracy',
    target: 0.8,
    reward: 60,
    isRatio: true,
  },
  {
    id: 'chain5',
    nameKey: 'challenge.chain5',
    descKey: 'challenge.chain5.desc',
    metric: 'longestChain',
    target: 5,
    reward: 80,
  },
  {
    id: 'goldStorm',
    nameKey: 'challenge.goldStorm',
    descKey: 'challenge.goldStorm.desc',
    metric: 'goldInStorm',
    target: 1,
    reward: 70,
    isFlag: true,
  },
  {
    id: 'combo15',
    nameKey: 'challenge.combo15',
    descKey: 'challenge.combo15.desc',
    metric: 'bestCombo',
    target: 15,
    reward: 50,
  },
  {
    id: 'score5000',
    nameKey: 'challenge.score5000',
    descKey: 'challenge.score5000.desc',
    metric: 'score',
    target: 5000,
    reward: 60,
  },
  {
    id: 'bossKill',
    nameKey: 'challenge.bossKill',
    descKey: 'challenge.bossKill.desc',
    metric: 'bossesDefeated',
    target: 1,
    reward: 60,
  },
  {
    id: 'perfect20',
    nameKey: 'challenge.perfect20',
    descKey: 'challenge.perfect20.desc',
    metric: 'perfectHits',
    target: 20,
    reward: 60,
  },
];

export type ChallengeDef = {
  id: string;
  nameKey: string;
  descKey: string;
  metric: ChallengeMetric;
  target: number;
  reward: number;
  isRatio?: boolean;
  isFlag?: boolean;
  requireFastSwarm?: boolean;
};

export type ChallengeMetric =
  | 'maxStreakNoMiss'
  | 'maxPerfectStreak'
  | 'swarmClears'
  | 'bossNoMiss'
  | 'hiddenObjectsFound'
  | 'accuracy'
  | 'longestChain'
  | 'goldInStorm'
  | 'bestCombo'
  | 'score'
  | 'bossesDefeated'
  | 'perfectHits';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_blood',
    nameKey: 'ach.first_blood',
    descKey: 'ach.first_blood.desc',
    metric: 'totalHits',
    target: 1,
  },
  {
    id: 'sharpshooter_100',
    nameKey: 'ach.sharpshooter_100',
    descKey: 'ach.sharpshooter_100.desc',
    metric: 'totalHits',
    target: 100,
  },
  {
    id: 'marksman_1000',
    nameKey: 'ach.marksman_1000',
    descKey: 'ach.marksman_1000.desc',
    metric: 'totalHits',
    target: 1000,
  },
  {
    id: 'perfect_10',
    nameKey: 'ach.perfect_10',
    descKey: 'ach.perfect_10.desc',
    metric: 'maxPerfectStreak',
    target: 5,
    perRound: true,
  },
  {
    id: 'combo_20',
    nameKey: 'ach.combo_20',
    descKey: 'ach.combo_20.desc',
    metric: 'bestCombo',
    target: 20,
    perRound: true,
  },
  {
    id: 'combo_50',
    nameKey: 'ach.combo_50',
    descKey: 'ach.combo_50.desc',
    metric: 'bestCombo',
    target: 50,
    perRound: true,
  },
  {
    id: 'rank_s',
    nameKey: 'ach.rank_s',
    descKey: 'ach.rank_s.desc',
    metric: 'rankValue',
    target: 4,
    perRound: true,
  },
  {
    id: 'rank_sss',
    nameKey: 'ach.rank_sss',
    descKey: 'ach.rank_sss.desc',
    metric: 'rankValue',
    target: 6,
    perRound: true,
  },
  {
    id: 'boss_slayer',
    nameKey: 'ach.boss_slayer',
    descKey: 'ach.boss_slayer.desc',
    metric: 'bossesDefeated',
    target: 1,
  },
  {
    id: 'boss_trio',
    nameKey: 'ach.boss_trio',
    descKey: 'ach.boss_trio.desc',
    metric: 'bossKinds',
    target: 3,
  },
  {
    id: 'chain_3',
    nameKey: 'ach.chain_3',
    descKey: 'ach.chain_3.desc',
    metric: 'longestChain',
    target: 3,
  },
  {
    id: 'chain_5',
    nameKey: 'ach.chain_5',
    descKey: 'ach.chain_5.desc',
    metric: 'longestChain',
    target: 5,
  },
  {
    id: 'gold_hunter',
    nameKey: 'ach.gold_hunter',
    descKey: 'ach.gold_hunter.desc',
    metric: 'goldbeaks',
    target: 10,
  },
  {
    id: 'storm_gold',
    nameKey: 'ach.storm_gold',
    descKey: 'ach.storm_gold.desc',
    metric: 'goldInStorm',
    target: 1,
  },
  {
    id: 'hidden_finder',
    nameKey: 'ach.hidden_finder',
    descKey: 'ach.hidden_finder.desc',
    metric: 'hiddenObjectsFound',
    target: 10,
  },
  {
    id: 'swarm_buster',
    nameKey: 'ach.swarm_buster',
    descKey: 'ach.swarm_buster.desc',
    metric: 'swarmClears',
    target: 5,
  },
  {
    id: 'rounds_10',
    nameKey: 'ach.rounds_10',
    descKey: 'ach.rounds_10.desc',
    metric: 'roundsPlayed',
    target: 10,
  },
  {
    id: 'rounds_50',
    nameKey: 'ach.rounds_50',
    descKey: 'ach.rounds_50.desc',
    metric: 'roundsPlayed',
    target: 50,
  },
  {
    id: 'every_map',
    nameKey: 'ach.every_map',
    descKey: 'ach.every_map.desc',
    metric: 'mapsPlayed',
    target: 3,
  },
  {
    id: 'every_mode',
    nameKey: 'ach.every_mode',
    descKey: 'ach.every_mode.desc',
    metric: 'modesPlayed',
    target: 6,
  },
  {
    id: 'acc_90',
    nameKey: 'ach.acc_90',
    descKey: 'ach.acc_90.desc',
    metric: 'accuracy',
    target: 0.9,
    isRatio: true,
    perRound: true,
  },
  {
    id: 'no_miss_round',
    nameKey: 'ach.no_miss_round',
    descKey: 'ach.no_miss_round.desc',
    metric: 'cleanRounds',
    target: 1,
  },
  {
    id: 'score_10000',
    nameKey: 'ach.score_10000',
    descKey: 'ach.score_10000.desc',
    metric: 'bestScore',
    target: 10000,
  },
  {
    id: 'level_5',
    nameKey: 'ach.level_5',
    descKey: 'ach.level_5.desc',
    metric: 'level',
    target: 5,
  },
  {
    id: 'level_10',
    nameKey: 'ach.level_10',
    descKey: 'ach.level_10.desc',
    metric: 'level',
    target: 10,
  },
];

export type AchievementDef = {
  id: string;
  nameKey: string;
  descKey: string;
  metric: AchievementMetric;
  target: number;
  isRatio?: boolean;
  /** Bedingung muss innerhalb einer einzelnen Runde erfüllt worden sein. */
  perRound?: boolean;
};

export type AchievementMetric =
  | 'totalHits'
  | 'maxPerfectStreak'
  | 'bestCombo'
  | 'rankValue'
  | 'bossesDefeated'
  | 'bossKinds'
  | 'longestChain'
  | 'goldbeaks'
  | 'goldInStorm'
  | 'hiddenObjectsFound'
  | 'swarmClears'
  | 'roundsPlayed'
  | 'mapsPlayed'
  | 'modesPlayed'
  | 'accuracy'
  | 'cleanRounds'
  | 'bestScore'
  | 'level';

export const REACTION_FAST_MS = 500;
