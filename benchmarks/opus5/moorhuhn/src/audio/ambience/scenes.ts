/** Map soundscapes and weather layers as data. */
import type { MapId } from '../../game/types';
import type { WeatherMix } from '../ids';
import type { BedFactory } from './beds';
import { cricketsBed, noiseBed, wavesBed } from './beds';
import type { Critter } from './critters';
import {
  buoyDistant,
  curlew,
  distantThunder,
  frogCall,
  gullCall,
  magicChime,
  owlCall,
  rainDrip,
  reedRustle,
  songbird,
  titCall,
  waterPlop,
  wispTwinkle,
} from './critters';

export interface Emitter {
  /** Seconds between events (at full rate). */
  readonly gap: readonly [number, number];
  readonly play: Critter;
}

export interface SceneDef {
  readonly beds: readonly BedFactory[];
  readonly emitters: readonly Emitter[];
}

export type SceneId = MapId | 'menu';

const breeze = (level: number, hz: number): BedFactory =>
  noiseBed({
    color: 'pink',
    filters: [['lowpass', hz, 0.6]],
    level,
    gust: { min: 0.35, max: 1, gap: [1.5, 4], tau: [0.8, 2], sweep: [hz * 0.65, hz * 1.4] },
  });

const rustle = (level: number, hz: number): BedFactory =>
  noiseBed({
    color: 'white',
    filters: [['bandpass', hz, 0.6]],
    level,
    gust: { min: 0.15, max: 1, gap: [1, 3], tau: [0.4, 1.2] },
  });

export const SCENES: Readonly<Record<SceneId, SceneDef>> = {
  menu: {
    beds: [breeze(0.22, 900), rustle(0.05, 3800)],
    emitters: [
      { gap: [2.5, 6], play: songbird(0.45) },
      { gap: [5, 11], play: titCall(0.35) },
    ],
  },
  nebelmoor: {
    beds: [
      breeze(0.2, 700),
      rustle(0.06, 3000),
      noiseBed({
        color: 'brown',
        filters: [['lowpass', 420, 0.7]],
        level: 0.28,
        gust: { min: 0.25, max: 1, gap: [0.4, 1.1], tau: [0.12, 0.3], sweep: [250, 600] },
      }),
    ],
    emitters: [
      { gap: [9, 18], play: curlew(0.3) },
      { gap: [6, 12], play: songbird(0.18, 3500) },
      { gap: [4, 10], play: frogCall(0.35) },
      { gap: [2, 5], play: waterPlop(0.18) },
      { gap: [5, 10], play: reedRustle(0.5) },
    ],
  },
  sturmklippen: {
    beds: [
      noiseBed({
        color: 'pink',
        filters: [['bandpass', 600, 0.6]],
        level: 0.4,
        gust: { min: 0.3, max: 1, gap: [1, 3], tau: [0.4, 1.2], sweep: [400, 1100] },
      }),
      noiseBed({
        color: 'white',
        filters: [['bandpass', 1400, 10]],
        level: 0.05,
        gust: { min: 0.1, max: 1, gap: [1.5, 4], tau: [0.6, 1.5], sweep: [900, 2200] },
      }),
      wavesBed(0.45),
    ],
    emitters: [
      { gap: [4, 9], play: gullCall(0.3) },
      { gap: [18, 35], play: buoyDistant(0.15) },
    ],
  },
  mondbruch: {
    beds: [
      cricketsBed(0.1, 3),
      noiseBed({
        color: 'pink',
        filters: [['bandpass', 500, 9]],
        level: 0.14,
        gust: { min: 0.3, max: 1, gap: [2, 5], tau: [1.5, 3], sweep: [280, 950] },
      }),
      noiseBed({
        color: 'brown',
        filters: [['lowpass', 300, 0.7]],
        level: 0.15,
        gust: { min: 0.4, max: 1, gap: [2, 5], tau: [1, 2.5] },
      }),
    ],
    emitters: [
      { gap: [8, 16], play: owlCall(0.35) },
      { gap: [7, 14], play: magicChime(0.5) },
      { gap: [15, 30], play: wispTwinkle(0.15) },
    ],
  },
};

export const WEATHER_LAYERS: Readonly<Record<keyof WeatherMix, SceneDef>> = {
  wind: {
    beds: [
      noiseBed({
        color: 'pink',
        filters: [['bandpass', 700, 0.6]],
        level: 0.45,
        gust: { min: 0.25, max: 1, gap: [0.8, 2.5], tau: [0.3, 1.0], sweep: [450, 1300] },
      }),
      noiseBed({
        color: 'white',
        filters: [['bandpass', 1600, 12]],
        level: 0.05,
        gust: { min: 0.1, max: 1, gap: [1, 3], tau: [0.5, 1.2], sweep: [1000, 2600] },
      }),
    ],
    emitters: [],
  },
  rain: {
    beds: [
      noiseBed({
        color: 'white',
        filters: [
          ['highpass', 1100, 0.5],
          ['lowpass', 7500, 0.5],
        ],
        level: 0.22,
      }),
      noiseBed({
        color: 'pink',
        filters: [['bandpass', 2600, 0.6]],
        level: 0.16,
        gust: { min: 0.6, max: 1, gap: [0.1, 0.3], tau: [0.05, 0.1] },
      }),
    ],
    emitters: [{ gap: [0.15, 0.6], play: rainDrip(0.12) }],
  },
  storm: {
    beds: [
      noiseBed({
        color: 'brown',
        filters: [['lowpass', 130, 0.8]],
        level: 0.6,
        gust: { min: 0.2, max: 1, gap: [1.5, 4], tau: [0.5, 1.5] },
      }),
    ],
    emitters: [{ gap: [8, 20], play: distantThunder(0.6) }],
  },
  frogs: {
    beds: [],
    emitters: [
      { gap: [0.6, 2], play: frogCall(0.35) },
      { gap: [1.5, 4], play: frogCall(0.2) },
    ],
  },
  night: {
    beds: [cricketsBed(0.12, 2)],
    emitters: [{ gap: [10, 20], play: owlCall(0.3) }],
  },
  waves: {
    beds: [wavesBed(0.45)],
    emitters: [],
  },
};
