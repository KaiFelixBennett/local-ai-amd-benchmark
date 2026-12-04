/** Mini-boss definitions: rare, staged duels with their own music and payoff. */

import type { TargetPalette } from './targets';

export type BossPattern = 'sweep' | 'figure8' | 'charge' | 'cloak' | 'illusion' | 'divebomb';

export interface BossPhase {
  hp: number;
  pattern: BossPattern;
  speedScale: number;
  /** spawn a support flock when the phase starts */
  escort?: { kind: 'schwarm' | 'schnellfeder' | 'nebelfluesterer' | 'sturmvogel'; count: number };
  illusionClones?: number;
  announceKey?: string;
  armorPlates?: number;
}

export interface MiniBossDef {
  id: 'panzermoorvogel' | 'akrobat' | 'nachtvogel';
  nameKey: string;
  blurbKey: string;
  introMs: number;
  outroMs: number;
  baseScore: number;
  perHitScore: number;
  perfectScore: number;
  scale: number;
  hitRadius: number;
  weakSpotRadiusRatio: number;
  palette: TargetPalette;
  armorColor: string;
  phases: BossPhase[];
  patterns: BossPattern[];
  soundSet: 'bossarmour' | 'bossfast' | 'bossnight';
  accentColor: string;
  icon: string;
  humor: { intro: string[]; phase: string[]; death: string[] };
  /** minimum round progress before this boss may appear */
  minProgress: number;
  preferMaps?: string[];
  reward: { xp: number; coins: number; timeSec?: number; multiplier?: number };
}

export const MINI_BOSSES: MiniBossDef[] = [
  {
    id: 'panzermoorvogel',
    nameKey: 'boss.panzermoorvogel',
    blurbKey: 'boss.panzermoorvogel.blurb',
    introMs: 2600,
    outroMs: 2200,
    baseScore: 2600,
    perHitScore: 180,
    perfectScore: 420,
    scale: 2.15,
    hitRadius: 96,
    weakSpotRadiusRatio: 0.42,
    armorColor: '#98a3b4',
    palette: {
      body: '#6b6f55',
      belly: '#d6d8bd',
      wing: '#535740',
      wingTip: '#3b3f2c',
      beak: '#e8b54a',
      head: '#616549',
      accent: '#c4b98a',
      outline: '#20241a',
      eye: '#14170f',
      glow: '#ffd98a',
    },
    phases: [
      {
        hp: 4,
        pattern: 'sweep',
        speedScale: 0.75,
        armorPlates: 3,
        announceKey: 'boss.phase.armour',
        escort: { kind: 'schwarm', count: 4 },
      },
      {
        hp: 4,
        pattern: 'charge',
        speedScale: 1.15,
        armorPlates: 1,
        announceKey: 'boss.phase.rage',
      },
    ],
    patterns: ['sweep', 'charge'],
    soundSet: 'bossarmour',
    accentColor: '#c4b98a',
    icon: '🛡️',
    humor: {
      intro: ['boss.panzermoorvogel.intro1', 'boss.panzermoorvogel.intro2'],
      phase: ['boss.panzermoorvogel.phase1'],
      death: ['boss.panzermoorvogel.death1', 'boss.panzermoorvogel.death2'],
    },
    minProgress: 0.45,
    reward: { xp: 220, coins: 140, timeSec: 5, multiplier: 1.5 },
  },
  {
    id: 'akrobat',
    nameKey: 'boss.akrobat',
    blurbKey: 'boss.akrobat.blurb',
    introMs: 2200,
    outroMs: 2000,
    baseScore: 3200,
    perHitScore: 220,
    perfectScore: 520,
    scale: 1.7,
    hitRadius: 68,
    weakSpotRadiusRatio: 0.34,
    armorColor: '#00000000',
    palette: {
      body: '#c8524f',
      belly: '#ffd9c0',
      wing: '#a23a3c',
      wingTip: '#7c2729',
      beak: '#ffd166',
      head: '#bb4a48',
      accent: '#ff9a8a',
      outline: '#33100f',
      eye: '#210a09',
      glow: '#ffb0a0',
    },
    phases: [
      { hp: 3, pattern: 'figure8', speedScale: 1.5, announceKey: 'boss.phase.acrobat' },
      {
        hp: 3,
        pattern: 'divebomb',
        speedScale: 1.95,
        announceKey: 'boss.phase.spin',
        escort: { kind: 'schnellfeder', count: 3 },
      },
    ],
    patterns: ['figure8', 'divebomb'],
    soundSet: 'bossfast',
    accentColor: '#ff9a8a',
    icon: '🤸',
    humor: {
      intro: ['boss.akrobat.intro1', 'boss.akrobat.intro2'],
      phase: ['boss.akrobat.phase1'],
      death: ['boss.akrobat.death1'],
    },
    minProgress: 0.5,
    reward: { xp: 260, coins: 160, timeSec: 4, multiplier: 1.6 },
  },
  {
    id: 'nachtvogel',
    nameKey: 'boss.nachtvogel',
    blurbKey: 'boss.nachtvogel.blurb',
    introMs: 2800,
    outroMs: 2400,
    baseScore: 3800,
    perHitScore: 260,
    perfectScore: 640,
    scale: 1.95,
    hitRadius: 80,
    weakSpotRadiusRatio: 0.36,
    armorColor: '#00000000',
    palette: {
      body: '#4b3f6b',
      belly: '#cfd0ef',
      wing: '#372e50',
      wingTip: '#241e38',
      beak: '#e6ddff',
      head: '#443a61',
      accent: '#b7a0ff',
      outline: '#171126',
      eye: '#0d0916',
      glow: '#c8b4ff',
    },
    phases: [
      {
        hp: 3,
        pattern: 'cloak',
        speedScale: 0.9,
        announceKey: 'boss.phase.cloak',
        illusionClones: 2,
      },
      {
        hp: 3,
        pattern: 'illusion',
        speedScale: 1.3,
        announceKey: 'boss.phase.illusion',
        illusionClones: 3,
        escort: { kind: 'nebelfluesterer', count: 2 },
      },
    ],
    patterns: ['cloak', 'illusion'],
    soundSet: 'bossnight',
    accentColor: '#b7a0ff',
    icon: '🌑',
    humor: {
      intro: ['boss.nachtvogel.intro1', 'boss.nachtvogel.intro2'],
      phase: ['boss.nachtvogel.phase1'],
      death: ['boss.nachtvogel.death1'],
    },
    minProgress: 0.55,
    preferMaps: ['mondbruch', 'nebelmoor'],
    reward: { xp: 320, coins: 200, timeSec: 6, multiplier: 1.8 },
  },
];

export const BOSS_BY_ID = new Map(MINI_BOSSES.map((b) => [b.id, b]));
