/**
 * Screens — DOM templates for all menus + results.
 * All elements are generated once at boot, then re-rendered on demand.
 */
import { MODES, MAPS, ACHIEVEMENTS, CHALLENGES, WEAPON_SKINS, CROSSHAIRS, HUD_SKINS } from '../core/config';
import type { ModeId, MapId, Language, RankId } from '../core/types';
import type { Settings } from '../core/settings';
import type { SaveData } from '../core/save';
import { xpToLevel } from '../core/scoring';
import type { SceneResult } from '../game/GameScene';

export type TranslateFn = (key: string) => string;

export interface ScreensContext {
  t: TranslateFn;
  lang: Language;
  save: SaveData;
  settings: Settings;
  mode: { id: ModeId } | null;
  map: { id: MapId } | null;
}

export interface ResultsArgs {
  result: SceneResult;
  rank: RankId;
  isDaily: boolean;
  isRecord: boolean;
  previousBest: number | null;
  xpGain: number;
  language: Language;
  mode: ModeId;
  dailySeedStr: number | null;
  onAction: (action: string, payload?: unknown) => void;
}

export interface ScreensHandlers {
  onAction: (action: string, payload?: unknown) => void;
}

const screenIds = [
  'main', 'modes', 'maps', 'settings', 'howto', 'results', 'pause',
  'highscores', 'stats', 'progress', 'achievements', 'credits', 'game', 'tutorial',
] as const;

export class Screens {
  private root: HTMLElement;
  private t: TranslateFn;
  private lang: Language;
  private save: SaveData;
  private settings: Settings;
  private handlers: ScreensHandlers;
  private lastScreenId: string = 'main';
  private built = false;
  private results: ResultsArgs | null = null;

  constructor(root: HTMLElement, language: Language, onAction: (action: string, payload?: unknown) => void) {
    this.root = root;
    this.lang = language;
    this.handlers = { onAction };
    this.t = (k) => k;
    this.save = {
      version: 2,
      settings: {} as Settings,
      totalXp: 0,
      stats: {
        runs: 0, shots: 0, hits: 0, perfectHits: 0, misses: 0, kills: 0, chainsFired: 0,
        chainStations: 0, collectiblesFound: 0, bossesKilled: 0, multikills: 0, perfectStreaks: 0,
        warmsCompleted: 0, goldHits: 0, stormGoldHits: 0, level: 1, bestCombo: 0, bestStreak: 0,
        totalXp: 0, perfectRuns: 0, noMissRuns: 0, highAccuracyRuns: 0, eventBonuses: 0, dailyPlayed: 0,
      },
      achievements: {},
      challenges: {},
      modeBest: {},
      daily: {},
      tutorialDone: false,
      lastRunAt: null,
    };
    this.settings = {} as Settings;

    // one delegated click handler
    root.addEventListener('click', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
      if (!el) return;
      const action = el.getAttribute('data-action');
      if (!action) return;
      const payloadStr = el.getAttribute('data-payload');
      let payload: unknown = undefined;
      if (payloadStr) {
        try { payload = JSON.parse(payloadStr); } catch { payload = payloadStr; }
      }
      this.handlers.onAction(action, payload);
    });
    // one delegated input handler for range sliders
    root.addEventListener('input', (e) => {
      const el = (e.target as HTMLElement).closest<HTMLElement>('[data-set]');
      if (!el) return;
      const key = el.getAttribute('data-set');
      if (!key) return;
      const action = el.getAttribute('data-action');
      if (!action) return;
      const kind = el.getAttribute('data-kind');
      if (kind === 'bool') {
        const input = el as HTMLInputElement;
        this.handlers.onAction(action, { key, value: input.checked });
      } else if (kind === 'value') {
        const input = el as HTMLSelectElement;
        this.handlers.onAction(action, { key, value: input.value });
      } else {
        const input = el as HTMLInputElement;
        this.handlers.onAction(action, { key, value: Number(input.value) });
      }
    });
  }

  // --------------------------------------------------------------- build
  build(ctx: ScreensContext): void {
    this.t = ctx.t;
    this.lang = ctx.lang;
    this.save = ctx.save;
    this.settings = ctx.settings;
    this.built = true;
    this.renderAll();
    this.updateLanguage(ctx.lang);
  }

  private renderAll(): void {
    this.root.innerHTML = '';
    for (const id of screenIds) {
      const section = document.createElement('section');
      section.className = 'screen';
      section.id = `screen-${id}`;
      section.dataset.screen = id;
      section.innerHTML = this.renderScreenStatic(id);
      this.root.appendChild(section);
    }
    this.refresh({ save: this.save, settings: this.settings });
  }

  private renderScreenStatic(id: string): string {
    switch (id) {
      case 'main': return this.renderMain();
      case 'modes': return this.renderModes();
      case 'maps': return this.renderMaps();
      case 'settings': return this.renderSettings();
      case 'howto': return this.renderHowTo();
      case 'results': return this.renderResultsShell();
      case 'highscores': return this.renderHighscoresShell();
      case 'stats': return this.renderStatsShell();
      case 'progress': return this.renderProgressShell();
      case 'achievements': return this.renderAchievementsShell();
      case 'credits': return this.renderCredits();
      case 'pause': return this.renderPause();
      case 'tutorial': return this.renderTutorial();
      case 'game': return '<div class="screen-inner screen-game" aria-hidden="true"></div>';
      default: return '<div class="screen-inner"></div>';
    }
  }

  // --------------------------------------------------------------- main
  private renderMain(): string {
    return `
      <div class="screen-inner">
        <div class="brand-block">
          <div class="brand-kicker" data-t="screen.main.tagline"></div>
          <h1 class="brand-title">Moorland <span>Mayhem</span></h1>
          <div class="brand-sub" data-t="screen.main.tagline2"></div>
        </div>
        <div class="main-actions">
          <button class="btn btn-primary btn-big" data-action="play">
            <span class="btn-icon">▶</span><span data-t="menu.play"></span>
          </button>
          <button class="btn btn-daily" data-action="daily">
            <span class="btn-icon">☀</span><span data-t="menu.playDaily"></span>
          </button>
        </div>
        <div class="main-progress-strip" id="main-progress"></div>
        <div class="main-grid">
          <button class="btn btn-ghost" data-action="modes"><span data-t="menu.modes"></span></button>
          <button class="btn btn-ghost" data-action="maps"><span data-t="menu.maps"></span></button>
          <button class="btn btn-ghost" data-action="progress"><span data-t="menu.progress"></span></button>
          <button class="btn btn-ghost" data-action="highscores"><span data-t="menu.highscores"></span></button>
          <button class="btn btn-ghost" data-action="stats"><span data-t="menu.stats"></span></button>
          <button class="btn btn-ghost" data-action="achievements"><span data-t="menu.achievements"></span></button>
        </div>
        <div class="main-footer">
          <button class="btn btn-icon" data-action="settings" title="${this.t('menu.settings')}">⚙</button>
          <button class="btn btn-icon" data-action="howto" title="${this.t('menu.howto')}">?</button>
          <button class="btn btn-icon" data-action="credits" title="${this.t('menu.credits')}">✦</button>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------- modes
  private renderModes(): string {
    const rows = Object.values(MODES).map((m) => `
      <button class="mode-card" data-action="choose-mode" data-payload='${JSON.stringify(m.id)}'>
        <div class="mode-card-head">
          <span class="mode-card-name" data-t="mode.${m.id}.name"></span>
          <span class="mode-card-best" id="mode-best-${m.id}"></span>
        </div>
        <p class="mode-card-desc" data-t="mode.${m.id}.desc"></p>
        <div class="mode-card-meta">
          <span>${m.timeLimitMs === null ? '∞' : `${Math.round(m.timeLimitMs / 1000)}s`}</span>
          <span>·</span>
          <span>${m.ammoMag} ${this.t('hud.ammo')}</span>
          ${m.ammoTotal !== null && m.ammoTotal !== undefined ? `<span>·</span><span>${m.ammoTotal} ${this.t('hud.ammo')}</span>` : ''}
        </div>
        ${m.difficultyCap < 99 ? `<div class="mode-card-tag">${this.t('mode.caps.' + m.id)}</div>` : ''}
      </button>
    `).join('');
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.modes.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="mode-grid">${rows}</div>
      </div>
    `;
  }

  // --------------------------------------------------------------- maps
  private renderMaps(): string {
    const cards = Object.values(MAPS).map((m) => `
      <div class="map-card" data-map="${m.id}">
        <div class="map-preview map-${m.id}"></div>
        <div class="map-card-body">
          <h3 data-t="map.${m.id}.name">${this.t(`map.${m.id}.name`)}</h3>
          <p data-t="map.${m.id}.desc">${this.t(`map.${m.id}.desc`)}</p>
          <div class="map-card-actions">
            <button class="btn btn-small btn-ghost" data-action="choose-map" data-payload='${JSON.stringify(m.id)}'>${this.t('common.select')}</button>
            <button class="btn btn-small btn-primary" data-action="play-map" data-payload='${JSON.stringify(m.id)}'>▶</button>
          </div>
        </div>
      </div>
    `).join('');
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.maps.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="map-grid">${cards}</div>
      </div>
    `;
  }

  // --------------------------------------------------------------- settings
  private renderSettings(): string {
    const lang = this.lang === 'de' ? 'de' : 'en';
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.settings.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="settings-wrap">
          <section class="settings-group">
            <h3 data-t="settings.audio"></h3>
            ${this.rangeRow('audioMaster', 'settings.volume', this.settings.masterVolume ?? 0.8)}
            ${this.rangeRow('audioMusic', 'settings.music', this.settings.musicVolume ?? 0.72)}
            ${this.rangeRow('audioSfx', 'settings.sfx', this.settings.sfxVolume ?? 0.9)}
            ${this.rangeRow('audioAmbience', 'settings.ambience', this.settings.ambienceVolume ?? 0.7)}
            ${this.toggleRow('muted', 'settings.muted')}
          </section>
          <section class="settings-group">
            <h3 data-t="settings.display"></h3>
            <div class="setting-row">
              <label data-t="settings.quality"></label>
              <select data-action="set-quality" data-set="quality" data-kind="value">
                ${['low', 'medium', 'high'].map((q) => `<option value="${q}" ${q === this.settings.quality ? 'selected' : ''}>${q}</option>`).join('')}
              </select>
            </div>
            ${this.rangeRow('audio-density', 'settings.particles', (this.settings.particleDensity ?? 1) / 1.5, 0.25, 1.5, 'set-density')}
            ${this.rangeRow('crosshairSize', 'settings.crosshairSize', (this.settings.crosshairSize ?? 1) / 2, 0.5, 2, 'set-crosshair-size')}
            ${this.rangeRow('screenShake', 'settings.screenShake', this.settings.screenShake ?? 1, 0, 1, 'set-screen-shake')}
            <div class="setting-row">
              <span data-t="settings.fullscreen"></span>
              <button class="btn btn-ghost" data-action="toggle-fullscreen" data-t="settings.fullscreenBtn"></button>
            </div>
          </section>
          <section class="settings-group">
            <h3 data-t="settings.accessibility"></h3>
            ${this.toggleRow('highContrastHits', 'settings.highContrastHits')}
            ${this.toggleRow('reducedMotion', 'settings.reducedMotion')}
            ${this.toggleRow('reduceFlash', 'settings.reduceFlash')}
            ${this.toggleRow('colorblind', 'settings.colorblind')}
            ${this.toggleRow('showFPS', 'settings.showFPS')}
          </section>
          <section class="settings-group">
            <h3 data-t="settings.language"></h3>
            <div class="setting-row">
              <label data-t="settings.language"></label>
              <select data-action="set-language" data-set="language" data-kind="value">
                <option value="de" ${lang === 'de' ? 'selected' : ''} data-t="settings.languageDe"></option>
                <option value="en" ${lang === 'en' ? 'selected' : ''} data-t="settings.languageEn"></option>
              </select>
            </div>
          </section>
          <section class="settings-group">
            <h3 data-t="settings.skins"></h3>
            <div class="setting-row">
              <label data-t="settings.weaponSkin"></label>
              <select data-action="set-skin" data-set="weaponSkin" data-kind="value" data-skinkey="weaponSkin">
                ${WEAPON_SKINS.map((s) => `<option value="${s.id}" ${s.id === (this.settings.weaponSkin ?? 'standard') ? 'selected' : ''}>${this.t(s.nameKey)}</option>`).join('')}
              </select>
            </div>
            <div class="setting-row">
              <label data-t="settings.crosshairSkin"></label>
              <select data-action="set-skin" data-set="crosshairSkin" data-kind="value" data-skinkey="crosshairSkin">
                ${CROSSHAIRS.map((s) => `<option value="${s.id}" ${s.id === (this.settings.crosshairSkin ?? 'classic') ? 'selected' : ''}>${this.t(s.nameKey)}</option>`).join('')}
              </select>
            </div>
            <div class="setting-row">
              <label data-t="settings.hudSkin"></label>
              <select data-action="set-skin" data-set="hudSkin" data-kind="value" data-skinkey="hudSkin">
                ${HUD_SKINS.map((s) => `<option value="${s.id}" ${s.id === (this.settings.hudSkin ?? 'classic') ? 'selected' : ''}>${this.t(s.nameKey)}</option>`).join('')}
              </select>
            </div>
          </section>
          <section class="settings-group">
            <h3 data-t="settings.data"></h3>
            <button class="btn btn-ghost btn-danger" data-action="reset-save" data-t="settings.reset"></button>
          </section>
        </div>
      </div>
    `;
  }

  private rangeRow(key: string, labelKey: string, value: number, min = 0, max = 1, action = 'set-audio'): string {
    return `
      <div class="setting-row">
        <label data-t="${labelKey}">${this.t(labelKey)}</label>
        <input type="range" data-action="${action}" data-set="${key}" data-kind="number" min="${min}" max="${max}" step="0.01" value="${value}" class="range" />
      </div>
    `;
  }

  private toggleRow(key: string, labelKey: string): string {
    const val = Boolean((this.settings as Record<string, unknown>)[key]);
    return `
      <label class="setting-row setting-toggle">
        <span data-t="${labelKey}">${this.t(labelKey)}</span>
        <input type="checkbox" data-action="toggle-setting" data-set="${key}" data-kind="bool" ${val ? 'checked' : ''} />
      </label>
    `;
  }

  // --------------------------------------------------------------- howto
  private renderHowTo(): string {
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.howto.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="howto-grid">
          <div class="howto-card">
            <h3 data-t="screen.howto.objective.title"></h3>
            <p data-t="screen.howto.objective.text"></p>
          </div>
          <div class="howto-card">
            <h3 data-t="screen.howto.controls.title"></h3>
            <p data-t="screen.howto.controls.text"></p>
          </div>
          <div class="howto-card">
            <h3 data-t="screen.howto.combo.title"></h3>
            <p data-t="screen.howto.combo.text"></p>
          </div>
          <div class="howto-card">
            <h3 data-t="screen.howto.perfect.title"></h3>
            <p data-t="screen.howto.perfect.text"></p>
          </div>
          <div class="howto-card">
            <h3 data-t="screen.howto.env.title"></h3>
            <p data-t="screen.howto.env.text"></p>
          </div>
          <div class="howto-card">
            <h3 data-t="screen.howto.bosses.title"></h3>
            <p data-t="screen.howto.bosses.text"></p>
          </div>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------- results (shell)
  private renderResultsShell(): string {
    return `
      <div class="screen-inner screen-pad">
        <div class="results-wrap" id="results-wrap"></div>
      </div>
    `;
  }

  renderResults(args: ResultsArgs): void {
    this.results = args;
    const wrap = this.root.querySelector<HTMLElement>('#results-wrap');
    if (!wrap) return;
    const r = args.result;
    const t = this.t;
    const statsRows = [
      ['results.score', r.score.toLocaleString()],
      ['results.rank', args.rank],
      ['results.accuracy', `${Math.round(r.accuracy)}%`],
      ['results.shots', `${r.stats.shots}`],
      ['results.hits', `${r.stats.hits} (${r.stats.perfectHits} perfect)`],
      ['results.misses', `${r.stats.misses}`],
      ['results.bestCombo', `×${r.bestCombo}`],
      ['results.value', (r.valueMax).toLocaleString()],
      ['results.reaction', r.reactionMs ? `${Math.round(r.reactionMs)} ms` : '—'],
      ['results.targets', `${r.stats.kills}`],
      ['results.eventBonuses', `${r.eventBonuses}`],
      ['results.collectibles', `${r.collectiblesFound}/${r.collectiblesTotal}`],
      ['results.time', `${Math.round(r.duration / 1000)}s`],
    ];

    const challengeRows = Object.entries(r.challenges).map(([id, res]) => {
      const label = this.challengeLabel(id);
      return `<li class="${res.done ? 'done' : ''}"><span class="challenge-check">${res.done ? '✓' : '○'}</span><span>${label}</span>${res.done ? `<span class="tag tag-done">${t('achievements.done')}</span>` : ''}</li>`;
    }).join('');

    const dayRecord = this.save.daily[todayLocalDateStr()];
    const isDailyRecord = args.isDaily && dayRecord && dayRecord.score === r.score;

    wrap.innerHTML = `
      <header class="results-head">
        <div class="results-kicker">${args.isDaily ? t('daily.today') : t('results.title')}</div>
        <h2 class="results-title">${args.isDaily ? t('daily.checkin') : t('results.title')}</h2>
        ${args.isRecord ? `<div class="results-record">★ ${t('common.newRecord')} ${t('common.record') === '' ? '' : ''}</div>` : ''}
        ${args.isDaily && isDailyRecord ? `<div class="results-daily-badge">☀ ${t('results.dailyRecord')}</div>` : ''}
      </header>
      <div class="results-grid">
        <div class="results-rank-card">
          <div class="results-rank">${args.rank}</div>
          <div class="results-score">${r.score.toLocaleString()}</div>
          <div class="results-vs">${args.previousBest ? `${t('results.vsBest')}: ${args.previousBest.toLocaleString()}` : t('common.newRecord')}</div>
          <div class="results-xp">+${args.xpGain} XP</div>
        </div>
        <div class="results-stats">
          <h3>${t('results.statsTitle') || t('screen.stats.title')}</h3>
          ${statsRows.map(([k, v]) => `<div class="stat-row"><span data-t="${k}">${t(k)}</span><b>${v}</b></div>`).join('')}
        </div>
      </div>
      <div class="results-challenges">
        <h3>${t('results.challenges')}</h3>
        <ul>${challengeRows}</ul>
      </div>
      <div class="results-actions">
        <button class="btn btn-primary btn-big" data-action="result-retry">${args.isDaily ? t('results.dailyRetry') : t('common.retry')}</button>
        ${args.isDaily ? `<button class="btn btn-daily" data-action="result-daily">☀</button>` : ''}
        <button class="btn btn-ghost" data-action="result-menu">${t('results.menu')}</button>
      </div>
      <a class="results-note" data-action="backToMain">${t('common.back')}</a>
    `;

    // apply translated keys
    wrap.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
      const key = el.getAttribute('data-t');
      if (key) el.textContent = t(key);
    });
  }

  private challengeLabel(id: string): string {
    const def = CHALLENGES.find((c) => c.id === id);
    return def ? this.t(def.nameKey) : id;
  }

  // --------------------------------------------------------------- highscores
  private renderHighscoresShell(): string {
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.highscores.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="highscore-list" id="highscores-list"></div>
        <div class="highscore-daily" id="highscores-daily"></div>
      </div>
    `;
  }

  // --------------------------------------------------------------- stats
  private renderStatsShell(): string {
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.stats.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="stats-grid" id="stats-grid"></div>
        <div class="stats-overlay" id="stats-overlay"></div>
      </div>
    `;
  }

  // --------------------------------------------------------------- progress
  private renderProgressShell(): string {
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.progress.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="progress-hero" id="progress-hero"></div>
        <div class="progress-grid" id="progress-grid"></div>
      </div>
    `;
  }

  // --------------------------------------------------------------- achievements
  private renderAchievementsShell(): string {
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.achievements.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="achievements-sub" data-t="achievements.subtitle"></div>
        <div class="achievements-grid" id="achievements-grid"></div>
      </div>
    `;
  }

  // --------------------------------------------------------------- credits
  private renderCredits(): string {
    return `
      <div class="screen-inner screen-pad">
        <header class="screen-head"><h2 data-t="screen.credits.title"></h2><button class="btn btn-ghost" data-action="back">←</button></header>
        <div class="credits-wrap">
          <div class="credits-card">
            <h3>Moorland Mayhem — Featherstorm</h3>
            <p data-t="credits.line1"></p>
            <p data-t="credits.line2"></p>
            <p data-t="credits.line3"></p>
            <p data-t="credits.line4"></p>
          </div>
        </div>
      </div>
    `;
  }

  // --------------------------------------------------------------- pause
  private renderTutorial(): string {
    const steps = ['tutorial.step1', 'tutorial.step2', 'tutorial.step3', 'tutorial.step4'] as const;
    return `
      <div class="screen-inner tutorial-inner">
        <h2 data-t="tutorial.title">${this.t('tutorial.title')}</h2>
        <div class="tutorial-steps">
          ${steps.map((key, i) => `
            <div class="tutorial-step">
              <div class="tutorial-step-num">${i + 1}</div>
              <p data-t="${key}">${this.t(key)}</p>
            </div>
          `).join('')}
        </div>
        <div class="tutorial-actions">
          <button class="btn btn-primary" data-action="tutorial-start" data-t="tutorial.start">${this.t('tutorial.start')}</button>
          <button class="btn btn-ghost" data-action="tutorial-skip" data-t="tutorial.skip">${this.t('tutorial.skip')}</button>
        </div>
      </div>
    `;
  }

  private renderPause(): string {
    return `
      <div class="screen-inner screen-pad screen-pause">
        <header class="screen-head"><h2 data-t="screen.pause.title"></h2></header>
        <div class="pause-menu">
          <button class="btn btn-primary" data-action="pause-resume">▶ <span data-t="common.resume"></span></button>
          <button class="btn btn-ghost" data-action="pause-restart">⟳ <span data-t="common.restart"></span></button>
          <button class="btn btn-ghost" data-action="pause-settings">⚙ <span data-t="menu.settings"></span></button>
          <button class="btn btn-ghost" data-action="pause-quit">⏻ <span data-t="common.quit"></span></button>
          <button class="btn btn-ghost btn-danger" data-action="pause-quit">✕ <span data-t="pause.endRun"></span></button>
        </div>
      </div>
    `;
  }

  private unlockRow(nameKey: string, unlockLevel: number, level: number): string {
    const unlocked = level >= (unlockLevel ?? 1);
    return `<div class="unlock-row ${unlocked ? 'done' : 'locked'}"><span>${this.t(nameKey)}</span><span class="unlock-meta">${unlocked ? this.t('common.unlocked') : `${this.t('common.locked')} · Lv.${unlockLevel}`}</span></div>`;
  }

  // --------------------------------------------------------------- dynamic refresh
  refresh({ save, settings }: { save: SaveData; settings: Settings }): void {
    this.save = save;
    this.settings = settings;
    this.renderProgressStrip();
    this.renderModesBests();
    this.renderHighscores();
    this.renderStats();
    this.renderProgress();
    this.renderAchievements();
  }

  private renderProgressStrip(): void {
    const el = this.root.querySelector<HTMLElement>('#main-progress');
    if (!el) return;
    const xp = this.save.totalXp ?? 0;
    const { level, xpInLevel, xpNeeded } = xpInfo(xp);
    el.innerHTML = `
      <div class="progress-strip-level">${this.t('common.level')} ${level}</div>
      <div class="progress-bar"><div class="progress-bar-fill" style="width:${Math.round((xpInLevel / xpNeeded) * 100)}%"></div></div>
      <div class="progress-strip-xp">${xpInLevel} / ${xpNeeded} ${this.t('common.xp')}</div>
    `;
  }

  private renderModesBests(): void {
    for (const m of Object.values(MODES)) {
      const el = this.root.querySelector<HTMLElement>(`#mode-best-${m.id}`);
      if (!el) continue;
      const best = this.save.modeBest[m.id];
      el.textContent = best ? `${this.t('common.best')}: ${best.score.toLocaleString()}` : '';
    }
  }

  private renderHighscores(): void {
    const list = this.root.querySelector<HTMLElement>('#highscores-list');
    if (list) {
      const rows = Object.values(MODES).map((m) => {
        const best = this.save.modeBest[m.id];
        return `<div class="highscore-row">
          <div class="highscore-mode" data-t="mode.${m.id}.name">${this.t(`mode.${m.id}.name`)}</div>
          <div class="highscore-value">${best ? best.score.toLocaleString() : '—'}</div>
          <div class="highscore-rank">${best ? best.rank : ''}</div>
        </div>`;
      }).join('');
      list.innerHTML = rows;
      list.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
        const key = el.getAttribute('data-t');
        if (key) el.textContent = this.t(key);
      });
    }
    const daily = this.root.querySelector<HTMLElement>('#highscores-daily');
    if (daily) {
      const dates = Object.keys(this.save.daily).sort().slice(-7).reverse();
      if (dates.length === 0) {
        daily.innerHTML = `<p class="empty-hint">${this.t('daily.none')}</p>`;
      } else {
        daily.innerHTML = `<h3>${this.t('daily.title')}</h3><ul>${dates.map((d) => {
          const rec = this.save.daily[d]!;
          return `<li><span class="daily-date">${d}</span><span class="daily-score">${rec.score.toLocaleString()}</span><span class="daily-rank">${rec.rank}</span></li>`;
        }).join('')}</ul>`;
      }
    }
  }

  private renderStats(): void {
    const grid = this.root.querySelector<HTMLElement>('#stats-grid');
    if (!grid) return;
    const s = this.save.stats;
    const acc = s.shots > 0 ? Math.round((s.hits / s.shots) * 100) : 0;
    const rows = [
      ['stats.runs', String(s.runs)],
      ['stats.totalScore', (this.save.totalXp > 0 ? '' : '')],
      ['stats.bestScore', maxBestScore(this.save).toLocaleString()],
      ['stats.bestCombo', `×${s.bestCombo}`],
      ['stats.bestStreak', String(s.bestStreak)],
      ['stats.accuracy', `${acc}%`],
      ['stats.perfect', String(s.perfectHits)],
      ['stats.kills', String(s.kills)],
      ['stats.bosses', String(s.bossesKilled)],
      ['stats.chains', String(s.chainsFired)],
      ['stats.chainStations', String(s.chainStations)],
      ['stats.collectibles', String(s.collectiblesFound)],
      ['stats.multikills', String(s.multikills)],
      ['stats.perfectRate', s.runs > 0 ? `${Math.round((s.perfectRuns / s.runs) * 100)}%` : '—'],
      ['stats.totalXp', this.save.totalXp.toLocaleString()],
      ['stats.level', `Level ${s.level}`],
      ['stats.dailyPlayed', String(s.dailyPlayed)],
    ].filter(([k]) => k !== 'stats.totalScore' || true);
    grid.innerHTML = rows.map(([k, v]) => `<div class="stat-tile"><div class="stat-tile-value">${v}</div><div class="stat-tile-label" data-t="${k}">${this.t(k)}</div></div>`).join('');
  }

  private renderProgress(): void {
    const hero = this.root.querySelector<HTMLElement>('#progress-hero');
    if (hero) {
      const xp = this.save.totalXp ?? 0;
      const { level, xpInLevel, xpNeeded } = xpInfo(xp);
      hero.innerHTML = `
        <div class="progress-hero-level"><span data-t="common.level"></span> ${level}</div>
        <div class="progress-hero-bar"><div class="progress-hero-fill" style="width:${Math.round((xpInLevel / xpNeeded) * 100)}%"></div></div>
        <div class="progress-hero-xp">${xpInLevel} / ${xpNeeded} ${this.t('common.xp')} · ${this.t('progress.next')}</div>
      `;
      hero.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
        const key = el.getAttribute('data-t');
        if (key) el.textContent = this.t(key);
      });
    }
    const grid = this.root.querySelector<HTMLElement>('#progress-grid');
    if (grid) {
      const level = this.save.stats.level;
      const skins = WEAPON_SKINS.map((sk) => this.unlockRow(sk.nameKey, sk.unlockLevel, level)).join('');
      const hairs = CROSSHAIRS.map((ch) => this.unlockRow(ch.nameKey, ch.unlockLevel, level)).join('');
      const hud = HUD_SKINS.map((h) => this.unlockRow(h.nameKey, h.unlockLevel, level)).join('');
      const achDone = Object.values(this.save.achievements).filter(Boolean).length;
      grid.innerHTML = `
        <div class="progress-group"><h3>${this.t('settings.weaponSkin')}</h3>${skins}</div>
        <div class="progress-group"><h3>${this.t('settings.crosshairSkin')}</h3>${hairs}</div>
        <div class="progress-group"><h3>${this.t('settings.hudSkin')}</h3>${hud}</div>
        <div class="progress-group"><h3>${this.t('screen.achievements.title')}</h3><div class="unlock-row ${achDone === ACHIEVEMENTS.length ? 'done' : ''}"><span>${this.t('achievements.subtitle')}: ${achDone} / ${ACHIEVEMENTS.length}</span><span>${achDone === ACHIEVEMENTS.length ? '★' : ''}</span></div></div>
      `;
    }
  }

  private renderAchievements(): void {
    const grid = this.root.querySelector<HTMLElement>('#achievements-grid');
    if (!grid) return;
    const defs = ACHIEVEMENTS;
    grid.innerHTML = defs.map((def) => {
      const done = Boolean(this.save.achievements[def.id]);
      return `<div class="achievement-card ${done ? 'done' : 'locked'}">
        <div class="achievement-icon">${done ? '★' : '🔒'}</div>
        <div class="achievement-name" data-t="${def.nameKey}">${this.t(def.nameKey)}</div>
        <div class="achievement-desc" data-t="${def.descKey}">${this.t(def.descKey)}</div>
        <div class="achievement-status">${done ? this.t('achievements.done') : this.t('achievements.progress')}</div>
      </div>`;
    }).join('');
  }

  // --------------------------------------------------------------- display
  show(id: string): void {
    this.lastScreenId = id;
    for (const section of Array.from(this.root.querySelectorAll('.screen'))) {
      const isCurrent = section.id === `screen-${id}`;
      section.classList.toggle('active', isCurrent);
      section.setAttribute('aria-hidden', String(!isCurrent));
    }
  }

  hideAll(): void {
    this.show('main');
  }

  updateLanguage(lang: Language): void {
    this.lang = lang;
    if (!this.built) return;
    // re-render all text via data-t
    this.root.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
      const key = el.getAttribute('data-t');
      if (key) el.textContent = this.t(key);
    });
    // refresh language select
    const langSelect = this.root.querySelector<HTMLSelectElement>('select[data-set="language"]');
    if (langSelect) langSelect.value = lang;
  }

  // used by AppController to re-render dynamic content after reset
  refreshFromSettings(settings: Settings): void {
    this.build({ t: this.t, lang: this.lang, save: this.save, settings, mode: { id: settings.defaultMode }, map: { id: settings.defaultMap } });
  }

  setConfirmReset(confirm: boolean): void {
    const card = this.root.querySelector<HTMLElement>('#screen-settings .settings-group:last-of-type');
    // confirm state handled via a banner inside settings group
    const banner = this.root.querySelector<HTMLElement>('#settings-confirm-banner');
    if (confirm && !banner) {
      const el = document.createElement('div');
      el.id = 'settings-confirm-banner';
      el.className = 'confirm-banner';
      el.innerHTML = `<p>${this.t('settings.resetConfirm')}</p><div class="confirm-actions"><button class="btn btn-danger" data-action="reset-save-confirm">${this.t('settings.resetConfirmBtn')}</button><button class="btn btn-ghost" data-action="reset-save-cancel">${this.t('common.cancel')}</button></div>`;
      const target = this.root.querySelector('#screen-settings .settings-group');
      if (target) target.insertAdjacentElement('afterend', el);
    } else if (!confirm && banner) {
      banner.remove();
    }
    void card;
  }

  destroy(): void {
    this.root.innerHTML = '';
  }
}

// ---------------------------------------------------------------- helpers
function xpInfo(totalXp: number): { level: number; xpInLevel: number; xpNeeded: number } {
  return xpToLevel(totalXp);
}

function maxBestScore(save: SaveData): number {
  let max = 0;
  for (const m of Object.values(save.modeBest)) {
    if (m && m.score > max) max = m.score;
  }
  return max;
}

function todayLocalDateStr(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = `${d.getMonth() + 1}`.padStart(2, '0');
  const day = `${d.getDate()}`.padStart(2, '0');
  return `${y}-${m}-${day}`;
}
