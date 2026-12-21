/**
 * Audio contract shared by the game and the procedural audio engine.
 * All sounds are synthesised at runtime with the Web Audio API – no files.
 */
import type { MapId } from '../game/types';

export const SFX_IDS = [
  // weapon
  'shot',
  'shotEmpty',
  'reloadStart',
  'shellInsert',
  'reloadEnd',
  // hits & scoring
  'hit',
  'hitPerfect',
  'hitArmor',
  'armorBreak',
  'featherPoof',
  'fleeFlap',
  'comboUp',
  'comboMilestone',
  'comboLost',
  'streak',
  'perfectStreak',
  'multikill',
  'swarmBonus',
  'trickshot',
  'longshot',
  'goldSpawn',
  'goldHit',
  'prank',
  'balloonPop',
  'timeBonus',
  'multiplierStart',
  // round flow
  'eventAnnounce',
  'eventEnd',
  'roundStart',
  'roundEnd',
  'timeWarning',
  'slowmoIn',
  'slowmoOut',
  'whoosh',
  // bosses
  'bossIntro',
  'bossHit',
  'bossPhase',
  'bossDefeat',
  'bossEscape',
  // environment
  'bell',
  'clank',
  'woodCrack',
  'woodFall',
  'splash',
  'pumpkinSplat',
  'sporePuff',
  'windmillSpin',
  'lanternOn',
  'ropeSnap',
  'bucketFall',
  'frogCroak',
  'scarecrowRustle',
  'glassBreak',
  'cartRoll',
  'crash',
  'thunder',
  'lighthouseOn',
  'weathervaneSpin',
  'buoyBell',
  'crateBreak',
  'flagFlap',
  'crabPinch',
  'wispPop',
  'fireflyBurst',
  'runeGlow',
  'eclipse',
  'chainStation',
  'secretFound',
  // meta / ui
  'achievement',
  'levelUp',
  'record',
  'countTick',
  'rankStamp',
  'uiHover',
  'uiClick',
  'uiBack',
  'uiToggle',
  'uiDenied',
  'purchase',
] as const;

export type SfxId = (typeof SFX_IDS)[number];

/** Character voices for the birds – each type squawks differently. */
export const VOICE_IDS = [
  'flatterer',
  'swift',
  'cork',
  'armor',
  'gold',
  'mist',
  'trickster',
  'swarm',
  'glider',
  'storm',
  'hopper',
  'gull',
  'owl',
  'balloon',
  'bossColossus',
  'bossAcrobat',
  'bossOwl',
] as const;

export type VoiceId = (typeof VOICE_IDS)[number];

/** What the voice is expressing. */
export type VoiceMood = 'call' | 'hit' | 'panic' | 'taunt';

export type MusicTrackId = 'menu' | MapId | 'zen' | 'boss' | 'results';

export type MusicStingId = 'event' | 'boss' | 'record' | 'finale' | 'rankGood' | 'rankBad' | 'levelUp';

export interface PlayOptions {
  /** Playback-rate like multiplier, 1 = natural. */
  pitch?: number;
  /** Linear gain multiplier 0..1+ */
  volume?: number;
  /** Stereo pan -1 (left) .. 1 (right) */
  pan?: number;
  /** Variant index for sounds that have deterministic variations. */
  variant?: number;
}

export interface WeatherMix {
  wind: number;
  rain: number;
  storm: number;
  frogs: number;
  night: number;
  waves: number;
}

export interface VolumeSettings {
  master: number;
  music: number;
  sfx: number;
  ambience: number;
}
