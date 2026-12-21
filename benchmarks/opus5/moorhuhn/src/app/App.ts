/**
 * Application root: owns persistence, localisation, audio, input, the Phaser
 * game and the DOM user interface, and orchestrates the flow between them.
 */
import Phaser from 'phaser';
import { AudioEngine } from '../audio/AudioEngine';
import { MODES } from '../game/config/modes';
import { VIEW_H, VIEW_W } from '../game/config/world';
import { Emitter } from '../game/core/emitter';
import type { RoundStartOptions } from '../game/RoundController';
import { BootScene } from '../game/scenes/BootScene';
import { GameScene } from '../game/scenes/GameScene';
import type { GameServices, GameUiEvents } from '../game/services';
import { dailySetup } from '../game/systems/daily';
import type { RoundSummary } from '../game/systems/summary';
import type { Lang, MapId, ModeId } from '../game/types';
import { detectLanguage, I18n } from '../i18n';
import { InputManager } from '../input/InputManager';
import { applyRoundResult, ensureChallenges, type RoundOutcome } from '../progression/applyRound';
import { canPurchase, cosmeticKey, findCosmetic, type CosmeticCategory } from '../progression/cosmetics';
import { isMapUnlocked, isModeUnlocked, levelFromXp } from '../progression/levels';
import type { Profile, SaveData, Settings } from '../save/schema';
import { SaveStore } from '../save/store';
import { UIManager } from '../ui/UIManager';

export interface RoundRequest {
  mode: ModeId;
  map: MapId;
  tutorial?: boolean;
}

export class App {
  readonly store: SaveStore;
  readonly i18n: I18n;
  readonly audio: AudioEngine;
  readonly input: InputManager;
  readonly events = new Emitter<GameUiEvents>();
  game: Phaser.Game | null = null;
  ui!: UIManager;
  lastRequest: RoundRequest | null = null;
  lastSummary: RoundSummary | null = null;
  lastOutcome: RoundOutcome | null = null;
  inRound = false;
  private audioUnlocked = false;

  constructor() {
    this.store = new SaveStore();
    const s = this.store.data.settings;
    const lang: Lang =
      s.language === 'auto'
        ? detectLanguage(typeof navigator !== 'undefined' ? navigator.languages : undefined)
        : s.language;
    this.i18n = new I18n(lang);
    document.documentElement.lang = lang;
    this.audio = new AudioEngine();
    this.input = new InputManager(() => this.settings);
    ensureChallenges(this.store.data.profile);
  }

  get save(): SaveData {
    return this.store.data;
  }

  get settings(): Settings {
    return this.store.data.settings;
  }

  get profile(): Profile {
    return this.store.data.profile;
  }

  get level(): number {
    return levelFromXp(this.profile.xp).level;
  }

  get scene(): GameScene | null {
    const game = this.game;
    if (!game) return null;
    const scene = game.scene.getScene('game') as GameScene | null;
    return scene && scene.sys.settings.status >= Phaser.Scenes.CREATING ? scene : null;
  }

  start(): void {
    this.input.attach(window);
    this.audio.setVolumes(this.settings.volumes);
    const root = document.getElementById('ui-root');
    if (!root) throw new Error('#ui-root missing');
    this.ui = new UIManager(this, root);
    this.applyDocumentSettings();
    this.createGame();

    const unlock = (): void => {
      if (this.audioUnlocked) return;
      this.audioUnlocked = true;
      void this.audio.unlock().then(() => {
        this.audio.setVolumes(this.settings.volumes);
        if (!this.inRound) {
          this.audio.setMusic('menu', 2);
          this.audio.setAmbience(this.scene?.mapId ?? 'menu');
        }
      });
    };
    window.addEventListener('pointerdown', unlock, { capture: true });
    window.addEventListener('keydown', unlock, { capture: true });
    window.addEventListener('touchstart', unlock, { capture: true, passive: true });

    this.input.onAction((action) => {
      if (action === 'fullscreen') this.toggleFullscreen();
    });
    window.addEventListener('beforeunload', () => this.store.flush());
    document.addEventListener('fullscreenchange', () => this.ui.onFullscreenChange());
  }

  private createGame(): void {
    const services: GameServices = {
      audio: this.audio,
      i18n: this.i18n,
      input: this.input,
      settings: () => this.settings,
      profile: () => this.profile,
      ui: this.events,
    };
    this.game = new Phaser.Game({
      type: Phaser.AUTO,
      parent: 'game-root',
      width: VIEW_W,
      height: VIEW_H,
      backgroundColor: '#1b2419',
      scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
      render: { antialias: true, powerPreference: 'high-performance' },
      input: { gamepad: true, activePointers: 3 },
      fps: { target: 60, smoothStep: true },
      disableContextMenu: true,
      banner: false,
      audio: { noAudio: true },
      scene: [BootScene, GameScene],
      callbacks: {
        preBoot: (game) => {
          game.registry.set('services', services);
          game.registry.set('startMap', this.lastPlayedMap());
        },
      },
    });
  }

  private lastPlayedMap(): MapId {
    const byMap = this.save.stats.roundsByMap;
    const entries = Object.entries(byMap) as [MapId, number][];
    if (entries.length === 0) return 'nebelmoor';
    return entries.sort((a, b) => b[1] - a[1])[0]![0];
  }

  // ------------------------------------------------------------------ flow

  isModeAvailable(mode: ModeId): boolean {
    return isModeUnlocked(mode, this.level, this.settings.freePlay);
  }

  isMapAvailable(map: MapId): boolean {
    return isMapUnlocked(map, this.level, this.settings.freePlay);
  }

  async previewMap(map: MapId): Promise<void> {
    const scene = this.scene;
    if (!scene || this.inRound) return;
    await scene.showMap(map);
  }

  async startRound(request: RoundRequest): Promise<void> {
    const scene = this.scene;
    if (!scene) return;
    this.lastRequest = request;
    const daily = request.mode === 'daily' ? dailySetup(new Date()) : null;
    const map = daily ? daily.map : request.map;
    const seed = daily ? daily.seed : (crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now()) >>> 0;
    const options: RoundStartOptions = { mode: request.mode, map, seed, daily, tutorial: !!request.tutorial };
    this.inRound = true;
    this.ui.showCurtain(this.i18n.tx(`map.${map}.name`));
    try {
      await scene.startRound(options, (p) => this.ui.setCurtainProgress(p));
    } catch (err) {
      console.error('[app] could not start round', err);
      this.inRound = false;
      this.ui.hideCurtain();
      this.ui.showScreen('main');
      return;
    }
    this.ui.hideCurtain();
    this.ui.showHud(options);
  }

  restartRound(): void {
    if (!this.lastRequest) return;
    this.scene?.resumeRound();
    void this.startRound(this.lastRequest);
  }

  pauseRound(): void {
    const scene = this.scene;
    if (!scene || !scene.round || scene.round.session.state !== 'running') return;
    scene.pauseRound();
    this.audio.play('uiClick');
    this.ui.openPause();
  }

  resumeRound(): void {
    this.scene?.resumeRound();
    this.ui.closePause();
  }

  /** Ends the current round early (Zen "finish hunt") → results. */
  finishRound(): void {
    this.scene?.quitRound();
    this.ui.closePause();
  }

  quitToMenu(): void {
    this.inRound = false;
    this.scene?.endToMenu();
    this.ui.hideHud();
    this.ui.closePause();
    this.ui.showScreen('main');
  }

  onRoundEnded(summary: RoundSummary, tutorial: boolean): void {
    this.inRound = false;
    this.ui.hideHud();
    if (tutorial || summary.mode === undefined) {
      this.store.update((d) => {
        d.profile.tutorialDone = true;
      }, true);
      this.scene?.endToMenu();
      this.ui.showScreen('main');
      this.ui.toast('trophy', this.i18n.tx('toast.tutorialDone'), this.i18n.tx('toast.tutorialDoneSub'));
      return;
    }
    const quitEarly = summary.durationSec < 5 && summary.shots === 0;
    if (quitEarly) {
      this.scene?.endToMenu();
      this.ui.showScreen('main');
      return;
    }
    let outcome: RoundOutcome | null = null;
    this.store.update((d) => {
      outcome = applyRoundResult(d, summary);
    }, true);
    this.lastSummary = summary;
    this.lastOutcome = outcome;
    if (outcome) this.ui.showResults(summary, outcome);
  }

  // ------------------------------------------------------------------ settings & profile

  updateSettings(mutator: (s: Settings) => void): void {
    const before = { ...this.settings, volumes: { ...this.settings.volumes } };
    this.store.update((d) => mutator(d.settings));
    const s = this.settings;
    this.audio.setVolumes(s.volumes);
    if (before.language !== s.language) {
      const lang: Lang = s.language === 'auto' ? detectLanguage(navigator.languages) : s.language;
      this.i18n.setLang(lang);
    }
    this.applyDocumentSettings();
    this.scene?.applySettings();
  }

  private applyDocumentSettings(): void {
    const s = this.settings;
    const root = document.documentElement;
    root.classList.toggle('reduced-motion', s.reducedMotion);
    root.classList.toggle('reduced-flashes', s.reducedFlashes);
    root.classList.toggle('high-contrast', s.highContrastHits);
    root.dataset.colorVision = s.colorVision;
    root.dataset.hudTheme = this.profile.equipped.hud;
  }

  equip(category: CosmeticCategory, id: string): void {
    if (!this.profile.ownedCosmetics.includes(cosmeticKey(category, id))) return;
    this.store.update((d) => {
      if (category === 'crosshair') d.profile.equipped.crosshair = id;
      else if (category === 'hud') d.profile.equipped.hud = id;
      else d.profile.equipped.skin = id;
    });
    this.applyDocumentSettings();
    this.scene?.applySettings();
  }

  purchase(category: CosmeticCategory, id: string): boolean {
    const def = findCosmetic(category, id);
    if (!def) return false;
    const check = canPurchase(def, this.profile.ownedCosmetics, this.level, this.profile.quills);
    if (check !== 'ok') return false;
    this.store.update((d) => {
      d.profile.quills -= def.price;
      d.profile.ownedCosmetics.push(cosmeticKey(category, id));
    }, true);
    return true;
  }

  equipBadge(badge: string | null): void {
    this.store.update((d) => {
      d.profile.equipped.badge = badge;
    });
  }

  resetProgress(): void {
    this.store.reset();
    ensureChallenges(this.store.data.profile);
    this.store.flush();
    this.applyDocumentSettings();
    this.scene?.applySettings();
  }

  toggleFullscreen(): void {
    const el = document.getElementById('app') ?? document.documentElement;
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void el.requestFullscreen?.().catch((err: unknown) => console.warn('[app] fullscreen rejected', err));
    }
  }

  get modeDuration(): (mode: ModeId) => number | null {
    return (mode) => MODES[mode].durationSec;
  }
}
