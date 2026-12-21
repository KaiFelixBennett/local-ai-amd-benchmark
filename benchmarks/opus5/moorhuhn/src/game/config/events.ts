/**
 * Dynamic round events. Each event is announced, changes visuals, soundscape and
 * mechanics through a declarative effect block interpreted by the EventDirector.
 */
import type { MusicStingId, SfxId, WeatherMix } from '../../audio/ids';
import type { EventId, TargetTypeId } from '../types';

export interface ScriptedSpawn {
  type: TargetTypeId;
  count: number;
  /** Seconds between individual spawns (0 = formation at once). */
  interval: number;
  delay: number;
  /** Visual variant. */
  variant?: number;
  /** Entry from the bottom (e.g. out of the reeds). */
  fromBottom?: boolean;
  formation?: boolean;
}

export interface EventEffects {
  spawnRateMul: number;
  speedMul: number;
  /** Additional horizontal wind (px/s). Sign chosen at runtime. */
  wind: number;
  gusts: boolean;
  fog: number;
  darkness: number;
  /** Colour grading tint applied to the world. */
  tint: number | null;
  rain: number;
  lightning: boolean;
  timeScale: number;
  scoreMultiplier: number;
  typeWeights: Partial<Record<TargetTypeId, number>>;
  scripted: readonly ScriptedSpawn[];
  musicBoost: number;
  weather: Partial<WeatherMix>;
  feathers: boolean;
  fireflies: boolean;
  frogs: boolean;
  spotlight: boolean;
}

export interface EventDef {
  id: EventId;
  durationSec: number;
  /** Seconds the banner is shown before the effects start. */
  leadInSec: number;
  sting: MusicStingId;
  sfx: SfxId;
  /** CSS colour for the announcement banner. */
  color: string;
  effects: EventEffects;
  /** Whether the event may appear in calm modes (zen). */
  calm: boolean;
}

const NONE: EventEffects = {
  spawnRateMul: 1,
  speedMul: 1,
  wind: 0,
  gusts: false,
  fog: 0,
  darkness: 0,
  tint: null,
  rain: 0,
  lightning: false,
  timeScale: 1,
  scoreMultiplier: 1,
  typeWeights: {},
  scripted: [],
  musicBoost: 0,
  weather: {},
  feathers: false,
  fireflies: false,
  frogs: false,
  spotlight: false,
};

const fx = (partial: Partial<EventEffects>): EventEffects => ({ ...NONE, ...partial });

export const EVENTS: Record<EventId, EventDef> = {
  fog: {
    id: 'fog',
    durationSec: 16,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'eventAnnounce',
    color: '#c9c2e8',
    calm: true,
    effects: fx({
      fog: 0.62,
      speedMul: 0.94,
      typeWeights: { nebelfluesterer: 4, goldschnabel: 1.4 },
      weather: { wind: 0.2 },
    }),
  },
  crosswind: {
    id: 'crosswind',
    durationSec: 14,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'eventAnnounce',
    color: '#9ed6e0',
    calm: false,
    effects: fx({
      wind: 240,
      gusts: true,
      speedMul: 1.05,
      typeWeights: { kurvensegler: 2 },
      weather: { wind: 0.9 },
      musicBoost: 0.1,
    }),
  },
  thunderstorm: {
    id: 'thunderstorm',
    durationSec: 18,
    leadInSec: 2,
    sting: 'event',
    sfx: 'thunder',
    color: '#7d8cc4',
    calm: false,
    effects: fx({
      darkness: 0.38,
      rain: 0.95,
      lightning: true,
      wind: 140,
      gusts: true,
      scoreMultiplier: 1.25,
      typeWeights: { sturmvogel: 1.5, goldschnabel: 1.3 },
      weather: { rain: 1, storm: 1, wind: 0.7 },
      musicBoost: 0.2,
      tint: 0x9aa8d8,
    }),
  },
  goldenSwarm: {
    id: 'goldenSwarm',
    durationSec: 10,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'goldSpawn',
    color: '#f2c14e',
    calm: true,
    effects: fx({
      scoreMultiplier: 1.5,
      spawnRateMul: 0.6,
      scripted: [
        { type: 'schwarmvogel', count: 6, interval: 0, delay: 0.2, variant: 1, formation: true },
        { type: 'schwarmvogel', count: 6, interval: 0, delay: 4.5, variant: 1, formation: true },
      ],
      tint: 0xffe3a0,
      musicBoost: 0.15,
    }),
  },
  fullMoon: {
    id: 'fullMoon',
    durationSec: 16,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'runeGlow',
    color: '#b9c8ff',
    calm: true,
    effects: fx({
      darkness: 0.3,
      tint: 0x9fb4ff,
      scoreMultiplier: 1.2,
      typeWeights: { nebelfluesterer: 2.5, irrlichteule: 2.5, goldschnabel: 1.5 },
      weather: { night: 1 },
    }),
  },
  reedRush: {
    id: 'reedRush',
    durationSec: 7,
    leadInSec: 1,
    sting: 'event',
    sfx: 'fleeFlap',
    color: '#c7d77a',
    calm: false,
    effects: fx({
      spawnRateMul: 0.5,
      scripted: [
        { type: 'moorflatterer', count: 10, interval: 0.22, delay: 0, fromBottom: true },
        { type: 'schilfhuepfer', count: 3, interval: 0.6, delay: 0.5 },
      ],
      musicBoost: 0.2,
    }),
  },
  balloons: {
    id: 'balloons',
    durationSec: 14,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'eventAnnounce',
    color: '#ef7a5a',
    calm: true,
    effects: fx({
      spawnRateMul: 0.8,
      scripted: [{ type: 'bonusballon', count: 8, interval: 1.1, delay: 0, fromBottom: true }],
    }),
  },
  rainFront: {
    id: 'rainFront',
    durationSec: 16,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'eventAnnounce',
    color: '#8fb0c8',
    calm: true,
    effects: fx({
      rain: 0.7,
      darkness: 0.15,
      fog: 0.18,
      wind: 90,
      speedMul: 0.95,
      typeWeights: { sturmvogel: 1, kurvensegler: 1.5 },
      weather: { rain: 0.8, wind: 0.5 },
      tint: 0xb8cadb,
    }),
  },
  frogConcert: {
    id: 'frogConcert',
    durationSec: 14,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'frogCroak',
    color: '#8fd16a',
    calm: true,
    effects: fx({
      scoreMultiplier: 1.3,
      frogs: true,
      typeWeights: { schilfhuepfer: 4 },
      weather: { frogs: 1 },
      musicBoost: 0.1,
    }),
  },
  fireflyNight: {
    id: 'fireflyNight',
    durationSec: 16,
    leadInSec: 1.5,
    sting: 'event',
    sfx: 'fireflyBurst',
    color: '#d9f27a',
    calm: true,
    effects: fx({
      darkness: 0.42,
      fireflies: true,
      scoreMultiplier: 1.3,
      typeWeights: { irrlichteule: 3, nebelfluesterer: 1.5 },
      weather: { night: 1 },
      tint: 0xa0b0ff,
    }),
  },
  timeRift: {
    id: 'timeRift',
    durationSec: 5,
    leadInSec: 0.6,
    sting: 'event',
    sfx: 'slowmoIn',
    color: '#c89cff',
    calm: true,
    effects: fx({ timeScale: 0.45, scoreMultiplier: 1.5, tint: 0xd8c0ff }),
  },
  miniBoss: {
    id: 'miniBoss',
    durationSec: 34,
    leadInSec: 2.4,
    sting: 'boss',
    sfx: 'bossIntro',
    color: '#e8553a',
    calm: false,
    effects: fx({ spawnRateMul: 0.35, musicBoost: 0.3 }),
  },
  featherstorm: {
    id: 'featherstorm',
    durationSec: 16,
    leadInSec: 1.8,
    sting: 'finale',
    sfx: 'eventAnnounce',
    color: '#ff9f43',
    calm: false,
    effects: fx({
      spawnRateMul: 1.9,
      speedMul: 1.1,
      wind: 110,
      gusts: true,
      scoreMultiplier: 1.5,
      feathers: true,
      typeWeights: { goldschnabel: 2, schwarmvogel: 1.6, sturmvogel: 0.8 },
      weather: { wind: 0.8 },
      musicBoost: 0.4,
    }),
  },
  spotlight: {
    id: 'spotlight',
    durationSec: 12,
    leadInSec: 0.8,
    sting: 'event',
    sfx: 'lighthouseOn',
    color: '#fff1a8',
    calm: true,
    effects: fx({ spotlight: true, typeWeights: { goldschnabel: 2.5 }, darkness: 0.12 }),
  },
  eclipse: {
    id: 'eclipse',
    durationSec: 6,
    leadInSec: 1,
    sting: 'boss',
    sfx: 'eclipse',
    color: '#8f7cff',
    calm: false,
    effects: fx({ darkness: 0.55, spawnRateMul: 0.2, tint: 0x8a7cff, weather: { night: 1 } }),
  },
};
