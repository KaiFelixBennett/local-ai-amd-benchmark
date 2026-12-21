/** Original map themes. */
import type { SongDef } from '../songTypes';

/** Nebelmoor – D dorian jig in 6/8, fiddle & accordion. */
export const NEBELMOOR: SongDef = {
  bpm: 112,
  meter: '6/8',
  pad: 'warm',
  bass: 'upright',
  lead: 'fiddle',
  counter: 'glock',
  arpInst: 'pluck',
  bassPat: '1 - . 5 - .',
  arpPat: '1 . 5 8 . 5',
  mix: { counter: 0.14, arp: 0.13 },
  drums: [
    { drum: 'frame', pat: 'x - . o - .', layer: 'perc', fill: 'x - x - x - x x x x x x' },
    { drum: 'shaker', pat: 'o . . o . .', layer: 'perc', vel: 0.55, pan: 0.3 },
    { drum: 'brush', pat: '- - - x - -', layer: 'full', vel: 0.7 },
    { drum: 'tamb', pat: '- - x - - x', layer: 'full', vel: 0.45, pan: -0.3 },
    { drum: 'kick', pat: 'x - - - - -', layer: 'full', vel: 0.6 },
  ],
  finale: [
    { drum: 'kick', pat: 'x - - x - -', layer: 'finale', vel: 0.55 },
    { drum: 'frame', pat: '- . o . - . o . - . o .', layer: 'finale', vel: 0.45 },
    { drum: 'tamb', pat: '- x - x - x - x - x - x', layer: 'finale', vel: 0.3 },
  ],
  sections: [
    {
      chords: 'Dm | C | Dm | G | Dm | C | Am | Dm',
      lead: 'A4 - D5 D5 E5 F5 | E5 - C5 G4 - C5 | F5 - E5 D5 - A4 | B4 - D5 G5 - F5 | A5 - F5 D5 - F5 | G5 - E5 C5 - E5 | E5 - C5 A4 B4 C5 | D5 - - D5 - .',
      counter:
        'F5 - - A5 - - | G5 - - E5 - - | A5 - - F5 - - | G5 - - B5 - - | F5 - - A5 - - | E5 - - G5 - - | C6 - - A5 - - | A5 - - F5 - .',
    },
    {
      chords: 'F | C | G | Dm | F | C | Am | Dm',
      lead: 'A5 - G5 F5 - C5 | E5 - C5 E5 G5 E5 | D5 - B4 G4 A4 B4 | A4 - F4 D4 - . | F5 - A5 C6 - A5 | G5 - E5 C5 D5 E5 | C5 - A4 E5 - C5 | D5 - A4 D5 - .',
      leadInst: 'accordion',
    },
    {
      chords: 'Dm | Am | G | Dm | F | G | C | A',
      lead: 'D5 - - F5 - - | E5 - - C5 - - | D5 - B4 G4 - B4 | A4 - - - - . | F5 - E5 F5 - A5 | G5 - F5 E5 - D5 | E5 - G5 C5 - E5 | C#5 - E5 A5 - .',
      counter:
        '. . . A5 - - | . . . E5 - - | . . . B5 - - | . . . F5 - - | . . . C6 - - | . . . B5 - - | . . . G5 - - | . . . E5 - .',
      bass: '1 - - 5 - 8',
    },
  ],
  order: [0, 1, 0, 2],
};

/** Sturmklippen – A minor sea shanty drive with stomps and claps. */
export const STURMKLIPPEN: SongDef = {
  bpm: 124,
  meter: '4/4',
  pad: 'reed',
  bass: 'upright',
  lead: 'accordion',
  counter: 'fiddle',
  arpInst: 'pluck',
  bassPat: '1 - . 1 5 - . 5',
  arpPat: '1 . 5 . 8 . 5 . 1 . 5 . 8 . 5 .',
  mix: { pad: 0.16, arp: 0.12, counter: 0.18 },
  drums: [
    { drum: 'stomp', pat: 'x - - - x - - -', layer: 'perc' },
    { drum: 'clap', pat: '- - x - - - x -', layer: 'perc', vel: 0.75 },
    { drum: 'shaker', pat: '. - o - . - o - . - o - . - o -', layer: 'perc', vel: 0.45, pan: 0.35 },
    { drum: 'tamb', pat: '- x - x - x - x', layer: 'full', vel: 0.4, pan: -0.35 },
    {
      drum: 'tom',
      pat: '- - - - - - - - - - - - x - x -',
      layer: 'full',
      vel: 0.55,
      fill: 'x - x - x - x - x x x x x x x x',
    },
  ],
  finale: [
    { drum: 'kick', pat: 'x - x - x - x -', layer: 'finale', vel: 0.75 },
    { drum: 'snare', pat: '- - - - x - - . - - - - x - . .', layer: 'finale', vel: 0.5 },
  ],
  sections: [
    {
      chords: 'Am | G | C | E | Am | G | Am E | Am',
      lead: 'A4 - - A4 C5 - E5 - | D5 - B4 - G4 - B4 D5 | E5 - - C5 G4 - C5 - | B4 - - - G#4 - . . | A4 - A4 C5 E5 - A5 - | G5 - E5 D5 B4 - G4 - | A4 - C5 - B4 - G#4 - | A4 - - - . . E4 -',
    },
    {
      chords: 'F | C | G | Am | F | C | E | E',
      lead: 'C5 - C5 - A4 - C5 - | E5 - D5 - C5 - G4 - | D5 - - B4 D5 - G5 - | E5 - - - . . E5 - | F5 - E5 - D5 - C5 - | E5 - C5 - G4 - C5 - | B4 - - G#4 B4 - E5 - | D5 - C5 - B4 - G#4 -',
      counter:
        'A4 - A4 - F4 - A4 - | C5 - B4 - G4 - E4 - | B4 - - G4 B4 - D5 - | C5 - - - . . C5 - | D5 - C5 - A4 - A4 - | C5 - G4 - E4 - G4 - | G#4 - - E4 G#4 - B4 - | B4 - A4 - G#4 - E4 -',
    },
    {
      chords: 'Dm | Am | Dm | E | Dm | Am | F E | Am',
      lead: 'F5 - - - D5 - A4 - | C5 - - - A4 - E4 - | D5 - F5 - A5 - F5 - | E5 - - - B4 - - - | A5 - G5 - F5 - D5 - | E5 - C5 - A4 - C5 - | D5 - C5 - B4 - G#4 - | A4 - - - . . . .',
      bass: '1 - - - 5 - - -',
      drums: [
        { drum: 'stomp', pat: 'x - - - x - - -', layer: 'perc' },
        { drum: 'clap', pat: '- - x - - - x x', layer: 'perc', vel: 0.8 },
        { drum: 'clap', pat: '- x - - - x - -', layer: 'full', vel: 0.45, pan: 0.4 },
        { drum: 'stomp', pat: '- - - - - - - x', layer: 'full', vel: 0.6 },
      ],
    },
  ],
  order: [0, 1, 0, 1, 2, 1],
};

/** Mondbruch – E phrygian, playful-spooky glockenspiel with dark pad. */
export const MONDBRUCH: SongDef = {
  bpm: 96,
  meter: '4/4',
  swing: 0.14,
  pad: 'dark',
  bass: 'soft',
  lead: 'glock',
  counter: 'flute',
  arpInst: 'pluck',
  bassPat: '1 - - 5 - - 8 -',
  arpPat: '1 . 5 . 8 . 5 .',
  mix: { pad: 0.24, lead: 0.36, counter: 0.16, arp: 0.14 },
  drums: [
    { drum: 'block', pat: 'x - o - - x o -', layer: 'perc', vel: 0.5, pan: -0.25 },
    { drum: 'shaker', pat: '- - o - - - o - - - o - - - o -', layer: 'perc', vel: 0.45, pan: 0.3 },
    { drum: 'kick', pat: 'x - - - - - x -', layer: 'perc', vel: 0.7 },
    { drum: 'brush', pat: '- - x - - - x -', layer: 'full', vel: 0.6 },
    {
      drum: 'tom',
      pat: '- - - - - - - - x - - . - - x -',
      layer: 'full',
      vel: 0.5,
      fill: '- - - - x - x - x x - x x x x x',
    },
  ],
  finale: [
    { drum: 'kick', pat: 'x - - x x - - -', layer: 'finale', vel: 0.8 },
    { drum: 'tamb', pat: '- x - x - x - x', layer: 'finale', vel: 0.35 },
  ],
  sections: [
    {
      chords: 'Em | F | Em | Dm | Em | F | G | Em',
      lead: 'E5 - G5 - B5 - G5 - | A5 - - F5 C6 - A5 - | B5 - G5 E5 F5 - E5 - | D5 - F5 - A5 - - - | E6 - D6 B5 - G5 B5 - | C6 - A5 - F5 - A5 C6 | B5 - D6 - B5 - G5 F5 | E5 - - - . . . .',
      counter:
        'B4 - - - - - - - | C5 - - - - - - - | B4 - - - - - - - | A4 - - - - - - - | G4 - - - - - - - | A4 - - - - - - - | B4 - - - D5 - - - | B4 - - - - - . .',
    },
    {
      chords: 'Am | Em | F | G | Am | C | F | Em',
      lead: 'A5 - . A5 C6 - E6 - | B5 - - G5 E5 - - - | F5 - A5 - C6 - B5 A5 | G5 - - - D5 - . . | C6 - B5 - A5 - E5 - | G5 - E5 - C5 - E5 G5 | A5 - - F5 E5 - F5 - | E5 - - - B4 - - -',
      counter:
        'E5 - - - - - - - | E5 - - - D5 - - - | C5 - - - - - - - | D5 - - - B4 - - - | E5 - - - - - - - | E5 - - - G5 - - - | F5 - - - - - - - | E5 - - - - - . .',
    },
  ],
  order: [0, 1, 0, 1],
};
