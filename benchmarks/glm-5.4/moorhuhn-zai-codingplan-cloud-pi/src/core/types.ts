/**
 * Zentrale Typen des Spiels. Reine Typdefinitionen ohne Laufzeitcode,
 * damit sie sowohl in der Logik (Vitest) als auch in Phaser-Szenen genutzt werden können.
 */

export const GAME_WIDTH = 1920;
export const GAME_HEIGHT = 1080;

export type TargetId =
  | 'moorflatter'
  | 'swiftfeather'
  | 'corkscrew'
  | 'armorplume'
  | 'goldbeak'
  | 'mistwhisper'
  | 'trickster'
  | 'flockling'
  | 'curvesailer'
  | 'stormbird'
  | 'balloon'
  | 'bossIronmoor'
  | 'bossAcrobat'
  | 'bossNightshade';

export type BossId = 'bossIronmoor' | 'bossAcrobat' | 'bossNightshade';

export type MapId = 'mistmoor' | 'stormcliffs' | 'moonmarsh' | 'frostmoor';

export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen' | 'chaos';

export type PathKind =
  'linear' | 'bezier' | 'sine' | 'spiral' | 'dive' | 'zigzag' | 'hover' | 'depth' | 'formation';

export type Edge = 'left' | 'right' | 'top' | 'bottom';

export type RoundPhaseId = 'intro' | 'buildup' | 'midEvent' | 'recover' | 'finale' | 'grandFinale';

export type EventId =
  | 'fog'
  | 'wind'
  | 'storm'
  | 'goldSwarm'
  | 'fullMoon'
  | 'reedRush'
  | 'balloons'
  | 'rainFront'
  | 'frogConcert'
  | 'fireflyNight'
  | 'timeRift'
  | 'miniBoss'
  | 'featherStorm'
  | 'snowStorm';

export type RankId = 'D' | 'C' | 'B' | 'A' | 'S' | 'SS' | 'SSS';

export type QualityLevel = 'low' | 'medium' | 'high';

export type LocaleId = 'de' | 'en';

export type Vec2 = {
  x: number;
  y: number;
};

export type Rect = {
  x: number;
  y: number;
  w: number;
  h: number;
};

/** Ein Treffer-Anfrage für die Treffererkennung. */
export type HitRequest = {
  x: number;
  y: number;
};

/** Ergebnis der Trefferprüfung für ein einzelnes Ziel. */
export type HitCheck = {
  hit: boolean;
  perfect: boolean;
  /** Distanz vom Zentrum als Anteil des Trefferradius (0..1). */
  proximity: number;
};

export type EnvironmentKind =
  | 'windmill'
  | 'lantern'
  | 'cans'
  | 'sign'
  | 'bell'
  | 'scarecrow'
  | 'pumpkin'
  | 'mushroom'
  | 'water'
  | 'bucketRope'
  | 'treeHole'
  | 'reeds'
  | 'cart'
  | 'weathervane'
  | 'bottle'
  | 'firefly'
  | 'ghostlight'
  | 'lighthouse'
  | 'foghorn'
  | 'buoy'
  | 'crates'
  | 'stoneCircle'
  | 'glowShroom'
  | 'nestBox'
  | 'well'
  | 'fenceGate';

export type ScoreBreakdown = {
  base: number;
  speed: number;
  depth: number;
  size: number;
  precision: number;
  combo: number;
  time: number;
  event: number;
  bonuses: { label: string; value: number }[];
  total: number;
};

export type RoundResult = {
  mode: ModeId;
  map: MapId;
  score: number;
  hits: number;
  misses: number;
  shots: number;
  perfectHits: number;
  bestCombo: number;
  bestHitValue: number;
  bestHitTarget: TargetId | null;
  avgReactionMs: number;
  /** Reaktionszeit: Zeit zwischen Ziel-Erscheinen und Treffer (Mittelwert). */
  targetsHit: Partial<Record<TargetId, number>>;
  eventBonuses: number;
  rank: RankId;
  previousBest: number;
  isRecord: boolean;
  durationSec: number;
  bossesDefeated: number;
  longestChain: number;
  maxStreakNoMiss: number;
  maxPerfectStreak: number;
  swarmClears: number;
  fastestSwarmClearSec: number | null;
  hiddenObjectsFound: number;
  goldInStorm: boolean;
  xpGained: number;
  coinsGained: number;
  date: string;
};

export type Settings = {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  quality: QualityLevel;
  screenshake: number;
  particleDensity: number;
  crosshairSize: number;
  crosshairStyle: string;
  crosshairColor: string;
  hudTheme: string;
  weaponSkin: string;
  colorblindMode: boolean;
  highContrastHits: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  locale: LocaleId | 'auto';
  showFps: boolean;
  bindings: { reload: string[]; pause: string[]; crosshairToggle: string[] };
};
