import { CROSSHAIRS, HUD_THEMES } from '../core/progression';
import { MAPS, MODES, type MapId, type ModeId } from '../core/config';
import type { I18n } from '../core/i18n';
import type { SaveData } from '../core/save';
import type { HudState } from '../game/bridge';
import { detectLocale } from '../core/i18n';
import {
  achievementsScreen,
  creditsScreen,
  helpScreen,
  highscoresScreen,
  menuScreen,
  mapsScreen,
  modesScreen,
  pauseScreen,
  progressScreen,
  resultsScreen,
  settingsScreen,
  statsScreen,
  titleScreen,
  type ResultsView,
  type ScreenContext,
} from './screens';

export interface UiCallbacks {
  onStart: (modeId: ModeId, mapId: MapId, tutorial: boolean) => void;
  onResume: () => void;
  onRestart: () => void;
  onQuit: () => void;
  onTutorialStart: () => void;
  onSettingsChanged: () => void;
  onPersist: () => void;
  onDevUnlock: () => void;
  onResetStats: () => void;
  onClearScores: () => void;
  onFullscreen: (enabled: boolean) => void;
  onCopy: (text: string) => void;
  onLocaleChanged: (locale: 'de' | 'en') => void;
}

type ScreenId =
  | 'title'
  | 'menu'
  | 'modes'
  | 'maps'
  | 'settings'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'help'
  | 'credits'
  | 'highscores'
  | 'results'
  | 'pause';

const SCREEN_BUILDERS = {
  title: titleScreen,
  menu: menuScreen,
  modes: modesScreen,
  maps: mapsScreen,
  settings: settingsScreen,
  stats: statsScreen,
  progress: progressScreen,
  achievements: achievementsScreen,
  help: helpScreen,
  credits: creditsScreen,
  highscores: highscoresScreen,
  pause: pauseScreen,
} as const;

export class Ui {
  private root: HTMLElement;
  private screenHost: HTMLElement;
  private hud: HTMLElement;
  private banners: HTMLElement;
  private toasts: HTMLElement;
  private tutorial: HTMLElement;
  private crosshair: HTMLElement;
  private i18n: I18n;
  private save: SaveData;
  private callbacks: UiCallbacks;
  private currentScreen: ScreenId = 'title';
  private settingsReturn: ScreenId = 'menu';
  private selectedMode: ModeId = 'classic';
  private selectedMap: MapId = 'nebelfog';
  private resultsView: ResultsView | null = null;
  private playing = false;
  private pointer = { x: 0, y: 0 };
  private bannerTimer: ReturnType<typeof setTimeout> | null = null;
  private lastHud: HudState | null = null;
  private challengeSignature = '';

  constructor(root: HTMLElement, i18n: I18n, save: SaveData, callbacks: UiCallbacks) {
    this.root = root;
    this.i18n = i18n;
    this.save = save;
    this.callbacks = callbacks;
    root.innerHTML = `
      <div id="screens"></div>
      <div id="hud"></div>
      <div id="banners"></div>
      <div id="toasts"></div>
      <div id="tutorial"></div>
      <div id="crosshair" class="style-verdant"><span class="line h"></span><span class="line v"></span><span class="ring"></span><span class="dot"></span></div>
    `;
    this.screenHost = this.require('#screens');
    this.hud = this.require('#hud');
    this.banners = this.require('#banners');
    this.toasts = this.require('#toasts');
    this.tutorial = this.require('#tutorial');
    this.crosshair = this.require('#crosshair');
    this.buildHud();
    this.bindEvents();
    this.applySettings();
    this.show('title');
  }

  private require<T extends HTMLElement>(selector: string): T {
    const element = this.root.querySelector<T>(selector);
    if (!element) throw new Error(`UI element missing: ${selector}`);
    return element;
  }

  private bindEvents(): void {
    this.root.addEventListener('click', (event) => this.onClick(event as MouseEvent));
    this.root.addEventListener('input', (event) => this.onInput(event as Event));
    this.root.addEventListener('change', (event) => this.onInput(event as Event));
    window.addEventListener('pointermove', (event) => this.onPointerMove(event));
    window.addEventListener('mouseleave', () => this.setCrosshairVisible(false));
  }

  private onPointerMove(event: PointerEvent): void {
    this.pointer.x = event.clientX;
    this.pointer.y = event.clientY;
    if (this.playing) {
      this.crosshair.style.left = `${event.clientX}px`;
      this.crosshair.style.top = `${event.clientY}px`;
    }
  }

  private onClick(event: MouseEvent): void {
    const target = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
    if (!target) return;
    const action = target.dataset['action'];
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    switch (action) {
      case 'show': {
        const screen = target.dataset['screen'] as ScreenId | undefined;
        if (screen) this.show(screen);
        break;
      }
      case 'start':
        this.startSelected(true);
        break;
      case 'daily':
        this.selectedMode = 'daily';
        this.startSelected(false);
        break;
      case 'tutorial':
        this.callbacks.onTutorialStart();
        break;
      case 'select-mode': {
        const modeId = target.dataset['mode'] as ModeId | undefined;
        if (modeId) this.selectMode(modeId);
        break;
      }
      case 'select-map': {
        const mapId = target.dataset['map'] as MapId | undefined;
        if (mapId) this.selectMap(mapId);
        break;
      }
      case 'toggle':
        this.toggleSetting(target.dataset['key']);
        break;
      case 'settings-back':
        this.show(this.settingsReturn);
        break;
      case 'resume':
        this.callbacks.onResume();
        break;
      case 'restart':
        this.callbacks.onRestart();
        break;
      case 'quit':
        this.callbacks.onQuit();
        break;
      case 'pause-settings':
        this.settingsReturn = 'pause';
        this.show('settings');
        break;
      case 'retry':
        this.callbacks.onRestart();
        break;
      case 'copy-result':
        this.copyResult();
        break;
      case 'dev-unlock':
        this.callbacks.onDevUnlock();
        this.renderCurrent();
        this.toast(this.i18n.t('progress.unlocked'), 'good');
        break;
      case 'reset-stats':
        this.callbacks.onResetStats();
        this.renderCurrent();
        this.toast(this.i18n.t('common.reset'), 'warn');
        break;
      case 'clear-scores':
        this.callbacks.onClearScores();
        this.renderCurrent();
        this.toast(this.i18n.t('highscores.clear'), 'warn');
        break;
      case 'restart-tutorial':
        this.save.tutorialDone = false;
        this.callbacks.onPersist();
        this.toast(this.i18n.t('help.tutorial'), 'good');
        break;
      default:
        break;
    }
  }

  private onInput(event: Event): void {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const key = input.dataset?.['setting'];
    if (!key) return;
    const settings = this.save.settings as unknown as Record<string, unknown>;
    if (input instanceof HTMLSelectElement) {
      settings[key] = input.value;
    } else if (input instanceof HTMLInputElement) {
      settings[key] = input.type === 'checkbox' ? input.checked : Number(input.value);
    }
    if (key === 'language') {
      const locale = input.value === 'auto' ? detectLocale(navigator.language) : (input.value as 'de' | 'en');
      this.i18n.setLocale(locale);
      this.callbacks.onLocaleChanged(locale);
    }
    this.callbacks.onSettingsChanged();
    this.callbacks.onPersist();
    this.applySettings();
  }

  private toggleSetting(key: string | undefined): void {
    if (!key) return;
    if (key === 'fullscreen') {
      const enabled = !this.save.settings.fullscreen;
      this.save.settings.fullscreen = enabled;
      this.callbacks.onFullscreen(enabled);
      this.callbacks.onPersist();
      this.renderCurrent();
      return;
    }
    const settings = this.save.settings as unknown as Record<string, unknown>;
    settings[key] = !settings[key];
    this.applySettings();
    this.callbacks.onSettingsChanged();
    this.callbacks.onPersist();
    this.renderCurrent();
  }

  private selectMode(modeId: ModeId): void {
    const mode = MODES[modeId];
    if (!mode) return;
    if (!this.isModeUnlocked(modeId)) {
      this.toast(this.i18n.t('common.unlockAt', { level: mode.unlockLevel }), 'warn');
      return;
    }
    this.selectedMode = modeId;
    this.show('modes');
  }

  private selectMap(mapId: MapId): void {
    const map = MAPS.find((entry) => entry.id === mapId);
    if (!map) return;
    if (!this.isMapUnlocked(mapId)) {
      this.toast(this.i18n.t('common.unlockAt', { level: map.unlockLevel }), 'warn');
      return;
    }
    this.selectedMap = mapId;
    this.show('maps');
  }

  private isModeUnlocked(modeId: ModeId): boolean {
    const mode = MODES[modeId];
    return !!mode && (import.meta.env.DEV || this.save.progress.level >= mode.unlockLevel);
  }

  private isMapUnlocked(mapId: MapId): boolean {
    const map = MAPS.find((entry) => entry.id === mapId);
    return !!map && (import.meta.env.DEV || this.save.progress.level >= map.unlockLevel);
  }

  startCurrent(tutorial = true): void {
    this.startSelected(tutorial);
  }

  private startSelected(tutorial: boolean): void {
    if (!this.isModeUnlocked(this.selectedMode)) {
      this.toast(this.i18n.t('common.unlockAt', { level: MODES[this.selectedMode].unlockLevel }), 'warn');
      return;
    }
    if (!this.isMapUnlocked(this.selectedMap)) {
      const map = MAPS.find((entry) => entry.id === this.selectedMap);
      this.toast(this.i18n.t('common.unlockAt', { level: map?.unlockLevel ?? 1 }), 'warn');
      return;
    }
    this.playing = true;
    this.hideScreens();
    document.body.classList.add('playing');
    this.setCrosshairVisible(true);
    this.callbacks.onStart(this.selectedMode, this.selectedMap, tutorial);
  }

  private buildHud(): void {
    const t = this.i18n.t.bind(this.i18n);
    this.hud.innerHTML = `
      <div class="hud-corner hud-time" id="hud-time-box">
        <span class="hud-phase" id="hud-phase"></span>
        <span class="value" id="hud-time">2:00</span>
        <span class="hud-phase" id="hud-seed"></span>
      </div>
      <div class="hud-corner hud-score">
        <span class="value" id="hud-score">0</span>
        <span class="label" id="hud-score-label">${t('hud.score')}</span>
      </div>
      <div class="hud-corner hud-combo" id="hud-combo">
        <span class="mult" id="hud-mult">×1.0</span>
        <span class="count" id="hud-combo-count">${t('hud.combo')}</span>
        <div class="combo-bar"><i id="hud-combo-bar"></i></div>
      </div>
      <div class="hud-corner hud-ammo">
        <div class="ammo-row" id="hud-ammo-pips"></div>
        <div class="ammo-state" id="hud-ammo-state"></div>
        <div class="reload-bar" id="hud-reload"><i id="hud-reload-bar"></i></div>
      </div>
      <div class="hud-event">
        <div class="event-chip" id="hud-event"><span class="dot"></span><span id="hud-event-text"></span></div>
      </div>
      <div class="boss-bar" id="hud-boss">
        <div class="label"><span id="hud-boss-name"></span><span id="hud-boss-phase"></span></div>
        <div class="track"><i id="hud-boss-bar"></i></div>
      </div>
      <div class="hud-challenges" id="hud-challenges"></div>
    `;
  }

  private applySettings(): void {
    const settings = this.save.settings;
    const color = CROSSHAIRS.find((entry) => entry.id === settings.crosshairColor) ?? CROSSHAIRS[0]!;
    this.crosshair.style.setProperty('--ch', color.color);
    this.crosshair.style.setProperty('--size', `${Math.round(54 * settings.crosshairSize)}px`);
    this.crosshair.className = `style-${settings.crosshairColor}`;
    document.body.classList.toggle('colorblind', settings.colorblind);
    document.body.classList.toggle('high-contrast', settings.highContrast);
    document.body.classList.toggle('reduce-motion', settings.reduceMotion);
    const hudTheme = HUD_THEMES.find((entry) => entry.id === settings.hudTheme);
    if (hudTheme) {
      this.hud.style.setProperty('--gold', hudTheme.color);
    }
  }

  refreshSave(save: SaveData): void {
    this.save = save;
    this.applySettings();
  }

  show(screen: ScreenId): void {
    document.body.classList.toggle('results-open', screen === 'results');
    if (screen === 'settings') {
      this.settingsReturn = this.currentScreen === 'pause' ? 'pause' : 'menu';
    }
    this.currentScreen = screen;
    this.playing = false;
    document.body.classList.remove('playing');
    this.setCrosshairVisible(false);
    this.hud.classList.remove('visible');
    this.screenHost.innerHTML = this.renderScreen(screen);
    this.screenHost.classList.remove('hidden');
    this.applySettings();
    this.bindScrollCue();
  }

  private bindScrollCue(): void {
    const cue = this.screenHost.querySelector<HTMLElement>('.scroll-cue');
    if (!cue) return;
    const panel = cue.closest<HTMLElement>('.panel');
    if (!panel) return;
    const update = (): void => {
      const atBottom = panel.scrollTop + panel.clientHeight >= panel.scrollHeight - 16;
      cue.classList.toggle('at-bottom', atBottom);
    };
    panel.addEventListener('scroll', update, { passive: true });
    update();
  }

  private hideScreens(): void {
    this.screenHost.innerHTML = '';
    this.screenHost.classList.add('hidden');
    this.hud.classList.add('visible');
  }

  private renderScreen(screen: ScreenId): string {
    if (screen === 'results' && this.resultsView) {
      return resultsScreen(this.context(), this.resultsView);
    }
    const builder = SCREEN_BUILDERS[screen as keyof typeof SCREEN_BUILDERS];
    if (!builder) return '';
    return (builder as (ctx: ScreenContext) => string)(this.context());
  }

  private context(): ScreenContext {
    return {
      i18n: this.i18n,
      save: this.save,
      level: this.save.progress.level,
      selectedMode: this.selectedMode,
      selectedMap: this.selectedMap,
      devUnlocked: import.meta.env.DEV,
    };
  }

  private renderCurrent(): void {
    if (this.playing) return;
    this.show(this.currentScreen);
  }

  hideScreensForPlay(): void {
    this.playing = true;
    this.hideScreens();
  }

  // ------------------------------------------------------------ HUD update

  updateHud(state: HudState): void {
    this.lastHud = state;
    this.playing = state.playing && !state.paused;
    if (!state.playing) {
      this.hud.classList.remove('visible');
      this.setCrosshairVisible(false);
      return;
    }
    this.hud.classList.add('visible');
    this.setCrosshairVisible(!state.paused);
    const t = this.i18n.t.bind(this.i18n);
    const timeBox = this.require('#hud-time-box');
    const timeEl = this.require('#hud-time');
    const phaseEl = this.require('#hud-phase');
    const seedEl = this.require('#hud-seed');
    const scoreEl = this.require('#hud-score');
    const scoreLabel = this.require('#hud-score-label');
    const comboBox = this.require('#hud-combo');
    const multEl = this.require('#hud-mult');
    const comboCount = this.require('#hud-combo-count');
    const comboBar = this.require('#hud-combo-bar');
    const ammoRow = this.require('#hud-ammo-pips');
    const ammoState = this.require('#hud-ammo-state');
    const reloadBar = this.require('#hud-reload');
    const reloadFill = this.require('#hud-reload-bar');
    const eventChip = this.require('#hud-event');
    const eventText = this.require('#hud-event-text');
    const bossBar = this.require('#hud-boss');
    const bossName = this.require('#hud-boss-name');
    const bossPhase = this.require('#hud-boss-phase');
    const bossFill = this.require('#hud-boss-bar');
    const challenges = this.require('#hud-challenges');

    const endless = state.modeId === 'endless';
    const time = endless ? state.timeLeft : state.timeLeft;
    timeEl.textContent = endless ? formatClock(time) : formatClock(time);
    timeBox.classList.toggle('low', !endless && state.timeLeft <= 15);
    phaseEl.textContent = t(state.phaseKey);
    seedEl.textContent = t('hud.seed', { seed: state.seed });
    scoreEl.textContent = state.score.toLocaleString();
    scoreLabel.textContent = t('hud.score');

    comboBox.classList.toggle('active', state.combo > 0);
    multEl.textContent = `×${state.multiplier.toFixed(1)}`;
    comboCount.textContent = `${t('hud.combo')} ${state.combo}`;
    comboBar.style.setProperty('--w', `${Math.round(state.comboProgress * 100)}%`);

    const magSize = Math.max(1, state.magSize);
    if (ammoRow.children.length !== magSize) {
      ammoRow.innerHTML = Array.from({ length: magSize }, () => '<span class="pip"></span>').join('');
    }
    const pips = ammoRow.querySelectorAll<HTMLElement>('.pip');
    pips.forEach((pip, index) => pip.classList.toggle('spent', index >= state.ammo));
    const stateText =
      state.weaponState === 'reloading'
        ? t('hud.reloading')
        : state.weaponState === 'empty'
          ? t('hud.empty')
          : state.reserve !== null
            ? t('hud.ammoCountReserve', { a: state.ammo, max: state.magSize, n: state.reserve })
            : t('hud.ammoCount', { a: state.ammo, max: state.magSize });
    ammoState.textContent = stateText;
    ammoState.classList.toggle('warn', state.weaponState !== 'ready');
    reloadBar.classList.toggle('active', state.weaponState === 'reloading');
    reloadFill.style.setProperty('--w', `${Math.round(state.reloadProgress * 100)}%`);

    eventChip.classList.toggle('visible', !!state.eventId);
    if (state.eventId) {
      const key = `event.${state.eventId}`;
      eventText.textContent = t(key);
    }
    bossBar.classList.toggle('visible', !!state.boss);
    if (state.boss) {
      bossName.textContent = t(`boss.${state.boss.kind}`);
      bossPhase.textContent = `Phase ${state.boss.phase}`;
      bossFill.style.setProperty('--w', `${Math.max(0, (state.boss.hp / Math.max(1, state.boss.maxHp)) * 100)}%`);
    }

    const signature = JSON.stringify(state.challengeProgress);
    if (signature !== this.challengeSignature) {
      this.challengeSignature = signature;
      challenges.innerHTML = [
        challengeLine(t('challenge.flawless20'), state.challengeProgress['flawless20'] ?? 0, 20),
        challengeLine(t('challenge.perfect5'), state.challengeProgress['perfect5'] ?? 0, 5),
        challengeLine(t('challenge.chain5'), state.challengeProgress['chain5'] ?? 0, 5),
        challengeLine(t('challenge.combo25'), state.challengeProgress['combo25'] ?? 0, 25),
      ].join('');
    }
    this.hud.dataset['paused'] = state.paused ? '1' : '0';
  }

  private setCrosshairVisible(visible: boolean): void {
    this.crosshair.classList.toggle('visible', visible && this.playing);
    if (visible && this.playing) {
      this.crosshair.style.left = `${this.pointer.x}px`;
      this.crosshair.style.top = `${this.pointer.y}px`;
    }
  }

  pulseCrosshair(): void {
    this.crosshair.classList.remove('pulse');
    void this.crosshair.offsetWidth;
    this.crosshair.classList.add('pulse');
    setTimeout(() => this.crosshair.classList.remove('pulse'), 190);
  }

  // ------------------------------------------------------------ overlays

  showBanner(title: string, subtitle: string, tone: 'event' | 'boss' | 'chain' | 'info' = 'info'): void {
    this.banners.innerHTML = '';
    const banner = document.createElement('div');
    banner.className = `banner ${tone}`;
    banner.innerHTML = `<h4>${escapeHtml(title)}</h4><p>${escapeHtml(subtitle)}</p>`;
    this.banners.appendChild(banner);
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => {
      banner.classList.add('out');
      setTimeout(() => banner.remove(), 320);
    }, 4200);
  }

  toast(text: string, tone: 'info' | 'warn' | 'good' = 'info'): void {
    if (this.toasts.lastElementChild?.textContent === text) return;
    const element = document.createElement('div');
    element.className = `toast ${tone}`;
    element.setAttribute('role', 'status');
    element.textContent = text;
    this.toasts.appendChild(element);
    setTimeout(() => {
      element.style.opacity = '0';
      setTimeout(() => element.remove(), 320);
    }, 3200);
    while (this.toasts.children.length > 3) this.toasts.firstElementChild?.remove();
  }

  tutorialStep(step: number, total: number): void {
    if (step < 0) {
      this.tutorial.classList.remove('visible');
      return;
    }
    const text = this.i18n.t(`tutorial.step${Math.min(5, step + 1)}`);
    this.tutorial.innerHTML = `<span class="step">${escapeHtml(this.i18n.t('tutorial.hint', { step: step + 1, total }))}</span><p>${escapeHtml(text)}</p>`;
    this.tutorial.classList.add('visible');
  }

  // ------------------------------------------------------------ results

  showResults(view: ResultsView): void {
    this.resultsView = view;
    this.playing = false;
    this.hud.classList.remove('visible');
    this.setCrosshairVisible(false);
    document.body.classList.remove('playing');
    this.show('results');
    this.animateResults();
  }

  private animateResults(): void {
    const scoreEl = this.screenHost.querySelector<HTMLElement>('[data-count-score]');
    if (!scoreEl) return;
    const target = Number(scoreEl.dataset['value'] ?? 0);
    scoreEl.textContent = target.toLocaleString();
    if (this.save.settings.reduceMotion) return;
    const start = performance.now();
    const duration = 900;
    const step = (now: number): void => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      scoreEl.textContent = Math.round(target * eased).toLocaleString();
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  private copyResult(): void {
    if (!this.resultsView) return;
    const v = this.resultsView;
    const text = [
      `Moorland Mayhem — ${this.i18n.t(`mode.${v.modeId}`)} / ${this.i18n.t(`map.${v.mapId}`)}`,
      `${this.i18n.t('results.score')}: ${v.score.toLocaleString()} (${v.rank})`,
      `${this.i18n.t('results.accuracy')}: ${Math.round(v.accuracy * 100)}%`,
      `${this.i18n.t('results.hits')}: ${v.hits} · ${this.i18n.t('results.misses')}: ${v.misses}`,
      `${this.i18n.t('results.bestCombo')}: ${v.bestCombo}`,
      `#Featherstorm`,
    ].join('\n');
    this.callbacks.onCopy(text);
    this.toast(this.i18n.t('results.copied'), 'good');
  }

  setSelected(modeId: ModeId, mapId: MapId): void {
    this.selectedMode = modeId;
    this.selectedMap = mapId;
  }

  getCurrentScreen(): ScreenId {
    return this.currentScreen;
  }

  getSelected(): { mode: ModeId; map: MapId } {
    return { mode: this.selectedMode, map: this.selectedMap };
  }

  isPlaying(): boolean {
    return this.playing;
  }

  lastHudState(): HudState | null {
    return this.lastHud;
  }
}

function formatClock(seconds: number): string {
  const clamped = Math.max(0, seconds);
  const minutes = Math.floor(clamped / 60);
  const rest = Math.floor(clamped % 60);
  return `${minutes}:${rest.toString().padStart(2, '0')}`;
}

function challengeLine(label: string, value: number, target: number): string {
  const done = value >= target;
  return `<div class="challenge-line ${done ? 'done' : ''}"><span class="tick">${done ? '✓' : '·'}</span><span>${escapeHtml(label)} ${Math.min(value, target)}/${target}</span></div>`;
}

function escapeHtml(value: string): string {
  return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
