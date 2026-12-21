/** Original menu, zen, boss and results themes. */
import type { SongDef } from '../songTypes';

/** Menu – inviting G major folk theme. */
export const MENU: SongDef = {
  bpm: 104,
  meter: '4/4',
  swing: 0.1,
  pad: 'warm',
  bass: 'upright',
  lead: 'accordion',
  counter: 'glock',
  arpInst: 'pluck',
  bassPat: '1 - 5 - 8 - 5 -',
  arpPat: '1 . 3 5 . 3 8 .',
  fixedIntensity: 1,
  mix: { counter: 0.13, arp: 0.12, drums: 0.45 },
  drums: [
    { drum: 'frame', pat: 'x - - - o - - -', layer: 'perc' },
    { drum: 'brush', pat: '- - x - - - x -', layer: 'perc', vel: 0.65 },
    { drum: 'shaker', pat: 'o . o . o . o .', layer: 'perc', vel: 0.4, pan: 0.3 },
    { drum: 'tamb', pat: '- - - - - - - x', layer: 'full', vel: 0.4, pan: -0.3 },
  ],
  finale: [],
  sections: [
    {
      chords: 'G | D | Em | C | G | D | C D | G',
      lead: 'D5 - B4 - D5 - G5 - | F#5 - E5 - D5 - A4 - | B4 - - E5 D5 - B4 - | C5 - E5 - G5 - E5 - | D5 - B4 - G4 - B4 D5 | A4 - D5 - F#5 - E5 D5 | E5 - C5 - A4 - F#4 - | G4 - - - . . D5 -',
      counter:
        'B5 - - - - - - - | A5 - - - - - - - | G5 - - - - - - - | G5 - - - - - - - | B5 - - - D6 - - - | A5 - - - F#5 - - - | G5 - - - A5 - - - | B5 - - - . . . .',
    },
    {
      chords: 'C | G | Am | D | C | G | Am D | G',
      lead: 'E5 - - D5 C5 - E5 - | D5 - - B4 G4 - B4 - | C5 - - B4 A4 - C5 E5 | D5 - - - A4 - - - | G5 - - E5 C5 - E5 G5 | B5 - G5 - D5 - G5 - | A5 - G5 - F#5 - E5 - | G5 - - - . . . .',
      leadInst: 'fiddle',
    },
  ],
  order: [0, 1],
};

/** Zen – calm pad and gentle plucks, no drums. */
export const ZEN: SongDef = {
  bpm: 70,
  meter: '4/4',
  pad: 'airy',
  bass: 'soft',
  lead: 'flute',
  counter: 'glock',
  arpInst: 'pluck',
  bassPat: '1 - - - - - - -',
  arpPat: '1 . 5 . 8 . 9 .',
  arpLayer: 'perc',
  mix: { pad: 0.26, bass: 0.35, lead: 0.26, counter: 0.1, arp: 0.14 },
  drums: [],
  finale: [],
  sections: [
    {
      chords: 'Fmaj7 | C | Am7 | G | Fmaj7 | C | Dm7 | G',
      lead: 'E5 - - - - - C5 - | G5 - - - - - E5 - | C5 - - - E5 - - - | D5 - - - - - - - | A5 - - - G5 - E5 - | G5 - - - - - . . | F5 - - - E5 - D5 - | D5 - - - - - . .',
      counter:
        '. . . . A5 - - - | . . . . E6 - - - | . . . . C6 - - - | . . . . B5 - - - | . . . . C6 - - - | . . . . E6 - - - | . . . . A5 - - - | . . . . B5 - - -',
    },
    {
      chords: 'Dm7 | Am7 | Fmaj7 | C | Dm7 | Em7 | Fmaj7 | G',
      lead: 'F5 - - - A5 - - - | G5 - - - E5 - - - | C6 - - - - - A5 - | G5 - - - - - . . | A5 - - - F5 - D5 - | E5 - - - G5 - B5 - | A5 - - - - - E5 - | D5 - - - - - . .',
    },
  ],
  order: [0, 1],
};

/** Boss – tense, driving D minor. */
export const BOSS: SongDef = {
  bpm: 140,
  meter: '4/4',
  pad: 'dark',
  bass: 'saw',
  lead: 'brass',
  counter: 'fiddle',
  arpInst: 'pluck',
  bassPat: '1 1 8 1 1 1 8 5',
  arpPat: '1 3 5 3 8 5 3 5 1 3 5 3 8 5 3 5',
  intensityFloor: 0.34,
  mix: { pad: 0.2, bass: 0.42, lead: 0.28, arp: 0.11, drums: 0.6 },
  drums: [
    { drum: 'kick', pat: 'x - - - - - x - x - - - - - - -', layer: 'perc' },
    { drum: 'snare', pat: '- - - - x - - - - - - - x - - .', layer: 'perc', vel: 0.8 },
    { drum: 'hat', pat: '. . o . . . o . . . o . . . o .', layer: 'perc', vel: 0.5, pan: 0.25 },
    {
      drum: 'tom',
      pat: 'x - - x - - x - - x - - x - x -',
      layer: 'full',
      vel: 0.5,
      fill: 'x x x x x x x x x - x - x x x x',
    },
    { drum: 'tamb', pat: '- x - x - x - x', layer: 'full', vel: 0.35, pan: -0.3 },
  ],
  finale: [
    { drum: 'kick', pat: 'x - x - x - x -', layer: 'finale', vel: 0.8 },
    { drum: 'frame', pat: 'x . x . x . x . x . x . x . x .', layer: 'finale', vel: 0.5 },
  ],
  sections: [
    {
      chords: 'Dm | Dm | Bb | C | Dm | Dm | Bb | A',
      lead: 'D5 - - D5 F5 - E5 D5 | A5 - - - G5 F5 E5 - | F5 - - D5 Bb4 - D5 - | E5 - - C5 G4 - C5 E5 | D5 - F5 - A5 - D6 - | C6 - A5 - F5 - A5 - | Bb5 - A5 - G5 - F5 - | E5 - - - C#5 - - -',
    },
    {
      chords: 'Gm | Dm | Gm | A | Bb | F | Gm A | Dm',
      lead: 'G5 - - G5 Bb5 - A5 G5 | F5 - - - D5 - - - | G5 - Bb5 - D6 - C6 Bb5 | A5 - - - E5 - C#5 - | D6 - - C6 Bb5 - F5 - | A5 - - G5 F5 - C5 - | Bb5 - A5 - G5 - C#6 - | D6 - - - A5 - - -',
      counter:
        'D5 - - - D5 - - - | A4 - - - A4 - - - | D5 - - - G5 - - - | E5 - - - C#5 - - - | F5 - - - D5 - - - | C5 - - - A4 - - - | D5 - - - E5 - - - | F5 - - - - - - -',
      leadInst: 'fiddle',
    },
  ],
  order: [0, 1],
};

/** Results – warm, resolved C major loop. */
export const RESULTS: SongDef = {
  bpm: 96,
  meter: '4/4',
  swing: 0.1,
  pad: 'warm',
  bass: 'upright',
  lead: 'accordion',
  counter: 'glock',
  arpInst: 'pluck',
  bassPat: '1 - . 5 - - 5 -',
  arpPat: '1 . 5 . 8 . 5 .',
  fixedIntensity: 1,
  mix: { counter: 0.12, arp: 0.12, drums: 0.4 },
  drums: [
    { drum: 'frame', pat: 'x - - - o - - -', layer: 'perc' },
    { drum: 'brush', pat: '- - x - - - x -', layer: 'perc', vel: 0.6 },
    { drum: 'shaker', pat: 'o . o . o . o .', layer: 'full', vel: 0.4, pan: 0.3 },
  ],
  finale: [],
  sections: [
    {
      chords: 'C | Am | F | G | C | Em | F G | C',
      lead: 'E5 - G5 - C6 - G5 - | A5 - - G5 E5 - C5 - | F5 - A5 - C6 - A5 - | G5 - - - D5 - . . | E5 - G5 - C6 - E6 - | D6 - B5 - G5 - E5 - | F5 - A5 - G5 - B5 - | C6 - - - . . . .',
      counter:
        'C6 - - - - - - - | C6 - - - - - - - | A5 - - - - - - - | B5 - - - - - - - | G5 - - - - - - - | G5 - - - - - - - | A5 - - - B5 - - - | C6 - - - . . . .',
    },
    {
      chords: 'F | C | Dm | G | F | C | Dm G | C',
      lead: 'C6 - - A5 F5 - A5 - | G5 - - E5 C5 - E5 - | F5 - - D5 A4 - D5 F5 | G5 - - - B4 - D5 - | A5 - C6 - A5 - F5 - | G5 - E5 - C5 - E5 G5 | F5 - E5 - D5 - B4 - | C5 - - - . . . .',
      leadInst: 'fiddle',
    },
  ],
  order: [0, 1],
};
