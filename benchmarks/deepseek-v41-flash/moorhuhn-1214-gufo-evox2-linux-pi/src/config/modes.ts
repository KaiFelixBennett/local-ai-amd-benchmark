export const MODE_IDS = ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen', 'tutorial'] as const;
export type ModeId = (typeof MODE_IDS)[number];
export type PublicModeId = Exclude<ModeId, 'tutorial'>;

export const PUBLIC_MODE_IDS: readonly PublicModeId[] = [
  'classic',
  'blitz',
  'precision',
  'endless',
  'daily',
  'zen',
];

export interface ModeConfig {
  id: ModeId;
  nameKey: string;
  descKey: string;
  icon: string;
  durationMs: number | null;
  unlockLevel: number;
  endless: boolean;
  deterministic: boolean;
  hidden?: boolean;
  magazineSize: number;
  reloadMs: number;
  autoReload: boolean;
  reserveAmmo: number | null;
  spawnIntervalMinMs: number;
  spawnIntervalMaxMs: number;
  spawnRateBase: number;
  maxTargets: number;
  comboWindowMs: number;
  missComboPenalty: number;
  comboStep: number;
  maxMultiplier: number;
  scoreFactor: number;
  rankScale: number;
  bossEnabled: boolean;
  eventCount: number;
  tutorial: boolean;
}

export const MODE_CONFIGS: Record<ModeId, ModeConfig> = {
  classic: {
    id: 'classic',
    nameKey: 'mode.classic',
    descKey: 'mode.classic.desc',
    icon: '◎',
    durationMs: 120_000,
    unlockLevel: 0,
    endless: false,
    deterministic: false,
    magazineSize: 6,
    reloadMs: 1150,
    autoReload: true,
    reserveAmmo: null,
    spawnIntervalMinMs: 540,
    spawnIntervalMaxMs: 1080,
    spawnRateBase: 1,
    maxTargets: 11,
    comboWindowMs: 3300,
    missComboPenalty: 2,
    comboStep: 0.12,
    maxMultiplier: 8,
    scoreFactor: 1,
    rankScale: 1,
    bossEnabled: true,
    eventCount: 3,
    tutorial: false,
  },
  blitz: {
    id: 'blitz',
    nameKey: 'mode.blitz',
    descKey: 'mode.blitz.desc',
    icon: 'ϟ',
    durationMs: 60_000,
    unlockLevel: 2,
    endless: false,
    deterministic: false,
    magazineSize: 6,
    reloadMs: 900,
    autoReload: true,
    reserveAmmo: null,
    spawnIntervalMinMs: 290,
    spawnIntervalMaxMs: 620,
    spawnRateBase: 1.35,
    maxTargets: 14,
    comboWindowMs: 2100,
    missComboPenalty: 3,
    comboStep: 0.16,
    maxMultiplier: 12,
    scoreFactor: 0.9,
    rankScale: 0.82,
    bossEnabled: false,
    eventCount: 2,
    tutorial: false,
  },
  precision: {
    id: 'precision',
    nameKey: 'mode.precision',
    descKey: 'mode.precision.desc',
    icon: '✛',
    durationMs: 105_000,
    unlockLevel: 3,
    endless: false,
    deterministic: false,
    magazineSize: 6,
    reloadMs: 1350,
    autoReload: false,
    reserveAmmo: 18,
    spawnIntervalMinMs: 680,
    spawnIntervalMaxMs: 1250,
    spawnRateBase: 0.82,
    maxTargets: 7,
    comboWindowMs: 3900,
    missComboPenalty: 1,
    comboStep: 0.13,
    maxMultiplier: 8,
    scoreFactor: 1.1,
    rankScale: 0.94,
    bossEnabled: true,
    eventCount: 2,
    tutorial: false,
  },
  endless: {
    id: 'endless',
    nameKey: 'mode.endless',
    descKey: 'mode.endless.desc',
    icon: '∞',
    durationMs: null,
    unlockLevel: 5,
    endless: true,
    deterministic: false,
    magazineSize: 6,
    reloadMs: 1100,
    autoReload: true,
    reserveAmmo: null,
    spawnIntervalMinMs: 520,
    spawnIntervalMaxMs: 1000,
    spawnRateBase: 0.96,
    maxTargets: 12,
    comboWindowMs: 3000,
    missComboPenalty: 2,
    comboStep: 0.12,
    maxMultiplier: 10,
    scoreFactor: 1,
    rankScale: 1.35,
    bossEnabled: true,
    eventCount: 99,
    tutorial: false,
  },
  daily: {
    id: 'daily',
    nameKey: 'mode.daily',
    descKey: 'mode.daily.desc',
    icon: '◈',
    durationMs: 120_000,
    unlockLevel: 6,
    endless: false,
    deterministic: true,
    magazineSize: 6,
    reloadMs: 1100,
    autoReload: true,
    reserveAmmo: null,
    spawnIntervalMinMs: 540,
    spawnIntervalMaxMs: 1060,
    spawnRateBase: 1,
    maxTargets: 11,
    comboWindowMs: 3200,
    missComboPenalty: 2,
    comboStep: 0.12,
    maxMultiplier: 8,
    scoreFactor: 1,
    rankScale: 1,
    bossEnabled: true,
    eventCount: 3,
    tutorial: false,
  },
  zen: {
    id: 'zen',
    nameKey: 'mode.zen',
    descKey: 'mode.zen.desc',
    icon: '☁',
    durationMs: 180_000,
    unlockLevel: 0,
    endless: false,
    deterministic: false,
    magazineSize: 6,
    reloadMs: 1250,
    autoReload: true,
    reserveAmmo: null,
    spawnIntervalMinMs: 900,
    spawnIntervalMaxMs: 1550,
    spawnRateBase: 0.58,
    maxTargets: 6,
    comboWindowMs: 5200,
    missComboPenalty: 1,
    comboStep: 0.1,
    maxMultiplier: 6,
    scoreFactor: 0.85,
    rankScale: 1.5,
    bossEnabled: false,
    eventCount: 1,
    tutorial: false,
  },
  tutorial: {
    id: 'tutorial',
    nameKey: 'mode.tutorial',
    descKey: 'mode.tutorial.desc',
    icon: '✎',
    durationMs: null,
    unlockLevel: 0,
    endless: false,
    deterministic: false,
    hidden: true,
    magazineSize: 6,
    reloadMs: 1200,
    autoReload: false,
    reserveAmmo: null,
    spawnIntervalMinMs: 1650,
    spawnIntervalMaxMs: 1900,
    spawnRateBase: 0.5,
    maxTargets: 2,
    comboWindowMs: 5000,
    missComboPenalty: 0,
    comboStep: 0.1,
    maxMultiplier: 4,
    scoreFactor: 0,
    rankScale: 1,
    bossEnabled: false,
    eventCount: 0,
    tutorial: true,
  },
};

export const MODE_CONFIG_LIST: readonly ModeConfig[] = PUBLIC_MODE_IDS.map((id) => MODE_CONFIGS[id]);
