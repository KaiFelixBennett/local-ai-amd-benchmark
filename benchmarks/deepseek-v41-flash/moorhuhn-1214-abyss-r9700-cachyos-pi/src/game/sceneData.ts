import type { ChallengeState, MapId, ModeId, ProfileData, Settings } from '../config/types';
import type { AudioManager } from '../core/audio';
import type { AppEvents } from '../core/events';
import type { EventBus } from '../core/eventBus';

export interface GameServices {
  audio: AudioManager;
  bus: EventBus<AppEvents>;
  settings: () => Settings;
  profile: () => ProfileData;
  challenges: () => Record<string, ChallengeState>;
  bestScoreFor: (mode: ModeId, map: MapId) => number;
  translate: (key: string, vars?: Record<string, string | number>) => string;
  onPauseRequest: () => void;
  onFullscreenRequest: () => void;
}

export interface GameStartData {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  dailyKey: string;
  isDaily: boolean;
  isTutorial: boolean;
  isAttract: boolean;
  services: GameServices;
}

export const GAME_SCENE_KEY = 'GameScene';
