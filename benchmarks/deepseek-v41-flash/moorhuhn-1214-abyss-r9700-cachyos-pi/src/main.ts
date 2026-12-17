import Phaser from 'phaser';
import './styles.css';
import { DEFAULT_SETTINGS } from './config/balance';
import { MODES } from './config/modes';
import type { Language, MapId, ModeId, SaveData, Settings } from './config/types';
import { finalizeProgression } from './core/achievements';
import { AudioManager } from './core/audio';
import { EventBus } from './core/eventBus';
import type { AppEvents, RoundDraft } from './core/events';
import { resolveLanguage, translate } from './core/i18n';
import { levelFromXp } from './core/progression';
import { dailyChallengeSeed, localDateKey, randomSeed } from './core/rng';
import { browserStorage, loadSave, persistSave as writeSave } from './core/save';
import { GameScene } from './game/GameScene';
import { GAME_SCENE_KEY, type GameServices, type GameStartData } from './game/sceneData';
import { TRANSLATIONS } from './i18n/translations';
import { GameUI, type GameUIHost } from './ui/gameUI';

/**
 * Application shell: owns persistence, language, audio, Phaser lifecycle and the UI host.
 * The Phaser scene stays presentation/round focused; all cross-round progression lives here.
 */
class MoorlandApp implements GameUIHost, GameServices {
  readonly save: SaveData;
  readonly audio = new AudioManager();
  readonly bus = new EventBus<AppEvents>();

  private readonly storage = browserStorage();
  private readonly ui: GameUI;
  private game!: Phaser.Game;
  private language: Language;

  private paused = false;
  private roundActive = false;
  private tutorialActive = false;
  private roundMode: ModeId = 'classic';
  private roundMap: MapId = 'nebelmoor';
  private sceneReady = false;

  private tutorialTimer: number | null = null;
  private audioSyncTimer: number | null = null;

  constructor() {
    this.save = loadSave(this.storage);
    this.language = resolveLanguage(this.save.settings.language, this.browserLanguage());
    this.audio.applySettings(this.save.settings);
    this.ui = new GameUI(this);
    this.bindBus();
    this.boot();
    if (import.meta.env.DEV) this.expose('__moorland', this);
  }

  // ---------------------------------------------------------------------------
  // GameUIHost / GameServices surface
  // ---------------------------------------------------------------------------
  t(key: string, vars?: Record<string, string | number>): string {
    return translate(TRANSLATIONS, this.language, key, vars);
  }

  translate(key: string, vars?: Record<string, string | number>): string {
    return this.t(key, vars);
  }

  getLanguage(): Language {
    return this.language;
  }

  settings(): Settings {
    return this.save.settings;
  }

  profile(): SaveData['profile'] {
    return this.save.profile;
  }

  challenges(): SaveData['challenges'] {
    return this.save.challenges;
  }

  bestScoreFor(mode: ModeId, map: MapId): number {
    if (mode === 'daily') {
      const today = this.save.daily[localDateKey()];
      if (today) return today.score;
      const keys = Object.keys(this.save.daily).sort().reverse();
      const latestKey = keys[0];
      return latestKey ? (this.save.daily[latestKey]?.score ?? 0) : 0;
    }
    let best = 0;
    for (const entry of this.save.highScores) {
      if (entry.mode === mode && entry.map === map) best = Math.max(best, entry.score);
    }
    return best;
  }

  persistSave(): void {
    writeSave(this.storage, this.save);
  }

  startRound(modeId: ModeId, mapId: MapId): void {
    this.clearTutorialTimer();
    this.audio.unlock();
    this.audio.applySettings(this.save.settings);
    this.audio.setPaused(false);
    this.paused = false;
    this.tutorialActive = false;
    this.roundActive = true;
    this.roundMode = modeId;
    this.roundMap = mapId;
    const isDaily = MODES[modeId].daily;
    const dailyKey = isDaily ? localDateKey() : '';
    const seed = isDaily ? dailyChallengeSeed(dailyKey) : randomSeed();
    const data: GameStartData = {
      modeId,
      mapId,
      seed,
      dailyKey,
      isDaily,
      isTutorial: false,
      isAttract: false,
      services: this,
    };
    this.ui.enterGameplay(false);
    this.startScene(data);
    this.syncAudioSoon();
  }

  startTutorial(): void {
    this.clearTutorialTimer();
    this.audio.unlock();
    this.audio.applySettings(this.save.settings);
    this.audio.setPaused(false);
    this.paused = false;
    this.tutorialActive = true;
    this.roundActive = true;
    this.roundMode = 'classic';
    this.roundMap = this.save.profile.selectedMap;
    const data: GameStartData = {
      modeId: 'classic',
      mapId: this.roundMap,
      seed: randomSeed(),
      dailyKey: '',
      isDaily: false,
      isTutorial: true,
      isAttract: false,
      services: this,
    };
    this.ui.enterGameplay(true);
    this.startScene(data);
    this.syncAudioSoon();
  }

  showAttract(mapId?: MapId): void {
    this.paused = false;
    this.tutorialActive = false;
    this.roundActive = false;
    const data: GameStartData = {
      modeId: 'classic',
      mapId: mapId ?? this.save.profile.selectedMap,
      seed: randomSeed(),
      dailyKey: '',
      isDaily: false,
      isTutorial: false,
      isAttract: true,
      services: this,
    };
    this.startScene(data);
  }

  togglePause(): void {
    if (!this.roundActive) return;
    if (this.paused) {
      this.resume();
      return;
    }
    const scene = this.getScene();
    if (!scene) return;
    this.paused = true;
    scene.setPaused(true);
    this.ui.showPause();
  }

  resume(): void {
    this.paused = false;
    const scene = this.getScene();
    scene?.setPaused(false);
    this.ui.hidePause();
  }

  endRound(): void {
    if (this.tutorialActive) {
      this.goMenu();
      return;
    }
    if (!this.roundActive) return;
    this.resume();
    const scene = this.getScene();
    scene?.endRoundNow();
  }

  restartRound(): void {
    if (this.tutorialActive) {
      this.startTutorial();
      return;
    }
    this.startRound(this.roundMode, this.roundMap);
  }

  goMenu(): void {
    this.clearTutorialTimer();
    this.paused = false;
    this.tutorialActive = false;
    this.roundActive = false;
    this.audio.setPaused(false);
    this.ui.showScreen('menu');
    this.showAttract();
  }

  applyLiveSettings(): void {
    const nextLanguage = resolveLanguage(this.save.settings.language, this.browserLanguage());
    const changed = nextLanguage !== this.language;
    this.language = nextLanguage;
    this.audio.applySettings(this.save.settings);
    this.ui.applyAccessibility();
    if (changed) this.ui.refreshLanguage();
  }

  resetSettings(): void {
    this.save.settings = { ...DEFAULT_SETTINGS };
    this.audio.applySettings(this.save.settings);
    this.language = resolveLanguage(this.save.settings.language, this.browserLanguage());
    this.ui.applyAccessibility();
    this.ui.refreshLanguage();
    this.persistSave();
  }

  toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
      return;
    }
    const target = document.documentElement;
    if (!target.requestFullscreen) {
      this.ui.showToast(this.t('ui.notAvailable'), undefined, '⛶');
      return;
    }
    try {
      void target
        .requestFullscreen()
        .then(() => this.layout())
        .catch(() => this.ui.showToast(this.t('ui.notAvailable'), undefined, '⛶'));
    } catch {
      this.ui.showToast(this.t('ui.notAvailable'), undefined, '⛶');
    }
  }

  onPauseRequest(): void {
    this.togglePause();
  }

  onFullscreenRequest(): void {
    this.toggleFullscreen();
  }

  // ---------------------------------------------------------------------------
  // Boot / Phaser / layout / audio lifecycle
  // ---------------------------------------------------------------------------
  private boot(): void {
    this.layout();
    window.addEventListener('resize', () => this.layout());
    document.addEventListener('fullscreenchange', () => this.layout());
    document.addEventListener('visibilitychange', () => this.handleVisibility());

    const unlock = (): void => {
      this.audio.unlock();
      this.audio.applySettings(this.save.settings);
      this.syncAudioSoon();
    };
    window.addEventListener('pointerdown', unlock, { capture: true, passive: true });
    window.addEventListener('keydown', unlock, { capture: true });

    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-root',
      width: 1280,
      height: 720,
      backgroundColor: '#0c1416',
      scene: [],
      title: 'Moorland Mayhem – Featherstorm',
      banner: false,
      disableContextMenu: true,
      audio: { noAudio: true },
      fps: { target: 60 },
      render: { antialias: true },
    });

    const ready = (): void => {
      this.game.scene.add(GAME_SCENE_KEY, GameScene, false);
      this.showAttract();
    };
    if (this.game.isBooted) ready();
    else this.game.events.once(Phaser.Core.Events.READY, ready);
  }

  private startScene(data: GameStartData): void {
    if (this.sceneReady) this.game.scene.stop(GAME_SCENE_KEY);
    this.sceneReady = true;
    this.game.scene.start(GAME_SCENE_KEY, data);
  }

  private getScene(): GameScene | null {
    if (!this.game || !this.sceneReady) return null;
    return (this.game.scene.getScene(GAME_SCENE_KEY) as GameScene | null) ?? null;
  }

  private layout(): void {
    const shell = document.getElementById('game-shell');
    if (!shell) return;
    const margin = 20;
    const availableW = Math.max(240, window.innerWidth - margin * 2);
    const availableH = Math.max(135, window.innerHeight - margin * 2);
    const scale = Math.min(availableW / 1280, availableH / 720);
    shell.style.setProperty('--game-scale', String(Math.max(0.2, scale)));
  }

  private browserLanguage(): string {
    return typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'de';
  }

  private syncAudioSoon(): void {
    if (this.audioSyncTimer !== null) window.clearTimeout(this.audioSyncTimer);
    this.audioSyncTimer = window.setTimeout(() => {
      this.audioSyncTimer = null;
      if (!this.audio.isReady) return;
      const scene = this.getScene();
      scene?.onAudioUnlocked();
    }, 80);
  }

  private handleVisibility(): void {
    if (document.hidden) {
      if (this.roundActive && !this.paused) this.togglePause();
      else this.audio.setPaused(true);
      return;
    }
    if (!this.paused) this.audio.setPaused(false);
    this.syncAudioSoon();
  }

  // ---------------------------------------------------------------------------
  // Bus wiring and round progression
  // ---------------------------------------------------------------------------
  private bindBus(): void {
    this.bus.on('hud', (snapshot) => {
      this.ui.updateHud(snapshot);
      if (import.meta.env.DEV) this.expose('__moorlandHud', snapshot);
    });
    this.bus.on('banner', (banner) => this.ui.showBanner(banner));
    this.bus.on('tutorial', (event) => this.ui.setTutorialEvent(event));
    this.bus.on('tutorialComplete', () => this.handleTutorialComplete());
    this.bus.on('roundEnd', (draft) => this.handleRoundEnd(draft));
    this.bus.on('debug', (snapshot) => {
      if (import.meta.env.DEV) this.expose('__moorlandDebug', snapshot);
    });
    this.bus.on('quip', (quip) => this.ui.showToast(this.t(quip.key), undefined, '💬'));
  }

  private handleRoundEnd(draft: RoundDraft): void {
    const previousBest = draft.isDaily
      ? (this.save.daily[draft.dailyKey]?.score ?? 0)
      : this.bestScoreFor(draft.mode, draft.map);
    const isRecord = previousBest > 0 && draft.score > previousBest;
    const result = finalizeProgression(
      { ...draft, isRecord, previousBest },
      {
        statsBefore: this.save.stats,
        achievements: this.save.achievements,
        challenges: this.save.challenges,
        xpBefore: this.save.profile.xp,
      }
    );
    const summary = result.summary;
    const save = this.save;
    const profile = save.profile;
    const stats = save.stats;
    const oldLevel = profile.level;

    profile.xp += summary.xpGain;
    profile.level = levelFromXp(profile.xp);
    profile.feathers += summary.featherGain;
    for (const id of summary.newAchievements) {
      if (!save.achievements.includes(id)) save.achievements.push(id);
    }
    for (const id of summary.newBadges) {
      if (!profile.badges.includes(id)) profile.badges.push(id);
    }
    save.challenges = result.updatedChallenges;

    stats.rounds += 1;
    stats.shots += summary.shots;
    stats.hits += summary.hits;
    stats.misses += summary.misses;
    stats.perfectHits += summary.perfectHits;
    stats.totalScore += summary.score;
    stats.playSeconds += summary.durationPlayed;
    stats.bestScore = Math.max(stats.bestScore, summary.score);
    stats.bestCombo = Math.max(stats.bestCombo, summary.maxCombo);
    stats.bestAccuracy = Math.max(stats.bestAccuracy, summary.accuracy);
    stats.bestPerfectStreak = Math.max(stats.bestPerfectStreak, summary.perfectStreak);
    stats.bossKills += summary.bossesKilled;
    stats.chainCompletions += summary.chainsCompleted;
    stats.maxChainStations = Math.max(stats.maxChainStations, summary.maxChainStations);
    stats.swarmBonuses += summary.swarmsCleared;
    stats.maxMultikill = Math.max(stats.maxMultikill, summary.maxMultikill);
    stats.goldInStorm += summary.goldInStorm ? 1 : 0;
    if (summary.isDaily) stats.dailyRounds += 1;
    if (!stats.mapsPlayed.includes(summary.map)) stats.mapsPlayed.push(summary.map);
    if (!stats.modesPlayed.includes(summary.mode)) stats.modesPlayed.push(summary.mode);
    stats.hiddenFoundByMap[summary.map] = Math.max(
      stats.hiddenFoundByMap[summary.map] ?? 0,
      summary.hiddenObjectsFound
    );

    if (summary.score > 0) {
      save.highScores.push({
        id: `hs-${Date.now()}-${Math.floor(Math.random() * 0xffffff).toString(16)}`,
        score: summary.score,
        rank: summary.rank,
        mode: summary.mode,
        map: summary.map,
        accuracy: summary.accuracy,
        maxCombo: summary.maxCombo,
        perfectHits: summary.perfectHits,
        dateIso: new Date().toISOString(),
        seed: summary.seed,
      });
      save.highScores.sort((a, b) => b.score - a.score || b.dateIso.localeCompare(a.dateIso));
      if (save.highScores.length > 100) save.highScores.length = 100;
    }
    if (summary.isDaily) {
      const prevDaily = save.daily[summary.dailyKey]?.score ?? 0;
      if (!save.daily[summary.dailyKey] || summary.score > prevDaily) {
        save.daily[summary.dailyKey] = {
          score: summary.score,
          rank: summary.rank,
          date: summary.dailyKey,
        };
      }
    }

    this.persistSave();
    this.roundActive = false;
    this.tutorialActive = false;
    this.paused = false;
    this.ui.showResults(summary);
    if (profile.level > oldLevel) {
      this.ui.showToast(this.t('results.levelUp', { level: profile.level }), undefined, '⬆️');
    }
    if (import.meta.env.DEV) this.expose('__moorlandLastSummary', summary);
  }

  private handleTutorialComplete(): void {
    const firstCompletion = !this.save.profile.tutorialDone;
    if (firstCompletion) {
      this.save.profile.tutorialDone = true;
      this.save.profile.feathers += 100;
      this.save.profile.xp += 50;
      this.save.profile.level = levelFromXp(this.save.profile.xp);
      this.persistSave();
      this.ui.showToast(this.t('tutorial.complete'), this.t('tutorial.reward'), '🎓');
    }
    this.roundActive = false;
    this.tutorialActive = false;
    this.paused = false;
    this.clearTutorialTimer();
    this.tutorialTimer = window.setTimeout(() => {
      this.tutorialTimer = null;
      this.goMenu();
    }, 1700);
  }

  private clearTutorialTimer(): void {
    if (this.tutorialTimer !== null) {
      window.clearTimeout(this.tutorialTimer);
      this.tutorialTimer = null;
    }
  }

  private expose(key: string, value: unknown): void {
    (window as unknown as Record<string, unknown>)[key] = value;
  }
}

const app = new MoorlandApp();
void app;
