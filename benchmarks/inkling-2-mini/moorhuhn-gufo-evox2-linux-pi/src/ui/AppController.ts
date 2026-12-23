/**
 * AppController — top-level orchestrator.
 *
 * Owns: savegame, i18n, settings, audio, HUD, screens, Phaser game.
 */
import { MODES, MAPS, ACHIEVEMENTS } from '../core/config';
import type { ModeId, MapId, Language, RankId } from '../core/types';
import type { Settings } from '../core/settings';
import type { SaveData } from '../core/save';
import { emptySave, loadSave, serializeSave, resolveLanguage, SAVE_KEY } from '../core/save';
import { translate, translateAll } from '../core/i18n';
import { computeRank, xpToLevel } from '../core/scoring';
import { createGame, startRun, stopRun } from '../engine/Game';
import { AudioManager } from '../audio/AudioManager';
import { HUD } from './HUD';
import { Screens } from './screens';
import { runSeed, dailySeed, todayLocalDateStr } from '../core/rng';
import { applyQualityToParticles } from '../core/settings';
import { achievementProgress, type AchvContext } from '../core/achievements';
import type { GameSceneData, SceneResult } from '../game/GameScene';
import type * as Phaser from 'phaser';

export interface ControllersDeps {
  hudRoot: HTMLElement;
  screenRoot: HTMLElement;
  frameRoot: HTMLElement;
  bootRoot: HTMLElement;
}

export class AppController {
  save: SaveData;
  settings: Settings;
  audio: AudioManager | null = null;
  hud: HUD | null = null;
  private screens: Screens;
  private game: Phaser.Game | null = null;
  private screen: string = 'boot';
  private language: Language;
  private deps: ControllersDeps;
  private previousBest: number | null = null;
  private previousBestCombo = 0;
  private screenData: { mode: ModeId; map: MapId } | null = null;
  private pendingTutorial: { mode: ModeId; map: MapId } | null = null;

  constructor(deps: ControllersDeps) {
    this.deps = deps;
    this.save = loadSave(localStorage.getItem(SAVE_KEY));
    this.settings = { ...this.save.settings };
    this.language = resolveLanguage(this.settings.language, navigator.language || 'de');
    this.screens = new Screens(deps.screenRoot, this.language, (action, payload) => this.onMenuAction(action, payload));
    translateAll(this.language, []);

    // pause when the tab loses focus mid-run
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.screen === 'game') this.pauseGame();
    });
  }

  // ---------------------------------------------------------------- boot
  async boot(): Promise<void> {
    // first user gesture unlocks audio (browser policy)
    const unlock = () => { this.audio?.start(); };
    window.addEventListener('pointerdown', unlock, { once: true });
    window.addEventListener('keydown', unlock, { once: true });
    window.addEventListener('touchend', unlock, { once: true });

    this.audio = new AudioManager();
    this.audio.setVolumes({
      master: this.settings.masterVolume,
      music: this.settings.musicVolume,
      sfx: this.settings.sfxVolume,
      ambience: this.settings.ambienceVolume,
    });
    this.audio.setMuted(this.settings.muted);
    this.audio.start();

    this.hud = new HUD(this.deps.hudRoot, (k) => translate(this.language, k), this.language);

    this.screens.build({
      t: (k) => translate(this.language, k),
      lang: this.language,
      save: this.save,
      settings: this.settings,
      mode: MODES[this.settings.defaultMode] ?? MODES.classic,
      map: MAPS[this.settings.defaultMap] ?? MAPS.moor,
    });

    this.game = createGame(this.deps.frameRoot);
    (window as unknown as { __game?: unknown }).__game = this.game;
    const scene = this.game.scene.getScene('GameScene');
    if (scene) {
      (scene as unknown as { startRest?: () => void }).startRest?.();
    }

    await new Promise<void>((resolve) => setTimeout(resolve, 600));

    this.deps.bootRoot.classList.add('hidden');
    this.deps.bootRoot.setAttribute('aria-hidden', 'true');
    this.setHudHidden(true);
    this.wireHUD();
    this.showScreen('main');
  }

  private setHudHidden(hidden: boolean): void {
    this.deps.hudRoot.classList.toggle('hud-hidden', hidden);
    this.deps.hudRoot.classList.toggle('hidden', hidden);
  }

  // ---------------------------------------------------------------- screens
  private showScreen(id: string): void {
    this.screen = id;
    this.screens.show(id);
    if (id === 'game') {
      this.setHudHidden(false);
      this.hud?.setDailyChip(this.isDailyRun() ? `${translate(this.language, 'daily.chip')} ${new Date().toLocaleDateString()}` : null);
    } else {
      this.setHudHidden(true);
    }
  }

  private isDailyRun(): boolean {
    return this.screenData?.mode === 'daily';
  }

  private reloadDynamic(): void {
    this.screens.refresh({ save: this.save, settings: this.settings });
  }

  // ---------------------------------------------------------------- runs
  private startRun(mode: ModeId, map: MapId, tutorial = false): void {
    if (tutorial && !this.save.tutorialDone) {
      this.pendingTutorial = { mode, map };
      this.screens.refresh({ save: this.save, settings: this.settings });
      this.showScreen('tutorial');
      return;
    }
    this.beginRun(mode, map);
  }

  private beginRun(mode: ModeId, map: MapId): void {
    const cfg = MODES[mode];
    if (!cfg) return;
    const seed = mode === 'daily' ? dailySeed(todayLocalDateStr()) : runSeed();
    const isDaily = mode === 'daily';
    const prevBest = this.save.modeBest[mode]?.score ?? null;
    const prevCombo = this.save.stats.bestCombo;
    this.previousBest = prevBest;
    this.previousBestCombo = prevCombo;
    this.screenData = { mode, map };
    this.showScreen('game');

    this.hud?.setDailyChip(isDaily ? `${translate(this.language, 'daily.chip')} ${todayLocalDateStr()}` : null);
    this.hud?.setBest(prevBest);
    this.hud?.setTimer(cfg.timeLimitMs ?? null, cfg.timeLimitMs ?? null);
    this.hud?.setChallenge(null, '');
    this.hud?.setEndRoundVisible(true);
    this.hud?.setCombo(0, 1, 0);
    this.hud?.setBoss(null, 0, 0);
    this.hud?.setEvent(null, 0);
    this.hud?.setHint(null);
    this.hud?.setScore(0);
    this.hud?.setAmmo(cfg.ammoMag, cfg.ammoMag, cfg.ammoTotal ?? null, false, 0, false);

    const data: GameSceneData = {
      modeId: mode,
      mapId: map,
      seed,
      tutorial: false,
      isDaily,
      dailySeedStr: isDaily ? seed : null,
      ui: { ...this.settings, language: this.language } as GameSceneData['ui'],
      previousBest: prevBest ?? 0,
      previousBestCombo: prevCombo,
      audio: this.audio,
      hud: this.hud,
      callbacks: {
        onResults: (r) => this.onSceneResult(r),
        onPause: () => this.pauseGame(),
        onEndRound: () => this.requestEndRound(),
      },
    };
    if (this.game) startRun(this.game, data);
  }

  private startDailyRun(): void {
    this.startRun('daily', this.settings.defaultMap, false);
  }

  private quitToMenu(): void {
    const scene = this.game?.scene.getScene('GameScene');
    if (scene) (scene as unknown as { quitToMenu?: () => void }).quitToMenu?.();
    if (this.game) stopRun(this.game);
    this.showScreen('main');
    this.reloadDynamic();
  }

  private pauseGame(): void {
    if (this.screen !== 'game') return;
    const scene = this.game?.scene.getScene('GameScene');
    if (!scene) return;
    (scene as unknown as { pause?: () => void }).pause?.();
    this.showScreen('pause');
  }

  private resumeGame(): void {
    const scene = this.game?.scene.getScene('GameScene');
    if (!scene) return;
    (scene as unknown as { resume?: () => void }).resume?.();
    this.showScreen('game');
  }

  private requestEndRound(): void {
    const scene = this.game?.scene.getScene('GameScene');
    if (!scene) return;
    (scene as unknown as { requestEndRound?: () => void }).requestEndRound?.();
  }

  // ---------------------------------------------------------------- results
  private onSceneResult(result: SceneResult): void {
    this.saveEarnedResults(result);
    this.renderResults(result);
  }

  private saveEarnedResults(result: SceneResult): void {
    const s = this.save.stats;
    const mode = this.screenData?.mode ?? 'classic';
    s.runs += 1;
    s.shots += result.stats.shots;
    s.hits += result.stats.hits;
    s.perfectHits += result.stats.perfectHits;
    s.misses += result.stats.misses;
    s.kills += result.stats.kills;
    s.chainsFired += result.chainsFired;
    s.chainStations += result.chainStations;
    s.collectiblesFound += result.collectiblesFound;
    s.bossesKilled += result.bossesKilled;
    s.multikills += result.multikills;
    s.warmsCompleted += result.swarmsCompleted;
    s.eventBonuses += result.eventBonuses;
    s.bestCombo = Math.max(s.bestCombo, result.bestCombo);
    s.bestStreak = Math.max(s.bestStreak, result.stats.maxPerfectStreak);
    if (result.stats.misses === 0 && result.stats.shots >= 10) s.perfectRuns += 1;
    if (result.stats.misses === 0) s.noMissRuns += 1;
    if (result.accuracy >= 80 && result.stats.shots >= 10) s.highAccuracyRuns += 1;

    // xp & level
    const xpGain = this.computeXpGain(result);
    this.save.totalXp = (this.save.totalXp ?? 0) + xpGain;
    s.totalXp = this.save.totalXp;
    s.level = xpToLevel(this.save.totalXp).level;

    // mode best
    const prevBest = this.save.modeBest[mode];
    if (!prevBest || result.score > prevBest.score) {
      const rank = computeRank(result.score, MODES[mode]);
      this.save.modeBest[mode] = { score: result.score, rank, map: this.screenData?.map ?? 'moor', date: todayLocalDateStr() };
    }

    // daily record
    if (mode === 'daily') {
      s.dailyPlayed += 1;
      const dateKey = todayLocalDateStr();
      const existing = this.save.daily[dateKey];
      if (!existing || result.score > existing.score) {
        this.save.daily[dateKey] = {
          score: result.score,
          rank: computeRank(result.score, MODES[mode]),
          perfectHits: result.stats.perfectHits,
          accuracy: result.accuracy,
          seed: result.seed,
        };
      }
    }

    // challenges (persist max best)
    for (const [id, res] of Object.entries(result.challenges)) {
      const prev = this.save.challenges[id] ?? 0;
      this.save.challenges[id] = Math.max(prev, res.done ? 1 : Math.min(1, res.best));
    }

    // achievements (cumulative unlocked)
    const ctx = this.achvContext(result);
    for (const def of ACHIEVEMENTS) {
      if (!this.save.achievements[def.id] && achievementProgress(def, ctx) >= def.target) {
        this.save.achievements[def.id] = true;
      }
    }

    this.save.tutorialDone = true;
    this.save.lastRunAt = new Date().toISOString();
    this.persistSave();
  }

  private achvContext(result: SceneResult): AchvContext {
    const s = this.save.stats;
    const mode = this.screenData?.mode ?? 'classic';
    return {
      bestScore: this.save.modeBest[mode]?.score ?? result.score,
      totalKills: s.kills,
      totalPerfectHits: s.perfectHits,
      bestPerfectStreak: Math.max(s.bestStreak, result.stats.maxPerfectStreak),
      bestCombo: Math.max(s.bestCombo, result.bestCombo),
      chainsFired: s.chainsFired,
      collectiblesFound: s.collectiblesFound,
      bossesKilled: s.bossesKilled,
      goldStormHits: result.stats.stormGoldHits ?? 0,
      perfectRuns: s.perfectRuns,
      noMissRuns: s.noMissRuns,
      accuracy: Math.round(result.accuracy),
      eventBonuses: s.eventBonuses,
      multikills: s.multikills,
      warmsCompleted: s.warmsCompleted,
      level: s.level,
      dailyPlayed: s.dailyPlayed,
    };
  }

  private computeXpGain(result: SceneResult): number {
    const rankMap: Record<RankId, number> = { D: 0, C: 5, B: 15, A: 30, S: 55, SS: 85, SSS: 120 };
    const base = 40;
    const scoreBonus = Math.round(result.score / 100);
    const rankBonus = rankMap[computeRank(result.score, MODES[this.screenData?.mode ?? 'classic'])] ?? 0;
    const killBonus = Math.floor(result.stats.kills / 5) * 10;
    return base + scoreBonus + rankBonus + killBonus;
  }

  private renderResults(result: SceneResult): void {
    const mode = this.screenData?.mode ?? 'classic';
    const cfg = MODES[mode];
    const rank = computeRank(result.score, cfg);
    const isDaily = mode === 'daily';
    const isRecord = (this.previousBest ?? 0) > 0 && result.score > (this.previousBest ?? 0);
    const xpGain = this.computeXpGain(result);
    this.screens.renderResults({
      result,
      rank,
      isDaily,
      isRecord,
      previousBest: this.previousBest,
      xpGain,
      language: this.language,
      mode,
      dailySeedStr: isDaily ? dailySeed(todayLocalDateStr()) : null,
      onAction: (action) => this.onMenuAction(action),
    });
    this.showScreen('results');
  }

  private persistSave(): void {
    this.save.settings = { ...this.settings };
    try {
      localStorage.setItem(SAVE_KEY, serializeSave(this.save));
    } catch { /* ignore */ }
  }

  // ---------------------------------------------------------------- save reset
  private confirmReset(): void {
    this.screens.setConfirmReset(true);
  }

  private doResetSave(): void {
    this.save = emptySave();
    this.settings = { ...this.save.settings };
    this.persistSave();
    this.screens.setConfirmReset(false);
    this.screens.refresh({ save: this.save, settings: this.settings });
  }

  // ---------------------------------------------------------------- menu actions
  private onMenuAction(action: string, payload?: unknown): void {
    if (action !== 'pause-resume') this.audio?.menuClick();
    switch (action) {
      case 'play': this.startRun(this.settings.defaultMode, this.settings.defaultMap, true); return;
      case 'daily': this.startDailyRun(); return;
      case 'modes': this.showScreen('modes'); return;
      case 'maps': this.showScreen('maps'); return;
      case 'settings': this.showScreen('settings'); return;
      case 'howto': this.showScreen('howto'); return;
      case 'highscores': this.showScreen('highscores'); return;
      case 'stats': this.showScreen('stats'); return;
      case 'progress': this.showScreen('progress'); return;
      case 'achievements': this.showScreen('achievements'); return;
      case 'credits': this.showScreen('credits'); return;
      case 'back': this.showScreen('main'); return;
      case 'backToMain': this.showScreen('main'); return;
      case 'choose-mode': this.startRun(payload as ModeId, this.settings.defaultMap, false); return;
      case 'choose-map': this.applyMap(payload as MapId, false); return;
      case 'play-map': this.applyMap(payload as MapId, true); return;
      case 'reset-save': this.confirmReset(); return;
      case 'reset-save-confirm': this.doResetSave(); return;
      case 'reset-save-cancel': this.screens.setConfirmReset(false); return;
      case 'set-audio': this.handleAudioChange(payload); return;
      case 'set-quality': this.handleQualityChange(payload); return;
      case 'set-language': this.handleLanguageChange(payload); return;
      case 'toggle-setting': this.handleToggleSetting(payload); return;
      case 'set-skin': this.handleSkin(payload); return;
      case 'set-crosshair-size': this.handleCrosshairSize(payload); return;
      case 'set-density': this.handleDensity(payload); return;
      case 'set-screen-shake': this.handleScreenShake(payload); return;
      case 'toggle-fullscreen': this.toggleFullscreen(); return;
      case 'retry': this.startRun(this.screenData?.mode ?? 'classic', this.screenData?.map ?? 'moor', false); return;
      case 'tutorial-start': {
        const pending = this.pendingTutorial;
        this.pendingTutorial = null;
        if (pending) this.beginRun(pending.mode, pending.map);
        return;
      }
      case 'tutorial-skip': {
        this.save.tutorialDone = true;
        this.persistSave();
        const pending = this.pendingTutorial;
        this.pendingTutorial = null;
        if (pending) this.beginRun(pending.mode, pending.map);
        return;
      }
      case 'menu': this.quitToMenu(); return;
      case 'pause-resume': this.resumeGame(); return;
      case 'pause-restart': this.startRun(this.screenData?.mode ?? 'classic', this.screenData?.map ?? 'moor', false); return;
      case 'pause-quit': this.quitToMenu(); return;
      case 'pause-settings': this.showScreen('settings'); return;
      case 'result-retry': this.startRun(this.screenData?.mode ?? 'classic', this.screenData?.map ?? 'moor', false); return;
      case 'result-menu': this.quitToMenu(); return;
      case 'result-daily': this.startDailyRun(); return;
      case 'howto-close': this.showScreen('main'); return;
      default: return;
    }
  }

  private applyMap(mapId: MapId, play: boolean): void {
    this.settings.defaultMap = mapId;
    if (play) this.startRun(this.settings.defaultMode, mapId, false);
    else this.screens.refresh({ save: this.save, settings: this.settings });
  }

  private handleAudioChange(payload: unknown): void {
    const p = payload as { key?: string; value?: number } | undefined;
    if (!p) return;
    if (p.key === 'audioMaster' || p.key === 'masterVolume') this.settings.masterVolume = clamp01(p.value ?? 0);
    else if (p.key === 'audioMusic' || p.key === 'musicVolume') this.settings.musicVolume = clamp01(p.value ?? 0);
    else if (p.key === 'audioSfx' || p.key === 'sfxVolume') this.settings.sfxVolume = clamp01(p.value ?? 0);
    else if (p.key === 'audioAmbience' || p.key === 'ambienceVolume') this.settings.ambienceVolume = clamp01(p.value ?? 0);
    else return;
    this.audio?.setVolumes({ master: this.settings.masterVolume, music: this.settings.musicVolume, sfx: this.settings.sfxVolume, ambience: this.settings.ambienceVolume });
    this.persistSave();
  }

  private handleQualityChange(payload: unknown): void {
    const p = payload as { value?: string } | undefined;
    if (!p?.value) return;
    if (p.value !== 'low' && p.value !== 'medium' && p.value !== 'high') return;
    this.settings.quality = p.value;
    applyQualityToParticles(p.value);
    this.persistSave();
  }

  private handleLanguageChange(payload: unknown): void {
    const p = payload as { value?: Language } | undefined;
    if (!p?.value) return;
    if (p.value !== 'de' && p.value !== 'en') return;
    this.settings.language = p.value;
    this.language = p.value;
    this.hud?.setLanguage(p.value);
    this.screens.updateLanguage(p.value);
    this.persistSave();
  }

  private handleToggleSetting(payload: unknown): void {
    const p = payload as { key?: string; value?: boolean } | undefined;
    if (!p?.key || typeof p.value !== 'boolean') return;
    const k = p.key as keyof Settings;
    const allowed = ['highContrastHits', 'reduceFlash', 'reducedMotion', 'colorblind', 'showFPS'] as const;
    if (!(allowed as readonly string[]).includes(k as string)) return;
    (this.settings as Record<string, unknown>)[k as string] = p.value;
    this.persistSave();
  }

  private handleScreenShake(payload: unknown): void {
    const p = payload as { key?: string; value?: number } | undefined;
    if (!p) return;
    if (p.key === 'screenShake') {
      this.settings.screenShake = Math.min(1, Math.max(0, p.value ?? 1));
      this.persistSave();
    }
  }

  private toggleFullscreen(): void {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => undefined);
    } else {
      document.exitFullscreen?.().catch(() => undefined);
    }
  }

  private handleSkin(payload: unknown): void {
    const p = payload as { key?: string; value?: string } | undefined;
    if (!p?.key || !p.value) return;
    if (p.key === 'weaponSkin') this.settings.weaponSkin = p.value;
    else if (p.key === 'crosshairSkin') this.settings.crosshairSkin = p.value;
    else if (p.key === 'hudSkin') this.settings.hudSkin = p.value;
    else return;
    this.persistSave();
  }

  private handleCrosshairSize(payload: unknown): void {
    const p = payload as { value?: number } | undefined;
    if (!p?.value) return;
    this.settings.crosshairSize = Math.max(0.5, Math.min(2, p.value));
    this.persistSave();
  }

  private handleDensity(payload: unknown): void {
    const p = payload as { value?: number } | undefined;
    if (!p?.value) return;
    this.settings.particleDensity = Math.max(0.25, Math.min(1.5, p.value));
    this.persistSave();
  }

  private wireHUD(): void {
    if (!this.hud) return;
    this.hud.pauseButton().addEventListener('click', () => this.pauseGame());
    this.hud.endRoundButton().addEventListener('click', () => this.requestEndRound());
  }

  private feedback(_msg: string): void {
    this.hud?.setHint(translate(this.language, 'common.ok'));
    setTimeout(() => this.hud?.setHint(null), 1200);
  }

  destroy(): void {
    this.persistSave();
    this.audio?.destroy();
    this.hud?.destroy();
    this.screens.destroy();
    if (this.game) this.game.destroy(true);
  }
}

function clamp01(n: number): number { return Math.max(0, Math.min(1, n)); }
