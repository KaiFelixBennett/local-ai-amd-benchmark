/** Short musical stingers played over the current music. */
import type { MusicStingId } from '../ids';
import type { Voicing } from './instruments';
import { playDrum, playMelodic, playPad } from './instruments';
import type { DrumId, MelodicKind, PadKind } from './songTypes';

type NoteSpec = readonly [at: number, midi: number, dur: number];

/** Stings layer on top of the music: keep their raw level moderate. */
const LEVEL = 0.5;

/** Schedules the sting at `when` and returns its duration in seconds. */
export function playSting(v: Voicing, dest: AudioNode, id: MusicStingId, when: number): number {
  const seq = (inst: MelodicKind, notes: readonly NoteSpec[], vel: number): void => {
    for (const [at, m, d] of notes) playMelodic(v, dest, inst, when + at, m, d, vel * LEVEL);
  };
  const chord = (inst: MelodicKind, at: number, midis: readonly number[], dur: number, vel: number): void => {
    for (const m of midis) playMelodic(v, dest, inst, when + at, m, dur, vel * LEVEL);
  };
  const drum = (d: DrumId, at: number, vel: number): void => playDrum(v, dest, d, when + at, vel * LEVEL);
  const pad = (kind: PadKind, at: number, midis: readonly number[], dur: number, vel: number): void =>
    playPad(v, dest, kind, when + at, midis, dur, vel * LEVEL);

  switch (id) {
    case 'event':
      seq(
        'brass',
        [
          [0, 67, 0.1],
          [0.12, 72, 0.1],
        ],
        0.3,
      );
      chord('brass', 0.24, [72, 76, 79], 0.6, 0.2);
      for (let i = 0; i < 6; i++) drum('snare', i * 0.04, 0.15 + i * 0.06);
      drum('kick', 0.24, 0.6);
      drum('crash', 0.24, 0.35);
      return 1.3;
    case 'boss':
      chord('brass', 0, [45, 57], 0.15, 0.3);
      chord('brass', 0.2, [45, 57], 0.15, 0.3);
      chord('brass', 0.45, [44, 50, 56], 1.0, 0.22);
      pad('dark', 0.45, [38, 44, 50], 1.2, 0.45);
      drum('tomLo', 0, 0.7);
      drum('tomLo', 0.2, 0.7);
      drum('kick', 0.45, 0.85);
      drum('crash', 0.45, 0.35);
      drum('tom', 0.7, 0.45);
      drum('tomLo', 0.85, 0.5);
      return 1.8;
    case 'record':
      seq(
        'glock',
        [72, 76, 79, 84, 88, 91].map((m, i): NoteSpec => [i * 0.07, m, 0.3]),
        0.35,
      );
      pad('warm', 0.1, [60, 64, 67, 71], 1.3, 0.45);
      chord('accordion', 0.42, [72, 76, 79], 0.8, 0.14);
      drum('tamb', 0.42, 0.45);
      drum('crash', 0.42, 0.3);
      return 1.8;
    case 'finale':
      for (let i = 0; i < 12; i++) drum('frame', i * 0.05, 0.15 + i * 0.03);
      seq(
        'fiddle',
        [69, 71, 72, 74, 76, 77, 79, 81].map((m, i): NoteSpec => [i * 0.065, m, 0.07]),
        0.25,
      );
      drum('kick', 0.62, 0.8);
      drum('crash', 0.62, 0.4);
      chord('brass', 0.62, [69, 73, 76], 0.5, 0.18);
      return 1.3;
    case 'rankGood':
      seq(
        'pluck',
        [
          [0, 67, 0.2],
          [0.1, 71, 0.2],
          [0.2, 74, 0.2],
        ],
        0.5,
      );
      chord('pluck', 0.34, [72, 76, 79, 84], 0.8, 0.3);
      seq(
        'glock',
        [
          [0.34, 84, 0.5],
          [0.44, 88, 0.5],
        ],
        0.3,
      );
      pad('warm', 0.34, [60, 64, 67], 1.0, 0.4);
      return 1.5;
    case 'rankBad':
      seq(
        'brass',
        [
          [0, 64, 0.22],
          [0.28, 63, 0.22],
          [0.56, 62, 0.22],
          [0.84, 61, 0.7],
        ],
        0.28,
      );
      drum('tomLo', 0.84, 0.5);
      return 1.7;
    case 'levelUp':
      seq(
        'pluck',
        [72, 74, 76, 77, 79, 81, 83, 84].map((m, i): NoteSpec => [i * 0.05, m, 0.15]),
        0.4,
      );
      seq(
        'glock',
        [
          [0.42, 84, 0.6],
          [0.5, 88, 0.6],
          [0.58, 91, 0.6],
        ],
        0.3,
      );
      pad('warm', 0.4, [60, 64, 67], 1.0, 0.4);
      drum('tamb', 0.42, 0.4);
      return 1.4;
  }
}

export const STING_IDS: readonly MusicStingId[] = [
  'event',
  'boss',
  'record',
  'finale',
  'rankGood',
  'rankBad',
  'levelUp',
];
