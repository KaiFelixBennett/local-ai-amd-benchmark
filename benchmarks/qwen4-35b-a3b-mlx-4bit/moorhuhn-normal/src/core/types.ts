/**
 * Central identifier types shared across configuration, systems and scenes.
 * Keeping ids as string unions gives compile-time safety without runtime cost.
 */

export type TargetId =
  | 'moorflatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuser'
  | 'schwarmvoegel'
  | 'kurvensegler'
  | 'sturmvogel'
  | 'panzerhorst'
  | 'akrobat'
  | 'nachtschatten';

export type BossTargetId = 'panzerhorst' | 'akrobat' | 'nachtschatten';

export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch';

export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen';

export type EventId =
  | 'fog'
  | 'side_wind'
  | 'thunderstorm'
  | 'golden_swarm'
  | 'full_moon'
  | 'mass_flush'
  | 'bonus_balloon'
  | 'rain_front'
  | 'frog_concert'
  | 'firefly_night'
  | 'time_rift'
  | 'boss_appearance'
  | 'featherstorm';

export type PropId =
  // Nebelmoor
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'water'
  | 'bucket'
  | 'treehole'
  | 'reeds'
  | 'cart'
  | 'weathervane'
  | 'bottle'
  | 'fireflies'
  | 'wisp'
  // Sturmklippen
  | 'lighthouse_lamp'
  | 'lens'
  | 'barrel'
  | 'anchor'
  | 'buoy_bell'
  | 'nest'
  | 'kelp'
  | 'driftwood'
  | 'ropecoil'
  | 'chart'
  | 'tidepool'
  | 'seabird'
  // Mondbruch
  | 'runestone_a'
  | 'runestone_b'
  | 'runestone_c'
  | 'glow_plant'
  | 'ghost_lantern'
  | 'mushroom_ring'
  | 'moon_totem'
  | 'owl_tree'
  | 'wisp_cluster'
  | 'crystal'
  | 'firefly_jar'
  | 'willow';

export type PhaseTag = 'intro' | 'buildup' | 'midevent' | 'recovery' | 'intense' | 'finale';

export type PathKind =
  | 'line'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'hover'
  | 'flee'
  | 'formation'
  | 'depth_sweep';

export type Rank = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type Lang = 'de' | 'en';

export type CrosshairId = 'classic' | 'feather' | 'ring' | 'cross' | 'moon' | 'skull';

export type HudSkinId = 'standard' | 'wood' | 'minimal' | 'neon';

export type WeaponSkinId = 'standard' | 'golden' | 'moorland' | 'moonlit';

export type QualityLevel = 'low' | 'medium' | 'high';

export interface Vec2 {
  x: number;
  y: number;
}