import Phaser from 'phaser';
import { audio } from '../audio';
import { GAME_HEIGHT, GAME_WIDTH } from '../config/constants';
import { COSMETIC_BY_ID, COSMETIC_ID_TO_EQUIP } from '../config/cosmetics';
import { MAP_CONFIGS, type MapId } from '../config/maps';
import { MODE_CONFIGS, type ModeId } from '../config/modes';
import { dailyChallengeSeed, utcDateKey } from '../core/daily';
import { isMapUnlocked, isModeUnlocked, levelFromXp } from '../core/progression';
import {
  applySettingsPatch,
  completeTutorial,
  createDefaultSettings,
  finalizeRound,
  purchaseCosmetic,
} from '../core/save';
import { loadSave, persistSave } from '../core/storage';
import type {
  HudSnapshot,
  LanguageCode,
  RoundResultPackage,
  RoundSummary,
  SaveData,
  Settings,
} from '../core/types';
import { createTranslator } from '../i18n';
import {
  GAME_EVENT_BANNER,
  GAME_EVENT_HUD,
  GAME_EVENT_ROUND_SUMMARY,
  GAME_EVENT_TOAST,
  GAME_EVENT_TUTORIAL_DONE,
  type BannerPayload,
  type ToastPayload,
  type TutorialDonePayload,
} from '../game/events';
import { BootScene } from '../game/scenes/BootScene';
import { GameScene, type GameSceneData } from '../game/scenes/GameScene';
import { MenuScene } from '../game/scenes/MenuScene';
import { esc, fmtInt, setCssRootAttributes } from './components';
import { renderCredits, renderAchievements, renderHighscores, renderProgress, renderStats } from './contentScreens';
import { Hud } from './Hud';
import { renderHowto, renderMap, renderMenu, renderMode } from './menuScreens';
import { OverlayController } from './overlays';
import { renderPause, renderResults, renderTutorialDone } from './resultScreens';
import { renderSettings } from './settingsScreen';
import type {
  KeyCaptureHandler,
  ScreenActions,
  ScreenApi,
  ScreenName,
  ScreenView,
  TranslateFn,
  UiSoundKind,
  UiTransient,
} from './types';

interface CurrentRound {
  modeId: ModeId;
  mapId: MapId;
  seed: number;
  dailyKey?: string;
}

function mustGet(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Moorland Mayhem: #${id} fehlt im DOM`);
  return el;
}

/**
 * Verbindet DOM-Oberfläche, Save-Daten, Audio und die Phaser-Szenen.
 * Kümmert sich um Navigation, Pause, Results, Settings und Unlocks.
 */
export class App {
  private readonly uiLayer: HTMLElement;
  private readonly hudContainer: HTMLElement;
  private readonly bannerLayer: HTMLElement;
  private readonly gameHost: HTMLElement;

  private save: SaveData;
  private t: TranslateFn;
  private language: LanguageCode;
  private readonly todayKey: string;

  private readonly hud: Hud;
  private readonly overlays: OverlayController;
  private game: Phaser.Game | null = null;

  private splashActive = false;
  private splashEl: HTMLElement | null = null;

  private currentScreen: ScreenName | null = null;
  private screenHistory: ScreenName[] = [];
  private screenView: ScreenView | null = null;
  private currentRound: CurrentRound | null = null;
  private currentResult: RoundResultPackage | null = null;
  private selectedMode: ModeId = 'classic';
  private selectedMap: MapId = 'nebelmoor';
  private readonly transient: UiTransient = { shopTab: 'reticle', highscoreFilter: 'all' };

  private readonly actions: ScreenActions;
  private menuSceneLive = false;
  private menuSceneSignature = '';
  private captureHandler: KeyCaptureHandler | null = null;
  private lastHoverSoundAt = 0;

  constructor() {
    this.save = loadSave();
    this.language = this.save.settings.language;
    this.t = createTranslator(this.language);
    this.todayKey = utcDateKey();

    this.uiLayer = mustGet('ui-layer');
    this.hudContainer = mustGet('hud');
    this.bannerLayer = mustGet('banner-layer');
    this.gameHost = mustGet('game-canvas');

    setCssRootAttributes({
      reducedMotion: this.save.settings.reducedMotion,
      reducedFlashes: this.save.settings.reducedFlashes,
      colorblindMode: this.save.settings.colorblindMode,
      highContrastHits: this.save.settings.highContrastHits,
      language: this.language,
    });
    audio.setVolumes(this.save.settings.volumes);
    audio.setScene('menu');
    audio.setMap(this.attractMap());
    audio.setWeather(false);
    audio.setPaused(false);
    audio.setGameMusic(0.22, null);

    this.hud = new Hud(this.hudContainer, this.t, this.language);
    this.hud.mount();
    this.hud.setTheme(this.save.settings.hudTheme);
    this.hud.hide();
    this.overlays = new OverlayController(this.bannerLayer, this.t);
    this.actions = this.buildActions();

    this.bootGame();
    this.installSplash();
    this.installGlobalListeners();
  }

  private bootGame(): void {
    const config: Phaser.Types.Core.GameConfig = {
      type: Phaser.AUTO,
      parent: this.gameHost,
      width: GAME_WIDTH,
      height: GAME_HEIGHT,
      backgroundColor: '#0d1612',
      banner: false,
      disableContextMenu: true,
      scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH,
        width: GAME_WIDTH,
        height: GAME_HEIGHT,
      },
      render: {
        antialias: true,
        powerPreference: 'high-performance',
      },
      audio: { noAudio: true },
      input: {
        activePointers: 2,
      },
      scene: [BootScene, MenuScene, GameScene],
    };
    this.game = new Phaser.Game(config);
    this.game.events.on(GAME_EVENT_HUD, (payload: HudSnapshot) => this.onHud(payload));
    this.game.events.on(GAME_EVENT_BANNER, (payload: BannerPayload) => this.onBanner(payload));
    this.game.events.on(GAME_EVENT_TOAST, (payload: ToastPayload) => this.onToast(payload));
    this.game.events.on(GAME_EVENT_ROUND_SUMMARY, (summary: RoundSummary) => this.onRoundSummary(summary));
    this.game.events.on(GAME_EVENT_TUTORIAL_DONE, (payload: TutorialDonePayload) => this.onTutorialDone(payload));
    this.game.registry.set('settings', this.save.settings);
  }

  private buildActions(): ScreenActions {
    return {
      nav: {
        open: (name: ScreenName) => {
          this.playUi('click');
          this.navigate(name);
        },
        back: () => this.goBack(),
      },
      round: {
        selectMode: (modeId: ModeId) => this.selectMode(modeId),
        selectMap: (mapId: MapId) => this.selectMap(mapId),
        start: (modeId: ModeId, mapId: MapId) => {
          if (modeId === 'tutorial') {
            this.startRound('tutorial', 'nebelmoor');
            return;
          }
          this.startRound(modeId, mapId);
        },
        startTutorial: () => this.startRound('tutorial', 'nebelmoor'),
        startDaily: () => {
          const lvl = levelFromXp(this.save.profile.xp);
          if (!isModeUnlocked('daily', lvl)) {
            this.deny('mode.unlockAt', { level: MODE_CONFIGS.daily.unlockLevel });
            return;
          }
          const mapId = isMapUnlocked(this.selectedMap, lvl) ? this.selectedMap : 'nebelmoor';
          this.startRound('daily', mapId);
        },
      },
      settings: {
        patch: (patch: Partial<Settings>) => this.patchSettings(patch),
        buy: (cosmeticId: string) => this.handleBuy(cosmeticId),
        equip: (cosmeticId: string) => this.handleEquip(cosmeticId),
        resetKeys: () => {
          this.patchSettings({ keyBindings: createDefaultSettings(this.language).keyBindings });
          this.overlays.showToast({ textKey: 'toast.saved', icon: '⌨', accent: '#a6f4ba' });
        },
        setCapture: (handler: KeyCaptureHandler | null) => {
          this.captureHandler = handler;
        },
        toggleFullscreen: () => this.toggleFullscreen(),
      },
      results: {
        again: () => {
          if (!this.currentRound) {
            this.leaveGameToMenuBase();
            this.navigate('mode');
            return;
          }
          this.startRound(this.currentRound.modeId, this.currentRound.mapId);
        },
        changeMode: () => {
          this.leaveGameToMenuBase();
          this.navigate('mode');
        },
        toMenu: () => {
          this.leaveGameToMenuBase();
          this.currentScreen = 'menu';
          this.screenHistory = [];
          this.renderCurrentScreen();
          this.overlays.showToast({ textKey: 'result.mainMenuToast', icon: '🪶', accent: '#ffd166' });
        },
      },
      pause: {
        resume: () => this.resumeGame(),
        restart: () => this.restartFromPause(),
        end: () => this.endFromPause(),
        settings: () => this.pauseToSettings(),
        menu: () => {
          this.leaveGameToMenuBase();
          this.currentScreen = 'menu';
          this.screenHistory = [];
          this.renderCurrentScreen();
        },
      },
      tutorialDone: {
        toMenu: () => {
          this.leaveGameToMenuBase();
          this.currentScreen = 'menu';
          this.screenHistory = [];
          this.renderCurrentScreen();
        },
      },
      ui: {
        playUi: (kind: UiSoundKind) => this.playUi(kind),
        toast: (textKey, vars, text, icon, accent) => {
          this.overlays.showToast({ textKey, vars, text, icon, accent });
        },
      },
    };
  }

  private installSplash(): void {
    this.splashActive = true;
    const el = document.createElement('div');
    el.className = 'splash';
    el.setAttribute('role', 'button');
    el.setAttribute('tabindex', '0');
    el.setAttribute('aria-label', this.t('splash.prompt'));
    el.innerHTML = `
      <div class="splash-emblem">🪶</div>
      <h1 class="splash-title">Moorland <span class="accent">Mayhem</span></h1>
      <div class="splash-tagline">${esc(this.t('app.tagline'))}</div>
      <div class="splash-prompt"><span class="key">⏎</span> ${esc(this.t('splash.prompt'))}</div>
      <div class="splash-hint">${esc(this.t('splash.hint'))}</div>
      <div class="splash-audio">${esc(this.t('splash.audio'))}</div>
      <div class="splash-corner left">${esc(this.t('app.title'))} · ${esc(this.t('app.subtitle'))}</div>
      <div class="splash-corner right">${esc(this.t('credits.version'))}</div>
    `;
    el.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.beginFromSplash();
    });
    this.uiLayer.appendChild(el);
    this.splashEl = el;
  }

  private installGlobalListeners(): void {
    window.addEventListener('keydown', (event) => this.onKeyDown(event));
    this.uiLayer.addEventListener('pointerover', (event) => {
      const target = event.target as Element | null;
      const button = target?.closest?.('button') as HTMLButtonElement | null;
      if (!button || button.disabled) return;
      const now = performance.now();
      if (now - this.lastHoverSoundAt < 90) return;
      this.lastHoverSoundAt = now;
      audio.playUi('hover');
    });
    document.addEventListener('fullscreenchange', () => this.onFullscreenChange());
    document.addEventListener('visibilitychange', () => this.onVisibilityChange());
  }

  private beginFromSplash(): void {
    if (!this.splashActive) return;
    this.splashActive = false;
    this.splashEl?.remove();
    this.splashEl = null;
    audio.unlock();
    audio.setVolumes(this.save.settings.volumes);
    audio.setScene('menu');
    audio.setPaused(false);
    audio.setMap(this.attractMap());
    audio.setWeather(false);
    audio.setGameMusic(0.22, null);
    audio.playUi('start');
    if (!this.save.profile.seenIntro) {
      this.save = {
        ...this.save,
        updatedAt: new Date().toISOString(),
        profile: { ...this.save.profile, seenIntro: true },
      };
      persistSave(this.save);
    }
    this.startMenuScene();
    this.currentScreen = 'menu';
    this.screenHistory = [];
    this.renderCurrentScreen();
  }

  private playUi(kind: UiSoundKind): void {
    audio.playUi(kind);
  }

  private deny(key: string, vars?: Record<string, string | number>): void {
    audio.playUi('error');
    this.overlays.showToast({ textKey: key, vars, icon: '🔒', accent: '#ff8066' });
  }

  private attractMap(): MapId {
    const lvl = levelFromXp(this.save.profile.xp);
    return isMapUnlocked(this.selectedMap, lvl) ? this.selectedMap : 'nebelmoor';
  }

  private startMenuScene(): void {
    if (!this.game) return;
    const mapId = this.attractMap();
    this.menuSceneLive = true;
    this.menuSceneSignature = this.menuSignature(mapId);
    this.game.scene.start('MenuScene', { mapId, settings: this.save.settings });
  }

  private menuSignature(mapId: MapId): string {
    return `${mapId}|${this.save.settings.quality}|${this.save.settings.particleDensity}|${this.save.settings.reducedMotion}`;
  }

  private ensureMenuScene(): void {
    if (!this.game) return;
    const mapId = this.attractMap();
    if (this.menuSceneLive && this.menuSceneSignature === this.menuSignature(mapId)) return;
    this.startMenuScene();
  }

  private navigate(name: ScreenName): void {
    if (this.currentScreen && this.currentScreen !== name) {
      if (this.currentScreen === 'pause') this.screenHistory.push('pause');
      else if (this.currentScreen !== 'results' && this.currentScreen !== 'tutorialDone') {
        this.screenHistory.push(this.currentScreen);
      }
    }
    this.currentScreen = name;
    this.renderCurrentScreen();
  }

  private goBack(): void {
    this.playUi('back');
    if (this.screenHistory.length > 0) {
      const prev = this.screenHistory.pop();
      if (prev) {
        this.currentScreen = prev;
        this.renderCurrentScreen();
        return;
      }
    }
    if (this.currentScreen === 'pause' || this.currentRound) {
      if (this.currentScreen === 'pause' || this.currentScreen === 'settings') {
        this.resumeGame();
        return;
      }
    }
    this.currentScreen = 'menu';
    this.screenHistory = [];
    this.renderCurrentScreen();
  }

  private renderCurrentScreen(): void {
    if (this.splashActive) return;
    const screen = this.currentScreen;
    if (!screen) {
      this.clearScreen();
      return;
    }
    if (screen === 'menu') this.ensureMenuScene();
    const api = this.makeApi();
    let view: ScreenView;
    switch (screen) {
      case 'mode': {
        if (this.selectedMode === 'tutorial' || !isModeUnlocked(this.selectedMode, api.level)) {
          this.selectedMode = 'classic';
        }
        view = renderMode(api);
        break;
      }
      case 'map': {
        if (this.selectedMode === 'tutorial' || !isModeUnlocked(this.selectedMode, api.level)) {
          this.selectedMode = 'classic';
        }
        if (!isMapUnlocked(this.selectedMap, api.level)) this.selectedMap = 'nebelmoor';
        view = renderMap(api);
        break;
      }
      case 'howto':
        view = renderHowto(api);
        break;
      case 'settings':
        view = renderSettings(api);
        break;
      case 'highscores':
        view = renderHighscores(api);
        break;
      case 'stats':
        view = renderStats(api);
        break;
      case 'progress':
        view = renderProgress(api);
        break;
      case 'achievements':
        view = renderAchievements(api);
        break;
      case 'credits':
        view = renderCredits(api);
        break;
      case 'results':
        if (this.currentResult) view = renderResults(api, this.currentResult);
        else {
          this.currentScreen = 'menu';
          view = renderMenu(api);
        }
        break;
      case 'pause':
        view = renderPause(api);
        break;
      case 'tutorialDone':
        view = renderTutorialDone(api);
        break;
      case 'menu':
      default:
        view = renderMenu(api);
        break;
    }
    this.mountView(view);
  }

  private makeApi(): ScreenApi {
    const getT = (): TranslateFn => this.t;
    const getLanguage = (): LanguageCode => this.save.settings.language;
    const getSave = (): SaveData => this.save;
    const getLevel = (): number => levelFromXp(this.save.profile.xp);
    const getSettings = (): Settings => this.save.settings;
    const getSelectedMode = (): ModeId => this.selectedMode;
    const getSelectedMap = (): MapId => this.selectedMap;
    return {
      get t(): TranslateFn {
        return getT();
      },
      get language(): LanguageCode {
        return getLanguage();
      },
      get save(): SaveData {
        return getSave();
      },
      get level(): number {
        return getLevel();
      },
      get settings(): Settings {
        return getSettings();
      },
      get selectedMode(): ModeId {
        return getSelectedMode();
      },
      get selectedMap(): MapId {
        return getSelectedMap();
      },
      todayKey: this.todayKey,
      transient: this.transient,
      actions: this.actions,
      rerender: () => this.renderCurrentScreen(),
    };
  }

  private mountView(view: ScreenView): void {
    this.screenView?.cleanup?.();
    this.screenView?.element.remove();
    this.screenView = view;
    this.uiLayer.appendChild(view.element);
  }

  private clearScreen(): void {
    this.screenView?.cleanup?.();
    this.screenView?.element.remove();
    this.screenView = null;
  }

  private onHud(snapshot: HudSnapshot): void {
    if (!this.currentRound || this.splashActive) return;
    if (this.currentScreen === 'results' || this.currentScreen === 'tutorialDone') return;
    this.hud.update(snapshot);
    if (this.currentScreen === null) this.hud.show();
  }

  private onBanner(payload: BannerPayload): void {
    if (this.splashActive || this.currentScreen === 'results' || this.currentScreen === 'tutorialDone') return;
    this.overlays.showBanner(payload);
  }

  private onToast(payload: ToastPayload): void {
    if (this.splashActive) return;
    this.overlays.showToast(payload);
  }

  private onRoundSummary(summary: RoundSummary): void {
    if (summary.modeId === 'tutorial') return;
    const finalized = finalizeRound(this.save, summary);
    this.save = finalized.save;
    persistSave(this.save);
    this.currentResult = finalized.result;
    this.currentRound = {
      modeId: summary.modeId,
      mapId: summary.mapId,
      seed: summary.seed,
      dailyKey: summary.dailyKey,
    };
    this.hud.hide();
    this.hud.clear();
    this.overlays.clearAll();
    this.clearScreen();
    this.currentScreen = 'results';
    this.screenHistory = [];
    audio.setPaused(false);
    audio.setScene('result');
    audio.setMap(summary.mapId);
    audio.setWeather(false);
    audio.setGameMusic(0.26, null);
    if (
      finalized.result.newHighscore ||
      finalized.result.confetti ||
      summary.rank === 'S' ||
      summary.rank === 'SS' ||
      summary.rank === 'SSS'
    ) {
      audio.playNewRecord();
    } else {
      audio.playTimeBonus();
    }
    this.renderCurrentScreen();
  }

  private onTutorialDone(_payload: TutorialDonePayload): void {
    if (!this.currentRound || this.currentRound.modeId !== 'tutorial') return;
    this.save = completeTutorial(this.save);
    persistSave(this.save);
    this.hud.hide();
    this.hud.clear();
    this.overlays.clearAll();
    this.clearScreen();
    this.currentScreen = 'tutorialDone';
    this.screenHistory = [];
    audio.setPaused(false);
    audio.setScene('result');
    audio.setMap(this.currentRound.mapId);
    audio.setWeather(false);
    audio.setGameMusic(0.24, null);
    this.renderCurrentScreen();
  }

  private getGameScene(): GameScene | null {
    if (!this.game) return null;
    const scene = this.game.scene.getScene('GameScene');
    return (scene as GameScene) ?? null;
  }

  private selectMode(modeId: ModeId): void {
    if (modeId === 'tutorial') return;
    if (!isModeUnlocked(modeId, levelFromXp(this.save.profile.xp))) {
      this.deny('mode.unlockAt', { level: MODE_CONFIGS[modeId].unlockLevel });
      return;
    }
    this.selectedMode = modeId;
    this.playUi('click');
    this.renderCurrentScreen();
  }

  private selectMap(mapId: MapId): void {
    if (!isMapUnlocked(mapId, levelFromXp(this.save.profile.xp))) {
      this.deny('map.unlockAt', { level: MAP_CONFIGS[mapId].unlockLevel });
      return;
    }
    this.selectedMap = mapId;
    this.playUi('click');
    this.renderCurrentScreen();
  }

  private randomSeed(): number {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] || 1;
    }
    return ((Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0) || 1;
  }

  private startRound(modeId: ModeId, mapId: MapId): void {
    if (!this.game) return;
    const lvl = levelFromXp(this.save.profile.xp);
    const modeCfg = MODE_CONFIGS[modeId];
    let resolvedMap: MapId = mapId;
    if (modeId === 'tutorial') {
      resolvedMap = 'nebelmoor';
    }
    if (modeId !== 'tutorial' && !isModeUnlocked(modeId, lvl)) {
      this.deny('mode.unlockAt', { level: modeCfg.unlockLevel });
      return;
    }
    if (!isMapUnlocked(resolvedMap, lvl)) {
      this.deny('map.unlockAt', { level: MAP_CONFIGS[resolvedMap].unlockLevel });
      return;
    }
    const dailyKey = modeId === 'daily' ? this.todayKey : undefined;
    const seed = dailyKey ? dailyChallengeSeed(dailyKey, resolvedMap) : this.randomSeed();
    this.currentRound = { modeId, mapId: resolvedMap, seed, dailyKey };
    this.selectedMode = modeId;
    this.selectedMap = resolvedMap;
    this.currentResult = null;
    this.currentScreen = null;
    this.screenHistory = [];
    this.captureHandler = null;
    this.clearScreen();
    this.overlays.clearAll();
    this.hud.clear();
    this.hud.setTutorialMode(modeCfg.tutorial);
    this.hud.setTheme(this.save.settings.hudTheme);
    this.hud.hide();
    this.playUi('start');
    this.game.scene.stop('GameScene');
    this.game.scene.stop('MenuScene');
    this.menuSceneLive = false;
    this.menuSceneSignature = '';
    const data: GameSceneData = {
      modeId,
      mapId: resolvedMap,
      seed,
      dailyKey,
      settings: this.save.settings,
    };
    this.game.scene.start('GameScene', data);
  }

  private pauseGame(): void {
    if (!this.currentRound || this.currentScreen !== null) return;
    if (!this.game?.scene.isActive('GameScene')) return;
    const scene = this.getGameScene();
    if (!scene) return;
    scene.pauseRound();
    audio.setPaused(true);
    this.currentScreen = 'pause';
    this.screenHistory = [];
    this.playUi('click');
    this.renderCurrentScreen();
  }

  private resumeGame(): void {
    const scene = this.getGameScene();
    if (scene) scene.resumeRound();
    audio.setPaused(false);
    this.clearScreen();
    this.currentScreen = null;
    this.screenHistory = [];
    this.playUi('click');
  }

  private restartFromPause(): void {
    if (!this.currentRound) return;
    this.playUi('click');
    this.startRound(this.currentRound.modeId, this.currentRound.mapId);
  }

  private endFromPause(): void {
    const scene = this.getGameScene();
    if (!scene) return;
    this.clearScreen();
    this.currentScreen = null;
    this.screenHistory = [];
    audio.setPaused(false);
    scene.resumeRound();
    scene.endRoundNow();
  }

  private pauseToSettings(): void {
    this.playUi('click');
    this.screenHistory.push('pause');
    this.currentScreen = 'settings';
    this.renderCurrentScreen();
  }

  private leaveGameToMenuBase(): void {
    if (this.game) {
      this.game.scene.stop('GameScene');
      this.game.scene.stop('MenuScene');
    }
    this.menuSceneLive = false;
    this.menuSceneSignature = '';
    this.hud.hide();
    this.hud.clear();
    this.overlays.clearAll();
    this.clearScreen();
    this.currentScreen = null;
    this.screenHistory = [];
    this.currentRound = null;
    this.currentResult = null;
    this.captureHandler = null;
    audio.setPaused(false);
    audio.setScene('menu');
    audio.setWeather(false);
    audio.setMap(this.attractMap());
    audio.setGameMusic(0.22, null);
    this.startMenuScene();
  }

  private patchSettings(patch: Partial<Settings>): void {
    this.save = applySettingsPatch(this.save, patch);
    persistSave(this.save);
    const settings = this.save.settings;
    this.language = settings.language;
    this.t = createTranslator(this.language);
    setCssRootAttributes({
      reducedMotion: settings.reducedMotion,
      reducedFlashes: settings.reducedFlashes,
      colorblindMode: settings.colorblindMode,
      highContrastHits: settings.highContrastHits,
      language: settings.language,
    });
    audio.setVolumes(settings.volumes);
    this.overlays.setTranslations(this.t);
    this.hud.setTranslations(this.t, this.language);
    this.hud.setTheme(settings.hudTheme);
    if (this.currentRound && this.currentScreen !== 'results' && this.currentScreen !== 'tutorialDone') {
      const scene = this.getGameScene();
      scene?.applySettings(settings);
    }
    this.game?.registry.set('settings', settings);
  }

  private handleBuy(cosmeticId: string): void {
    const def = COSMETIC_BY_ID[cosmeticId];
    if (!def) return;
    if (this.save.profile.cosmetics.includes(cosmeticId)) return;
    if (this.save.profile.feathers < def.cost) {
      this.playUi('error');
      this.overlays.showToast({
        textKey: 'progress.notEnough',
        vars: { cost: fmtInt(def.cost, this.language) },
        icon: '🪶',
        accent: '#ff8066',
      });
      return;
    }
    const next = purchaseCosmetic(this.save, cosmeticId, def.cost);
    if (!next) {
      this.playUi('error');
      return;
    }
    this.save = next;
    persistSave(this.save);
    this.playUi('buy');
    this.overlays.showToast({
      textKey: 'toast.cosmeticBought',
      vars: { name: this.t(def.nameKey) },
      icon: '🪶',
      accent: '#ffd166',
    });
  }

  private handleEquip(cosmeticId: string): void {
    const def = COSMETIC_BY_ID[cosmeticId];
    if (!def) return;
    if (!this.save.profile.cosmetics.includes(cosmeticId)) return;
    const patch: Partial<Settings> = {};
    if (def.type === 'reticle') {
      patch.reticle = COSMETIC_ID_TO_EQUIP.reticle[cosmeticId];
    } else if (def.type === 'hud') {
      patch.hudTheme = COSMETIC_ID_TO_EQUIP.hud[cosmeticId];
    } else {
      patch.weaponSkin = COSMETIC_ID_TO_EQUIP.weapon[cosmeticId];
    }
    this.patchSettings(patch);
    this.playUi('buy');
    this.overlays.showToast({
      textKey: 'toast.cosmeticEquipped',
      vars: { name: this.t(def.nameKey) },
      icon: '✓',
      accent: '#a6f4ba',
    });
  }

  private toggleFullscreen(): void {
    const target = !this.save.settings.fullscreen;
    const root = document.documentElement;
    const applyState = (value: boolean): void => {
      if (this.save.settings.fullscreen === value) return;
      this.patchSettings({ fullscreen: value });
      if (this.currentScreen === 'settings') this.renderCurrentScreen();
    };
    if (target) {
      if (typeof root.requestFullscreen !== 'function') {
        this.playUi('error');
        return;
      }
      root
        .requestFullscreen()
        .then(() => applyState(true))
        .catch(() => this.playUi('error'));
    } else if (document.fullscreenElement) {
      document
        .exitFullscreen()
        .then(() => applyState(false))
        .catch(() => this.playUi('error'));
    } else {
      applyState(false);
    }
  }

  private onFullscreenChange(): void {
    const actual = Boolean(document.fullscreenElement);
    if (this.save.settings.fullscreen === actual) return;
    this.patchSettings({ fullscreen: actual });
    if (this.currentScreen === 'settings') this.renderCurrentScreen();
  }

  private onVisibilityChange(): void {
    if (document.hidden && this.currentRound && this.currentScreen === null) {
      this.pauseGame();
    }
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (this.captureHandler) {
      this.captureHandler(event);
      return;
    }
    if (this.splashActive) {
      if (event.key === 'Enter' || event.key === ' ' || event.key === 'Spacebar') {
        event.preventDefault();
        this.beginFromSplash();
      }
      return;
    }
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const pauseKey = this.save.settings.keyBindings.pause.toLowerCase();
    const fullscreenKey = this.save.settings.keyBindings.fullscreen.toLowerCase();

    if (this.currentRound && this.currentScreen !== 'results' && this.currentScreen !== 'tutorialDone') {
      if (key === pauseKey || key === 'escape' || key === 'p') {
        event.preventDefault();
        if (this.currentScreen === null) {
          this.pauseGame();
          return;
        }
        if (this.currentScreen === 'pause') {
          this.resumeGame();
          return;
        }
        if (this.currentScreen === 'settings') {
          this.goBack();
          return;
        }
      }
    }
    if (fullscreenKey && key === fullscreenKey) {
      event.preventDefault();
      this.toggleFullscreen();
      return;
    }
    if (key === 'escape' && this.currentScreen) {
      if (this.currentScreen === 'pause') {
        this.resumeGame();
        return;
      }
      if (this.currentScreen !== 'menu' && this.currentScreen !== 'results' && this.currentScreen !== 'tutorialDone') {
        event.preventDefault();
        this.goBack();
      }
    }
  }
}
