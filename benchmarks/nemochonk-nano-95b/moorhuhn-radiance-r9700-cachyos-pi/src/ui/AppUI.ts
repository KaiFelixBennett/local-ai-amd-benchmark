import Phaser from 'phaser';
import { AudioManager } from '../audio';
import { CROSSHAIRS, MAPS, MODES, SAVE_KEY } from '../config';
import { detectLanguage, translate } from '../i18n';
import { evaluateAchievements } from '../logic/achievements';
import { dailySeed, randomRoundSeed } from '../logic/rng';
import { loadSave, persistSave, type StorageLike } from '../logic/save';
import type { EventNotice, GameCallbacks, HudState, Language, MapId, ModeId, RoundResult, SaveData } from '../types';
import type { GameScene } from '../game/GameScene';
import { gameTemplate, howtoTemplate, creditsTemplate, mapsTemplate, menuTemplate, modesTemplate, pauseTemplate, progressTemplate, resultsTemplate, scoresTemplate, settingsTemplate, statsTemplate, type TemplateContext } from './templates';

type Screen = 'menu' | 'modes' | 'maps' | 'howto' | 'settings' | 'stats' | 'progress' | 'scores' | 'credits' | 'game' | 'results' | 'pause';

function browserStorage(): StorageLike | null {
  try { return typeof window === 'undefined' ? null : window.localStorage; } catch { return null; }
}

export class AppUI {
  private readonly root: HTMLElement;
  private readonly game: Phaser.Game;
  private readonly audio: AudioManager;
  private save: SaveData;
  private screen: Screen = 'menu';
  private selectedMode: ModeId = 'classic';
  private selectedMap: MapId = 'bog';
  private currentMode: ModeId = 'classic';
  private result?: RoundResult;
  private hud?: HudState;
  private roundActive = false;
  private settingsReturn: Screen = 'menu';
  private eventTimer: number | null = null;

  constructor(root: HTMLElement, game: Phaser.Game, audio: AudioManager) {
    this.root = root;
    this.game = game;
    this.audio = audio;
    this.save = loadSave(browserStorage(), detectLanguage(), SAVE_KEY);
    this.audio.setSettings(this.save.settings);
    this.root.addEventListener('click', this.handleClick);
    this.root.addEventListener('input', this.handleSetting);
    this.root.addEventListener('change', this.handleSetting);
    document.documentElement.lang = this.save.settings.language;
    this.applyAccessibility();
    this.showMenu(false);
  }

  private t = (key: string, values: Record<string, string | number> = {}): string => translate(key, this.save.settings.language, values);

  private context(): TemplateContext {
    return { t: this.t, save: this.save, selectedMode: this.selectedMode, selectedMap: this.selectedMap, result: this.result, hud: this.hud, debug: import.meta.env.DEV && this.save.settings.showFps };
  }

  private render(): void {
    const c = this.context();
    switch (this.screen) {
      case 'menu': this.root.innerHTML = menuTemplate(c); break;
      case 'modes': this.root.innerHTML = modesTemplate(c); break;
      case 'maps': this.root.innerHTML = mapsTemplate(c); break;
      case 'howto': this.root.innerHTML = howtoTemplate(c); break;
      case 'settings': this.root.innerHTML = settingsTemplate(c); break;
      case 'stats': this.root.innerHTML = statsTemplate(c); break;
      case 'progress': this.root.innerHTML = progressTemplate(c); break;
      case 'scores': this.root.innerHTML = scoresTemplate(c); break;
      case 'credits': this.root.innerHTML = creditsTemplate(c); break;
      case 'game': this.root.innerHTML = gameTemplate(c); this.updateHUD(this.hud); break;
      case 'pause': this.root.innerHTML = `${gameTemplate(c)}${pauseTemplate(c)}`; this.updateHUD(this.hud); break;
      case 'results': this.root.innerHTML = resultsTemplate(c); break;
    }
  }

  private showMenu(startScene = true): void {
    this.roundActive = false;
    this.screen = 'menu';
    this.render();
    if (startScene && (!this.game.scene.isActive('menu') || this.game.scene.isActive('game'))) this.switchScene('menu');
  }

  private showPage(screen: Screen): void {
    this.screen = screen;
    this.render();
  }

  private startRound(mode = this.selectedMode, map = this.selectedMap): void {
    this.audio.ensure(); this.audio.ui();
    this.selectedMode = mode; this.selectedMap = map; this.currentMode = mode;
    const seed = mode === 'daily' ? dailySeed() : randomRoundSeed();
    const previousBest = this.bestFor(this.highscoreKey(mode, map, seed));
    this.roundActive = true; this.result = undefined; this.hud = undefined; this.screen = 'game';
    this.render();
    const callbacks: GameCallbacks = {
      onHUD: (state) => { this.hud = state; if (this.screen === 'game' || this.screen === 'pause') this.updateHUD(state); },
      onEvent: (notice) => this.showEvent(notice),
      onEnd: (result) => this.handleEnd(result),
      onReady: () => undefined,
      onPause: (paused) => {
        if (paused) { this.screen = 'pause'; this.render(); }
        else if (this.screen === 'pause') { this.screen = 'game'; this.render(); }
      },
    };
    this.switchScene('game', { mode, map, seed, settings: this.save.settings, language: this.save.settings.language, previousBest, weaponSkin: this.save.selectedWeapon, callbacks });
  }

  private switchScene(key: string, data?: object): void {
    for (const scene of this.game.scene.getScenes(true)) this.game.scene.stop(scene.scene.key);
    this.game.scene.start(key, data);
  }

  private highscoreKey(mode: ModeId, map: MapId, seed: string): string {
    return mode === 'daily' ? `daily:${seed}` : `${mode}:${map}`;
  }

  private bestFor(key: string): number {
    return this.save.highscores[key]?.reduce((best, entry) => Math.max(best, entry.score), 0) ?? 0;
  }

  private handleEnd(result: RoundResult): void {
    if (!this.roundActive && this.result) return;
    this.roundActive = false; this.result = result;
    const key = this.highscoreKey(result.mode, result.map, result.seed);
    const scores = this.save.highscores[key] ?? [];
    scores.push({ score: result.score, mode: result.mode, map: result.map, rank: result.rank, date: result.date, seed: result.seed });
    this.save.highscores[key] = scores.sort((a, b) => b.score - a.score).slice(0, 10);
    const stats = this.save.stats;
    stats.rounds += 1; stats.shots += result.shots; stats.hits += result.hits; stats.misses += result.misses; stats.perfectHits += result.perfectHits;
    stats.bestCombo = Math.max(stats.bestCombo, result.maxCombo); stats.bestScore = Math.max(stats.bestScore, result.score);
    stats.playTime += MODES[result.mode].duration || 60; stats.chainReactions += result.chainReactions; stats.bossesDefeated += result.bossesDefeated; stats.goldHits += result.goldHits;
    this.save.xp += result.xp; this.save.feathers += result.feathers; this.save.level = Math.floor(this.save.xp / 1000) + 1;
    for (const crosshair of CROSSHAIRS) if (this.save.level >= crosshair.unlockLevel && !this.save.unlockedCrosshairs.includes(crosshair.id)) this.save.unlockedCrosshairs.push(crosshair.id);
    if (result.mode === 'tutorial') this.save.tutorialSeen = true;
    const accuracy = result.shots ? result.accuracy : 0;
    this.save.challenges['clean-twenty'] = Math.max(this.save.challenges['clean-twenty'] ?? 0, result.misses === 0 ? result.hits : 0);
    this.save.challenges['perfect-five'] = Math.max(this.save.challenges['perfect-five'] ?? 0, result.perfectHits);
    this.save.challenges['flock-three'] = Math.max(this.save.challenges['flock-three'] ?? 0, Math.min(3, Math.floor(result.maxCombo / 5)));
    this.save.challenges['boss-clean'] = Math.max(this.save.challenges['boss-clean'] ?? 0, result.bossesDefeated);
    this.save.challenges['hidden-bog'] = Math.max(this.save.challenges['hidden-bog'] ?? 0, result.map === 'bog' ? result.hiddenObjects : 0);
    this.save.challenges['accuracy-eighty'] = Math.max(this.save.challenges['accuracy-eighty'] ?? 0, accuracy >= 80 && result.shots >= 10 ? 80 : 0);
    this.save.challenges['chain-five'] = Math.max(this.save.challenges['chain-five'] ?? 0, result.maxChain);
    const unlocked = evaluateAchievements(this.save, result);
    for (const id of unlocked) if (!this.save.achievements.includes(id)) this.save.achievements.push(id);
    persistSave(browserStorage(), this.save, SAVE_KEY);
    this.screen = 'results'; this.render();
  }

  private showEvent(notice: EventNotice): void {
    const toast = this.root.querySelector<HTMLElement>('#event-toast');
    if (!toast) return;
    toast.innerHTML = `<span>${notice.title}</span><small>${notice.subtitle}</small>`;
    toast.classList.remove('hidden');
    if (this.eventTimer !== null) window.clearTimeout(this.eventTimer);
    this.eventTimer = window.setTimeout(() => toast.classList.add('hidden'), Math.min(5000, notice.duration * 1000));
  }

  private updateHUD(state?: HudState): void {
    if (!state) return;
    const setText = (id: string, value: string | number): void => { const element = this.root.querySelector<HTMLElement>(`#${id}`); if (element) element.textContent = String(value); };
    const setWidth = (id: string, value: number): void => { const element = this.root.querySelector<HTMLElement>(`#${id}`); if (element) element.style.width = `${Math.max(0, Math.min(100, value))}%`; };
    const time = MODES[this.currentMode].duration === 0 ? '∞' : `${String(Math.floor(state.time / 60)).padStart(2, '0')}:${String(Math.ceil(state.time % 60)).padStart(2, '0')}`;
    setText('hud-time', time); setText('hud-score', state.score.toLocaleString()); setText('hud-combo', state.combo); setText('hud-multiplier', state.multiplier.toFixed(2).replace(/\.00$/, ''));
    setWidth('hud-combo-fill', state.comboTime / MODES[this.currentMode].comboWindow * 100);
    setText('hud-weapon-state', this.t(state.weaponState === 'reloading' ? 'hud.reloading' : state.weaponState === 'empty' ? 'hud.empty' : 'hud.ready'));
    const bullets = this.root.querySelector<HTMLElement>('#hud-bullets');
    if (bullets) bullets.innerHTML = Array.from({ length: state.magazine }, (_, index) => `<i class="${index < state.ammo ? 'loaded' : 'spent'}"></i>`).join('');
    setWidth('hud-reload-fill', state.reloadProgress * 100);
    const event = this.root.querySelector<HTMLElement>('#hud-event');
    if (event) { event.classList.toggle('hidden', !state.eventName); event.innerHTML = state.eventName ? `<b>${state.eventName}</b><span>${state.eventTime.toFixed(1)}s · x${state.eventMultiplier.toFixed(2)}</span>` : ''; }
    const boss = this.root.querySelector<HTMLElement>('#hud-boss');
    if (boss) { boss.classList.toggle('hidden', !state.bossName); setText('hud-boss-name', state.bossName); setWidth('hud-boss-fill', state.bossMaxHp ? state.bossHp / state.bossMaxHp * 100 : 0); }
    setText('hud-challenge', state.challenge); setWidth('hud-challenge-fill', state.challengeProgress * 100); setText('hud-phase', state.phase); setText('hud-seed', state.seed);
    const debug = this.root.querySelector<HTMLElement>('#hud-debug');
    if (debug) debug.textContent = `FPS ${state.fps} · ZIELE ${state.activeTargets} · PARTIKEL ${state.activeParticles} · POOL ${state.poolSize} · DIFF ${state.difficulty.toFixed(2)} · SEED ${state.seed}`;
  }

  private handleClick = (event: MouseEvent): void => {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset.action;
    const id = target.dataset.id;
    this.audio.ensure(); this.audio.ui();
    switch (action) {
      case 'play': this.startRound(); break;
      case 'modes': this.showPage('modes'); break;
      case 'maps': this.showPage('maps'); break;
      case 'howto': this.showPage('howto'); break;
      case 'stats': this.showPage('stats'); break;
      case 'progress': this.showPage('progress'); break;
      case 'scores': this.showPage('scores'); break;
      case 'credits': this.showPage('credits'); break;
      case 'settings':
        this.settingsReturn = this.roundActive ? 'pause' : 'menu';
        if (this.roundActive) (this.game.scene.getScene('game') as GameScene).pause();
        this.showPage('settings'); break;
      case 'settings-back':
        if (this.settingsReturn === 'pause' && this.roundActive) { this.screen = 'pause'; this.render(); } else this.showMenu(); break;
      case 'menu': this.showMenu(); break;
      case 'start': this.startRound(); break;
      case 'select-mode': if (id && id in MODES) { this.selectedMode = id as ModeId; this.render(); } break;
      case 'select-map': if (id && id in MAPS) { this.selectedMap = id as MapId; this.render(); } break;
      case 'tutorial': this.startRound('tutorial', this.selectedMap); break;
      case 'reload': (this.game.scene.getScene('game') as GameScene).reload(); break;
      case 'pause': (this.game.scene.getScene('game') as GameScene).pause(); break;
      case 'resume': (this.game.scene.getScene('game') as GameScene).resume(); this.screen = 'game'; this.render(); break;
      case 'restart': this.startRound(this.result?.mode ?? this.selectedMode, this.result?.map ?? this.selectedMap); break;
      case 'quit': (this.game.scene.getScene('game') as GameScene).finish(); break;
      case 'language':
        this.save.settings.language = this.save.settings.language === 'de' ? 'en' : 'de'; document.documentElement.lang = this.save.settings.language; persistSave(browserStorage(), this.save, SAVE_KEY); this.render(); break;
      case 'fullscreen': this.toggleFullscreen(); break;
      case 'select-hud':
        if (id === 'classic' || id === 'minimal') { this.save.selectedHud = id; persistSave(browserStorage(), this.save, SAVE_KEY); this.applyAccessibility(); this.render(); }
        break;
      case 'select-weapon':
        if ((id === 'classic' || id === 'mint') && (id === 'classic' || this.save.level >= 2)) { this.save.selectedWeapon = id; persistSave(browserStorage(), this.save, SAVE_KEY); this.applyAccessibility(); this.render(); }
        break;
      case 'select-crosshair': {
        const crosshair = CROSSHAIRS.find((item) => item.id === id);
        if (crosshair && this.save.level >= crosshair.unlockLevel) { this.save.selectedCrosshair = crosshair.id; this.save.settings.crosshairColor = crosshair.color; persistSave(browserStorage(), this.save, SAVE_KEY); this.render(); }
        break;
      }
      default: break;
    }
  };

  private handleSetting = (event: Event): void => {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const key = input.dataset.setting;
    if (!key) return;
    let value: string | number | boolean = input instanceof HTMLInputElement && input.type === 'checkbox' ? input.checked : input.value;
    if (input instanceof HTMLInputElement && input.type === 'range') value = Number(input.value);
    if (key === 'language' && value !== 'de' && value !== 'en') return;
    if (key === 'quality' && value !== 'low' && value !== 'medium' && value !== 'high') return;
    const settings = this.save.settings as unknown as Record<string, string | number | boolean>;
    settings[key] = value;
    this.audio.setSettings(this.save.settings);
    this.applyAccessibility();
    persistSave(browserStorage(), this.save, SAVE_KEY);
    const output = input.parentElement?.querySelector('output');
    if (output && input instanceof HTMLInputElement && input.type === 'range') output.textContent = `${Math.round(Number(value) * 100)}%`;
    if (key === 'language') { document.documentElement.lang = value as Language; this.render(); }
  };

  private applyAccessibility(): void {
    document.body.classList.toggle('reduced-motion', this.save.settings.reducedMotion);
    document.body.classList.toggle('color-blind', this.save.settings.colorBlind);
    document.body.classList.toggle('high-contrast', this.save.settings.highContrast);
    document.body.classList.toggle('hud-minimal', this.save.selectedHud === 'minimal');
    document.body.classList.toggle('weapon-mint', this.save.selectedWeapon === 'mint');
  }

  private toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else if (document.documentElement.requestFullscreen) void document.documentElement.requestFullscreen().catch(() => undefined);
  }

  destroy(): void {
    this.root.removeEventListener('click', this.handleClick); this.root.removeEventListener('input', this.handleSetting); this.root.removeEventListener('change', this.handleSetting);
    if (this.eventTimer !== null) window.clearTimeout(this.eventTimer);
  }
}
