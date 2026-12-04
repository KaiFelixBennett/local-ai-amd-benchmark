/** Cross-cutting identifiers and shared gameplay value types. */

export type GameModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';

export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch';

export type QualityTier = 'low' | 'medium' | 'high';

export type Lang = 'de' | 'en';

export type RankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type TargetKindId =
  | 'moorflatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuscher'
  | 'schwarm'
  | 'kurvensegler'
  | 'sturmvogel'
  | 'goldschwarm'
  | 'bonusballon'
  | 'froschkonzert'
  | 'gluehwuermchen';

export type PathKindId =
  | 'line'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'zigzag'
  | 'hover'
  | 'flee'
  | 'formation'
  | 'depthSwell';

export type ScreenEdge = 'left' | 'right' | 'top' | 'bottom';

export type TriggerSource = 'shot' | 'env' | 'chain' | 'event' | 'boss';

export interface VirtualSize {
  width: number;
  height: number;
}

/** Normalized point in the 0..1 playfield coordinate space. */
export interface NormalizedPoint {
  x: number;
  y: number;
}

export type ShotOutcome = 'miss' | 'hit' | 'perfect' | 'kill' | 'armor' | 'penalty';
