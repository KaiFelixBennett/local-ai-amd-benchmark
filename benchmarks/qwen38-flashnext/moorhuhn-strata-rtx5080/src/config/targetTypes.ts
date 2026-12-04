import type { EventId, TargetTypeId } from '../types';

/** Datengetriebene Definition aller Zielarten. */

export type PathKind =
  | 'straight'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'zigzag'
  | 'hover'
  | 'formation'
  | 'depthSwoop';

export type DecoyPenalty = 'comboCut' | 'timeLoss' | 'scoreLoss';

export interface TargetTypeDef {
  id: TargetTypeId;
  baseScore: number;
  /** Trefferradius in px bei Skalierung 1 (Hitbox kreisförmig) */
  hitRadius: number;
  /** innere Perfect-Radius-Norm (relativ zu hitRadius) */
  perfectNorm: number;
  /** Basisflugtempx in px/s bei Schwierigkeit 1 (1280px-Breitskala) */
  speed: number;
  size: number; // Darstellungsskalierung
  armor: number; // zusätzliche Treffer nötig
  weight: number; // Spawn-Gewicht (0 = nur über Events/Ketten)
  maxActive: number;
  paths: PathKind[];
  /** nur aktiv während bestimmter Events */
  eventOnly?: EventId[];
  /** Reaktionstabelle für Humor: Flucht, Sturz, Konfetti … */
  onDeath: 'puff' | 'featherBurst' | 'spinOut' | 'drop' | 'confetti' | 'poof' | 'shatter';
  decoyPenalty?: DecoyPenalty;
  /** Punkte-Label-Override (Täuscher zeigt falschen Wert) */
  displayedScoreOverride?: number;
  sfxSet: 'normal' | 'small' | 'big' | 'gold' | 'ghost' | 'metal';
  colorblindSafe: boolean;
  /** Karten-Exklusivität (undefined = überall) */
  mapExclusive?: 'moor' | 'cliffs' | 'moonmire';
}

export const TARGET_DEFS: Record<TargetTypeId, TargetTypeDef> = {
  flatterer: {
    id: 'flatterer',
    baseScore: 100,
    hitRadius: 34,
    perfectNorm: 0.34,
    speed: 170,
    size: 1,
    armor: 0,
    weight: 34,
    maxActive: 4,
    paths: ['straight', 'bezier', 'sine', 'hover'],
    onDeath: 'featherBurst',
    sfxSet: 'normal',
    colorblindSafe: true,
  },
  quickfeather: {
    id: 'quickfeather',
    baseScore: 180,
    hitRadius: 22,
    perfectNorm: 0.4,
    speed: 430,
    size: 0.72,
    armor: 0,
    weight: 16,
    maxActive: 3,
    paths: ['straight', 'zigzag', 'dive'],
    onDeath: 'puff',
    sfxSet: 'small',
    colorblindSafe: true,
  },
  corkscrew: {
    id: 'corkscrew',
    baseScore: 220,
    hitRadius: 26,
    perfectNorm: 0.36,
    speed: 260,
    size: 0.85,
    armor: 0,
    weight: 12,
    maxActive: 3,
    paths: ['sine', 'spiral', 'bezier'],
    onDeath: 'spinOut',
    sfxSet: 'normal',
    colorblindSafe: true,
  },
  armored: {
    id: 'armored',
    baseScore: 420,
    hitRadius: 40,
    perfectNorm: 0.3,
    speed: 120,
    size: 1.18,
    armor: 2,
    weight: 9,
    maxActive: 2,
    paths: ['straight', 'hover', 'bezier'],
    onDeath: 'shatter',
    sfxSet: 'metal',
    colorblindSafe: true,
  },
  goldbill: {
    id: 'goldbill',
    baseScore: 900,
    hitRadius: 30,
    perfectNorm: 0.3,
    speed: 320,
    size: 0.95,
    armor: 0,
    weight: 2.2,
    maxActive: 1,
    paths: ['bezier', 'depthSwoop', 'zigzag'],
    onDeath: 'confetti',
    sfxSet: 'gold',
    colorblindSafe: true,
  },
  fogwhisper: {
    id: 'fogwhisper',
    baseScore: 340,
    hitRadius: 30,
    perfectNorm: 0.34,
    speed: 150,
    size: 0.95,
    armor: 0,
    weight: 7,
    maxActive: 2,
    paths: ['hover', 'sine', 'bezier'],
    onDeath: 'poof',
    sfxSet: 'ghost',
    colorblindSafe: false,
  },
  decoy: {
    id: 'decoy',
    baseScore: -300,
    hitRadius: 32,
    perfectNorm: 0.5,
    speed: 200,
    size: 0.95,
    armor: 0,
    weight: 6,
    maxActive: 2,
    paths: ['bezier', 'hover'],
    onDeath: 'drop',
    decoyPenalty: 'comboCut',
    displayedScoreOverride: 800,
    sfxSet: 'normal',
    colorblindSafe: false,
  },
  swarm: {
    id: 'swarm',
    baseScore: 80,
    hitRadius: 20,
    perfectNorm: 0.42,
    speed: 240,
    size: 0.6,
    armor: 0,
    weight: 10,
    maxActive: 12,
    paths: ['formation'],
    onDeath: 'puff',
    sfxSet: 'small',
    colorblindSafe: true,
  },
  glider: {
    id: 'glider',
    baseScore: 260,
    hitRadius: 36,
    perfectNorm: 0.32,
    speed: 200,
    size: 1,
    armor: 0,
    weight: 8,
    maxActive: 2,
    paths: ['depthSwoop'],
    onDeath: 'featherBurst',
    sfxSet: 'normal',
    colorblindSafe: true,
  },
  stormbird: {
    id: 'stormbird',
    baseScore: 380,
    hitRadius: 32,
    perfectNorm: 0.32,
    speed: 300,
    size: 1,
    armor: 0,
    weight: 0,
    maxActive: 4,
    paths: ['straight', 'zigzag', 'sine', 'depthSwoop'],
    eventOnly: ['storm', 'wind', 'rainfront', 'featherstorm', 'tidesurge'],
    onDeath: 'featherBurst',
    sfxSet: 'normal',
    colorblindSafe: true,
  },
  reedpiper: {
    id: 'reedpiper',
    baseScore: 160,
    hitRadius: 24,
    perfectNorm: 0.36,
    speed: 210,
    size: 0.75,
    armor: 0,
    weight: 9,
    maxActive: 3,
    paths: ['hover', 'zigzag', 'straight'],
    onDeath: 'puff',
    sfxSet: 'small',
    colorblindSafe: true,
    mapExclusive: 'moor',
  },
  cliffdasher: {
    id: 'cliffdasher',
    baseScore: 300,
    hitRadius: 26,
    perfectNorm: 0.34,
    speed: 480,
    size: 0.85,
    armor: 0,
    weight: 8,
    maxActive: 3,
    paths: ['dive', 'zigzag', 'straight'],
    onDeath: 'spinOut',
    sfxSet: 'small',
    colorblindSafe: true,
    mapExclusive: 'cliffs',
  },
  moonwing: {
    id: 'moonwing',
    baseScore: 450,
    hitRadius: 30,
    perfectNorm: 0.3,
    speed: 180,
    size: 1,
    armor: 0,
    weight: 5,
    maxActive: 2,
    paths: ['hover', 'sine', 'depthSwoop'],
    onDeath: 'poof',
    sfxSet: 'ghost',
    colorblindSafe: false,
    mapExclusive: 'moonmire',
  },
};

export const BASE_SPEED_REF = 480; // für speedNorm-Normalisierung

export function targetSpeedNorm(def: TargetTypeDef): number {
  return Math.min(1, def.speed / BASE_SPEED_REF);
}
