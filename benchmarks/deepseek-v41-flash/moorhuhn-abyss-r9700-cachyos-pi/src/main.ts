import Phaser from 'phaser';
import './ui/styles.css';
import { detectLocale, I18n } from './core/i18n';
import { applyRun, loadSave, persistSave, resetStats, unlockEverything, type StorageLike } from './core/save';
import { AudioManager } from './game/audio/AudioManager';
import { BootScene } from './game/scenes/BootScene';
import { PlayScene } from './game/scenes/PlayScene';
import type { GameBridge, HudState, RoundFinishedData } from './game/bridge';
import { Ui } from './ui/ui';
import type { ResultsView } from './ui/screens';
import type { MapId, ModeId } from './core/config';
import { dateStamp } from './core/rng';

const stage = document.getElementById('stage');
const uiRoot = document.getElementById('ui-root');
if (!stage || !uiRoot) throw new Error('Missing #stage or #ui-root');

const storage: StorageLike = {
  getItem: (key) => {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem: (key, value) => {
    try {
      window.localStorage.setItem(key, value);
    } catch {
      // storage full or blocked: the game keeps running with an in-memory save
    }
  },
  removeItem: (key) => {
    try {
      window.localStorage.removeItem(key);
    } catch {
      // ignore
    }
  },
};

const loaded = loadSave(storage);
const save = loaded.save;
const initialLocale =
  save.settings.language === 'auto' ? detectLocale(navigator.language) : save.settings.language;
const i18n = new I18n(initialLocale);
document.documentElement.lang = initialLocale;
const audio = new AudioManager();

let scene: PlayScene | null = null;
let pendingStart: { modeId: ModeId; mapId: MapId; tutorial: boolean } | null = null;
let lastRun: { modeId: ModeId; mapId: MapId } | null = null;
let ui: Ui | null = null;
let audioUnlockRequested = false;
let audioMuted = false;

function applyAudioVolumes(): void {
  audio.setVolumes({
    master: save.settings.masterVolume,
    music: save.settings.musicVolume,
    sfx: save.settings.sfxVolume,
    ambient: save.settings.ambientVolume,
  });
}
applyAudioVolumes();

function persist(): void {
  persistSave(storage, save);
}

function ensureAudio(): void {
  if (audioUnlockRequested) return;
  audioUnlockRequested = true;
  void audio.unlock().then(() => {
    applyAudioVolumes();
  });
}

document.addEventListener('pointerdown', ensureAudio, { passive: true });
document.addEventListener('keydown', ensureAudio);

const bridge: GameBridge = {
  audio,
  i18n,
  settings: save.settings,
  getSettings: () => save.settings,
  onHud: (state: HudState) => ui?.updateHud(state),
  onBanner: (title, subtitle, tone) => ui?.showBanner(title, subtitle, tone),
  onToast: (text, tone) => ui?.toast(text, tone ?? 'info'),
  onRoundFinished: (data) => handleRoundFinished(data),
  onShot: () => ui?.pulseCrosshair(),
  onReload: () => {
    // UI feedback is handled by the HUD ammo state; this hook is kept for future effects.
  },
  onTutorial: (step, total) => ui?.tutorialStep(step, total),
  onTutorialDone: () => ui?.tutorialStep(-1, 0),
  isTutorialDone: () => save.tutorialDone,
  markTutorialDone: () => {
    save.tutorialDone = true;
    persist();
  },
  onAttractMap: () => {
    // The attract scene reports its map so menus could react; no UI change needed yet.
  },
  onSceneReady: (instance) => {
    scene = instance as PlayScene;
    exposeDebugHandle();
    if (pendingStart) {
      const start = pendingStart;
      pendingStart = null;
      scene.startRound({ modeId: start.modeId, mapId: start.mapId, tutorial: start.tutorial });
    }
  },
};

function buildResultsView(data: RoundFinishedData, applied: ReturnType<typeof applyRun>, previousBest: number): ResultsView {
  const kinds = Object.entries(data.metrics.hitsByKind)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .map(([kind, count]) => ({ kind, count }));
  return {
    rank: applied.summary.rank,
    rankNameKey: `rank.${applied.summary.rank}`,
    score: data.metrics.score,
    hits: data.metrics.hits,
    misses: data.metrics.misses,
    shots: data.metrics.shots,
    accuracy: data.metrics.accuracy,
    perfects: data.metrics.perfects,
    bestCombo: data.metrics.bestCombo,
    bestHit: data.metrics.bestHit,
    reactionMs: data.metrics.reactionMs,
    eventBonus: data.metrics.eventBonus ?? 0,
    xp: applied.summary.xp,
    currency: applied.summary.currency,
    isNewBest: previousBest > 0 && data.metrics.score > previousBest,
    bestDelta: Math.max(0, data.metrics.score - previousBest),
    bestScore: save.stats.bestScore,
    modeId: data.modeId,
    mapId: data.mapId,
    date: data.date || dateStamp(),
    kinds,
    newAchievements: applied.notifications.newAchievements,
    newChallenges: applied.notifications.newChallenges,
  };
}

function handleRoundFinished(data: RoundFinishedData): void {
  if (!ui) return;
  const previousBest = save.stats.bestScore;
  const applied = applyRun(save, {
    metrics: data.metrics,
    mode: data.modeId,
    map: data.mapId,
    seed: data.seed,
    date: data.date,
  });
  persist();
  ui.refreshSave(save);
  const view = buildResultsView(data, applied, previousBest);
  ui.showResults(view);

  if (applied.notifications.levelUps.length > 0) {
    audio.play('levelUp', { gain: 0.9 });
    ui.toast(i18n.t('notify.levelUp', { level: save.progress.level }), 'good');
  }
  for (const id of applied.notifications.newAchievements.slice(0, 3)) {
    audio.play('achievement', { gain: 0.8 });
    ui.toast(i18n.t('notify.achievement', { name: i18n.t(`achievements.${id}`) }), 'good');
  }
  for (const id of applied.notifications.newChallenges.slice(0, 3)) {
    ui.toast(i18n.t('notify.challenge', { name: i18n.t(`challenge.${id}`) }), 'good');
  }
  if (view.isNewBest) audio.play('rare', { gain: 0.9 });
  lastRun = { modeId: data.modeId, mapId: data.mapId };
}

function startRun(modeId: ModeId, mapId: MapId, tutorial: boolean): void {
  lastRun = { modeId, mapId };
  if (!scene) {
    pendingStart = { modeId, mapId, tutorial };
    return;
  }
  scene.startRound({ modeId, mapId, tutorial });
}

function restartRun(): void {
  if (!lastRun) return;
  scene?.quitToAttract();
  startRun(lastRun.modeId, lastRun.mapId, false);
  ui?.hideScreensForPlay();
}

function quitToMenu(): void {
  scene?.quitToAttract();
  ui?.show('menu');
  audio.setMusicIntensity(0.2);
}

function pauseGame(): void {
  if (!scene?.isPlaying() || scene.isPaused()) return;
  scene.pauseRound();
  ui?.show('pause');
}

function resumeGame(): void {
  if (!scene?.isPaused()) {
    ui?.hideScreensForPlay();
    return;
  }
  scene.resumeRound();
  ui?.hideScreensForPlay();
}

async function toggleFullscreen(enabled: boolean): Promise<void> {
  try {
    if (enabled && !document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    } else if (!enabled && document.fullscreenElement) {
      await document.exitFullscreen();
    }
    save.settings.fullscreen = !!document.fullscreenElement;
    persist();
  } catch {
    save.settings.fullscreen = false;
    persist();
    ui?.toast(i18n.t('notify.fullscreenFailed'), 'warn');
  }
}

ui = new Ui(uiRoot, i18n, save, {
  onStart: (modeId, mapId, tutorial) => {
    ensureAudio();
    startRun(modeId, mapId, tutorial);
  },
  onResume: () => resumeGame(),
  onRestart: () => restartRun(),
  onQuit: () => quitToMenu(),
  onTutorialStart: () => {
    save.tutorialDone = false;
    persist();
    const selected = ui?.getSelected();
    ui?.hideScreensForPlay();
    startRun('classic', selected?.map ?? 'nebelfog', true);
  },
  onSettingsChanged: () => {
    applyAudioVolumes();
    scene?.refreshSettings();
    bridge.settings = save.settings;
  },
  onPersist: () => persist(),
  onDevUnlock: () => {
    unlockEverything(save);
    persist();
  },
  onResetStats: () => {
    resetStats(save);
    persist();
  },
  onClearScores: () => {
    save.scores = [];
    persist();
  },
  onFullscreen: (enabled) => {
    void toggleFullscreen(enabled);
  },
  onCopy: (text) => {
    void navigator.clipboard
      ?.writeText(text)
      .catch(() => ui?.toast(i18n.t('results.copied'), 'warn'));
  },
  onLocaleChanged: (locale) => {
    document.documentElement.lang = locale;
    save.settings.language = locale;
    persist();
    const current = ui?.getCurrentScreen();
    if (current) ui?.show(current);
  },
});

const gameConfig: Phaser.Types.Core.GameConfig = {
  type: Phaser.AUTO,
  parent: 'stage',
  width: 1920,
  height: 1080,
  backgroundColor: '#0a0d07',
  banner: false,
  render: {
    antialias: true,
    antialiasGL: true,
    roundPixels: false,
    powerPreference: 'high-performance',
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
    width: 1920,
    height: 1080,
  },
  fps: { target: 60, min: 30, forceSetTimeOut: false },
  audio: { noAudio: true },
  input: { activePointers: 1 },
  scene: [BootScene, PlayScene],
};

const game = new Phaser.Game(gameConfig);
game.registry.set('bridge', bridge);

function exposeDebugHandle(): void {
  const handle = {
    scene,
    save,
    ui,
    i18n,
    audio,
    startRound: (modeId: ModeId, mapId: MapId, tutorial = false) => startRun(modeId, mapId, tutorial),
    hud: () => ui?.lastHudState() ?? null,
    pause: () => pauseGame(),
    resume: () => resumeGame(),
  };
  (window as unknown as { __mm?: unknown; __game?: unknown }).__mm = handle;
  (window as unknown as { __mm?: unknown; __game?: unknown }).__game = handle;
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  switch (event.code) {
    case 'Escape':
    case 'KeyP':
      if (scene?.isPlaying()) {
        if (scene.isPaused()) resumeGame();
        else pauseGame();
        event.preventDefault();
      }
      break;
    case 'Enter':
      if (ui && !ui.isPlaying()) {
        const screen = ui.getCurrentScreen();
        if (screen === 'title') ui.show('menu');
        else if (screen === 'menu') ui.startCurrent();
        else if (screen === 'pause') resumeGame();
      }
      break;
    case 'KeyM':
      audio.setMuted(!audioMuted);
      audioMuted = !audioMuted;
      ui?.toast(audioMuted ? i18n.t('common.off') : i18n.t('common.on'), 'info');
      break;
    case 'F11':
      event.preventDefault();
      void toggleFullscreen(!document.fullscreenElement);
      break;
    default:
      break;
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && scene?.isPlaying() && !scene.isPaused()) {
    pauseGame();
  }
});

window.addEventListener('beforeunload', () => persist());

if (loaded.migrated || loaded.recovered) persist();

// Keep the UI in sync with browser locale changes only when language is set to auto.
window.addEventListener('languagechange', () => {
  if (save.settings.language !== 'auto') return;
  i18n.setLocale(detectLocale(navigator.language));
  const current = ui?.getCurrentScreen();
  if (current) ui?.show(current);
});
