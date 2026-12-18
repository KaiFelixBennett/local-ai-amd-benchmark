export type ModeId = 'classic' | 'blitz' | 'precision' | 'endless' | 'daily' | 'zen' | 'tutorial';
export type MapId = 'bog' | 'cliffs' | 'moon';
export type Language = 'de' | 'en';
export type Quality = 'low' | 'medium' | 'high';

export type TargetKind =
  | 'moorflatterer'
  | 'schnellfeder'
  | 'korkenzieher'
  | 'panzerpelz'
  | 'goldschnabel'
  | 'nebelfluesterer'
  | 'taeuscher'
  | 'schwarmvoegel'
  | 'kurvensegler'
  | 'sturmvogel'
  | 'boss-gepanzert'
  | 'boss-akrobat'
  | 'boss-nacht';

export type EventKind =
  | 'fog'
  | 'wind'
  | 'storm'
  | 'golden-flock'
  | 'moon'
  | 'mass-start'
  | 'balloons'
  | 'rain-front'
  | 'frog-concert'
  | 'fireflies'
  | 'time-rift'
  | 'boss'
  | 'featherstorm';

export interface Point {
  x: number;
  y: number;
}

export interface RoundConfig {
  mode: ModeId;
  map: MapId;
  seed: string;
  duration?: number;
}

export interface TargetDefinition {
  kind: TargetKind;
  nameKey: string;
  basePoints: number;
  speed: number;
  size: number;
  hitRadius: number;
  hp: number;
  life: number;
  color: string;
  accent: string;
  rare: boolean;
  descriptionKey: string;
}

export type FlightType =
  | 'line'
  | 'bezier'
  | 'sine'
  | 'spiral'
  | 'dive'
  | 'stop'
  | 'formation'
  | 'depth';

export interface FlightPath {
  type: FlightType;
  start: Point;
  end: Point;
  control?: Point;
  amplitude: number;
  frequency: number;
  phase: number;
  depth: number;
  direction: number;
}

export interface RoundStats {
  shots: number;
  hits: number;
  misses: number;
  perfectHits: number;
  maxCombo: number;
  bestHit: number;
  reactionTotal: number;
  reactionCount: number;
  targetKinds: TargetKind[];
  eventBonuses: number;
  chainReactions: number;
  maxChain: number;
  bossesDefeated: number;
  goldHits: number;
  hiddenObjects: number;
  score: number;
}

export interface HudState {
  time: number;
  score: number;
  combo: number;
  multiplier: number;
  comboTime: number;
  ammo: number;
  magazine: number;
  reloading: boolean;
  reloadProgress: number;
  weaponState: 'ready' | 'empty' | 'reloading';
  eventName: string;
  eventTime: number;
  eventMultiplier: number;
  bossName: string;
  bossHp: number;
  bossMaxHp: number;
  phase: string;
  challenge: string;
  challengeProgress: number;
  difficulty: number;
  seed: string;
  fps: number;
  activeTargets: number;
  activeParticles: number;
  poolSize: number;
}

export interface EventNotice {
  title: string;
  subtitle: string;
  kind: EventKind;
  duration: number;
}

export interface RoundResult {
  mode: ModeId;
  map: MapId;
  score: number;
  hits: number;
  misses: number;
  shots: number;
  accuracy: number;
  perfectHits: number;
  maxCombo: number;
  bestHit: number;
  averageReaction: number;
  targetKinds: TargetKind[];
  eventBonuses: number;
  chainReactions: number;
  maxChain: number;
  bossesDefeated: number;
  goldHits: number;
  hiddenObjects: number;
  rank: string;
  personalBest: boolean;
  previousBest: number;
  seed: string;
  date: string;
  xp: number;
  feathers: number;
}

export interface Settings {
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  ambientVolume: number;
  quality: Quality;
  screenshake: number;
  particles: number;
  crosshairSize: number;
  crosshairColor: string;
  colorBlind: boolean;
  highContrast: boolean;
  reducedMotion: boolean;
  reducedFlashes: boolean;
  language: Language;
  showFps: boolean;
  keyReload: string;
  keyPause: string;
}

export interface Highscore {
  score: number;
  mode: ModeId;
  map: MapId;
  rank: string;
  date: string;
  seed: string;
}

export interface PlayerStats {
  rounds: number;
  shots: number;
  hits: number;
  misses: number;
  perfectHits: number;
  bestCombo: number;
  bestScore: number;
  playTime: number;
  chainReactions: number;
  bossesDefeated: number;
  goldHits: number;
  hiddenObjects: number;
}

export interface SaveData {
  version: number;
  xp: number;
  level: number;
  feathers: number;
  settings: Settings;
  stats: PlayerStats;
  highscores: Record<string, Highscore[]>;
  achievements: string[];
  challenges: Record<string, number>;
  unlockedCrosshairs: string[];
  selectedCrosshair: string;
  selectedHud: string;
  selectedWeapon: string;
  tutorialSeen: boolean;
}

export interface GameCallbacks {
  onHUD: (state: HudState) => void;
  onEvent: (notice: EventNotice) => void;
  onEnd: (result: RoundResult) => void;
  onReady: () => void;
  onPause?: (paused: boolean) => void;
}
