/** Data-driven mini-boss definitions. Pure, engine-agnostic. */

export type MiniBossId = 'panzer-moorvogel' | 'akrobat-vogel' | 'nacht-schleier';

/** Movement pattern of a phase. */
export type MiniBossPattern = 'sweep' | 'zigzag' | 'drift';

export interface MiniBossPhase {
  /** Movement speed multiplier for this phase (bounded). */
  speedScale: number;
  pattern: MiniBossPattern;
  /** Periodic dive swoops on top of the pattern (armored bird). */
  dive?: boolean;
  /** Orbiting illusion decoys accompany the boss (night bird). */
  illusion?: boolean;
}

export interface MiniBossDefinition {
  id: MiniBossId;
  /** i18n key of the localized label. */
  labelKey: string;
  /** Total hit points until defeat. */
  maxHits: number;
  /** World-space hitbox radius at scale 1. */
  hitboxRadius: number;
  /** Visual size multiplier. */
  size: number;
  /** Base reward score for defeating the boss. */
  baseScore: number;
  /** Phase tables, ordered from full HP to low HP. */
  phases: MiniBossPhase[];
  /** Intro fly-in duration in ms (spectacular, invulnerable). */
  introMs: number;
  /** Bonus round time in ms awarded on defeat. */
  rewardBonusMs: number;
}

export const MINIBOSS_BOUNDS = {
  minPhases: 2,
  maxSpeedScale: 1.6,
  minIntroMs: 1200,
  maxIntroMs: 2600,
  maxDecoys: 2,
} as const;

export const MINI_BOSS_DEFINITIONS: Record<MiniBossId, MiniBossDefinition> = {
  'panzer-moorvogel': {
    id: 'panzer-moorvogel',
    labelKey: 'miniboss.panzer-moorvogel.label',
    maxHits: 12,
    hitboxRadius: 34,
    size: 2.2,
    baseScore: 400,
    introMs: 2000,
    rewardBonusMs: 3000,
    phases: [
      { speedScale: 0.8, pattern: 'sweep' },
      { speedScale: 1.0, pattern: 'sweep', dive: true },
      { speedScale: 1.2, pattern: 'sweep', dive: true },
    ],
  },
  'akrobat-vogel': {
    id: 'akrobat-vogel',
    labelKey: 'miniboss.akrobat-vogel.label',
    maxHits: 8,
    hitboxRadius: 22,
    size: 1.4,
    baseScore: 350,
    introMs: 1500,
    rewardBonusMs: 2500,
    phases: [
      { speedScale: 0.9, pattern: 'zigzag' },
      { speedScale: 1.2, pattern: 'zigzag' },
      { speedScale: 1.5, pattern: 'zigzag', dive: true },
    ],
  },
  'nacht-schleier': {
    id: 'nacht-schleier',
    labelKey: 'miniboss.nacht-schleier.label',
    maxHits: 10,
    hitboxRadius: 26,
    size: 1.8,
    baseScore: 450,
    introMs: 2200,
    rewardBonusMs: 3500,
    phases: [
      { speedScale: 0.8, pattern: 'drift', illusion: true },
      { speedScale: 1.0, pattern: 'drift', illusion: true },
      { speedScale: 1.15, pattern: 'drift', illusion: true },
    ],
  },
};

export const MINI_BOSS_IDS = Object.keys(MINI_BOSS_DEFINITIONS) as MiniBossId[];

export interface MiniBossDefinitionError {
  id: MiniBossId;
  message: string;
}

/** Validates the registry against MINIBOSS_BOUNDS; returns error list. */
export function validateMiniBossDefinitions(): MiniBossDefinitionError[] {
  const errors: MiniBossDefinitionError[] = [];
  const ids = new Set<string>();
  const labelKeys = new Set<string>();

  for (const id of MINI_BOSS_IDS) {
    const def = MINI_BOSS_DEFINITIONS[id];
    const push = (message: string): void => {
      errors.push({ id, message });
    };

    if (ids.has(def.id)) push(`duplicate id ${def.id}`);
    ids.add(def.id);
    if (labelKeys.has(def.labelKey)) push(`duplicate labelKey ${def.labelKey}`);
    labelKeys.add(def.labelKey);

    if (def.maxHits < 3) push(`maxHits ${def.maxHits} < 3`);
    if (def.hitboxRadius <= 0) push(`hitboxRadius ${def.hitboxRadius} <= 0`);
    if (def.size <= 0) push(`size ${def.size} <= 0`);
    if (def.baseScore <= 0) push(`baseScore ${def.baseScore} <= 0`);
    if (def.introMs < MINIBOSS_BOUNDS.minIntroMs || def.introMs > MINIBOSS_BOUNDS.maxIntroMs) {
      push(`introMs ${def.introMs} out of bounds`);
    }
    if (def.rewardBonusMs <= 0) push(`rewardBonusMs ${def.rewardBonusMs} <= 0`);
    if (def.phases.length < MINIBOSS_BOUNDS.minPhases) {
      push(`phases ${def.phases.length} < ${MINIBOSS_BOUNDS.minPhases}`);
    }
    for (const [i, phase] of def.phases.entries()) {
      if (phase.speedScale <= 0 || phase.speedScale > MINIBOSS_BOUNDS.maxSpeedScale) {
        push(`phase ${i} speedScale ${phase.speedScale} out of bounds`);
      }
      if (!['sweep', 'zigzag', 'drift'].includes(phase.pattern)) {
        push(`phase ${i} unknown pattern ${phase.pattern}`);
      }
    }
  }

  if (MINI_BOSS_IDS.length < 3) errors.push({ id: 'panzer-moorvogel', message: 'fewer than 3 bosses' });
  return errors;
}