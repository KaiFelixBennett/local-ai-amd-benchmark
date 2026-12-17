import { CROSSHAIR_COLORS, SUPPORTED_LANGUAGES } from '../config/balance';
import { EVENTS } from '../config/events';
import { MAPS, MAP_ORDER } from '../config/maps';
import { MODES, MODE_ORDER } from '../config/modes';
import {
  ACHIEVEMENTS,
  BADGES,
  CHALLENGES,
  CROSSHAIRS,
  EXTRA_UNLOCKS,
  HUD_THEMES,
  WEAPON_SKINS,
  getAchievement,
  getBadge,
  getChallenge,
  type CosmeticDef,
} from '../config/progression';
import { BOSSES, TARGETS } from '../config/targets';
import type {
  AchievementContext,
  Language,
  MapId,
  ModeId,
  RoundSummary,
  SaveData,
  ScoreBreakdown,
  Settings,
} from '../config/types';
import { achievementCompletion } from '../core/achievements';
import { xpProgress } from '../core/progression';
import { localDateKey } from '../core/rng';
import type { AudioManager } from '../core/audio';
import type { BannerEvent, HudSnapshot, TutorialEvent } from '../core/events';
import { renderMapPreview } from '../game/mapArt';

type KeybindKey = 'keyReload' | 'keyPause' | 'keyFullscreen';

export type ScreenName =
  | 'start'
  | 'menu'
  | 'modes'
  | 'maps'
  | 'tutorial'
  | 'settings'
  | 'results'
  | 'highscores'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'credits';

export interface GameUIHost {
  readonly save: SaveData;
  readonly audio: AudioManager;
  t(key: string, vars?: Record<string, string | number>): string;
  getLanguage(): Language;
  startRound(modeId: ModeId, mapId: MapId): void;
  startTutorial(): void;
  showAttract(mapId?: MapId): void;
  togglePause(): void;
  resume(): void;
  endRound(): void;
  restartRound(): void;
  goMenu(): void;
  applyLiveSettings(): void;
  persistSave(): void;
  toggleFullscreen(): void;
  resetSettings(): void;
}

const RANK_NAMES: Record<string, { de: string; en: string }> = {
  D: { de: 'Moor-Anfänger', en: 'Moor beginner' },
  C: { de: 'Federjäger', en: 'Feather hunter' },
  B: { de: 'Scharfschütze', en: 'Sharpshooter' },
  A: { de: 'Moor-Meister', en: 'Moor master' },
  S: { de: 'Legende', en: 'Legend' },
  SS: { de: 'Überflieger', en: 'High flyer' },
  SSS: { de: 'Featherstorm-Gottheit', en: 'Featherstorm deity' },
};

function esc(value: string): string {
  return value.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;',
    };
    return map[ch] ?? ch;
  });
}

function keyLabel(key: string): string {
  if (!key) return '–';
  if (key === 'escape') return 'Esc';
  if (key === ' ') return 'Space';
  return key.length === 1 ? key.toUpperCase() : key.charAt(0).toUpperCase() + key.slice(1);
}

function fmtNumber(value: number, lang: Language): string {
  return Math.round(value).toLocaleString(lang === 'de' ? 'de-DE' : 'en-US');
}

function fmtSeconds(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

function fmtTimeLong(seconds: number, host: GameUIHost): string {
  const total = Math.max(0, Math.round(seconds));
  return host.t('stats.timeFormat', { minutes: Math.floor(total / 60), seconds: total % 60 });
}

function fmtDate(iso: string, lang: Language): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '–';
  return date.toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function cosmeticList(kind: 'crosshair' | 'hud' | 'weapon'): CosmeticDef[] {
  if (kind === 'crosshair') return CROSSHAIRS;
  if (kind === 'hud') return HUD_THEMES;
  return WEAPON_SKINS;
}

function ownedListKey(kind: 'crosshair' | 'hud' | 'weapon'): keyof SaveData['profile'] {
  if (kind === 'crosshair') return 'ownedCrosshairs';
  if (kind === 'hud') return 'ownedHudThemes';
  return 'ownedWeaponSkins';
}

function selectedCosmeticKey(kind: 'crosshair' | 'hud' | 'weapon'): keyof SaveData['profile'] {
  if (kind === 'crosshair') return 'selectedCrosshair';
  if (kind === 'hud') return 'selectedHud';
  return 'selectedWeapon';
}

export class GameUI {
  private host: GameUIHost;
  private layer: HTMLElement;
  private shell: HTMLElement;
  private screenRoot: HTMLElement;
  private pauseRoot: HTMLElement;
  private bannerStack: HTMLElement;
  private toastStack: HTMLElement;
  private hudRoot: HTMLElement;
  private hudRefs: Map<string, HTMLElement> = new Map();
  private currentScreen: ScreenName = 'start';
  private settingsReturn: ScreenName | 'pause' = 'menu';
  private lastSummary: RoundSummary | null = null;
  private highscoreFilter: ModeId | 'all' = 'all';
  private capturingKey: KeybindKey | null = null;
  private bannerTimers = new Map<number, number>();
  private toastTimers: number[] = [];
  private bannerSeq = 0;
  private tutorialSnapshot: TutorialEvent | null = null;
  private lastHud: HudSnapshot | null = null;
  private inTutorial = false;

  constructor(host: GameUIHost) {
    this.host = host;
    // Render helpers extract `const t = host.t`; bind so method calls keep the app receiver.
    this.host.t = host.t.bind(host);
    const layer = document.getElementById('ui-layer');
    const shell = document.getElementById('game-shell');
    if (!layer || !shell) throw new Error('UI layer missing');
    this.layer = layer;
    this.shell = shell;
    this.layer.innerHTML = `
      <div class="hud hidden" data-hud></div>
      <div class="banner-stack"></div>
      <div class="toast-stack"></div>
      <div class="screen-root"></div>
      <div class="pause-root hidden"></div>
    `;
    this.screenRoot = this.layer.querySelector('.screen-root') as HTMLElement;
    this.pauseRoot = this.layer.querySelector('.pause-root') as HTMLElement;
    this.bannerStack = this.layer.querySelector('.banner-stack') as HTMLElement;
    this.toastStack = this.layer.querySelector('.toast-stack') as HTMLElement;
    this.hudRoot = this.layer.querySelector('[data-hud]') as HTMLElement;
    this.buildHud();
    this.screenRoot.addEventListener('click', this.onClick);
    this.screenRoot.addEventListener('input', this.onInput);
    this.screenRoot.addEventListener('change', this.onChange);
    this.pauseRoot.addEventListener('click', this.onClick);
    this.hudRoot.addEventListener('click', this.onClick);
    window.addEventListener('keydown', this.onCaptureKey, true);
    this.applyAccessibility();
    this.showScreen('start');
  }

  // ---------------------------------------------------------------------------
  // HUD construction & updates
  // ---------------------------------------------------------------------------
  private buildHud(): void {
    this.hudRefs.clear();
    this.hudRoot.innerHTML = `
      <div class="hud-top">
        <div class="hud-panel hud-score-panel">
          <div class="hud-label">${esc(this.host.t('hud.score'))}</div>
          <div class="hud-score-row">
            <div class="hud-score-value" data-ref="score">0</div>
          </div>
          <div class="hud-best" data-ref="best"></div>
        </div>
        <div class="hud-panel hud-center-panel">
          <div class="hud-timer-row">
            <div class="hud-phase" data-ref="phase"></div>
            <div class="hud-time" data-ref="time">0:00</div>
          </div>
          <div class="hud-event-pill" data-ref="event">
            <span class="e-icon" data-ref="eventIcon"></span>
            <span data-ref="eventName"></span>
            <span class="e-remaining" data-ref="eventRemaining"></span>
            <span class="e-bar" data-ref="eventBarWrap"><span data-ref="eventBar"></span></span>
          </div>
        </div>
        <div class="hud-panel hud-right-panel">
          <button class="hud-pause-btn" data-act="pause" title="${esc(this.host.t('ui.pause'))}">⏸</button>
          <div class="hud-right-info">
            <div class="hud-map-name" data-ref="mapName"></div>
            <div class="hud-seed-line" data-ref="seed"></div>
          </div>
          <div class="hud-boost hidden" data-ref="boost"></div>
        </div>
      </div>
      <div class="hud-combo" data-ref="combo">
        <div class="combo-line">
          <div>
            <div class="combo-label">${esc(this.host.t('hud.combo'))}</div>
            <div class="combo-count" data-ref="comboCount">0</div>
          </div>
          <div class="combo-mult" data-ref="comboMult">×1.0</div>
        </div>
        <div class="combo-bar"><span data-ref="comboFill" style="width:0%"></span></div>
      </div>
      <div class="hud-boss hidden" data-ref="boss">
        <div class="boss-top">
          <div class="boss-name"><span data-ref="bossIcon">👑</span><span data-ref="bossName"></span></div>
          <div class="boss-phase" data-ref="bossPhase"></div>
        </div>
        <div class="boss-bar"><span data-ref="bossFill" style="width:100%"></span></div>
        <div class="boss-hp" data-ref="bossHp"></div>
      </div>
      <div class="hud-panel hud-ammo" data-ref="ammo">
        <div class="ammo-top">
          <div class="ammo-label" data-ref="ammoLabel"></div>
          <div class="ammo-state" data-ref="ammoState"></div>
        </div>
        <div class="hud-pips" data-ref="pips"></div>
        <div class="reload-track"><span data-ref="reloadFill" style="width:100%"></span></div>
        <div class="hud-chips" data-ref="chips"></div>
      </div>
      <div class="hud-panel hud-challenge" data-ref="challenge">
        <div class="ch-top">
          <div class="ch-icon" data-ref="challengeIcon"></div>
          <div class="ch-body">
            <div class="ch-kicker">${esc(this.host.t('ui.hudChallenge'))}</div>
            <div class="ch-name" data-ref="challengeName"></div>
            <div class="ch-progress" data-ref="challengeProgress"></div>
          </div>
        </div>
        <div class="ch-bar"><span data-ref="challengeFill" style="width:0%"></span></div>
      </div>
      <div class="tutorial-panel hidden" data-ref="tutorial">
        <div class="tut-kicker" data-ref="tutorialStep"></div>
        <div class="tut-title" data-ref="tutorialTitle"></div>
        <div class="tut-desc" data-ref="tutorialDesc"></div>
        <div class="tut-instruction"><span>🎯</span><span data-ref="tutorialInstruction"></span></div>
        <div class="tut-progress" data-ref="tutorialDots"></div>
      </div>
      <div class="hud-slow hidden" data-ref="slow">⏳ ZEITLUPE</div>
    `;
    for (const el of this.hudRoot.querySelectorAll<HTMLElement>('[data-ref]')) {
      this.hudRefs.set(el.dataset.ref ?? '', el);
    }
  }

  private ref(name: string): HTMLElement {
    const el = this.hudRefs.get(name);
    if (!el) throw new Error(`Missing HUD ref ${name}`);
    return el;
  }

  private buildPips(snapshot: HudSnapshot): void {
    const pips = this.ref('pips');
    const reserve = snapshot.reserveAmmo;
    const total = snapshot.magSize + (reserve === null ? 0 : Math.max(0, reserve));
    const existing = pips.querySelectorAll('.pip').length;
    if (existing !== Math.max(total, snapshot.magSize)) {
      pips.innerHTML = '';
      for (let i = 0; i < snapshot.magSize; i++) {
        const pip = document.createElement('div');
        pip.className = 'pip';
        pips.appendChild(pip);
      }
      if (reserve !== null && reserve > 0) {
        const sep = document.createElement('div');
        sep.style.width = '4px';
        pips.appendChild(sep);
        const count = Math.min(reserve, 18);
        for (let i = 0; i < count; i++) {
          const pip = document.createElement('div');
          pip.className = 'pip reserve';
          pips.appendChild(pip);
        }
      }
    }
    const children = Array.from(pips.querySelectorAll<HTMLElement>('.pip'));
    let magIndex = 0;
    let reserveIndex = 0;
    for (const pip of children) {
      const isReserve = pip.classList.contains('reserve');
      if (isReserve) {
        pip.classList.toggle('filled', reserveIndex < (reserve ?? 0));
        pip.classList.toggle(
          'reloading',
          snapshot.weaponState === 'reloading' && reserveIndex < (reserve ?? 0)
        );
        reserveIndex += 1;
      } else {
        const filled = magIndex < snapshot.ammo;
        pip.classList.toggle('filled', filled);
        pip.classList.toggle('reloading', snapshot.weaponState === 'reloading' && !filled);
        magIndex += 1;
      }
    }
  }

  updateHud(snapshot: HudSnapshot): void {
    this.lastHud = snapshot;
    const lang = this.host.getLanguage();
    const scoreEl = this.ref('score');
    const scoreText = fmtNumber(snapshot.score, lang);
    if (scoreEl.textContent !== scoreText) {
      scoreEl.textContent = scoreText;
      scoreEl.classList.add('bump');
      window.setTimeout(() => scoreEl.classList.remove('bump'), 110);
    }
    this.ref('best').textContent =
      `${this.host.t('ui.bestShort', { score: fmtNumber(snapshot.bestScore, lang) })}`;
    const timeEl = this.ref('time');
    if (snapshot.isTutorial) {
      timeEl.textContent = `${snapshot.tutorialStep}/${snapshot.tutorialTotal}`;
      timeEl.classList.remove('urgent');
    } else if (snapshot.duration > 0) {
      timeEl.textContent = fmtSeconds(snapshot.timeRemaining);
      timeEl.classList.toggle('urgent', snapshot.timeRemaining <= 10 && !snapshot.paused);
    } else {
      timeEl.textContent = fmtSeconds(snapshot.elapsed);
      timeEl.classList.remove('urgent');
    }
    this.ref('phase').textContent = this.host.t(snapshot.phaseKey);
    const eventPill = this.ref('event');
    if (snapshot.eventId) {
      eventPill.classList.add('active');
      eventPill.style.borderColor = snapshot.eventColor ?? '';
      this.ref('eventIcon').textContent = snapshot.eventIcon ?? '✨';
      this.ref('eventName').textContent = snapshot.eventNameKey
        ? this.host.t(snapshot.eventNameKey)
        : '';
      this.ref('eventRemaining').textContent = `${Math.ceil(snapshot.eventRemaining)}s`;
      const dur = EVENTS[snapshot.eventId].duration;
      this.ref('eventBar').style.width =
        `${Math.max(0, Math.min(100, (snapshot.eventRemaining / dur) * 100))}%`;
    } else {
      eventPill.classList.remove('active');
      eventPill.style.borderColor = '';
      this.ref('eventIcon').textContent = '🍃';
      this.ref('eventName').textContent = snapshot.isDaily
        ? this.host.t('ui.dailyDate', { date: snapshot.dailyKey })
        : this.host.t('ui.ready');
      this.ref('eventRemaining').textContent = '';
      this.ref('eventBar').style.width = '0%';
    }
    this.ref('mapName').textContent = this.host.t(MAPS[snapshot.mapId].nameKey);
    this.ref('seed').textContent = `#${snapshot.seedHex}`;
    const boost = this.ref('boost');
    if (snapshot.boostMult > 1.001 && snapshot.boostRemaining > 0) {
      boost.classList.remove('hidden');
      boost.textContent = `⚡ ×${snapshot.boostMult.toFixed(1)} · ${Math.ceil(snapshot.boostRemaining)}s`;
    } else {
      boost.classList.add('hidden');
    }

    // Combo
    const comboEl = this.ref('combo');
    comboEl.classList.toggle('hot', snapshot.comboCount >= 3);
    this.ref('comboCount').textContent = `${snapshot.comboCount}`;
    this.ref('comboMult').textContent = `×${snapshot.comboMult.toFixed(1)}`;
    this.ref('comboFill').style.width =
      `${Math.max(0, Math.min(100, snapshot.comboProgress * 100))}%`;

    // Boss
    const bossEl = this.ref('boss');
    if (snapshot.boss) {
      bossEl.classList.remove('hidden');
      const bossCfg = BOSSES.find((b) => b.nameKey === snapshot.boss?.nameKey);
      const bossIcons: Record<string, string> = {
        armored_moorhen: '🛡️',
        acrobat: '🌀',
        night: '🌙',
      };
      this.ref('bossIcon').textContent = bossIcons[bossCfg?.id ?? ''] ?? '👹';
      this.ref('bossName').textContent = this.host.t(snapshot.boss.nameKey);
      this.ref('bossPhase').textContent =
        `${this.host.t('boss.phase')} ${snapshot.boss.phase}/${snapshot.boss.phases}`;
      const frac = snapshot.boss.maxHp > 0 ? snapshot.boss.hp / snapshot.boss.maxHp : 0;
      this.ref('bossFill').style.width = `${Math.max(0, Math.min(100, frac * 100))}%`;
      this.ref('bossHp').textContent =
        `${Math.max(0, snapshot.boss.hp)} / ${snapshot.boss.maxHp} HP`;
    } else {
      bossEl.classList.add('hidden');
    }

    // Ammo
    this.ref('ammoLabel').textContent = this.host.t('hud.ammo') || 'AMMO';
    const ammoState = this.ref('ammoState');
    ammoState.classList.toggle('reloading', snapshot.weaponState === 'reloading');
    ammoState.textContent =
      snapshot.weaponState === 'reloading'
        ? `${this.host.t('ui.reloading')}…`
        : snapshot.weaponState === 'empty'
          ? this.host.t('ui.emptyMag')
          : this.host.t('ui.ready');
    this.buildPips(snapshot);
    this.ref('reloadFill').style.width =
      `${Math.max(0, Math.min(100, snapshot.reloadProgress * 100))}%`;
    const chips = this.ref('chips');
    const chipParts: string[] = [];
    if (snapshot.reserveAmmo !== null) {
      chipParts.push(
        `<span class="hud-chip">${esc(this.host.t('ui.reserve'))}: ${snapshot.reserveAmmo}</span>`
      );
    }
    if (snapshot.chainActive) {
      chipParts.push(`<span class="hud-chip gold">🔗 ${esc(this.host.t('ui.chainActive'))}</span>`);
    }
    if (snapshot.perfectStreak > 0) {
      chipParts.push(
        `<span class="hud-chip accent">🎯 ${esc(this.host.t('ui.perfectStreak'))} ${snapshot.perfectStreak}</span>`
      );
    }
    if (snapshot.hitsWithoutMiss > 0) {
      chipParts.push(
        `<span class="hud-chip">🔥 ${snapshot.hitsWithoutMiss}× ${esc(this.host.t('hud.noMissStreak'))}</span>`
      );
    }
    chips.innerHTML = chipParts.join('');

    // Challenge
    const challengePanel = this.ref('challenge');
    if (snapshot.challenge) {
      challengePanel.classList.remove('hidden');
      const def = getChallenge(snapshot.challenge.id);
      this.ref('challengeIcon').textContent = def?.icon ?? '🏆';
      this.ref('challengeName').textContent = this.host.t(snapshot.challenge.nameKey);
      this.ref('challengeProgress').textContent =
        `${Math.min(snapshot.challenge.progress, snapshot.challenge.target)} / ${snapshot.challenge.target}`;
      this.ref('challengeFill').style.width =
        `${Math.max(0, Math.min(100, (snapshot.challenge.progress / Math.max(1, snapshot.challenge.target)) * 100))}%`;
    } else {
      challengePanel.classList.add('hidden');
    }

    // Tutorial panel
    const tutorialPanel = this.ref('tutorial');
    if (snapshot.isTutorial) {
      tutorialPanel.classList.remove('hidden');
      if (this.tutorialSnapshot) {
        const t = this.tutorialSnapshot;
        this.ref('tutorialStep').textContent = this.host.t('tutorial.stepProgress', {
          current: t.step,
          total: t.total,
        });
        this.ref('tutorialTitle').textContent = this.host.t(t.titleKey);
        this.ref('tutorialDesc').textContent = this.host.t(t.descKey);
        this.ref('tutorialInstruction').textContent = this.host.t(t.instructionKey);
        const dots = this.ref('tutorialDots');
        if (dots.children.length !== t.total) {
          dots.innerHTML = '';
          for (let i = 0; i < t.total; i++) {
            const d = document.createElement('div');
            d.className = 'tut-dot';
            dots.appendChild(d);
          }
        }
        Array.from(dots.children).forEach((d, i) => {
          d.classList.toggle('done', i + 1 < t.step);
          d.classList.toggle('current', i + 1 === t.step);
        });
      }
    } else {
      tutorialPanel.classList.add('hidden');
    }

    this.ref('slow').classList.toggle('hidden', !snapshot.slowmo);
  }

  showHud(isTutorial: boolean): void {
    this.inTutorial = isTutorial;
    this.hudRoot.classList.remove('hidden');
    this.shell.classList.add('playing');
    this.hudRoot.classList.remove('hud-moor', 'hud-lighthouse', 'hud-moon', 'hud-frost');
    this.hudRoot.classList.add(`hud-${this.host.save.profile.selectedHud}`);
    this.ref('tutorial').classList.toggle('hidden', !isTutorial);
  }

  hideHud(): void {
    this.hudRoot.classList.add('hidden');
    this.shell.classList.remove('playing');
  }

  setTutorialEvent(evt: TutorialEvent): void {
    this.tutorialSnapshot = evt;
    if (evt.complete) {
      this.hudRefs.get('tutorial')?.classList.add('hidden');
      const timeEl = this.hudRefs.get('time');
      if (timeEl) timeEl.textContent = `${evt.step}/${evt.total}`;
    }
  }

  // ---------------------------------------------------------------------------
  // Accessibility & themes
  // ---------------------------------------------------------------------------
  applyAccessibility(): void {
    const s = this.host.save.settings;
    this.shell.classList.toggle('hc', s.highContrast);
    this.shell.classList.toggle('cb', s.colorblindMode);
    this.shell.classList.toggle('rm', s.reducedMotion);
    this.hudRoot.classList.remove('hud-moor', 'hud-lighthouse', 'hud-moon', 'hud-frost');
    this.hudRoot.classList.add(`hud-${this.host.save.profile.selectedHud}`);
    document.documentElement.lang = this.host.getLanguage();
  }

  // ---------------------------------------------------------------------------
  // Banner & toast
  // ---------------------------------------------------------------------------
  showBanner(banner: BannerEvent): void {
    const el = document.createElement('div');
    el.className = 'banner';
    const tone = banner.tone && /^#[0-9a-fA-F]{3,8}$/.test(banner.tone) ? banner.tone : '#ffd166';
    el.style.setProperty('--tone', tone);
    const desc = banner.descKey
      ? `<div class="b-desc">${esc(this.host.t(banner.descKey))}</div>`
      : '';
    el.innerHTML = `
      <div class="b-icon">${esc(banner.icon ?? '✨')}</div>
      <div class="b-text">
        <div class="b-title">${esc(this.host.t(banner.textKey))}</div>
        ${desc}
      </div>
    `;
    this.bannerStack.appendChild(el);
    while (this.bannerStack.children.length > 2) {
      this.bannerStack.firstElementChild?.remove();
    }
    const id = ++this.bannerSeq;
    const timeout = window.setTimeout(() => {
      el.classList.add('out');
      const removeTimer = window.setTimeout(() => {
        el.remove();
        this.bannerTimers.delete(id);
      }, 260);
      this.bannerTimers.set(id + 100000, removeTimer);
    }, banner.durationMs ?? 2200);
    this.bannerTimers.set(id, timeout);
  }

  showToast(title: string, desc?: string, icon = '🪶'): void {
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `<div class="t-icon">${esc(icon)}</div><div><div class="t-title">${esc(title)}</div>${
      desc ? `<div>${esc(desc)}</div>` : ''
    }</div>`;
    this.toastStack.appendChild(el);
    while (this.toastStack.children.length > 3) {
      this.toastStack.firstElementChild?.remove();
    }
    const timer = window.setTimeout(() => {
      el.classList.add('out');
      window.setTimeout(() => el.remove(), 260);
    }, 3400);
    this.toastTimers.push(timer);
  }

  clearTransient(): void {
    for (const timer of this.bannerTimers.values()) window.clearTimeout(timer);
    this.bannerTimers.clear();
    for (const timer of this.toastTimers) window.clearTimeout(timer);
    this.toastTimers = [];
    this.bannerStack.innerHTML = '';
    this.toastStack.innerHTML = '';
    this.tutorialSnapshot = null;
  }

  // ---------------------------------------------------------------------------
  // Screen lifecycle
  // ---------------------------------------------------------------------------
  enterGameplay(isTutorial: boolean): void {
    this.pauseRoot.classList.add('hidden');
    this.pauseRoot.innerHTML = '';
    this.screenRoot.innerHTML = '';
    this.clearTransient();
    this.showHud(isTutorial);
  }

  leaveGameplay(): void {
    this.hideHud();
    this.pauseRoot.classList.add('hidden');
    this.pauseRoot.innerHTML = '';
  }

  showScreen(name: ScreenName): void {
    if (name !== 'settings') this.capturingKey = null;
    this.leaveGameplay();
    this.currentScreen = name;
    this.renderCurrentScreen();
  }

  renderCurrentScreen(): void {
    const renderers: Record<ScreenName, () => string> = {
      start: () => this.renderStart(),
      menu: () => this.renderMenu(),
      modes: () => this.renderModes(),
      maps: () => this.renderMaps(),
      tutorial: () => this.renderTutorial(),
      settings: () => this.renderSettings(),
      results: () => this.renderResults(),
      highscores: () => this.renderHighscores(),
      stats: () => this.renderStats(),
      progress: () => this.renderProgress(),
      achievements: () => this.renderAchievements(),
      credits: () => this.renderCredits(),
    };
    this.screenRoot.innerHTML = renderers[this.currentScreen]();
    this.applyAccessibility();
    this.scrollScreenToTop();
  }

  private scrollScreenToTop(): void {
    const screen = this.screenRoot.querySelector('.screen.scrollable');
    if (screen) screen.scrollTop = 0;
  }

  showPause(): void {
    this.pauseRoot.classList.remove('hidden');
    this.pauseRoot.innerHTML = this.renderPause();
  }

  hidePause(): void {
    this.pauseRoot.classList.add('hidden');
    this.pauseRoot.innerHTML = '';
  }

  showResults(summary: RoundSummary): void {
    this.lastSummary = summary;
    this.hidePause();
    this.hideHud();
    this.currentScreen = 'results';
    this.renderCurrentScreen();
  }

  refreshLanguage(): void {
    if (this.screenRoot.innerHTML.trim().length > 0) this.renderCurrentScreen();
    if (!this.pauseRoot.classList.contains('hidden')) this.showPause();
    this.buildHud();
    if (this.lastHud) this.updateHud(this.lastHud);
  }

  // ---------------------------------------------------------------------------
  // Click handling
  // ---------------------------------------------------------------------------
  private onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    const el = target?.closest<HTMLElement>('[data-act]');
    if (!el) return;
    const act = el.dataset.act ?? '';
    const id = el.dataset.id ?? '';
    const mode = el.dataset.mode as ModeId | undefined;
    const map = el.dataset.map as MapId | undefined;
    const kind = el.dataset.kind as 'crosshair' | 'hud' | 'weapon' | undefined;
    const key = el.dataset.key as keyof Settings | undefined;

    switch (act) {
      case 'enter':
        this.host.audio.playUI('confirm');
        this.showScreen('menu');
        break;
      case 'menu':
        this.host.audio.playUI('confirm');
        this.showScreen('menu');
        break;
      case 'modes':
        this.host.audio.playUI('confirm');
        this.showScreen('modes');
        break;
      case 'maps':
        this.host.audio.playUI('confirm');
        this.showScreen('maps');
        break;
      case 'tutorial':
        this.host.audio.playUI('confirm');
        this.showScreen('tutorial');
        break;
      case 'settings':
        this.host.audio.playUI('confirm');
        this.settingsReturn = 'menu';
        this.showScreen('settings');
        break;
      case 'highscores':
        this.host.audio.playUI('confirm');
        this.showScreen('highscores');
        break;
      case 'stats':
        this.host.audio.playUI('confirm');
        this.showScreen('stats');
        break;
      case 'progress':
        this.host.audio.playUI('confirm');
        this.showScreen('progress');
        break;
      case 'achievements':
        this.host.audio.playUI('confirm');
        this.showScreen('achievements');
        break;
      case 'credits':
        this.host.audio.playUI('confirm');
        this.showScreen('credits');
        break;
      case 'back':
        this.host.audio.playUI('back');
        this.goBack();
        break;
      case 'selectMode':
        if (mode) this.selectMode(mode);
        break;
      case 'selectMap':
        if (map) this.selectMap(map);
        break;
      case 'startSelected':
        this.host.audio.playUI('confirm');
        this.host.startRound(
          this.host.save.profile.selectedMode,
          this.host.save.profile.selectedMap
        );
        break;
      case 'startDaily':
        this.host.audio.playUI('confirm');
        this.host.save.profile.selectedMode = 'daily';
        this.host.persistSave();
        this.host.startRound('daily', this.host.save.profile.selectedMap);
        break;
      case 'startTutorial':
        this.host.audio.playUI('confirm');
        this.host.startTutorial();
        break;
      case 'pause':
        this.host.togglePause();
        break;
      case 'resume':
        this.host.audio.playUI('back');
        this.host.resume();
        this.hidePause();
        break;
      case 'restart':
        this.host.restartRound();
        this.hidePause();
        break;
      case 'endRound':
        this.host.endRound();
        this.hidePause();
        break;
      case 'quit':
        this.host.goMenu();
        this.hidePause();
        break;
      case 'settingsFromPause':
        this.settingsReturn = 'pause';
        this.showScreen('settings');
        break;
      case 'resultsAgain':
        this.host.restartRound();
        break;
      case 'resultsMenu':
        this.host.goMenu();
        break;
      case 'resultsHighscores':
        this.showScreen('highscores');
        break;
      case 'filterScores':
        this.highscoreFilter = (id || 'all') as ModeId | 'all';
        this.renderCurrentScreen();
        break;
      case 'buyUnlock':
        this.buyUnlock(id);
        break;
      case 'buyCosmetic':
        if (kind) this.buyCosmetic(kind, id);
        break;
      case 'equipCosmetic':
        if (kind) this.equipCosmetic(kind, id);
        break;
      case 'setQuality':
        this.host.save.settings.quality = id as Settings['quality'];
        this.host.audio.playUI('confirm');
        this.host.applyLiveSettings();
        this.host.persistSave();
        this.renderCurrentScreen();
        break;
      case 'toggleSetting':
        if (key) {
          const value = !this.host.save.settings[key];
          (this.host.save.settings as unknown as Record<string, boolean>)[key] = value;
          this.host.audio.playUI('confirm');
          this.host.applyLiveSettings();
          this.host.persistSave();
          this.applyAccessibility();
          this.renderCurrentScreen();
        }
        break;
      case 'setCrosshairColor':
        this.host.save.settings.crosshairColor = id;
        this.host.audio.playUI('confirm');
        this.host.applyLiveSettings();
        this.host.persistSave();
        this.renderCurrentScreen();
        break;
      case 'keybind':
        if (key === 'keyReload' || key === 'keyPause' || key === 'keyFullscreen') {
          this.capturingKey = key;
          this.renderCurrentScreen();
        }
        break;
      case 'fullscreen':
        this.host.audio.playUI('confirm');
        this.host.toggleFullscreen();
        break;
      case 'resetSettings':
        this.host.audio.playUI('confirm');
        this.host.resetSettings();
        this.applyAccessibility();
        this.renderCurrentScreen();
        this.showToast(this.host.t('settings.saved'), undefined, '⚙️');
        break;
    }
  };

  private onInput = (event: Event): void => {
    const target = event.target as HTMLInputElement | null;
    if (!target || !target.dataset.setting) return;
    const key = target.dataset.setting;
    const numericKeys = [
      'masterVolume',
      'musicVolume',
      'sfxVolume',
      'ambientVolume',
      'screenshake',
      'particleDensity',
      'crosshairSize',
    ];
    if (numericKeys.includes(key)) {
      const value = Number(target.value);
      (this.host.save.settings as unknown as Record<string, number>)[key] = value;
      const valueEl = target.closest('.settings-row')?.querySelector<HTMLElement>('.value');
      if (valueEl)
        valueEl.textContent =
          key === 'crosshairSize' ? `${value.toFixed(1)}×` : `${Math.round(value * 100)}%`;
      this.host.applyLiveSettings();
      this.host.persistSave();
    }
  };

  private onChange = (event: Event): void => {
    const target = event.target as HTMLInputElement | HTMLSelectElement | null;
    if (!target || !target.dataset.setting) return;
    const key = target.dataset.setting;
    if (key === 'language') {
      this.host.save.settings.language = target.value as Settings['language'];
      this.host.applyLiveSettings();
      this.host.persistSave();
      this.applyAccessibility();
      this.renderCurrentScreen();
    }
  };

  private onCaptureKey = (event: KeyboardEvent): void => {
    if (!this.capturingKey) return;
    event.preventDefault();
    event.stopPropagation();
    const key = event.key === ' ' ? ' ' : event.key.toLowerCase();
    if (key === 'escape' && this.capturingKey !== 'keyPause') {
      this.capturingKey = null;
      this.renderCurrentScreen();
      return;
    }
    const s = this.host.save.settings;
    const otherKeys = (['keyReload', 'keyPause', 'keyFullscreen'] as const).filter(
      (k) => k !== this.capturingKey
    );
    if (otherKeys.some((k) => s[k] === key)) {
      this.showToast(this.host.t('settings.keyConflict'), undefined, '⚠️');
      this.capturingKey = null;
      this.renderCurrentScreen();
      return;
    }
    s[this.capturingKey] = key;
    this.capturingKey = null;
    this.host.persistSave();
    this.host.audio.playUI('confirm');
    this.renderCurrentScreen();
  };

  private goBack(): void {
    if (this.currentScreen === 'settings') {
      this.capturingKey = null;
      if (this.settingsReturn === 'pause') {
        this.screenRoot.innerHTML = '';
        this.currentScreen = 'menu';
        this.showHud(this.inTutorial);
        this.showPause();
      } else {
        this.showScreen(this.settingsReturn);
      }
      return;
    }
    this.capturingKey = null;
    if (this.currentScreen === 'modes' || this.currentScreen === 'tutorial') {
      this.showScreen('menu');
      return;
    }
    if (this.currentScreen === 'maps') {
      this.showScreen('modes');
      return;
    }
    this.showScreen('menu');
  }

  // ---------------------------------------------------------------------------
  // Purchases / selection
  // ---------------------------------------------------------------------------
  private selectMode(mode: ModeId): void {
    const cfg = MODES[mode];
    const unlocked =
      mode === 'classic' ||
      mode === 'blitz' ||
      mode === 'precision' ||
      mode === 'endless' ||
      mode === 'daily' ||
      mode === 'zen' ||
      this.host.save.profile.unlockedModes.includes(mode);
    if (!unlocked) {
      const unlock = EXTRA_UNLOCKS.find((u) => u.id === mode);
      if (unlock) {
        this.showToast(
          this.host.t(cfg.nameKey),
          this.host.t('ui.unlockHint', { level: unlock.level, cost: unlock.cost }),
          '🔒'
        );
      }
      this.host.audio.playUI('back');
      return;
    }
    this.host.save.profile.selectedMode = mode;
    this.host.audio.playUI('confirm');
    this.host.persistSave();
    this.renderCurrentScreen();
  }

  private selectMap(map: MapId): void {
    const cfg = MAPS[map];
    const unlocked = cfg.unlockedByDefault || this.host.save.profile.unlockedMaps.includes(map);
    if (!unlocked) {
      const unlock = EXTRA_UNLOCKS.find((u) => u.id === map);
      if (unlock) {
        this.showToast(
          this.host.t(cfg.nameKey),
          this.host.t('ui.unlockHint', { level: unlock.level, cost: unlock.cost }),
          '🔒'
        );
      }
      this.host.audio.playUI('back');
      return;
    }
    this.host.save.profile.selectedMap = map;
    this.host.audio.playUI('confirm');
    this.host.persistSave();
    this.renderCurrentScreen();
  }

  private buyUnlock(id: string): void {
    const def = EXTRA_UNLOCKS.find((u) => u.id === id);
    if (!def) return;
    const profile = this.host.save.profile;
    if (def.kind === 'map' && profile.unlockedMaps.includes(def.id as MapId)) return;
    if (def.kind === 'mode' && profile.unlockedModes.includes(def.id as ModeId)) return;
    if (profile.level < def.level) {
      this.showToast(this.host.t('progress.needLevel', { level: def.level }), undefined, '🔒');
      this.host.audio.playUI('back');
      return;
    }
    if (profile.feathers < def.cost) {
      this.showToast(this.host.t('progress.notEnough'), undefined, '🪶');
      this.host.audio.playUI('back');
      return;
    }
    profile.feathers -= def.cost;
    if (def.kind === 'map') profile.unlockedMaps.push(def.id as MapId);
    else profile.unlockedModes.push(def.id as ModeId);
    this.host.persistSave();
    this.host.audio.playUI('confirm');
    this.showToast(
      this.host.t('progress.unlockedToast', { name: this.host.t(def.nameKey) }),
      undefined,
      '🔓'
    );
    this.renderCurrentScreen();
  }

  private buyCosmetic(kind: 'crosshair' | 'hud' | 'weapon', id: string): void {
    const list = cosmeticList(kind);
    const def = list.find((c) => c.id === id);
    if (!def) return;
    const profile = this.host.save.profile;
    const ownedKey = ownedListKey(kind);
    const owned = profile[ownedKey] as string[];
    if (owned.includes(id)) return;
    if (profile.feathers < def.cost) {
      this.showToast(this.host.t('progress.notEnough'), undefined, '🪶');
      this.host.audio.playUI('back');
      return;
    }
    profile.feathers -= def.cost;
    owned.push(id);
    this.host.persistSave();
    this.host.audio.playUI('confirm');
    this.showToast(
      this.host.t('progress.unlockedToast', { name: this.host.t(def.nameKey) }),
      undefined,
      '🎨'
    );
    this.renderCurrentScreen();
  }

  private equipCosmetic(kind: 'crosshair' | 'hud' | 'weapon', id: string): void {
    const profile = this.host.save.profile;
    const ownedKey = ownedListKey(kind);
    const owned = profile[ownedKey] as string[];
    if (!owned.includes(id)) return;
    (profile as unknown as Record<string, string>)[selectedCosmeticKey(kind)] = id;
    this.host.audio.playUI('confirm');
    this.host.persistSave();
    this.applyAccessibility();
    this.renderCurrentScreen();
  }

  private bestScoreFor(mode: ModeId, map: MapId): number {
    if (mode === 'daily') {
      const today = this.host.save.daily[localDateKey()];
      if (today) return today.score;
      const keys = Object.keys(this.host.save.daily).sort().reverse();
      const latest = keys.length > 0 ? this.host.save.daily[keys[0] as string] : undefined;
      return latest?.score ?? 0;
    }
    let best = 0;
    for (const entry of this.host.save.highScores) {
      if (entry.mode === mode && entry.map === map) best = Math.max(best, entry.score);
    }
    return best;
  }

  private isModeUnlocked(mode: ModeId): boolean {
    return (
      mode === 'classic' ||
      mode === 'blitz' ||
      mode === 'precision' ||
      mode === 'endless' ||
      mode === 'daily' ||
      mode === 'zen' ||
      this.host.save.profile.unlockedModes.includes(mode)
    );
  }

  private isMapUnlocked(map: MapId): boolean {
    return MAPS[map].unlockedByDefault || this.host.save.profile.unlockedMaps.includes(map);
  }

  private renderStart(): string {
    const t = this.host.t;
    const profile = this.host.save.profile;
    return `
      <div class="screen screen-start">
        <div class="start-sun"></div>
        <div class="start-hills"></div>
        <div class="start-reeds"></div>
        <div class="start-feathers">
          <span class="feather-drift"></span><span class="feather-drift"></span><span class="feather-drift"></span>
          <span class="feather-drift"></span><span class="feather-drift"></span><span class="feather-drift"></span>
        </div>
        <div class="start-profile">
          <div class="avatar">🪶</div>
          <div class="meta">
            <div class="name">${esc(t('menu.profile'))}</div>
            <div class="sub">${esc(t('ui.level', { level: profile.level }))} · ${esc(t('progress.feathers', { feathers: profile.feathers }))}</div>
          </div>
        </div>
        <div class="start-content">
          <div class="start-badge">${esc(t('app.tagline'))}</div>
          <h1 class="start-title">
            <span class="line1">Moorland</span>
            <span class="line2">Mayhem</span>
          </h1>
          <div class="start-subtitle">Featherstorm</div>
          <p class="start-tagline">${esc(t('start.tagline'))}</p>
          <div class="start-actions">
            <button type="button" class="btn btn-primary" data-act="enter">
              <span>${esc(t('start.cta'))}</span><span>➤</span>
            </button>
            <button type="button" class="btn" data-act="startDaily">🌅 ${esc(t('start.daily'))}</button>
            <button type="button" class="btn btn-ghost" data-act="tutorial">🧭 ${esc(t('menu.tutorial'))}</button>
          </div>
        </div>
        <div class="start-foot">
          <div>${esc(t('start.hint'))}</div>
          <div>${esc(t('menu.version'))}</div>
        </div>
      </div>
    `;
  }

  private renderMenu(): string {
    const t = this.host.t;
    const save = this.host.save;
    const profile = save.profile;
    const modeCfg = MODES[profile.selectedMode];
    const mapCfg = MAPS[profile.selectedMap];
    const best = this.bestScoreFor(profile.selectedMode, profile.selectedMap);
    const todayKey = localDateKey();
    const todayRecord = save.daily[todayKey];
    const dailyLine = todayRecord
      ? t('menu.dailyToday', { score: fmtNumber(todayRecord.score, this.host.getLanguage()) })
      : t('menu.noDaily');
    const tiles: Array<{
      act: string;
      icon: string;
      title: string;
      desc: string;
      accent?: boolean;
    }> = [
      { act: 'modes', icon: '🎮', title: t('menu.modes'), desc: t('menu.tile.modes') },
      { act: 'maps', icon: '🗺️', title: t('menu.maps'), desc: t('menu.tile.maps') },
      { act: 'tutorial', icon: '🧭', title: t('menu.tutorial'), desc: t('menu.tile.tutorial') },
      { act: 'progress', icon: '🪶', title: t('menu.progress'), desc: t('menu.tile.progress') },
      {
        act: 'achievements',
        icon: '🏅',
        title: t('menu.achievements'),
        desc: t('menu.tile.achievements'),
      },
      { act: 'stats', icon: '📊', title: t('menu.stats'), desc: t('menu.tile.stats') },
      {
        act: 'highscores',
        icon: '🏆',
        title: t('menu.highscores'),
        desc: t('menu.tile.highscores'),
        accent: true,
      },
      { act: 'settings', icon: '⚙️', title: t('menu.settings'), desc: t('menu.tile.settings') },
      { act: 'credits', icon: '🎬', title: t('menu.credits'), desc: t('menu.tile.credits') },
    ];
    return `
      <div class="screen screen-menu">
        <div class="screen-head menu-top">
          <div class="menu-brand">
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">Moorland <em>Mayhem</em></h1>
            <p class="screen-subtitle">${esc(t('app.tagline'))}</p>
          </div>
          <div class="menu-profile-card">
            <div class="avatar">🪶</div>
            <div>
              <div class="who">${esc(t('menu.profile'))}</div>
              <div class="level-line">
                <span class="pill">${esc(t('ui.level', { level: profile.level }))}</span>
                <span class="feathers">🪶 ${fmtNumber(profile.feathers, this.host.getLanguage())}</span>
              </div>
            </div>
          </div>
        </div>
        <div class="menu-body">
          <div class="menu-feature">
            <div>
              <div class="kicker">${esc(t('menu.current'))}</div>
              <div class="current-mode">${esc(t(modeCfg.nameKey))}</div>
              <div class="current-map">${esc(t(mapCfg.nameKey))} · ${esc(t(mapCfg.taglineKey))}</div>
              <div class="current-tag">${esc(t(modeCfg.descKey))}</div>
            </div>
            <div class="feature-spacer"></div>
            <div class="best-line">🏆 ${esc(t('menu.best', { mode: t(modeCfg.nameKey), map: t(mapCfg.nameKey) }))}: <strong>${fmtNumber(best, this.host.getLanguage())}</strong></div>
            <button type="button" class="btn btn-primary" data-act="startSelected"><span>${esc(t('menu.play'))}</span><span>➤</span></button>
            <div class="daily-strip interactive" data-act="startDaily">
              <span>🌅 ${esc(t('menu.playDaily'))}</span>
              <strong>${esc(dailyLine)}</strong>
            </div>
          </div>
          <div class="menu-tiles">
            ${tiles
              .map(
                (tile) => `
                <button type="button" class="menu-tile ${tile.accent ? 'tile-accent' : ''}" data-act="${tile.act}">
                  <div class="tile-top">
                    <div class="tile-icon">${tile.icon}</div>
                    <div class="tile-title">${esc(tile.title)}</div>
                  </div>
                  <div class="tile-desc">${esc(tile.desc)}</div>
                  <div class="tile-arrow">➤</div>
                </button>`
              )
              .join('')}
          </div>
        </div>
        <div class="menu-foot">
          <div>${esc(t('menu.version'))}</div>
          <div>${esc(t('menu.hint', { key: keyLabel(save.settings.keyReload), pause: keyLabel(save.settings.keyPause) }))}</div>
        </div>
      </div>
    `;
  }

  private renderModes(): string {
    const t = this.host.t;
    const profile = this.host.save.profile;
    const lang = this.host.getLanguage();
    const cards = MODE_ORDER.map((id) => {
      const cfg = MODES[id];
      const unlocked = this.isModeUnlocked(id);
      const selected = profile.selectedMode === id;
      const unlock = EXTRA_UNLOCKS.find((u) => u.kind === 'mode' && u.id === id);
      const best = this.bestScoreFor(id, profile.selectedMap);
      const timePill =
        cfg.duration > 0
          ? `⏱ ${esc(t('modes.time', { seconds: cfg.duration }))}`
          : `♾ ${esc(t('modes.open'))}`;
      const bossPill = cfg.bossAt !== null ? `👑 ${esc(t('modes.bossAny'))}` : '';
      const zenPill = cfg.zen ? `🍃 ${esc(t('modes.zen'))}` : '';
      const lockVeil = unlocked
        ? ''
        : `<div class="lock-veil">🔒 ${esc(t('modes.unlockLevel', { level: unlock?.level ?? 1, cost: unlock?.cost ?? 0 }))}</div>`;
      return `
        <button type="button" class="mode-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" style="--accent:${cfg.accent}" data-act="selectMode" data-mode="${id}">
          ${lockVeil}
          <div class="mode-icon">${cfg.icon}</div>
          <div class="mode-name">${esc(t(cfg.nameKey))}</div>
          <div class="mode-tag">${esc(t(cfg.taglineKey))}</div>
          <div class="mode-desc">${esc(t(cfg.descKey))}</div>
          <div class="mode-meta">
            <span class="meta-pill accent">${timePill}</span>
            ${bossPill ? `<span class="meta-pill">${bossPill}</span>` : ''}
            ${zenPill ? `<span class="meta-pill">${zenPill}</span>` : ''}
            <span class="meta-pill">🏆 ${fmtNumber(best, lang)}</span>
          </div>
        </button>`;
    }).join('');
    const selectedCfg = MODES[profile.selectedMode];
    return `
      <div class="screen screen-modes">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('modes.title'))}</h1>
            <p class="screen-subtitle">${esc(t('modes.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="pick-grid">${cards}</div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:11px;color:#a99d85">${esc(t('ui.selected'))}: <strong style="color:#ffd88b">${esc(t(selectedCfg.nameKey))}</strong></span>
            <button type="button" class="btn btn-primary" data-act="maps"><span>${esc(t('maps.title'))}</span><span>➤</span></button>
          </div>
        </div>
      </div>
    `;
  }

  private renderMaps(): string {
    const t = this.host.t;
    const profile = this.host.save.profile;
    const cards = MAP_ORDER.map((id) => {
      const cfg = MAPS[id];
      const unlocked = this.isMapUnlocked(id);
      const selected = profile.selectedMap === id;
      const unlock = EXTRA_UNLOCKS.find((u) => u.kind === 'map' && u.id === id);
      const exclusive = TARGETS[cfg.exclusiveTarget];
      const eventCfg = EVENTS[cfg.specialEvent];
      const bossCfg = BOSSES.find((b) => b.id === cfg.bossId);
      const chainNames = cfg.chains.map((c) => t(c.nameKey)).join(' · ');
      const lockVeil = unlocked
        ? ''
        : `<div class="lock-veil">🔒 ${esc(t('maps.unlockLevel', { level: unlock?.level ?? 1, cost: unlock?.cost ?? 0 }))}</div>`;
      const lockRow = unlocked
        ? ''
        : `<div class="map-lock-row">
            <span>${esc(t('maps.unlockLevel', { level: unlock?.level ?? 1, cost: unlock?.cost ?? 0 }))}</span>
            <button type="button" class="btn btn-primary btn-small" data-act="buyUnlock" data-id="${id}">${esc(t('ui.unlock'))}</button>
          </div>`;
      return `
        <div class="map-card interactive ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-act="selectMap" data-map="${id}">
          ${lockVeil}
          <div class="map-preview"><img src="${renderMapPreview(id)}" alt="${esc(t(cfg.nameKey))}" /></div>
          <div class="map-body">
            <div class="map-name"><span class="map-glyph">${cfg.previewIcon}</span>${esc(t(cfg.nameKey))}</div>
            <div class="map-tag">${esc(t(cfg.taglineKey))}</div>
            <div class="map-desc">${esc(t(cfg.descKey))}</div>
            <div class="map-facts">
              <span>${esc(t('maps.ambient.' + cfg.ambient))}</span>
              <span>${esc(t('maps.exclusive', { target: t(exclusive.nameKey) }))}</span>
              <span>${esc(t('maps.special', { event: t(eventCfg.nameKey) }))}</span>
              ${bossCfg ? `<span>👑 ${esc(t(bossCfg.nameKey))}</span>` : ''}
              <span>${esc(t('maps.chain', { chain: chainNames }))}</span>
            </div>
            ${lockRow}
          </div>
        </div>`;
    }).join('');
    const selectedMode = MODES[profile.selectedMode];
    const selectedMap = MAPS[profile.selectedMap];
    const canStart =
      this.isModeUnlocked(profile.selectedMode) && this.isMapUnlocked(profile.selectedMap);
    return `
      <div class="screen screen-maps">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('maps.title'))}</h1>
            <p class="screen-subtitle">${esc(t('maps.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="map-grid">${cards}</div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
          <div style="display:flex;align-items:center;gap:10px">
            <span style="font-size:11px;color:#a99d85">${esc(t(selectedMode.nameKey))} · <strong style="color:#ffd88b">${esc(t(selectedMap.nameKey))}</strong></span>
            <button type="button" class="btn btn-primary ${canStart ? '' : 'disabled'}" data-act="startSelected">
              <span>${esc(t('menu.play'))}</span><span>➤</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  private renderTutorial(): string {
    const t = this.host.t;
    const s = this.host.save.settings;
    const steps = [1, 2, 3, 4, 5]
      .map(
        (n) => `
      <div class="guide-step">
        <div class="guide-num">${n}</div>
        <div>
          <h4>${esc(t(`tutorial.step${n}.title`))}</h4>
          <p>${esc(t(`tutorial.step${n}.desc`))}</p>
        </div>
      </div>`
      )
      .join('');
    return `
      <div class="screen screen-tutorial">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('tutorial.title'))}</h1>
            <p class="screen-subtitle">${esc(t('tutorial.intro'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="tutorial-layout">
            <div class="guide-steps">
              <div class="screen-kicker" style="margin-bottom:2px">${esc(t('tutorial.guideTitle'))}</div>
              ${steps}
            </div>
            <div class="tutorial-cta">
              <div class="cta-art"></div>
              <div class="screen-kicker">${esc(t('tutorial.howToPlay'))}</div>
              <div class="cta-title">${esc(t('tutorial.start'))}</div>
              <p>${esc(t('tutorial.intro'))}</p>
              <div class="controls-strip">
                <span class="keycap"><strong>🖱</strong> ${esc(t('tutorial.mouse'))}</span>
                <span class="keycap"><strong>LMB</strong> ${esc(t('tutorial.fire'))}</span>
                <span class="keycap"><strong>RMB / ${keyLabel(s.keyReload)}</strong> ${esc(t('settings.keyReload'))}</span>
                <span class="keycap"><strong>${keyLabel(s.keyPause)}</strong> ${esc(t('ui.pause'))}</span>
                <span class="keycap"><strong>${keyLabel(s.keyFullscreen)}</strong> ${esc(t('settings.keyFullscreen'))}</span>
              </div>
              <button type="button" class="btn btn-primary" data-act="startTutorial"><span>${esc(t('tutorial.start'))}</span><span>➤</span></button>
              <p style="color:#d7b879">🎁 ${esc(t('tutorial.reward'))}</p>
            </div>
          </div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
          <span style="font-size:10.5px;color:#998d76">${esc(t('tutorial.controls'))}</span>
        </div>
      </div>
    `;
  }

  private renderSettings(): string {
    const t = this.host.t;
    const s = this.host.save.settings;
    const slider = (
      key: string,
      label: string,
      value: number,
      min: number,
      max: number,
      step: number,
      display: string
    ): string => `
      <div class="settings-row">
        <span class="label">${esc(label)}</span>
        <input type="range" data-setting="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${esc(label)}" />
        <span class="value">${esc(display)}</span>
      </div>`;
    const toggle = (key: keyof Settings, label: string): string => `
      <div class="settings-row">
        <span class="label">${esc(label)}</span>
        <button type="button" class="toggle ${s[key] ? 'on' : ''}" data-act="toggleSetting" data-key="${key}" aria-pressed="${s[key] ? 'true' : 'false'}" aria-label="${esc(label)}"></button>
      </div>`;
    const qualityBtn = (id: Settings['quality'], labelKey: string): string => `
      <button type="button" class="${s.quality === id ? 'active' : ''}" data-act="setQuality" data-id="${id}">${esc(t(labelKey))}</button>`;
    const swatch = CROSSHAIR_COLORS.map(
      (c) =>
        `<button type="button" class="swatch ${s.crosshairColor.toLowerCase() === c.hex.toLowerCase() ? 'active' : ''}" style="background:${c.hex}" data-act="setCrosshairColor" data-id="${c.hex}" title="${esc(t(c.nameKey))}" aria-label="${esc(t(c.nameKey))}"></button>`
    ).join('');
    const keybind = (key: KeybindKey, label: string): string => `
      <div class="settings-row">
        <span class="label">${esc(label)}</span>
        <button type="button" class="keybind ${this.capturingKey === key ? 'capturing' : ''}" data-act="keybind" data-key="${key}">${this.capturingKey === key ? esc(t('settings.pressKey')) : esc(keyLabel(s[key] as string))}</button>
      </div>`;
    const languageOption = (value: string, labelKey: string): string =>
      `<option value="${value}" ${s.language === value ? 'selected' : ''}>${esc(t(labelKey))}</option>`;
    const returnHint = this.settingsReturn === 'pause' ? t('ui.back') : t('ui.toMenu');
    return `
      <div class="screen screen-settings scrollable">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('settings.title'))}</h1>
            <p class="screen-subtitle">${esc(t('settings.subtitle'))}</p>
          </div>
          <div style="display:flex;align-items:center;gap:8px">
            <span style="font-size:10px;color:#998d76">${esc(t('settings.saved'))}</span>
            <button type="button" class="btn btn-ghost btn-small" data-act="back">← ${esc(returnHint)}</button>
          </div>
        </div>
        <div class="settings-layout">
          <div>
            <div class="settings-card">
              <h3>🔊 ${esc(t('settings.audio'))}</h3>
              ${slider('masterVolume', t('settings.master'), s.masterVolume, 0, 1, 0.01, `${Math.round(s.masterVolume * 100)}%`)}
              ${slider('musicVolume', t('settings.music'), s.musicVolume, 0, 1, 0.01, `${Math.round(s.musicVolume * 100)}%`)}
              ${slider('sfxVolume', t('settings.sfx'), s.sfxVolume, 0, 1, 0.01, `${Math.round(s.sfxVolume * 100)}%`)}
              ${slider('ambientVolume', t('settings.ambient'), s.ambientVolume, 0, 1, 0.01, `${Math.round(s.ambientVolume * 100)}%`)}
              <div class="settings-note">${esc(t('settings.audioHint'))}</div>
            </div>
            <div class="settings-card" style="margin-top:10px">
              <h3>🎮 ${esc(t('settings.gameplay'))}</h3>
              <div class="settings-row">
                <span class="label">${esc(t('settings.quality'))}</span>
                <div class="segmented">${qualityBtn('low', 'settings.quality.low')}${qualityBtn('medium', 'settings.quality.medium')}${qualityBtn('high', 'settings.quality.high')}</div>
              </div>
              ${slider('screenshake', t('settings.screenshake'), s.screenshake, 0, 1, 0.01, `${Math.round(s.screenshake * 100)}%`)}
              ${slider('particleDensity', t('settings.particles'), s.particleDensity, 0.15, 1, 0.01, `${Math.round(s.particleDensity * 100)}%`)}
              ${slider('crosshairSize', t('settings.crosshairSize'), s.crosshairSize, 0.7, 1.6, 0.05, `${s.crosshairSize.toFixed(1)}×`)}
              <div class="settings-row">
                <span class="label">${esc(t('settings.crosshairColor'))}</span>
                <div class="swatches">${swatch}</div>
              </div>
            </div>
          </div>
          <div>
            <div class="settings-card">
              <h3>♿ ${esc(t('settings.accessibility'))}</h3>
              ${toggle('colorblindMode', t('settings.colorblind'))}
              ${toggle('highContrast', t('settings.highContrast'))}
              ${toggle('reducedMotion', t('settings.reducedMotion'))}
              ${toggle('reducedFlashes', t('settings.reducedFlashes'))}
              <div class="settings-row">
                <span class="label">${esc(t('settings.language'))}</span>
                <select class="select" data-setting="language" aria-label="${esc(t('settings.language'))}">
                  ${languageOption('auto', 'settings.language.auto')}
                  ${SUPPORTED_LANGUAGES.map((l) => languageOption(l, `settings.language.${l}`)).join('')}
                </select>
              </div>
            </div>
            <div class="settings-card" style="margin-top:10px">
              <h3>⌨️ ${esc(t('settings.controls'))}</h3>
              ${keybind('keyReload', t('settings.keyReload'))}
              ${keybind('keyPause', t('settings.keyPause'))}
              ${keybind('keyFullscreen', t('settings.keyFullscreen'))}
              <div class="settings-row">
                <span class="label">${esc(t('settings.fullscreen'))}</span>
                <button type="button" class="btn btn-small" data-act="fullscreen">⛶ ${esc(t('settings.fullscreen'))}</button>
              </div>
              ${toggle('fullscreenHint', t('settings.fullscreenHint'))}
              <div class="settings-row" style="margin-top:5px">
                <span class="label"></span>
                <button type="button" class="btn btn-danger btn-small" data-act="resetSettings">↺ ${esc(t('settings.reset'))}</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderPause(): string {
    const t = this.host.t;
    const s = this.host.save.settings;
    const modeCfg = MODES[this.host.save.profile.selectedMode];
    const mapCfg = MAPS[this.host.save.profile.selectedMap];
    return `
      <div class="pause-card">
        <div class="pause-icon">⏸</div>
        <h2>${esc(t('pause.title'))}</h2>
        <div class="pause-sub">${esc(t('pause.subtitle', { map: t(mapCfg.nameKey), mode: t(modeCfg.nameKey) }))}</div>
        <div class="pause-actions">
          <button type="button" class="btn btn-primary" data-act="resume"><span>▶</span><span>${esc(t('pause.resume'))}</span></button>
          <button type="button" class="btn" data-act="settingsFromPause">⚙️ ${esc(t('pause.settings'))}</button>
          <button type="button" class="btn" data-act="restart">↻ ${esc(t('pause.restart'))}</button>
          <button type="button" class="btn btn-danger" data-act="endRound">⏹ ${esc(t('pause.end'))}</button>
          <button type="button" class="btn btn-ghost" data-act="quit">⌂ ${esc(t('pause.quit'))}</button>
        </div>
        <div class="pause-hint">${esc(t('pause.hint', { key: keyLabel(s.keyPause) }))}</div>
      </div>
    `;
  }

  private renderResults(): string {
    const t = this.host.t;
    const summary = this.lastSummary;
    if (!summary) return '<div class="screen"></div>';
    const lang = this.host.getLanguage();
    const modeCfg = MODES[summary.mode];
    const mapCfg = MAPS[summary.map];
    const rankNames = RANK_NAMES[summary.rank] ?? { de: 'Moor-Anfänger', en: 'Moor beginner' };
    const rankName = lang === 'de' ? rankNames.de : rankNames.en;
    const breakdownDefs: Array<{ key: keyof ScoreBreakdown; labelKey: string }> = [
      { key: 'base', labelKey: 'results.breakdown.base' },
      { key: 'speed', labelKey: 'results.breakdown.speed' },
      { key: 'depth', labelKey: 'results.breakdown.depth' },
      { key: 'size', labelKey: 'results.breakdown.size' },
      { key: 'precision', labelKey: 'results.breakdown.precision' },
      { key: 'combo', labelKey: 'results.breakdown.combo' },
      { key: 'streak', labelKey: 'results.breakdown.streak' },
      { key: 'event', labelKey: 'results.breakdown.event' },
      { key: 'trick', labelKey: 'results.breakdown.trick' },
      { key: 'time', labelKey: 'results.breakdown.time' },
      { key: 'mode', labelKey: 'results.breakdown.mode' },
    ];
    const maxPart = Math.max(1, ...breakdownDefs.map((d) => Math.max(0, summary.breakdown[d.key])));
    const breakdownRows = breakdownDefs
      .map((d) => {
        const val = Math.max(0, summary.breakdown[d.key]);
        const width = Math.max(2, (val / maxPart) * 100);
        return `<div class="breakdown-row">
          <span>${esc(t(d.labelKey))}</span>
          <div class="bar"><span style="width:${width}%"></span></div>
          <span class="pts">${fmtNumber(val, lang)}</span>
        </div>`;
      })
      .join('');
    const bestHitName = summary.bestHitKind
      ? t(TARGETS[summary.bestHitKind].nameKey)
      : t('results.bestHitNone');
    const statTile = (labelKey: string, value: string, small = false): string => `
      <div class="stat-tile">
        <div class="k">${esc(t(labelKey))}</div>
        <div class="v ${small ? 'small' : ''}">${esc(value)}</div>
      </div>`;
    const stats = [
      statTile('results.hits', `${summary.hits}`),
      statTile('results.misses', `${summary.misses}`),
      statTile('results.shots', `${summary.shots}`),
      statTile(
        'results.accuracy',
        t('results.percent', { value: Math.round(summary.accuracy * 100) })
      ),
      statTile('results.perfectHits', `${summary.perfectHits}`),
      statTile('results.maxCombo', `${summary.maxCombo}`),
      statTile('results.bestHit', bestHitName, true),
      statTile('results.reaction', t('results.ms', { ms: Math.round(summary.reactionMs) })),
      statTile('results.targets', `${summary.targetKindsHit.length}`),
      statTile('results.bosses', `${summary.bossesKilled}`),
      statTile('results.chains', `${summary.chainsCompleted}`),
      statTile('results.hidden', `${summary.hiddenObjectsFound}`),
    ].join('');
    const achNames = summary.newAchievements
      .map((id) => {
        const def = getAchievement(id);
        return def ? `<li>${def.icon} ${esc(t(def.nameKey))}</li>` : '';
      })
      .join('');
    const badgeNames = summary.newBadges
      .map((id) => {
        const def = getBadge(id);
        return def ? `<li>${def.icon} ${esc(t(def.nameKey))}</li>` : '';
      })
      .join('');
    const challengeNames = summary.completedChallenges
      .map((id) => {
        const def = getChallenge(id);
        return def ? `<li>${def.icon} ${esc(t(def.nameKey))}</li>` : '';
      })
      .join('');
    const noNew = `<div class="none">${esc(t('results.noNewUnlocks'))}</div>`;
    const recordRibbon = summary.isRecord
      ? `<div class="record-ribbon">🏆 ${esc(t('results.newRecord'))}</div>`
      : `<div class="record-ribbon subtle">${summary.previousBest > 0 ? esc(t('results.noBest', { best: fmtNumber(summary.previousBest, lang) })) : esc(t('results.firstRound'))}</div>`;
    const resultMeta = summary.isDaily
      ? `${t('results.seed', { seed: summary.seed })} · ${t('results.daily', { date: summary.dailyKey })}`
      : t('results.seed', { seed: summary.seed });
    return `
      <div class="screen screen-results">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('results.title'))}</div>
            <h1 class="screen-title">${esc(t('results.subtitle', { mode: t(modeCfg.nameKey), map: t(mapCfg.nameKey) }))}</h1>
            <p class="screen-subtitle">${esc(resultMeta)}</p>
          </div>
          <div style="display:flex;align-items:center;gap:7px;font-size:10px;color:#a99d85">
            <span>⏱ ${esc(t('results.seconds', { seconds: Math.round(summary.durationPlayed) }))}</span>
            <span>·</span>
            <span>🎯 ${summary.shots} ${esc(t('results.shots'))}</span>
          </div>
        </div>
        <div class="results-layout">
          <div class="results-hero">
            <div class="rank-emblem rank-${summary.rank}">
              <div class="rank-letter">${esc(summary.rank)}</div>
            </div>
            <div class="rank-name">${esc(rankName)}</div>
            <div class="rank-label">${esc(t('results.rankLabel', { rank: summary.rank }))}</div>
            <div class="score-caption">${esc(t('results.score'))}</div>
            <div class="score-value">${fmtNumber(summary.score, lang)}</div>
            ${recordRibbon}
            <div class="reward-row">
              <span class="reward-chip accent">✨ ${esc(t('results.xpGain', { xp: summary.xpGain }))}</span>
              <span class="reward-chip accent">🪶 ${esc(t('results.featherGain', { feathers: summary.featherGain }))}</span>
            </div>
            <div class="hero-actions">
              <button type="button" class="btn btn-primary" data-act="resultsAgain"><span>↻ ${esc(t('results.playAgain'))}</span></button>
              <div class="row">
                <button type="button" class="btn" data-act="resultsMenu">⌂ ${esc(t('results.toMenu'))}</button>
                <button type="button" class="btn" data-act="resultsHighscores">🏆 ${esc(t('menu.highscores'))}</button>
              </div>
            </div>
          </div>
          <div class="results-detail">
            <div class="results-grid">${stats}</div>
            <div class="results-breakdown">
              <h4>${esc(t('results.breakdown'))} · ${fmtNumber(summary.score, lang)}</h4>
              ${breakdownRows}
            </div>
            <div class="results-unlocks">
              <div class="unlock-list"><h5>${esc(t('results.newAch'))}</h5>${achNames ? `<ul>${achNames}</ul>` : noNew}</div>
              <div class="unlock-list"><h5>${esc(t('results.newBadges'))}</h5>${badgeNames ? `<ul>${badgeNames}</ul>` : noNew}</div>
              <div class="unlock-list"><h5>${esc(t('results.newChallenges'))}</h5>${challengeNames ? `<ul>${challengeNames}</ul>` : noNew}</div>
            </div>
          </div>
        </div>
      </div>
    `;
  }

  private renderHighscores(): string {
    const t = this.host.t;
    const lang = this.host.getLanguage();
    const save = this.host.save;
    const filters: Array<{ id: ModeId | 'all'; label: string }> = [
      { id: 'all', label: t('highscores.filterAll') },
      ...MODE_ORDER.map((id) => ({ id, label: t(MODES[id].nameKey) })),
    ];
    const entries = [...save.highScores]
      .filter((entry) => this.highscoreFilter === 'all' || entry.mode === this.highscoreFilter)
      .sort((a, b) => b.score - a.score || b.dateIso.localeCompare(a.dateIso))
      .slice(0, 50);
    const rows = entries
      .map(
        (entry, index) => `
          <tr class="${index === 0 ? 'top-one' : ''}">
            <td class="rank-cell">${esc(entry.rank)}</td>
            <td class="score-cell">${fmtNumber(entry.score, lang)}</td>
            <td>${esc(t(MODES[entry.mode].nameKey))}</td>
            <td>${esc(t(MAPS[entry.map].nameKey))}</td>
            <td>${Math.round(entry.accuracy * 100)} %</td>
            <td>${entry.maxCombo}</td>
            <td>${entry.perfectHits}</td>
            <td class="date-cell">${esc(fmtDate(entry.dateIso, lang))}</td>
          </tr>`
      )
      .join('');
    const table = entries.length
      ? `<div class="table-wrap"><table class="score-table">
          <thead><tr>
            <th>${esc(t('highscores.rank'))}</th>
            <th>${esc(t('highscores.score'))}</th>
            <th>${esc(t('highscores.mode'))}</th>
            <th>${esc(t('highscores.map'))}</th>
            <th>${esc(t('highscores.accuracy'))}</th>
            <th>${esc(t('highscores.combo'))}</th>
            <th>${esc(t('highscores.perfect'))}</th>
            <th>${esc(t('highscores.date'))}</th>
          </tr></thead>
          <tbody>${rows}</tbody>
        </table></div>`
      : `<div class="empty-state"><div class="big">🏆</div><div>${esc(t('highscores.empty'))}</div></div>`;
    const dailyKeys = Object.keys(save.daily).sort().reverse().slice(0, 10);
    const dailyRows = dailyKeys
      .map((key) => {
        const record = save.daily[key];
        if (!record) return '';
        return `<tr>
          <td>${esc(record.date)}</td>
          <td class="rank-cell">${esc(record.rank)}</td>
          <td class="score-cell">${fmtNumber(record.score, lang)}</td>
        </tr>`;
      })
      .join('');
    const dailyTable = dailyKeys.length
      ? `<div class="table-wrap" style="margin-top:12px"><table class="score-table">
          <thead><tr><th>${esc(t('highscores.date'))}</th><th>${esc(t('highscores.rank'))}</th><th>${esc(t('highscores.score'))}</th></tr></thead>
          <tbody>${dailyRows}</tbody>
        </table></div>`
      : `<div class="empty-state" style="margin-top:12px"><div class="big">🌅</div><div>${esc(t('highscores.dailyEmpty'))}</div></div>`;
    return `
      <div class="screen screen-highscores scrollable">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('highscores.title'))}</h1>
            <p class="screen-subtitle">${esc(t('highscores.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="segmented" style="margin-bottom:10px;flex-wrap:wrap">
            ${filters
              .map(
                (filter) =>
                  `<button type="button" class="${this.highscoreFilter === filter.id ? 'active' : ''}" data-act="filterScores" data-id="${filter.id}">${esc(filter.label)}</button>`
              )
              .join('')}
          </div>
          ${table}
          <div class="progress-section" style="margin-top:14px">
            <h3>🌅 ${esc(t('highscores.dailyTitle'))}</h3>
            ${dailyTable}
          </div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
        </div>
      </div>
    `;
  }

  private renderStats(): string {
    const t = this.host.t;
    const lang = this.host.getLanguage();
    const stats = this.host.save.stats;
    const card = (labelKey: string, value: string, sub = '', text = false): string => `
      <div class="stat-card">
        <div class="k">${esc(t(labelKey))}</div>
        <div class="v ${text ? 'text' : ''}">${esc(value)}</div>
        ${sub ? `<div class="sub">${esc(sub)}</div>` : ''}
      </div>`;
    const mapsPlayed = stats.mapsPlayed.map((id) => t(MAPS[id].nameKey)).join(', ') || '–';
    const modesPlayed = stats.modesPlayed.map((id) => t(MODES[id].nameKey)).join(', ') || '–';
    let hiddenTotal = 0;
    for (const id of MAP_ORDER) hiddenTotal += stats.hiddenFoundByMap[id] ?? 0;
    const hiddenSub = MAP_ORDER.map(
      (id) => `${t(MAPS[id].nameKey)}: ${stats.hiddenFoundByMap[id] ?? 0}`
    ).join(' · ');
    const cards = [
      card('stats.rounds', fmtNumber(stats.rounds, lang)),
      card('stats.playtime', fmtTimeLong(stats.playSeconds, this.host)),
      card('stats.totalScore', fmtNumber(stats.totalScore, lang)),
      card('stats.bestScore', fmtNumber(stats.bestScore, lang)),
      card('stats.shots', fmtNumber(stats.shots, lang)),
      card('stats.hits', fmtNumber(stats.hits, lang)),
      card('stats.misses', fmtNumber(stats.misses, lang)),
      card(
        'stats.accuracy',
        `${Math.round((stats.shots > 0 ? stats.hits / stats.shots : 0) * 100)} %`,
        `${t('stats.bestAccuracy')}: ${Math.round(stats.bestAccuracy * 100)} %`
      ),
      card('stats.perfectHits', fmtNumber(stats.perfectHits, lang)),
      card('stats.bestCombo', `${stats.bestCombo}`),
      card('stats.bestPerfectStreak', `${stats.bestPerfectStreak}`),
      card('stats.bossKills', `${stats.bossKills}`),
      card(
        'stats.chainCompletions',
        `${stats.chainCompletions}`,
        `${t('stats.maxChainStations')}: ${stats.maxChainStations}`
      ),
      card('stats.swarmBonuses', `${stats.swarmBonuses}`),
      card('stats.maxMultikill', `${stats.maxMultikill}`),
      card('stats.goldInStorm', `${stats.goldInStorm}`),
      card(
        'stats.mapsPlayed',
        mapsPlayed,
        `${stats.mapsPlayed.length} / ${MAP_ORDER.length}`,
        true
      ),
      card(
        'stats.modesPlayed',
        modesPlayed,
        `${stats.modesPlayed.length} / ${MODE_ORDER.length}`,
        true
      ),
      card('stats.hiddenFound', `${hiddenTotal}`, hiddenSub, true),
    ].join('');
    return `
      <div class="screen screen-stats scrollable">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('stats.title'))}</h1>
            <p class="screen-subtitle">${esc(t('stats.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="stats-grid">${cards}</div>
          ${stats.rounds === 0 ? `<div class="empty-state" style="margin-top:12px"><div class="big">📊</div><div>${esc(t('stats.empty'))}</div></div>` : ''}
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
        </div>
      </div>
    `;
  }

  private renderProgress(): string {
    const t = this.host.t;
    const lang = this.host.getLanguage();
    const save = this.host.save;
    const profile = save.profile;
    const progress = xpProgress(profile.xp);
    const isMax = progress.level >= 99;
    const xpLine = isMax
      ? t('progress.maxLevel')
      : t('progress.xpToNext', {
          current: fmtNumber(progress.current, lang),
          needed: fmtNumber(progress.needed, lang),
          next: progress.level + 1,
        });
    const unlockCards = EXTRA_UNLOCKS.map((def) => {
      const unlocked =
        def.kind === 'map'
          ? profile.unlockedMaps.includes(def.id as MapId)
          : profile.unlockedModes.includes(def.id as ModeId);
      const canAfford = profile.feathers >= def.cost && profile.level >= def.level;
      const action = unlocked
        ? `<span class="u-meta">✓ ${esc(t('progress.owned'))}</span>`
        : `<button type="button" class="btn btn-primary btn-small ${canAfford ? '' : 'disabled'}" data-act="buyUnlock" data-id="${def.id}">${esc(t('ui.unlock'))}</button>`;
      const kindLabel = def.kind === 'map' ? t('progress.unlockMap') : t('progress.unlockMode');
      return `
        <div class="unlock-card">
          <div class="u-icon">${def.icon}</div>
          <div class="u-body">
            <div class="u-name">${esc(t(def.nameKey))}</div>
            <div class="u-desc">${esc(t(def.descKey))}</div>
            <div class="u-meta">${esc(kindLabel)} · ${esc(t('ui.levelShort', { level: def.level }))} · 🪶 ${fmtNumber(def.cost, lang)}</div>
          </div>
          <div class="u-action">${action}</div>
        </div>`;
    }).join('');
    const cosmeticCards = (kind: 'crosshair' | 'hud' | 'weapon'): string =>
      cosmeticList(kind)
        .map((def) => {
          const owned = (profile[ownedListKey(kind)] as string[]).includes(def.id);
          const equipped = (profile[selectedCosmeticKey(kind)] as string) === def.id;
          const costLine = owned
            ? equipped
              ? t('ui.equipped')
              : t('ui.owned')
            : `🪶 ${fmtNumber(def.cost, lang)}`;
          const action = equipped
            ? ''
            : owned
              ? `<button type="button" class="btn btn-small c-btn" data-act="equipCosmetic" data-kind="${kind}" data-id="${def.id}">${esc(t('ui.equip'))}</button>`
              : `<button type="button" class="btn btn-small c-btn ${profile.feathers >= def.cost ? '' : 'disabled'}" data-act="buyCosmetic" data-kind="${kind}" data-id="${def.id}">${esc(t('ui.buy'))}</button>`;
          return `
            <div class="cosmetic-card ${owned ? 'owned' : ''} ${equipped ? 'equipped' : ''}">
              <div class="c-icon">${def.icon}</div>
              <div class="c-body">
                <div class="c-name">${esc(t(def.nameKey))}</div>
                <div class="c-cost">${esc(costLine)}</div>
              </div>
              ${action ? `<div class="c-btn">${action}</div>` : ''}
            </div>`;
        })
        .join('');
    const badgeChips = BADGES.map((badge) => {
      const earned = profile.badges.includes(badge.id);
      return `<div class="badge-chip ${earned ? 'earned' : ''}" title="${esc(t(badge.descKey))}">
        <span class="b-icon">${badge.icon}</span><span>${esc(t(badge.nameKey))}</span>
      </div>`;
    }).join('');
    return `
      <div class="screen screen-progress scrollable">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('progress.title'))}</h1>
            <p class="screen-subtitle">${esc(t('progress.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="progress-hero">
            <div class="level-card">
              <div class="level-top">
                <div class="level-badge"><div class="medal">🪶</div>${esc(t('progress.level', { level: progress.level }))}</div>
                <div class="feather-wallet">🪶 ${fmtNumber(profile.feathers, lang)} ${esc(t('ui.feathers'))}</div>
              </div>
              <div class="xp-track"><span style="width:${Math.round(progress.frac * 100)}%"></span></div>
              <div class="xp-line"><span>${esc(xpLine)}</span><span>${fmtNumber(profile.xp, lang)} EP</span></div>
            </div>
            <div class="level-card">
              <div class="level-top">
                <div class="level-badge"><div class="medal">🏅</div>${profile.badges.length} / ${BADGES.length}</div>
                <div class="feather-wallet">${save.achievements.length} / ${ACHIEVEMENTS.length} ${esc(t('achpage.achievements'))}</div>
              </div>
              <div class="xp-track"><span style="width:${Math.round((profile.badges.length / Math.max(1, BADGES.length)) * 100)}%"></span></div>
              <div class="xp-line"><span>${esc(t('progress.badges'))}</span><span>${esc(t('achpage.challenges'))}: ${Object.values(save.challenges).filter((c) => c.completed).length} / ${CHALLENGES.length}</span></div>
            </div>
          </div>
          <div class="progress-section">
            <h3>🔓 ${esc(t('progress.unlockables'))}</h3>
            <div class="unlock-grid">${unlockCards}</div>
          </div>
          <div class="progress-section">
            <h3>🎨 ${esc(t('progress.cosmetics'))}</h3>
            <div style="margin-bottom:9px"><div class="screen-kicker">✥ ${esc(t('progress.crosshairs'))}</div><div class="cosmetic-row">${cosmeticCards('crosshair')}</div></div>
            <div style="margin-bottom:9px"><div class="screen-kicker">🪟 ${esc(t('progress.huds'))}</div><div class="cosmetic-row">${cosmeticCards('hud')}</div></div>
            <div><div class="screen-kicker">🔫 ${esc(t('progress.weapons'))}</div><div class="cosmetic-row">${cosmeticCards('weapon')}</div></div>
          </div>
          <div class="progress-section">
            <h3>🏅 ${esc(t('progress.badges'))} <span class="count">${profile.badges.length} / ${BADGES.length}</span></h3>
            ${profile.badges.length === 0 ? `<div style="font-size:10px;color:#968b76;margin-bottom:7px">${esc(t('progress.badgesEmpty'))}</div>` : ''}
            <div class="badge-grid">${badgeChips}</div>
          </div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
        </div>
      </div>
    `;
  }

  private renderAchievements(): string {
    const t = this.host.t;
    const save = this.host.save;
    const ctx: AchievementContext = { stats: save.stats, achievements: save.achievements };
    const achCards = ACHIEVEMENTS.map((def) => {
      const earned = save.achievements.includes(def.id);
      const completion = achievementCompletion(def, ctx);
      const pct = Math.round(completion * 100);
      return `
        <div class="ach-card ${earned ? 'earned' : ''}">
          <div class="a-icon">${def.icon}</div>
          <div class="a-body">
            <div class="a-title">${esc(t(def.nameKey))}</div>
            <div class="a-desc">${esc(t(def.descKey))}</div>
            <div class="a-progress"><div class="bar"><span style="width:${pct}%"></span></div><div class="val">${pct}%</div></div>
            <div class="a-reward">🪶 ${esc(t('achpage.reward', { feathers: def.rewardFeathers }))}</div>
          </div>
          <div class="a-state">${earned ? esc(t('achpage.earned')) : esc(t('achpage.locked'))}</div>
        </div>`;
    }).join('');
    const challengeCards = CHALLENGES.map((def) => {
      const state = save.challenges[def.id] ?? { progress: 0, completed: false };
      const value = Math.min(state.progress, def.target);
      const pct = Math.round((value / Math.max(1, def.target)) * 100);
      return `
        <div class="ach-card ${state.completed ? 'earned' : ''}">
          <div class="a-icon">${def.icon}</div>
          <div class="a-body">
            <div class="a-title">${esc(t(def.nameKey))}</div>
            <div class="a-desc">${esc(t(def.descKey))}</div>
            <div class="a-progress"><div class="bar"><span style="width:${pct}%"></span></div><div class="val">${esc(t('achpage.progress', { value, target: def.target }))}</div></div>
            <div class="a-reward">${esc(t('achpage.challengeReward', { feathers: def.rewardFeathers, xp: def.rewardXp }))}</div>
          </div>
          <div class="a-state">${state.completed ? esc(t('achpage.completed')) : esc(t('achpage.locked'))}</div>
        </div>`;
    }).join('');
    const badgeChips = BADGES.map((badge) => {
      const earned = save.profile.badges.includes(badge.id);
      return `<div class="badge-chip ${earned ? 'earned' : ''}" title="${esc(t(badge.descKey))}">
        <span class="b-icon">${badge.icon}</span><span>${esc(t(badge.nameKey))}</span>
      </div>`;
    }).join('');
    return `
      <div class="screen screen-achievements scrollable">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('achpage.title'))}</h1>
            <p class="screen-subtitle">${esc(t('achpage.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="progress-section">
            <h3>🏆 ${esc(t('achpage.achievements'))} <span class="count">${save.achievements.length} / ${ACHIEVEMENTS.length}</span></h3>
            <div class="ach-list">${achCards}</div>
          </div>
          <div class="progress-section">
            <h3>🧵 ${esc(t('achpage.challenges'))} <span class="count">${Object.values(save.challenges).filter((c) => c.completed).length} / ${CHALLENGES.length}</span></h3>
            <div class="ach-list">${challengeCards}</div>
          </div>
          <div class="progress-section">
            <h3>🏅 ${esc(t('achpage.badges'))} <span class="count">${save.profile.badges.length} / ${BADGES.length}</span></h3>
            <div class="badge-grid">${badgeChips}</div>
          </div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('ui.back'))}</button>
        </div>
      </div>
    `;
  }

  private renderCredits(): string {
    const t = this.host.t;
    const card = (icon: string, titleKey: string, textKey: string): string => `
      <div class="credit-card">
        <h3>${icon} ${esc(t(titleKey))}</h3>
        <p>${esc(t(textKey))}</p>
      </div>`;
    return `
      <div class="screen screen-credits scrollable">
        <div class="screen-head">
          <div>
            <div class="screen-kicker">${esc(t('app.subtitle'))}</div>
            <h1 class="screen-title">${esc(t('credits.title'))}</h1>
            <p class="screen-subtitle">${esc(t('credits.subtitle'))}</p>
          </div>
          <button type="button" class="btn btn-ghost btn-small" data-act="menu">← ${esc(t('ui.toMenu'))}</button>
        </div>
        <div class="screen-body">
          <div class="credits-grid">
            ${card('🎮', 'credits.game', 'credits.gameText')}
            ${card('🎨', 'credits.art', 'credits.artText')}
            ${card('🔊', 'credits.audio', 'credits.audioText')}
            ${card('💛', 'credits.thanks', 'credits.thanksText')}
            ${card('🛠️', 'credits.tech', 'credits.techText')}
          </div>
          <div class="credit-legal">${esc(t('credits.legal'))}</div>
          <div style="margin-top:8px;font-size:10px;color:#988d78">${esc(t('credits.version'))}</div>
        </div>
        <div class="screen-foot">
          <button type="button" class="btn" data-act="back">← ${esc(t('credits.back'))}</button>
        </div>
      </div>
    `;
  }
}
