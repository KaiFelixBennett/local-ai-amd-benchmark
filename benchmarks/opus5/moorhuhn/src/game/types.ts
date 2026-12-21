/**
 * Shared, framework-free type vocabulary of the game.
 * Nothing in here may import Phaser or touch the DOM so logic stays testable.
 */

export type Lang = 'de' | 'en';

export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch';

export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';

export type TargetTypeId =
  | 'moorflatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuscher'
  | 'schwarmvogel'
  | 'kurvensegler'
  | 'sturmvogel'
  // map exclusive variants
  | 'schilfhuepfer'
  | 'klippenmoewe'
  | 'irrlichteule'
  // event only
  | 'bonusballon';

export type BossId = 'eisenbart' | 'loopington' | 'mondmaske';

export type EventId =
  | 'fog'
  | 'crosswind'
  | 'thunderstorm'
  | 'goldenSwarm'
  | 'fullMoon'
  | 'reedRush'
  | 'balloons'
  | 'rainFront'
  | 'frogConcert'
  | 'fireflyNight'
  | 'timeRift'
  | 'miniBoss'
  | 'featherstorm'
  | 'spotlight'
  | 'eclipse';

export type RoundPhaseId = 'calm' | 'ramp' | 'midEvent' | 'recovery' | 'intense' | 'finale';

export type Rank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type PathKind =
  | 'linear'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'zigzag'
  | 'hover'
  | 'depthSwing'
  | 'wind'
  | 'hop'
  | 'blink'
  | 'loop'
  | 'float';

export type Edge = 'left' | 'right' | 'top' | 'bottom';

export interface Vec2 {
  x: number;
  y: number;
}

/** A sampled point on a flight path. depth: 0 = nearest to camera, 1 = farthest. */
export interface PathPoint {
  x: number;
  y: number;
  depth: number;
}

export type Range = readonly [number, number];
