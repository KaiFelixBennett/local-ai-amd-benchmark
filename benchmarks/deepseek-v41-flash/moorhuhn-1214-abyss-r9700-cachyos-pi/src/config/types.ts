/** Shared typed configuration contracts. All gameplay balance lives in config files. */

export type Language = 'de' | 'en';
export type LanguagePref = Language | 'auto';

export type MapId = 'nebelmoor' | 'sturmklippen' | 'mondbruch' | 'daemmerwald';
export type ModeId =
  'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen' | 'featherstorm';

export type TargetKind =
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
  | 'schilfgeist'
  | 'klippenstuerzer'
  | 'mondfalter'
  | 'frostfeder'
  | 'balloon'
  | 'boss_armored'
  | 'boss_acrobat'
  | 'boss_night';

export type FlightKind =
  | 'linear'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'switch'
  | 'hover'
  | 'formation'
  | 'depth'
  | 'wind';

export type EventId =
  | 'fog'
  | 'crosswind'
  | 'storm'
  | 'golden_swarm'
  | 'full_moon'
  | 'reed_rush'
  | 'balloons'
  | 'rain_front'
  | 'frog_concert'
  | 'firefly_night'
  | 'time_rift'
  | 'featherstorm';

export type PropEffect =
  'points' | 'time' | 'multiplier' | 'spawn' | 'slow' | 'scare' | 'reveal' | 'fun';

export interface TargetConfig {
  kind: TargetKind;
  nameKey: string;
  descKey: string;
  quipKey: string;
  /** Base points before all multipliers. */
  basePoints: number;
  hp: number;
  /** Base hitbox radius in logical pixels at scale 1. */
  hitRadius: number;
  /** Relative radius of the Perfect-Hit zone (0..1). */
  perfectFactor: number;
  /** Base travel speed in px/s. */
  speed: number;
  /** Base display scale. */
  scale: number;
  /** Weight used by spawn director unless map override exists. */
  weight: number;
  weightByMap?: Partial<Record<MapId, number>>;
  /** Only spawned when the matching event/weather flag is active. */
  requiresWeather?: boolean;
  requiresEvent?: EventId;
  /** Weight used while its weather/event requirement is fulfilled. */
  eventWeight?: number;
  exclusiveMap?: MapId;
  /** Available flight plans (the runtime picks one via RNG). */
  flights: FlightKind[];
  /** Formation size range for swarm spawns. */
  formation?: [number, number];
  armorStages?: number;
  minTime?: number;
  maxActive?: number;
  cooldown?: number;
  sound: string;
  palette: {
    body: number;
    wing: number;
    belly: number;
    accent: number;
    beak: number;
  };
  /** Special scoring trait: depth walker changes points with depth. */
  depthWalker?: boolean;
  deceptive?: boolean;
  boss?: boolean;
  /** Extra score factor for tiny targets. */
  sizeBonus?: boolean;
  /** Minimum difficulty factor at which this target can appear. */
  minDifficulty?: number;
}

export interface BossConfig {
  id: string;
  kind: TargetKind;
  nameKey: string;
  descKey: string;
  quipKey: string;
  hp: number;
  hitRadius: number;
  scale: number;
  speed: number;
  basePoints: number;
  rewardFeathers: number;
  introSeconds: number;
  phases: number;
  sound: string;
  palette: TargetConfig['palette'];
  flight: FlightKind;
  /** Boss is tied to a map's identity (chosen by map when possible). */
  homeMap?: MapId;
}

export interface ModeConfig {
  id: ModeId;
  nameKey: string;
  descKey: string;
  taglineKey: string;
  duration: number; // 0 = open-ended (Endless)
  magSize: number;
  reloadTime: number;
  autoReload: boolean;
  reserveAmmo: number | null; // null = unlimited
  comboWindow: number;
  comboMissComboLoss: number;
  comboMissWindowLoss: number;
  missTimePenalty: number;
  spawnInterval: number;
  speedMul: number;
  scoreMul: number;
  rankScale: number;
  maxActive: number;
  difficultyMin: number;
  difficultyMax: number;
  difficulty: DifficultyBounds;
  bossAt: number | null;
  eventsEnabled: boolean;
  zen: boolean;
  precision: boolean;
  daily: boolean;
  deterministic: boolean;
  featherstorm: boolean;
  accent: string;
  icon: string;
}

export interface DifficultyBounds {
  min: number;
  max: number;
  accuracyWeight: number;
  comboWeight: number;
  scoreWeight: number;
  missWeight: number;
  reactionWeight: number;
  timeWeight: number;
  smoothing: number;
}

export interface PropConfig {
  id: string;
  type: string;
  nameKey: string;
  x: number;
  y: number;
  scale: number;
  radius: number;
  points: number;
  effect: PropEffect;
  value?: number;
  duration?: number;
  cooldown: number;
  hidden?: boolean;
  oneTime?: boolean;
  sound: string;
  quipKey?: string;
  /** Visual palette override for special props. */
  tint?: number;
  depth?: number;
  chainId?: string;
}

export interface ChainStep {
  /** Prop animated by this step (optional for pure reward steps). */
  propId?: string;
  delay: number;
  action: 'anim' | 'spawn' | 'multiplier' | 'time' | 'points' | 'event' | 'fun';
  value?: number;
  targetKind?: TargetKind;
  count?: number;
  eventId?: EventId;
  textKey: string;
  sound: string;
  bannerKey?: string;
}

export interface ChainConfig {
  id: string;
  nameKey: string;
  descKey: string;
  triggerPropId: string;
  steps: ChainStep[];
  /** Stations incl. trigger; >= 5 qualifies for the five-station challenge. */
  stations: number;
  rewardKey: string;
  cooldown: number;
}

export interface EventConfig {
  id: EventId;
  nameKey: string;
  descKey: string;
  duration: number;
  color: string;
  weather: boolean;
  fog: number;
  windX: number;
  rain: boolean;
  lightning: boolean;
  timeScale: number;
  scoreMul: number;
  spawnRateMul: number;
  musicBoost: number;
  spawnKind?: TargetKind;
  spawnCount?: number;
  spawnOnStart?: boolean;
  mapExclusive?: MapId;
  bannerIcon: string;
}

export interface MapConfig {
  id: MapId;
  nameKey: string;
  descKey: string;
  taglineKey: string;
  unlockedByDefault: boolean;
  unlockLevel?: number;
  unlockCost?: number;
  palette: {
    skyTop: number;
    skyBottom: number;
    sun: number;
    far: number;
    mid: number;
    near: number;
    ground: number;
    accent: number;
    fog: number;
  };
  ambient: 'fog' | 'wind' | 'night' | 'dusk';
  specialEvent: EventId;
  exclusiveTarget: TargetKind;
  targetWeightOverrides?: Partial<Record<TargetKind, number>>;
  bossId: string;
  props: PropConfig[];
  chains: ChainConfig[];
  /** Rectangular foreground occluders that block shots at low-depth targets. */
  occluders: Array<{ x: number; y: number; w: number; h: number }>;
  musicRoot: number;
  previewIcon: string;
}

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  quality: 'low' | 'medium' | 'high';
  screenshake: number; // 0..1
  particleDensity: number; // 0..1
  crosshairSize: number; // 0.7..1.6
  crosshairColor: string;
  colorblindMode: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  language: LanguagePref;
  keyReload: string;
  keyPause: string;
  keyFullscreen: string;
  fullscreenHint: boolean;
}

export interface ProfileData {
  xp: number;
  level: number;
  feathers: number;
  tutorialDone: boolean;
  selectedCrosshair: string;
  selectedHud: string;
  selectedWeapon: string;
  ownedCrosshairs: string[];
  ownedHudThemes: string[];
  ownedWeaponSkins: string[];
  unlockedMaps: MapId[];
  unlockedModes: ModeId[];
  badges: string[];
  selectedMode: ModeId;
  selectedMap: MapId;
}

export interface CareerStats {
  rounds: number;
  shots: number;
  hits: number;
  misses: number;
  perfectHits: number;
  totalScore: number;
  playSeconds: number;
  bestScore: number;
  bestCombo: number;
  bestAccuracy: number;
  bestPerfectStreak: number;
  bossKills: number;
  chainCompletions: number;
  maxChainStations: number;
  swarmBonuses: number;
  maxMultikill: number;
  goldInStorm: number;
  dailyRounds: number;
  hiddenFoundByMap: Partial<Record<MapId, number>>;
  mapsPlayed: MapId[];
  modesPlayed: ModeId[];
}

export interface HighScoreEntry {
  id: string;
  score: number;
  rank: string;
  mode: ModeId;
  map: MapId;
  accuracy: number;
  maxCombo: number;
  perfectHits: number;
  dateIso: string;
  seed: number;
}

export interface DailyRecord {
  score: number;
  rank: string;
  date: string;
}

export interface ChallengeState {
  progress: number;
  completed: boolean;
}

export interface SaveData {
  version: number;
  settings: Settings;
  profile: ProfileData;
  achievements: string[];
  challenges: Record<string, ChallengeState>;
  stats: CareerStats;
  highScores: HighScoreEntry[];
  daily: Record<string, DailyRecord>;
}

export interface RoundConfig {
  mode: ModeConfig;
  map: MapConfig;
  seed: number;
  isDaily: boolean;
  dailyKey: string;
  isTutorial: boolean;
  isAttract: boolean;
}

export interface RoundSummary {
  mode: ModeId;
  map: MapId;
  score: number;
  shots: number;
  hits: number;
  misses: number;
  accuracy: number;
  perfectHits: number;
  maxCombo: number;
  bestHit: number;
  bestHitKind: TargetKind | null;
  reactionMs: number;
  targetKindsHit: TargetKind[];
  eventBonusScore: number;
  eventNames: EventId[];
  bossesKilled: number;
  bossNoMissKills: number;
  chainsCompleted: number;
  maxChainStations: number;
  swarmsCleared: number;
  maxMultikill: number;
  goldInStorm: boolean;
  hiddenObjectsFound: number;
  perfectStreak: number;
  hitsWithoutMiss: number;
  durationPlayed: number;
  seed: number;
  rank: string;
  xpGain: number;
  featherGain: number;
  isRecord: boolean;
  previousBest: number;
  newAchievements: string[];
  newBadges: string[];
  completedChallenges: string[];
  updatedChallenges: Array<{ id: string; progress: number; target: number; completed: boolean }>;
  breakdown: ScoreBreakdown;
  isDaily: boolean;
  dailyKey: string;
}

export interface ScoreBreakdown {
  base: number;
  speed: number;
  depth: number;
  size: number;
  precision: number;
  combo: number;
  streak: number;
  event: number;
  trick: number;
  time: number;
  mode: number;
  total: number;
}

export interface HitContext {
  basePoints: number;
  speed: number;
  depth: number;
  size: number;
  precision: 'perfect' | 'normal';
  comboCount: number;
  streak: number;
  eventMul: number;
  trickBonus: number;
  timeLeft: number;
  duration: number;
  modeMul: number;
  precisionMode: boolean;
  bossPhase?: number;
}

export interface AchievementContext {
  stats: CareerStats;
  round?: RoundSummary;
  achievements: string[];
}

export interface ChallengeContext {
  round: RoundSummary;
  stats: CareerStats;
  challenges: Record<string, ChallengeState>;
}
