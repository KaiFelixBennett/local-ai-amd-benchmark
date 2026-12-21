/** Compact, typed song description format and its parsed representation. */

/** Arrangement layers faded by the music intensity. */
export type LayerId = 'base' | 'perc' | 'lead' | 'full' | 'finale';

export type DrumId =
  | 'kick'
  | 'frame'
  | 'snare'
  | 'brush'
  | 'shaker'
  | 'clap'
  | 'stomp'
  | 'tamb'
  | 'hat'
  | 'tom'
  | 'tomLo'
  | 'block'
  | 'crash';

export type PadKind = 'warm' | 'dark' | 'airy' | 'reed';
export type BassKind = 'upright' | 'saw' | 'soft';
export type MelodicKind = 'accordion' | 'fiddle' | 'flute' | 'brass' | 'pluck' | 'glock';
export type Role = 'pad' | 'bass' | 'lead' | 'counter' | 'arp' | 'drums';

/**
 * Drum pattern: one bar, either one char per grid step or one per tick (2 per step).
 * 'x' = accent, 'o' = normal, '.' = ghost, '-' = rest. Spaces are ignored.
 */
export interface DrumPart {
  readonly drum: DrumId;
  readonly pat: string;
  readonly layer: LayerId;
  readonly vel?: number;
  /** Replaces `pat` in the 8th bar of each section. */
  readonly fill?: string;
  readonly pan?: number;
}

/**
 * Section (8 bars). Bars are separated by '|'.
 * chords: one or more chord symbols per bar (split evenly), e.g. "Dm | C | Am E | Dm".
 * lead/counter: one token per grid step: note ("F#4"), '-' = hold, '.' = rest.
 */
export interface SectionDef {
  readonly chords: string;
  readonly lead: string;
  readonly counter?: string;
  /** Bass steps (grid or tick resolution): chord degrees 1 3 5 7 8 b(=fifth below), '-' hold, '.' rest. */
  readonly bass?: string;
  /** Arp steps: degrees 1 3 5 7 8 9(=3rd+8va) 0(=5th+8va), '-' hold, '.' rest. */
  readonly arp?: string;
  readonly drums?: readonly DrumPart[];
  readonly leadInst?: MelodicKind;
}

export interface SongDef {
  readonly bpm: number;
  /** 4/4 → 8 steps (eighths) per bar; 6/8 → 6 steps per bar, bpm = dotted quarter. */
  readonly meter: '4/4' | '6/8';
  /** 0..0.33 eighth-note swing (4/4 only). */
  readonly swing?: number;
  readonly pad: PadKind;
  readonly bass: BassKind;
  readonly lead: MelodicKind;
  readonly counter: MelodicKind;
  readonly arpInst: MelodicKind;
  readonly bassPat: string;
  readonly arpPat: string;
  readonly drums: readonly DrumPart[];
  readonly finale: readonly DrumPart[];
  readonly sections: readonly SectionDef[];
  readonly order: readonly number[];
  readonly mix?: Partial<Record<Role, number>>;
  readonly arpLayer?: LayerId;
  readonly counterLayer?: LayerId;
  readonly intensityFloor?: number;
  readonly fixedIntensity?: number;
}

export interface Chord {
  readonly root: number;
  readonly tones: readonly number[];
}

export interface NoteEv {
  readonly tick: number;
  len: number;
  readonly midi: number;
}

export interface Step {
  readonly tick: number;
  len: number;
  readonly deg: string;
}

export interface ChordEv {
  readonly tick: number;
  readonly len: number;
  readonly chord: Chord;
}

export interface ParsedBar {
  readonly chords: readonly ChordEv[];
  readonly lead: readonly NoteEv[];
  readonly counter: readonly NoteEv[];
}

export interface ParsedDrum {
  readonly drum: DrumId;
  readonly layer: LayerId;
  readonly vel: number;
  readonly pan: number;
  readonly hits: readonly number[];
  readonly fill: readonly number[] | null;
}

export interface ParsedSection {
  readonly bars: readonly ParsedBar[];
  readonly bass: readonly Step[];
  readonly arp: readonly Step[];
  readonly drums: readonly ParsedDrum[];
  readonly leadInst: MelodicKind;
}

export interface ParsedSong {
  readonly def: SongDef;
  readonly ticksPerBar: number;
  readonly ticksPerBeat: number;
  readonly beatsPerBar: number;
  /** Swung positions within a beat (length ticksPerBeat + 1) or null for straight timing. */
  readonly swingPos: readonly number[] | null;
  readonly sections: readonly ParsedSection[];
  readonly finale: readonly ParsedDrum[];
  readonly mix: Readonly<Record<Role, number>>;
  readonly errors: readonly string[];
}
