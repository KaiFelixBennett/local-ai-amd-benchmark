/** Note / chord parsing and song compilation. */
import type {
  Chord,
  ChordEv,
  DrumPart,
  NoteEv,
  ParsedBar,
  ParsedDrum,
  ParsedSection,
  ParsedSong,
  Role,
  SongDef,
  Step,
} from './songTypes';

const PC: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const NOTE_RE = /^([A-G])([#b]?)(-?\d)$/;
const CHORD_RE = /^([A-G])([#b]?)(.*)$/;

const QUALITIES: Readonly<Record<string, readonly number[]>> = {
  '': [0, 4, 7],
  m: [0, 3, 7],
  '7': [0, 4, 7, 10],
  m7: [0, 3, 7, 10],
  maj7: [0, 4, 7, 11],
  sus2: [0, 2, 7],
  sus4: [0, 5, 7],
  dim: [0, 3, 6],
  '5': [0, 7],
  add9: [0, 4, 7, 14],
  madd9: [0, 3, 7, 14],
};

const accidental = (a: string): number => (a === '#' ? 1 : a === 'b' ? -1 : 0);

export function parseNote(tok: string): number | null {
  const m = NOTE_RE.exec(tok);
  if (!m) return null;
  const letter = PC[m[1] ?? ''];
  if (letter === undefined) return null;
  return 12 * (Number(m[3]) + 1) + letter + accidental(m[2] ?? '');
}

export function parseChord(sym: string): Chord | null {
  const m = CHORD_RE.exec(sym);
  if (!m) return null;
  const letter = PC[m[1] ?? ''];
  const tones = QUALITIES[m[3] ?? ''];
  if (letter === undefined || !tones) return null;
  return { root: (((letter + accidental(m[2] ?? '')) % 12) + 12) % 12, tones };
}

/** Pad voicing: root placed in 50..61. */
export function padVoicing(c: Chord): number[] {
  const root = c.root + (c.root + 48 < 50 ? 60 : 48);
  return c.tones.map((t) => root + t);
}

/** Bass note for a chord degree; root placed in 36..47. */
export function bassMidi(c: Chord, deg: string): number {
  const root = 36 + c.root;
  const fifth = c.tones[2] ?? 7;
  switch (deg) {
    case '3':
      return root + (c.tones[1] ?? 4);
    case '5':
      return root + fifth;
    case '7':
      return root + (c.tones[3] ?? 12);
    case '8':
      return root + 12;
    case 'b':
      return root + fifth - 12 < 28 ? root + fifth : root + fifth - 12;
    default:
      return root;
  }
}

/** Arp note for a chord degree; root placed in 60..71. */
export function arpMidi(c: Chord, deg: string): number {
  const root = 60 + c.root;
  const third = c.tones[1] ?? 4;
  const fifth = c.tones[2] ?? 7;
  switch (deg) {
    case '3':
      return root + third;
    case '5':
      return root + fifth;
    case '7':
      return root + (c.tones[3] ?? 12);
    case '8':
      return root + 12;
    case '9':
      return root + third + 12;
    case '0':
      return root + fifth + 12;
    default:
      return root;
  }
}

const bars = (src: string): string[][] => src.split('|').map((b) => b.trim().split(/\s+/).filter(Boolean));

function parseMelody(src: string | undefined, grid: number, errors: string[], label: string): NoteEv[][] {
  if (!src) return [];
  return bars(src).map((toks, bi) => {
    if (toks.length !== grid) errors.push(`${label} bar ${bi + 1}: ${toks.length} tokens (expected ${grid})`);
    const evs: NoteEv[] = [];
    let cur: NoteEv | null = null;
    toks.forEach((tok, i) => {
      if (tok === '-') {
        if (cur) cur.len += 2;
        return;
      }
      cur = null;
      if (tok === '.') return;
      const midi = parseNote(tok);
      if (midi === null) {
        errors.push(`${label} bar ${bi + 1}: bad note "${tok}"`);
        return;
      }
      cur = { tick: i * 2, len: 2, midi };
      evs.push(cur);
    });
    return evs;
  });
}

function parseChords(src: string, ticksPerBar: number, errors: string[], label: string): ChordEv[][] {
  return bars(src).map((syms, bi) => {
    const len = Math.floor(ticksPerBar / Math.max(1, syms.length));
    const evs: ChordEv[] = [];
    syms.forEach((sym, i) => {
      const chord = parseChord(sym);
      if (!chord) errors.push(`${label} bar ${bi + 1}: bad chord "${sym}"`);
      else evs.push({ tick: i * len, len: i === syms.length - 1 ? ticksPerBar - i * len : len, chord });
    });
    return evs;
  });
}

const DEG_RE = /^[13578b90]$/;

function parseSteps(src: string, grid: number, ticksPerBar: number, errors: string[], label: string): Step[] {
  const toks = src.trim().split(/\s+/).filter(Boolean);
  const per = toks.length === grid ? 2 : toks.length === ticksPerBar ? 1 : 0;
  if (per === 0) {
    errors.push(`${label}: ${toks.length} tokens (expected ${grid} or ${ticksPerBar})`);
    return [];
  }
  const out: Step[] = [];
  let cur: Step | null = null;
  toks.forEach((tok, i) => {
    if (tok === '-') {
      if (cur) cur.len += per;
      return;
    }
    cur = null;
    if (tok === '.') return;
    if (!DEG_RE.test(tok)) {
      errors.push(`${label}: bad degree "${tok}"`);
      return;
    }
    cur = { tick: i * per, len: per, deg: tok };
    out.push(cur);
  });
  return out;
}

const VEL: Readonly<Record<string, number>> = { x: 1, o: 0.7, '.': 0.4, '-': 0 };

function parseHits(
  src: string,
  grid: number,
  ticksPerBar: number,
  errors: string[],
  label: string,
): number[] {
  const chars = src.replace(/\s+/g, '');
  const per = chars.length === grid ? 2 : chars.length === ticksPerBar ? 1 : 0;
  const out = new Array<number>(ticksPerBar).fill(0);
  if (per === 0) {
    errors.push(`${label}: pattern length ${chars.length} (expected ${grid} or ${ticksPerBar})`);
    return out;
  }
  for (let i = 0; i < chars.length; i++) {
    const v = VEL[chars[i] ?? '-'];
    if (v === undefined) errors.push(`${label}: bad drum char "${chars[i] ?? ''}"`);
    out[i * per] = v ?? 0;
  }
  return out;
}

function parseDrums(
  parts: readonly DrumPart[],
  grid: number,
  tpb: number,
  errors: string[],
  label: string,
): ParsedDrum[] {
  return parts.map((d) => ({
    drum: d.drum,
    layer: d.layer,
    vel: d.vel ?? 1,
    pan: d.pan ?? 0,
    hits: parseHits(d.pat, grid, tpb, errors, `${label} ${d.drum}`),
    fill: d.fill ? parseHits(d.fill, grid, tpb, errors, `${label} ${d.drum} fill`) : null,
  }));
}

const DEFAULT_MIX: Readonly<Record<Role, number>> = {
  pad: 0.2,
  bass: 0.5,
  lead: 0.32,
  counter: 0.2,
  arp: 0.16,
  drums: 0.55,
};
/** Global headroom so a full arrangement (incl. finale drums) peaks well below 0 dBFS. */
const HEADROOM = 0.45;

function scaledMix(overrides: Partial<Record<Role, number>> | undefined): Record<Role, number> {
  const merged: Record<Role, number> = { ...DEFAULT_MIX, ...overrides };
  const out = { ...merged };
  for (const k of Object.keys(merged) as Role[]) out[k] = merged[k] * HEADROOM;
  return out;
}

export function compileSong(def: SongDef, name: string): ParsedSong {
  const errors: string[] = [];
  const six = def.meter === '6/8';
  const grid = six ? 6 : 8;
  const ticksPerBar = grid * 2;
  const beatsPerBar = six ? 2 : 4;
  const ticksPerBeat = ticksPerBar / beatsPerBar;
  const sw = six ? 0 : Math.max(0, Math.min(0.33, def.swing ?? 0));
  const s = 0.5 + sw * 0.5;
  const swingPos = sw > 0 && ticksPerBeat === 4 ? [0, s / 2, s, s + (1 - s) / 2, 1] : null;

  const sections: ParsedSection[] = def.sections.map((sec, si) => {
    const label = `${name} section ${si}`;
    const chordBars = parseChords(sec.chords, ticksPerBar, errors, `${label} chords`);
    const lead = parseMelody(sec.lead, grid, errors, `${label} lead`);
    const counter = parseMelody(sec.counter, grid, errors, `${label} counter`);
    if (chordBars.length !== 8) errors.push(`${label}: ${chordBars.length} chord bars (expected 8)`);
    if (lead.length !== 8) errors.push(`${label}: ${lead.length} lead bars (expected 8)`);
    if (sec.counter && counter.length !== 8)
      errors.push(`${label}: ${counter.length} counter bars (expected 8)`);
    const barsOut: ParsedBar[] = chordBars.map((chords, i) => ({
      chords,
      lead: lead[i] ?? [],
      counter: counter[i] ?? [],
    }));
    return {
      bars: barsOut,
      bass: parseSteps(sec.bass ?? def.bassPat, grid, ticksPerBar, errors, `${label} bass`),
      arp: parseSteps(sec.arp ?? def.arpPat, grid, ticksPerBar, errors, `${label} arp`),
      drums: parseDrums(sec.drums ?? def.drums, grid, ticksPerBar, errors, label),
      leadInst: sec.leadInst ?? def.lead,
    };
  });
  def.order.forEach((o) => {
    if (!sections[o]) errors.push(`${name}: order references missing section ${o}`);
  });

  return {
    def,
    ticksPerBar,
    ticksPerBeat,
    beatsPerBar,
    swingPos,
    sections,
    finale: parseDrums(def.finale, grid, ticksPerBar, errors, `${name} finale`),
    mix: scaledMix(def.mix),
    errors,
  };
}
