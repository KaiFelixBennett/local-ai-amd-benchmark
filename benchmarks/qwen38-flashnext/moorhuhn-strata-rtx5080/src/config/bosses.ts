import type { BossId } from '../types';

export interface BossDef {
  id: BossId;
  hp: number;
  armorSegments: number; // Panzerung: erste N Treffer zählen halb
  score: number;
  size: number; // Darstellungsskalierung
  speed: number;
  hitRadius: number;
  pattern: 'armored' | 'acrobat' | 'night';
  phases: number; // Phasenwechsel bei HP-Fraktionen
  minElapsedFrac: number; // frühester Spawn
  chance: number; // Anlasswahrscheinlichkeit pro Eventfenster
  sfxSet: 'metal' | 'normal' | 'ghost';
}

export const BOSS_DEFS: Record<BossId, BossDef> = {
  bossArmored: {
    id: 'bossArmored',
    hp: 12,
    armorSegments: 4,
    score: 4000,
    size: 2.1,
    speed: 140,
    hitRadius: 72,
    pattern: 'armored',
    phases: 3,
    minElapsedFrac: 0.45,
    chance: 0.5,
    sfxSet: 'metal',
  },
  bossAcrobat: {
    id: 'bossAcrobat',
    hp: 10,
    armorSegments: 0,
    score: 4600,
    size: 1.6,
    speed: 420,
    hitRadius: 52,
    pattern: 'acrobat',
    phases: 3,
    minElapsedFrac: 0.5,
    chance: 0.4,
    sfxSet: 'normal',
  },
  bossNight: {
    id: 'bossNight',
    hp: 14,
    armorSegments: 2,
    score: 5200,
    size: 1.9,
    speed: 240,
    hitRadius: 64,
    pattern: 'night',
    phases: 3,
    minElapsedFrac: 0.5,
    chance: 0.4,
    sfxSet: 'ghost',
  },
};
