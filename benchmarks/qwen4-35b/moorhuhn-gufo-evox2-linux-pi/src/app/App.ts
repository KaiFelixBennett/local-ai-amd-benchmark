/**
 * App orchestrator: wires save, audio, i18n, Phaser, the DOM UI and the
 * round flow together. Owns navigation state and persistence.
 */
import Phaser from 'phaser';
import { AudioManager } from '../audio/manager';
import { BALANCE } from '../config/balance';
import {
  ACHIEVEMENTS,
  evaluateAchievements,
  levelFromXp,
  unlocksAtLevel,
} from '../config/progression';
import { MAPS } from '../config/maps';
import { MODES } from '../config/modes';
import { SaveManager } from '../save/storage';
import { createTranslator, detectLanguage, type TranslateFn } from '../i18n/strings';
import { BackdropScene } from '../scenes/BackdropScene';
import { GameScene, type GameServices } from '../game/GameScene';
import type { RoundEndPayload } from '../game/gameEvents';
import { DebugOverlay } from '../ui/debug';
import { CrosshairTracker, crosshairSvg } from '../ui/crosshair';
import { HudController } from '../ui/hud';
import { buildPauseOverlay } from '../ui/pause';
import { buildResultsScreen } from '../ui/results';
import {
  achievementsScreen,
  creditsScreen,
  highscoresScreen,
  howtoScreen,
  mapsScreen,
  modesScreen,
  progressScreen,
  statsScreen,
  titleScreen,
} from '../ui/screens';
import { optionsScreen } from '../ui/options';
import { UIManager } from '../ui/UIManager';
import type { AppContext } from './context';
import type { Language, MapId, ModeId, RoundStats } from '../core/types';

export class App implements AppContext {
  readonly save: SaveManager;
  readonly audio: AudioManager;
  readonly ui: UIManager;
  private game: Phaser.Game;
  private backdrop!: BackdropScene;
  t: TranslateFn;
  lang: Language;
  private hud?: HudController;
  private hudDispose?: () => void;
  private pauseOverlay?: HTMLElement;
  private debug: DebugOverlay;
  private lastRound: { mode: ModeId; mapId: MapId; tutorial?: boolean } | null = null;
  private currentScreenName = 'title';
  private audioUnlocked = false;
  private lastMapId: MapId = 'moor';

  constructor(private uiRoot: HTMLElement) {
    this.save = new SaveManager();
    this.lang = this.save.data.settings.language ?? detectLanguage();
    this.t = createTranslator(this.lang);
    this.audio = new AudioManager();
    this.ui = new UIManager(uiRoot, this.t);
    this.ui.setApp(this);

    this.debug = new DebugOverlay(
      this.ui,
      this.t,
      import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug'),
    );

    new CrosshairTracker((x, y) => {
      this.ui.moveCrosshair(x, y);
    });

    this.registerScreens();

    // Phaser game
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-container',
      width: 1280,
      height: 720,
      backgroundColor: '#14101e',
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
      },
      scene: [BackdropScene, GameScene],
      audio: { noAudio: true },
      banner: false,
    });

    this.game.events.once('ready', () => {
      this.backdrop = this.game.scene.getScene('Backdrop') as unknown as BackdropScene;
      this.pushServices();
      this.game.scene.start('Backdrop', { mapId: this.lastMapId });
    });

    // first user gesture unlocks audio (autoplay policy)
    const unlock = (): void => {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      this.audio.init();
      this.audio.setVolumes(this.save.data.settings);
      this.audio.setQuality(this.save.data.settings.quality);
      if (!this.inGame()) this.audio.startMusic('menu');
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);

    // auto-pause when the tab becomes hidden
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.inGame()) {
        const scene = this.gameScene();
        if (scene && !scene.isPaused() && !this.isRoundOver(scene)) {
          scene.togglePause();
        }
      }
    });

    // crosshair follows the game shot events
    this.ui.setCrosshair(
      crosshairSvg(this.save.data.settings.crosshairSkin, this.save.data.settings.crosshairColor),
      this.save.data.settings.crosshairColor,
      this.save.data.settings.crosshairSize,
    );

    this.ui.show('title');
    this.applyHudTheme();

    // expose for e2e smoke tests & debugging (read-only usage intended)
    (window as unknown as { __moorland?: App }).__moorland = this;
  }

  // ------------------------------------------------------------ app ctx ----

  currentScreen(): string {
    return this.currentScreenName;
  }

  rerenderCurrent(): void {
    this.ui.show(this.currentScreenName);
  }

  inGame(): boolean {
    return this.game.scene.isActive('Game');
  }

  isFullscreen(): boolean {
    return Boolean(document.fullscreenElement);
  }

  toggleFullscreen(): void {
    if (document.fullscreenElement) {
      void document.exitFullscreen();
    } else {
      void document.documentElement.requestFullscreen().catch(() => {
        // ignore refusals
      });
    }
    this.save.update((s) => {
      s.settings.fullscreen = Boolean(document.fullscreenElement);
    });
  }

  levelInfo() {
    return levelFromXp(this.save.data.profile.xp);
  }

  isModeUnlocked(mode: ModeId): boolean {
    return this.levelInfo().level >= MODES[mode].unlockLevel;
  }

  isMapUnlocked(map: MapId): boolean {
    return this.levelInfo().level >= MAPS[map].unlockLevel;
  }

  unlockAudio(): void {
    this.audio.init();
  }

  setLanguage(lang: Language): void {
    this.lang = lang;
    this.t = createTranslator(lang);
    this.ui.setTranslator(this.t);
    this.save.update((s) => {
      s.settings.language = lang;
    });
    this.save.save();
    document.documentElement.lang = lang;
    this.pushServices();
    this.rerenderCurrent();
  }

  applySettings(): void {
    const s = this.save.data.settings;
    this.audio.setVolumes(s);
    this.audio.setQuality(s.quality);
    this.ui.setCrosshair(
      crosshairSvg(s.crosshairSkin, s.crosshairColor),
      s.crosshairColor,
      s.crosshairSize,
    );
    this.applyHudTheme();
    this.pushServices();
    this.save.save();
  }

  private applyHudTheme(): void {
    const theme = this.save.data.settings.hudTheme;
    this.uiRoot.dataset.hudTheme = theme;
    const root = this.uiRoot;
    root.style.setProperty(
      '--hud-accent',
      theme === 'ember' ? '#ff7a4d' : theme === 'frost' ? '#8fd6ee' : '#f2a541',
    );
  }

  private pushServices(): void {
    const services: GameServices = {
      audio: this.audio,
      save: this.save,
      t: this.t,
      settings: this.save.data.settings,
    };
    this.game.registry.set('services', services);
    this.game.registry.set('debugEnabled', this.debug.isActive);
  }

  // ------------------------------------------------------------- flow ----

  private registerScreens(): void {
    this.ui.register('title', titleScreen);
    this.ui.register('modes', modesScreen);
    this.ui.register('maps', mapsScreen);
    this.ui.register('howto', howtoScreen);
    this.ui.register('stats', statsScreen);
    this.ui.register('achievements', achievementsScreen);
    this.ui.register('progress', progressScreen);
    this.ui.register('highscores', highscoresScreen);
    this.ui.register('credits', creditsScreen);
    this.ui.register('options', optionsScreen);
  }

  go(screen: string, params: Record<string, unknown> = {}): void {
    this.currentScreenName = screen;
    this.ui.show(screen, params);
    if (!this.inGame()) {
      this.audio.setMusicIntensity('menu');
    }
  }

  startRound(mode: ModeId, mapId: MapId, tutorial = false): void {
    this.lastRound = { mode, mapId, tutorial };
    this.lastMapId = mapId;
    this.audio.init();
    this.ui.hideAll();
    this.ui.showCrosshair(true);
    this.backdrop?.scene.sleep();

    const scene = this.gameScene();
    if (!scene) return;
    // fresh listeners each run (bus is cleared on shutdown)
    this.hudDispose?.();
    this.hud?.dispose();
    this.hud = new HudController(this.uiRoot, this.t);
    this.bindScene(scene);
    scene.scene.start('Game', { mode, mapId, tutorial });
    if (document.fullscreenElement === null && this.save.data.settings.fullscreen) {
      void document.documentElement.requestFullscreen().catch(() => undefined);
    }
  }

  restartRound(): void {
    if (!this.lastRound) return;
    const { mode, mapId } = this.lastRound;
    this.removePauseOverlay();
    const scene = this.gameScene();
    if (!scene) return;
    this.hudDispose?.();
    this.hud?.dispose();
    this.hud = new HudController(this.uiRoot, this.t);
    this.bindScene(scene);
    scene.scene.start('Game', { mode, mapId });
  }

  private gameScene(): GameScene | null {
    const scene = this.game.scene.getScene('Game');
    return (scene as unknown as GameScene) ?? null;
  }

  private isRoundOver(scene: GameScene): boolean {
    return scene.isOver();
  }

  private bindScene(scene: GameScene): void {
    scene.bus.on('round:end', (payload: RoundEndPayload) => this.onRoundEnd(payload));
    scene.bus.on('pause:toggle', (paused: boolean) => {
      if (paused) this.showPauseOverlay();
      else this.removePauseOverlay();
    });
    scene.bus.on('shot', () => this.ui.crosshairImpulse());
    scene.bus.on('debug', (state) => {
      if (state) this.debug.update(state);
    });
    this.hud?.bind(scene, this.ui);
    scene.events.once('shutdown', () => {
      this.hudDispose?.();
    });
  }

  private onRoundEnd(payload: RoundEndPayload): void {
    this.ui.showCrosshair(false);
    this.removePauseOverlay();
    this.processAchievements(payload.stats);
    const resultsEl = buildResultsScreen(
      payload,
      this,
      this.ui,
      () => this.restartRound(),
      () => this.quitToMenu(),
    );
    // show as a screen-like overlay without hiding the frozen game
    const overlay = document.createElement('div');
    overlay.className = 'screen scrim visible';
    overlay.id = 'results-overlay';
    overlay.append(resultsEl);
    this.uiRoot.append(overlay);
    this.currentScreenName = 'results';
  }

  private processAchievements(stats: RoundStats): void {
    const newlyUnlocked: string[] = [];
    this.save.update((s) => {
      for (const ach of ACHIEVEMENTS) {
        const stored = s.achievements[ach.id];
        const progress = evaluateAchievements(ach, { round: stats, stats: s.stats, save: s });
        if (stored) stored.progress = Math.max(stored.progress, progress);
        else s.achievements[ach.id] = { unlockedAt: null, progress };
        if (!stored?.unlockedAt && progress >= ach.target) {
          s.achievements[ach.id].unlockedAt = Date.now();
          s.profile.feathers += ach.featherReward;
          newlyUnlocked.push(ach.nameKey);
        }
      }
    });
    this.save.save();
    for (const key of newlyUnlocked) {
      this.ui.toast(`🏆 ${this.t(key)}`, 'secret');
    }
    if (newlyUnlocked.length > 0) this.audio.playLevelUp();

    // level up check
    const lvl = this.levelInfo();
    const unlocks = unlocksAtLevel(lvl.level);
    if (lvl.level > 1 && unlocks.length >= 0) {
      // banner only when a level was just reached (heuristic: xp progress small)
      if (lvl.xpIntoLevel < 40) {
        this.ui.showBanner(this.t('hud.levelUp', { level: lvl.level }), {
          color: '#7ae85d',
          durationMs: 2000,
        });
        this.audio.playLevelUp();
      }
    }
  }

  private showPauseOverlay(): void {
    if (this.pauseOverlay) return;
    const overlay = document.createElement('div');
    overlay.className = 'screen scrim visible';
    overlay.id = 'pause-overlay';
    overlay.append(
      buildPauseOverlay(
        this,
        () => this.gameScene()?.togglePause(),
        () => this.restartRound(),
        () => this.quitToMenu(),
      ),
    );
    this.uiRoot.append(overlay);
    this.pauseOverlay = overlay;
  }

  private removePauseOverlay(): void {
    this.pauseOverlay?.remove();
    this.pauseOverlay = undefined;
  }

  quitToMenu(): void {
    this.removePauseOverlay();
    document.getElementById('results-overlay')?.remove();
    const scene = this.gameScene();
    if (scene) {
      this.hudDispose?.();
      this.hud?.dispose();
      scene.scene.stop('Game');
    }
    this.ui.showCrosshair(false);
    this.backdrop?.scene.wake();
    this.audio.setMusicIntensity('menu');
    this.go('title');
  }

  /** Exposed for the debug overlay toggle (F3 handled inside the scene). */
  get debugEnabled(): boolean {
    return this.debug.isActive;
  }

  /** Balance accessor used by tests/tooling. */
  static get balance(): typeof BALANCE {
    return BALANCE;
  }
}
