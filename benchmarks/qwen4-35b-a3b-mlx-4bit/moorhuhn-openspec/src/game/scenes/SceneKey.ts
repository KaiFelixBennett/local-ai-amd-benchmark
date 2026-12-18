/** Registry of all scene keys used by the game. */
export const SceneKey = {
  Boot: 'Boot',
  Menu: 'Menu',
  ModeSelect: 'ModeSelect',
  MapSelect: 'MapSelect',
  HowTo: 'HowTo',
  SettingsView: 'SettingsView',
  Highscores: 'Highscores',
  StatsView: 'StatsView',
  ProgressView: 'ProgressView',
  Credits: 'Credits',
  Play: 'Play',
  Results: 'Results',
} as const;

export type SceneKey = (typeof SceneKey)[keyof typeof SceneKey];

/** Scene event names emitted by PlayScene for other systems to subscribe to. */
export const PlayEvents = {
  Shoot: 'shoot',
  Reload: 'reload',
  TogglePause: 'toggle-pause',
  ToggleFullscreen: 'toggle-fullscreen',
  Paused: 'paused',
  Resumed: 'resumed',
} as const;

/** Scene event names emitted by the round controller. */
export const RoundEvents = {
  Ended: 'round:ended',
} as const;

/** Scene event names emitted by target entities. */
export const TargetEvents = {
  Hit: 'target:hit',
  Destroyed: 'target:destroyed',
} as const;

/** Scene event names emitted by the dynamic event system. */
export const EventEvents = {
  Announced: 'event:announced',
  Started: 'event:started',
  Ended: 'event:ended',
} as const;

/** Scene event names emitted by the mini-boss system and entity. */
export const MiniBossEvents = {
  Announced: 'miniboss:announced',
  Started: 'miniboss:started',
  PhaseChanged: 'miniboss:phase-changed',
  Defeated: 'miniboss:defeated',
  Escaped: 'miniboss:escaped',
} as const;