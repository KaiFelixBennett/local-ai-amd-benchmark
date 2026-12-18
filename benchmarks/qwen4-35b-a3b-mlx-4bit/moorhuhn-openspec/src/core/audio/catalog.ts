/**
 * Data-driven sound catalog. Every sound the game can dispatch is one entry
 * here; the Web Audio engine (src/game/audio) only knows how to synthesize
 * the families, never hard-coded ids.
 */

export type SfxFamily =
  | 'shot'
  | 'reload'
  | 'hit'
  | 'perfect'
  | 'combo'
  | 'rare'
  | 'boss'
  | 'chain'
  | 'event'
  | 'object'
  | 'ambient'
  | 'menu'
  | 'results';

export interface SfxSpec {
  id: string;
  family: SfxFamily;
  /** Nominal playback duration in ms (ambience beds: loop length). */
  durationMs: number;
  /** Reference frequency in Hz used by the synthesizer. */
  baseFreq: number;
  /** Pitch variation spread (± fraction of 1) applied per playback. */
  pitchSpread: number;
  /** Number of timing/filter variants the engine may pick between. */
  variants?: number;
}

const spec = (
  id: string,
  family: SfxFamily,
  durationMs: number,
  baseFreq: number,
  pitchSpread: number,
  variants?: number,
): SfxSpec => ({ id, family, durationMs, baseFreq, pitchSpread, variants });

/** Per-target hit sounds; ids mirror `TargetDefinition.sfxId`. */
const TARGET_HIT_IDS = [
  'moorflatterer',
  'schnellfeder',
  'korkenzieher',
  'panzerpelz',
  'goldschnabel',
  'nebelfluesterer',
  'taeuscher',
  'schwarmvoegel',
  'kurvensegler',
  'sturmvogel',
  'schilfschleicher',
  'klippentaucher',
  'irlewicht',
] as const;

const entries: readonly SfxSpec[] = [
  // Weapon.
  spec('sfx:shot', 'shot', 140, 900, 0.06, 3),
  spec('sfx:empty', 'shot', 60, 2400, 0.02),
  spec('sfx:reload', 'reload', 420, 500, 0.03),
  spec('sfx:reload-done', 'reload', 180, 700, 0.03),
  // Target hits (one per target type) + the mini-boss thunk.
  ...TARGET_HIT_IDS.map((id, index) =>
    spec(`sfx:hit.${id}`, 'hit', 160, 320 + index * 24, 0.05),
  ),
  spec('sfx:hit.boss', 'hit', 260, 140, 0.03),
  // Feedback layers.
  spec('sfx:perfect', 'perfect', 320, 1320, 0.02),
  spec('sfx:combo', 'combo', 420, 660, 0.01),
  spec('sfx:rare', 'rare', 500, 1760, 0.02),
  // Mini-boss soundscape.
  spec('sfx:boss-announce', 'boss', 900, 90, 0.01),
  spec('sfx:boss-phase', 'boss', 500, 110, 0.01),
  spec('sfx:boss-defeat', 'boss', 800, 160, 0.01),
  spec('sfx:boss-escape', 'boss', 600, 220, 0.01),
  // World reactions.
  spec('sfx:chain', 'chain', 700, 440, 0.04),
  spec('sfx:event-announce', 'event', 600, 880, 0.01),
  spec('sfx:object', 'object', 200, 260, 0.06),
  // Ambience beds (one per map; looped by the engine).
  spec('sfx:ambient.nebelmoor', 'ambient', 8000, 220, 0),
  spec('sfx:ambient.sturmklippen', 'ambient', 8000, 320, 0),
  spec('sfx:ambient.mondbruch', 'ambient', 8000, 180, 0),
  // UI.
  spec('sfx:menu', 'menu', 90, 1200, 0.02),
  spec('sfx:results-sting', 'results', 1200, 520, 0),
];

export const SFX_CATALOG: Readonly<Record<string, SfxSpec>> = Object.freeze(
  Object.fromEntries(entries.map((entry) => [entry.id, entry])),
);

export const SFX_IDS: readonly string[] = Object.freeze(
  entries.map((entry) => entry.id),
);