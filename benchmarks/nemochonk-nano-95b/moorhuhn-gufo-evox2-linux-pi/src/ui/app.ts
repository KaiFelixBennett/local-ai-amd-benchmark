import { CROSSHAIRS, EVENTS, GUN_SKINS, HUD_SKINS } from '../core/config';
import { evaluateAchievements, evaluateChallenges, levelFromXp } from '../core/achievements';
import { translate } from '../core/i18n';
import { dailyKey, dailySeed } from '../core/rng';
import { normalizeSettings } from '../core/save';
import type { SaveManager } from '../core/save';
import type {
  EventKind,
  HudState,
  LocationId,
  ModeId,
  RoundConfig,
  RoundResult,
  Settings,
} from '../core/types';
import type { GameBridge } from '../game/bridge';
import {
  achievementsView,
  creditsView,
  hudTemplate,
  howtoView,
  menuView,
  pauseView,
  progressView,
  resultsView,
  scoresView,
  settingsView,
  statsView,
} from './views';

type View =
  'menu' | 'howto' | 'scores' | 'stats' | 'progress' | 'achievements' | 'settings' | 'credits';
type Overlay = 'pause' | 'results' | 'settings' | null;

export class UI {
  private readonly root: HTMLElement;
  private readonly bridge: GameBridge;
  private readonly save: SaveManager;
  private menuShell!: HTMLElement;
  private menuContent!: HTMLElement;
  private hud!: HTMLElement;
  private overlayRoot!: HTMLElement;
  private toastRoot!: HTMLElement;
  private eventBanner!: HTMLElement;
  private selectedMode: ModeId = 'classic';
  private selectedLocation: LocationId = 'fen';
  private currentView: View = 'menu';
  private currentConfig: RoundConfig = { mode: 'classic', location: 'fen', seed: 1 };
  private overlay: Overlay = null;
  private hudState: HudState | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  private eventTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(bridge: GameBridge, save: SaveManager) {
    this.bridge = bridge;
    this.save = save;
    const root = document.querySelector<HTMLElement>('#ui');
    if (!root) throw new Error('UI root missing');
    this.root = root;
  }

  init(): void {
    document.documentElement.lang = this.save.get().settings.language;
    this.root.innerHTML = `
      <div id="menu-shell" class="menu-shell">
        <header class="topbar"><button class="brand" data-view="menu"><span class="brand-mark">M</span><span><strong>MOORLAND</strong><small>MAYHEM · FEATHERSTORM</small></span></button><nav>${this.navButton('menu', 'nav.play')}${this.navButton('scores', 'nav.scores')}${this.navButton('stats', 'nav.stats')}${this.navButton('progress', 'nav.progress')}${this.navButton('achievements', 'nav.achievements')}${this.navButton('settings', 'nav.settings')}${this.navButton('credits', 'nav.credits')}</nav><span class="local-badge">${this.t('menu.localPlay')}</span></header>
        <main id="menu-content" class="menu-content"></main>
        <footer class="menu-footer"><span>${this.t('menu.footer')}</span><span>${this.t('menu.controls')}</span></footer>
      </div>
      <div id="hud" class="hud hidden">${hudTemplate(this.t)}</div>
      <div id="overlay-root"></div><div id="event-banner" class="event-banner hidden"></div><div id="toast-root" class="toast-root"></div>`;
    this.menuShell = this.required('#menu-shell');
    this.menuContent = this.required('#menu-content');
    this.hud = this.required('#hud');
    this.overlayRoot = this.required('#overlay-root');
    this.toastRoot = this.required('#toast-root');
    this.eventBanner = this.required('#event-banner');
    this.root.addEventListener('click', this.onClick);
    this.root.addEventListener('input', this.onInput);
    document.addEventListener('pointerdown', this.unlockAudio);
    document.addEventListener('keydown', this.unlockAudio);
    document.addEventListener('fullscreenchange', this.onFullscreenChange);
    this.bridge.on('hud', (state: HudState) => this.onHud(state));
    this.bridge.on('roundStart', (config: RoundConfig) => this.onRoundStart(config));
    this.bridge.on('roundEnd', (result: RoundResult) => this.onRoundEnd(result));
    this.bridge.on('pauseRequest', () => this.showPause());
    this.bridge.on('resumeRequest', () => this.resume());
    this.bridge.on('autoPause', () => this.showPause());
    this.bridge.on('toast', (key: string, tone: 'info' | 'success' | 'warn') =>
      this.showToast(this.t(key), tone),
    );
    this.bridge.on('eventBanner', (key: string) => this.showEvent(key));
    this.bridge.on('tutorialStep', (step: number) => this.onTutorialStep(step));
    this.bridge.on('tutorialComplete', () => this.onTutorialComplete());
    this.renderCurrentView();
  }

  private required<T extends HTMLElement = HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error(`Missing UI element: ${selector}`);
    return element;
  }

  private get t() {
    return (key: string, fallback?: string) =>
      translate(this.save.get().settings.language, key, fallback);
  }

  private navButton(view: View, key: string): string {
    return `<button data-view="${view}" data-nav="${view}">${this.t(key)}</button>`;
  }

  private unlockAudio = (): void => {
    this.bridge.unlockAudio();
  };

  private onClick = (event: MouseEvent): void => {
    const element = (event.target as HTMLElement).closest<HTMLElement>(
      'button, [data-view], [data-action], [data-unlock-type]',
    );
    if (!element || !this.root.contains(element) || element.hasAttribute('disabled')) return;
    this.bridge.unlockAudio();
    this.bridge.playUi();
    if (element.id === 'hud-pause') {
      this.showPause();
      return;
    }
    if (element.dataset.view) {
      this.showView(element.dataset.view as View);
      return;
    }
    if (element.dataset.mode) {
      this.selectedMode = element.dataset.mode as ModeId;
      this.renderCurrentView();
      return;
    }
    if (element.dataset.location) {
      this.selectedLocation = element.dataset.location as LocationId;
      if (this.currentView === 'menu') this.bridge.attract(this.selectedLocation);
      this.renderCurrentView();
      return;
    }
    if (element.dataset.unlockType) {
      this.selectUnlock(element.dataset.unlockType, element.dataset.unlockId ?? '');
      return;
    }
    const action = element.dataset.action;
    switch (action) {
      case 'start':
        this.startSelected();
        break;
      case 'tutorial':
        this.startTutorial();
        break;
      case 'resume':
        this.resume();
        break;
      case 'restart':
        this.overlayRoot.innerHTML = '';
        this.overlay = null;
        this.bridge.restart();
        break;
      case 'end-round':
        this.overlayRoot.innerHTML = '';
        this.overlay = null;
        this.bridge.finishRound();
        break;
      case 'quit':
        this.quitToMenu();
        break;
      case 'pause-settings':
        this.openSettingsModal();
        break;
      case 'close-settings':
        this.closeSettingsModal();
        break;
      case 'again':
        this.again();
        break;
      case 'result-menu':
        this.quitToMenu();
        break;
      case 'reset':
        this.resetProgress();
        break;
      case 'fullscreen':
        void this.toggleFullscreen();
        break;
    }
  };

  private onInput = (event: Event): void => {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const key = input.dataset.setting;
    if (!key) return;
    let value: string | number | boolean = input.value;
    if (input instanceof HTMLInputElement && input.type === 'checkbox') value = input.checked;
    if (input instanceof HTMLInputElement && input.type === 'range') {
      value = Number(input.value);
      const output = input.parentElement?.querySelector('output');
      if (output) output.value = `${Math.round(Number(input.value) * 100)}%`;
    }
    const current = this.save.get().settings;
    const mutable = { ...current } as unknown as Record<string, unknown>;
    mutable[key] = value;
    const settings = normalizeSettings(mutable as unknown as Settings);
    this.save.update((data) => {
      data.settings = settings;
      if (key === 'crosshairColor') data.selectedCrosshair = String(value);
    });
    this.bridge.settings(settings);
    if (key === 'language') {
      document.documentElement.lang = settings.language;
      this.renderCurrentView();
      this.hud.innerHTML = hudTemplate(this.t);
      if (this.hudState) this.onHud(this.hudState);
      if (this.overlay === 'settings') this.openSettingsModal();
    }
    if (key === 'fullscreen') void this.toggleFullscreen(settings.fullscreen);
  };

  private showView(view: View): void {
    if (this.overlay === 'results' || this.overlay === 'pause' || this.overlay === 'settings') {
      this.bridge.quit();
      this.overlayRoot.innerHTML = '';
      this.overlay = null;
    }
    this.currentView = view;
    this.menuShell.classList.remove('hidden');
    this.hud.classList.add('hidden');
    this.renderCurrentView();
    if (view === 'menu') this.bridge.attract(this.selectedLocation);
  }

  private renderCurrentView(): void {
    const t = this.t;
    const save = this.save.get();
    let content = '';
    switch (this.currentView) {
      case 'menu':
        content = menuView(save, this.selectedMode, this.selectedLocation, t);
        break;
      case 'howto':
        content = howtoView(t, save.settings.reloadKey);
        break;
      case 'scores':
        content = scoresView(save, t);
        break;
      case 'stats':
        content = statsView(save, t);
        break;
      case 'progress':
        content = progressView(save, t);
        break;
      case 'achievements':
        content = achievementsView(save, t);
        break;
      case 'settings':
        content = settingsView(save.settings, t, save.unlockedCrosshairs);
        break;
      case 'credits':
        content = creditsView(t);
        break;
    }
    this.menuContent.innerHTML = content;
    const nav = this.menuShell.querySelector<HTMLElement>('nav');
    if (nav) {
      nav.innerHTML = (
        ['menu', 'scores', 'stats', 'progress', 'achievements', 'settings', 'credits'] as View[]
      )
        .map((view) => this.navButton(view, `nav.${view === 'menu' ? 'play' : view}`))
        .join('');
    }
    const localBadge = this.menuShell.querySelector<HTMLElement>('.local-badge');
    if (localBadge) localBadge.textContent = this.t('menu.localPlay');
    const footer = this.menuShell.querySelector<HTMLElement>('.menu-footer');
    if (footer)
      footer.innerHTML = `<span>${this.t('menu.footer')}</span><span>${this.t('menu.controls')}</span>`;
    this.menuShell.querySelectorAll<HTMLElement>('[data-nav]').forEach((button) => {
      button.classList.toggle(
        'active',
        button.dataset.nav === this.currentView ||
          (this.currentView === 'menu' && button.dataset.nav === 'menu'),
      );
    });
    document.documentElement.lang = save.settings.language;
    document.querySelector('#game')?.setAttribute('aria-label', t('game.field'));
  }

  private startSelected(): void {
    const seed =
      this.selectedMode === 'daily' ? dailySeed() : Math.floor(Math.random() * 0xffffffff);
    this.currentConfig = { mode: this.selectedMode, location: this.selectedLocation, seed };
    this.beginRound(this.currentConfig);
  }

  private startTutorial(): void {
    this.currentConfig = { mode: 'zen', location: 'fen', seed: 424242, tutorial: true };
    this.beginRound(this.currentConfig);
  }

  private beginRound(config: RoundConfig): void {
    this.overlayRoot.innerHTML = '';
    this.overlay = null;
    this.menuShell.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.bridge.start(config);
  }

  private onRoundStart(config: RoundConfig): void {
    this.currentConfig = { ...config };
    this.menuShell.classList.add('hidden');
    this.hud.classList.remove('hidden');
    this.overlayRoot.innerHTML = '';
    this.overlay = null;
    this.onTutorialStep(config.tutorial ? 0 : -1);
  }

  private onHud(state: HudState): void {
    this.hudState = state;
    this.hud.classList.toggle('hidden', !state.visible);
    if (!state.visible) return;
    this.hud.className = `hud hud-${this.save.get().selectedHud}`;
    this.setText('#hud-score', state.score.toLocaleString());
    this.setText('#hud-multiplier', `×${state.multiplier.toFixed(2)}`);
    this.setText('#hud-time', this.formatTime(state.time, state.mode));
    this.setText(
      '#hud-time-label',
      state.mode === 'zen'
        ? this.t('hud.relaxed')
        : state.mode === 'endless'
          ? this.t('hud.runTime')
          : this.t('hud.time'),
    );
    this.setText('#hud-combo-value', String(state.combo));
    this.setText(
      '#hud-reserve',
      state.reserve === Infinity
        ? `∞ ${this.t('hud.reserve')}`
        : `${state.reserve} ${this.t('hud.reserve')}`,
    );
    const combo = this.required('#hud-combo');
    combo.classList.toggle('active', state.combo > 0);
    const comboBar = this.required<HTMLElement>('#hud-combo-bar');
    comboBar.style.width = `${state.comboProgress * 100}%`;
    const bullets = this.required('#hud-bullets');
    bullets.innerHTML = Array.from(
      { length: state.magazine },
      (_, index) => `<i class="${index < state.ammo ? 'loaded' : ''}"></i>`,
    ).join('');
    bullets.classList.toggle('reloading', state.reloading);
    bullets.classList.toggle('empty', state.ammo === 0);
    const event = this.required('#hud-event');
    event.classList.toggle('hidden', !state.eventName);
    if (state.eventName) {
      this.setText('#hud-event-name', this.t(EVENTS[state.eventName as EventKind].announcementKey));
      this.setText(
        '#hud-event-time',
        `${Math.ceil(state.eventTime)}s · ×${state.eventMultiplier.toFixed(2)}`,
      );
    }
    const boss = this.required('#boss-hud');
    boss.classList.toggle('hidden', !state.bossName);
    if (state.bossName) {
      this.setText('#boss-name', this.t(state.bossName));
      this.setText('#boss-health-text', `${state.bossHealth}/${state.bossMaxHealth}`);
      this.required<HTMLElement>('#boss-health-bar').style.width =
        `${(state.bossHealth / Math.max(1, state.bossMaxHealth)) * 100}%`;
    }
    this.setText('#hud-challenge-text', state.challengeText ? this.t(state.challengeText) : '');
    this.required<HTMLElement>('#hud-challenge-bar').style.width =
      `${state.challengeProgress * 100}%`;
    if (this.currentConfig.tutorial) this.onTutorialStep(state.tutorialStep);
    else this.root.querySelector<HTMLElement>('#tutorial-hud')?.classList.add('hidden');
  }

  private formatTime(seconds: number, mode: ModeId): string {
    if (mode === 'zen') return '∞';
    const safe = Math.max(0, Math.ceil(seconds));
    return `${String(Math.floor(safe / 60)).padStart(2, '0')}:${String(safe % 60).padStart(2, '0')}`;
  }

  private setText(selector: string, value: string): void {
    const element = this.root.querySelector<HTMLElement>(selector);
    if (element) element.textContent = value;
  }

  private showPause(): void {
    if (this.overlay === 'results') return;
    this.bridge.pause();
    this.overlay = 'pause';
    this.overlayRoot.innerHTML = pauseView(
      this.t,
      this.currentConfig.mode === 'endless' || this.currentConfig.mode === 'zen',
    );
  }

  private resume(): void {
    if (this.overlay === 'settings') {
      this.closeSettingsModal();
      return;
    }
    this.overlayRoot.innerHTML = '';
    this.overlay = null;
    this.bridge.resume();
  }

  private quitToMenu(): void {
    this.overlayRoot.innerHTML = '';
    this.overlay = null;
    this.bridge.quit();
    this.showView('menu');
  }

  private again(): void {
    this.overlayRoot.innerHTML = '';
    this.overlay = null;
    this.beginRound(this.currentConfig);
  }

  private onRoundEnd(result: RoundResult): void {
    const key =
      result.mode === 'daily'
        ? `daily:${dailyKey()}:${result.location}`
        : `${result.mode}:${result.location}`;
    const levelBefore = this.save.get().level;
    const xpEarned = Math.max(
      10,
      Math.round(
        result.score / 100 + result.hits * 3 + result.perfectHits * 5 + result.bossesDefeated * 120,
      ),
    );
    const coinsEarned = Math.max(
      2,
      Math.round(result.score / 500 + result.hits * 0.25 + (result.newRecord ? 20 : 0)),
    );
    this.save.update((data) => {
      data.stats.rounds += 1;
      data.stats.shots += result.shots;
      data.stats.hits += result.hits;
      data.stats.misses += result.misses;
      data.stats.perfectHits += result.perfectHits;
      data.stats.bestScore = Math.max(data.stats.bestScore, result.score);
      data.stats.bestCombo = Math.max(data.stats.bestCombo, result.highestCombo);
      data.stats.playSeconds += result.duration;
      data.stats.bosses += result.bossesDefeated;
      data.stats.chains += result.chainsTriggered;
      data.xp += xpEarned;
      data.coins += coinsEarned;
      data.level = levelFromXp(data.xp);
      if (result.mode === 'daily')
        data.dailyBests[dailyKey()] = Math.max(data.dailyBests[dailyKey()] ?? 0, result.score);
      const scores = data.highscores[key] ?? [];
      scores.push({
        score: result.score,
        rank: result.rank,
        accuracy: result.accuracy,
        date: new Date().toISOString(),
        seed: result.seed,
      });
      scores.sort((a, b) => b.score - a.score);
      data.highscores[key] = scores.slice(0, 8);
      evaluateAchievements(data, result, result);
      evaluateChallenges(data, result, result);
      this.refreshCosmetics(data);
    });
    const finalResult: RoundResult = {
      ...result,
      previousBest: result.previousBest,
      newRecord: result.score > result.previousBest,
      xpEarned,
      coinsEarned,
      levelBefore,
      levelAfter: this.save.get().level,
    };
    this.hud.classList.add('hidden');
    this.menuShell.classList.add('hidden');
    this.overlay = 'results';
    this.overlayRoot.innerHTML = resultsView(finalResult, this.save.get(), this.t);
    this.animateResultScore(finalResult.score);
    if (['S', 'SS', 'SSS'].includes(finalResult.rank) && !this.save.get().settings.reducedMotion)
      this.makeConfetti();
  }

  private refreshCosmetics(data: ReturnType<SaveManager['get']>): void {
    for (const [id, config] of Object.entries(CROSSHAIRS))
      if (data.level >= config.unlockLevel && !data.unlockedCrosshairs.includes(id))
        data.unlockedCrosshairs.push(id);
    for (const [id, config] of Object.entries(HUD_SKINS))
      if (data.level >= config.unlockLevel && !data.unlockedHuds.includes(id))
        data.unlockedHuds.push(id);
    for (const [id, config] of Object.entries(GUN_SKINS))
      if (data.level >= config.unlockLevel && !data.unlockedSkins.includes(id))
        data.unlockedSkins.push(id);
  }

  private animateResultScore(score: number): void {
    const element = this.overlayRoot.querySelector<HTMLElement>('#result-score-value');
    if (!element) return;
    if (this.save.get().settings.reducedMotion) {
      element.textContent = score.toLocaleString();
      return;
    }
    const start = performance.now();
    const tick = (now: number): void => {
      const progress = Math.min(1, (now - start) / 850);
      const eased = 1 - (1 - progress) ** 3;
      element.textContent = Math.round(score * eased).toLocaleString();
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  private makeConfetti(): void {
    const panel = this.overlayRoot.querySelector<HTMLElement>('.results-panel');
    if (!panel) return;
    for (let index = 0; index < 28; index += 1) {
      const piece = document.createElement('i');
      piece.className = 'confetti-piece';
      piece.style.left = `${Math.random() * 100}%`;
      piece.style.animationDelay = `${Math.random() * 0.7}s`;
      piece.style.background = ['#ffd76a', '#9fffd8', '#ef8fa5', '#ffffff'][index % 4] ?? '#ffffff';
      panel.append(piece);
    }
  }

  private selectUnlock(type: string, id: string): void {
    this.save.update((data) => {
      if (type === 'crosshair' && data.unlockedCrosshairs.includes(id)) {
        data.selectedCrosshair = id;
        data.settings.crosshairColor = id as Settings['crosshairColor'];
      }
      if (type === 'hud' && data.unlockedHuds.includes(id)) data.selectedHud = id;
      if (type === 'skin' && data.unlockedSkins.includes(id)) data.selectedSkin = id;
    });
    this.bridge.settings(this.save.get().settings);
    this.renderCurrentView();
    this.showToast(this.t('toast.saved'), 'success');
  }

  private resetProgress(): void {
    if (!window.confirm(this.t('settings.reset') + '?')) return;
    this.save.reset();
    this.bridge.settings(this.save.get().settings);
    this.selectedMode = 'classic';
    this.selectedLocation = 'fen';
    this.renderCurrentView();
  }

  private async toggleFullscreen(force?: boolean): Promise<void> {
    try {
      const shouldEnter = force ?? !document.fullscreenElement;
      if (shouldEnter && !document.fullscreenElement)
        await document.documentElement.requestFullscreen();
      if (!shouldEnter && document.fullscreenElement) await document.exitFullscreen();
    } catch {
      this.showToast(this.t('settings.fullscreen'), 'warn');
    }
  }

  private onFullscreenChange = (): void => {
    const settings = {
      ...this.save.get().settings,
      fullscreen: Boolean(document.fullscreenElement),
    };
    this.save.update((data) => {
      data.settings = settings;
    });
    this.bridge.settings(settings);
  };

  private openSettingsModal(): void {
    this.overlay = 'settings';
    this.overlayRoot.innerHTML = `<div class="overlay-backdrop"><section class="modal-panel settings-modal">${settingsView(this.save.get().settings, this.t, this.save.get().unlockedCrosshairs)}<button class="button primary wide" data-action="close-settings">${this.t('common.back')}</button></section></div>`;
  }

  private closeSettingsModal(): void {
    this.overlay = 'pause';
    this.overlayRoot.innerHTML = pauseView(
      this.t,
      this.currentConfig.mode === 'endless' || this.currentConfig.mode === 'zen',
    );
  }

  private showToast(message: string, tone: 'info' | 'success' | 'warn'): void {
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastRoot.innerHTML = `<div class="toast ${tone}">${message}</div>`;
    this.toastTimer = setTimeout(() => {
      this.toastRoot.innerHTML = '';
    }, 2400);
  }

  private showEvent(key: string): void {
    if (this.eventTimer) clearTimeout(this.eventTimer);
    this.eventBanner.textContent = this.t(key);
    this.eventBanner.classList.remove('hidden');
    this.eventBanner.classList.remove('banner-in');
    void this.eventBanner.offsetWidth;
    this.eventBanner.classList.add('banner-in');
    this.eventTimer = setTimeout(() => this.eventBanner.classList.add('hidden'), 2300);
  }

  private onTutorialStep(step: number): void {
    const banner = this.root.querySelector<HTMLElement>('#tutorial-hud');
    if (!banner) return;
    if (step < 0 || step > 2 || (!this.hudState?.visible && step !== 0)) {
      banner.classList.add('hidden');
      return;
    }
    const key = step === 0 ? 'tutorial.move' : step === 1 ? 'tutorial.reload' : 'tutorial.prop';
    const instruction = this.t(key).replace(
      '{key}',
      this.save.get().settings.reloadKey.toUpperCase(),
    );
    banner.textContent = `${step + 1}/3 · ${instruction}`;
    banner.classList.remove('hidden');
  }

  private onTutorialComplete(): void {
    this.save.update((data) => {
      data.tutorialCompleted = true;
    });
    this.bridge.quit();
    this.showView('menu');
    this.showToast(this.t('tutorial.done'), 'success');
  }
}
