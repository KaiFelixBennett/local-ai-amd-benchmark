/** Menu flow: title, mode/map selection, pause menu, results screen. */

import { el, button, clear, formatScore, formatTime, stat, meter } from './domKit';
import type { I18n } from '../i18n';
import type { SaveStore } from '../save/storage';
import type { AudioDirector } from '../audio/AudioDirector';
import { MODES } from '../config/modes';
import { MAPS, MAP_IDS } from '../config/maps';
import { UNLOCKS } from '../config/balance';
import { rankColor } from '../systems/rank';
import { xpToNextLevel } from '../systems/roundReward';
import type { GameModeId, MapId } from '../core/types';
import type { RoundOutcome } from '../game/round/RoundController';
import type { RoundLaunchOptions } from '../game/gameContext';
import {
  buildChallengesPanel,
  buildCreditsPanel,
  buildFieldGuidePanel,
  buildHowtoPanel,
  buildProgressPanel,
  buildScoresPanel,
  buildSettingsPanel,
  buildStatsPanel,
  buildTutorialPanel,
  type PanelCtx,
} from './panels';

export interface ScreensCallbacks {
  launch(opts: RoundLaunchOptions): void;
  restartRound(): void;
  resumeRound(): void;
  quitRound(): void;
  discardRound(): void;
  onMenuShown(mapId: MapId): void;
}

export type ViewId =
  | 'title'
  | 'modes'
  | 'maps'
  | 'howto'
  | 'tutorial'
  | 'settings'
  | 'stats'
  | 'progress'
  | 'scores'
  | 'challenges'
  | 'guide'
  | 'credits'
  | 'results';

export class Screens {
  readonly root: HTMLElement;
  private header!: HTMLElement;
  private body!: HTMLElement;
  private pauseOverlay!: HTMLElement;
  private current: ViewId = 'title';
  private pendingMode: GameModeId = 'classic';
  private lastOutcome: RoundOutcome | null = null;
  private panelCtx: PanelCtx;

  constructor(
    private i18n: I18n,
    private save: SaveStore,
    private audio: AudioDirector,
    private cb: ScreensCallbacks,
  ) {
    this.root = el('div', { class: 'screens' });
    this.panelCtx = {
      i18n,
      save,
      audio,
      onChanged: () => this.render(),
    };
    this.build();
    this.i18n.subscribe(() => this.render());
  }

  private build(): void {
    this.header = el('header', { class: 'screen-header' });
    this.body = el('div', { class: 'screen-body' });
    this.pauseOverlay = el('div', { class: 'pause-menu', hidden: true });
    this.root.append(this.header, this.body, this.pauseOverlay);
  }

  get view(): ViewId {
    return this.current;
  }

  get menuVisible(): boolean {
    return this.current !== 'results' || this.lastOutcome === null;
  }

  show(view: ViewId): void {
    this.current = view;
    this.hidePause();
    this.root.classList.remove('is-hidden');
    this.render();
    if (view !== 'results') {
      this.cb.onMenuShown(this.save.state.progress ? this.lastMap() : 'nebelmoor');
    }
  }

  private lastMap(): MapId {
    return this.pendingMapId ?? 'nebelmoor';
  }

  private pendingMapId: MapId = 'nebelmoor';

  render(): void {
    clear(this.header);
    clear(this.body);
    const t = (key: string) => this.i18n.t(key);
    const progress = this.save.state.progress;
    const level = xpToNextLevel(progress.xp);

    this.header.append(
      el('div', { class: 'brand' }, [
        el('div', { class: 'brand-title', text: t('app.title') }),
        el('div', { class: 'brand-sub', text: t('app.tagline') }),
      ]),
      el('div', { class: 'profile' }, [
        el('span', { class: 'pill', text: `${t('common.level')} ${level.level}` }),
        el('span', { class: 'pill pill-coins', text: `${progress.coins} 💰` }),
        el('button', {
          class: 'pill pill-lang',
          type: 'button',
          text: this.i18n.lang.toUpperCase(),
          onclick: '',
        }),
      ]),
    );
    const langBtn = this.header.querySelector('.pill-lang');
    langBtn?.addEventListener('click', () => {
      const next = this.i18n.lang === 'de' ? 'en' : 'de';
      this.save.updateSettings({ lang: next });
      this.i18n.setLang(next);
    });

    switch (this.current) {
      case 'title':
        this.renderTitle();
        break;
      case 'modes':
        this.renderModes();
        break;
      case 'maps':
        this.renderMaps();
        break;
      case 'results':
        this.renderResults();
        break;
      case 'howto':
        this.renderPanel(t('menu.howto'), buildHowtoPanel(this.panelCtx));
        break;
      case 'tutorial':
        this.renderPanel(t('tutorial.title'), buildTutorialPanel(this.panelCtx));
        break;
      case 'settings':
        this.renderPanel(t('settings.title'), buildSettingsPanel(this.panelCtx));
        break;
      case 'stats':
        this.renderPanel(t('stats.title'), buildStatsPanel(this.panelCtx));
        break;
      case 'progress':
        this.renderPanel(t('progress.title'), buildProgressPanel(this.panelCtx));
        break;
      case 'scores':
        this.renderPanel(t('scores.title'), buildScoresPanel(this.panelCtx));
        break;
      case 'challenges':
        this.renderPanel(t('menu.challenges'), buildChallengesPanel(this.panelCtx));
        break;
      case 'guide':
        this.renderPanel(t('menu.fieldguide'), buildFieldGuidePanel(this.panelCtx));
        break;
      case 'credits':
        this.renderPanel(t('credits.title'), buildCreditsPanel(this.panelCtx));
        break;
    }
  }

  private renderPanel(title: string, panel: HTMLElement): void {
    const t = (key: string) => this.i18n.t(key);
    this.body.appendChild(
      el('div', { class: 'card card-panel' }, [
        el('div', { class: 'card-head' }, [
          el('h2', { class: 'card-title', text: title }),
          button(t('menu.back'), () => this.show('title'), { icon: '←' }),
        ]),
        panel,
      ]),
    );
  }

  private renderTitle(): void {
    const t = (key: string) => this.i18n.t(key);
    const progress = this.save.state.progress;
    const hero = el('div', { class: 'hero' }, [
      el('p', { class: 'hero-kicker', text: t('app.subtitle') }),
      el('h1', { class: 'hero-title', text: t('app.title') }),
      el('p', { class: 'hero-blurb', text: t('app.tagline') }),
      el('div', { class: 'hero-actions' }, [
        button(t('menu.play'), () => this.show('modes'), { variant: 'primary', icon: '🎯' }),
        el('span', { class: 'hero-hint', text: t('app.pressStart') }),
      ]),
      el('div', { class: 'hero-meta' }, [
        el('span', { class: 'mini-chip', text: `${t('common.level')} ${this.save.levelForXp(progress.xp)}` }),
        el('span', { class: 'mini-chip', text: `${t('common.best')} ${formatScore(this.save.state.stats.bestScore)}` }),
        el('span', { class: 'mini-chip', text: t('menu.challenges') }),
      ]),
    ]);
    const menu = el('nav', { class: 'menu-tiles' }, [
      button(t('menu.howto'), () => this.show('howto'), { icon: '📖' }),
      button(t('menu.fieldguide'), () => this.show('guide'), { icon: '🔎' }),
      button(t('menu.challenges'), () => this.show('challenges'), { icon: '🏅' }),
      button(t('menu.highscores'), () => this.show('scores'), { icon: '🏆' }),
      button(t('menu.stats'), () => this.show('stats'), { icon: '📊' }),
      button(t('menu.progress'), () => this.show('progress'), { icon: '💰' }),
      button(t('menu.settings'), () => this.show('settings'), { icon: '⚙️' }),
      button(t('menu.credits'), () => this.show('credits'), { icon: '✨' }),
    ]);
    const card = el('div', { class: 'card card-title' }, [hero, menu]);
    this.body.appendChild(card);
    if (!progress.tutorialSeen) {
      this.body.appendChild(
        el('div', { class: 'card card-cta' }, [
          el('h3', { text: t('tutorial.title') }),
          el('p', { text: t('tutorial.intro') }),
          el('div', { class: 'btn-row' }, [
            button(t('tutorial.go'), () => this.show('tutorial'), { variant: 'primary' }),
            button(t('tutorial.skip'), () => {
              this.save.markTutorialSeen();
              this.render();
            }),
          ]),
        ]),
      );
    }
  }

  private renderModes(): void {
    const t = (key: string) => this.i18n.t(key);
    const level = this.save.state.progress.level;
    const grid = el('div', { class: 'card-grid' });
    for (const mode of Object.values(MODES)) {
      const unlocked = level >= mode.unlockLevel;
      const card = el('div', { class: `tile${unlocked ? '' : ' is-locked'}` }, [
        el('div', { class: 'tile-icon', text: mode.icon }),
        el('div', { class: 'tile-title', text: t(mode.nameKey) }),
        el('div', { class: 'tile-blurb', text: t(mode.blurbKey) }),
        el('div', { class: 'tile-meta' }, [
          el('span', {
            class: 'mini-chip',
            text: mode.timeLimit === 'fixed' ? `${mode.durationSec}s` : t('menu.durationEndless'),
          }),
          el('span', { class: 'mini-chip', text: `${t('menu.difficulty')} ${mode.difficultyStart.toFixed(2)}` }),
        ]),
        unlocked
          ? button(t('menu.select'), () => {
              this.pendingMode = mode.id;
              this.audio.play('uiSelect');
              this.show('maps');
            }, { variant: 'primary' })
          : el('div', { class: 'tile-lock', text: this.i18n.t('menu.locked', { level: mode.unlockLevel }) }),
      ]);
      grid.appendChild(card);
    }
    this.body.append(
      el('div', { class: 'card-head' }, [
        el('h2', { class: 'card-title', text: t('menu.mode') }),
        button(t('menu.back'), () => this.show('title'), { icon: '←' }),
      ]),
      grid,
    );
  }

  private renderMaps(): void {
    const t = (key: string) => this.i18n.t(key);
    const level = this.save.state.progress.level;
    const grid = el('div', { class: 'card-grid' });
    for (const mapId of MAP_IDS) {
      const map = MAPS[mapId];
      const unlocked = level >= UNLOCKS.mapUnlockLevel[mapId];
      grid.appendChild(
        el('div', { class: `tile tile-map${unlocked ? '' : ' is-locked'}`, style: `--accent:${map.palette.accent}` }, [
          el('div', { class: 'tile-icon', text: map.icon }),
          el('div', { class: 'tile-title', text: t(map.nameKey) }),
          el('div', { class: 'tile-blurb', text: t(map.blurbKey) }),
          el('div', { class: 'tile-meta' }, [
            el('span', { class: 'mini-chip', text: t(`map.${mapId}.blurb`).slice(0, 28) + '…' }),
          ]),
          unlocked
            ? button(t('menu.start'), () => {
                this.pendingMapId = mapId;
                this.audio.play('uiSelect');
                this.cb.launch({ mode: this.pendingMode, map: mapId, daily: this.pendingMode === 'daily' });
              }, { variant: 'primary' })
            : el('div', { class: 'tile-lock', text: this.i18n.t('menu.locked', { level: UNLOCKS.mapUnlockLevel[mapId] }) }),
        ]),
      );
    }
    this.body.append(
      el('div', { class: 'card-head' }, [
        el('h2', { class: 'card-title', text: `${t('menu.map')} · ${t(MODES[this.pendingMode].nameKey)}` }),
        button(t('menu.back'), () => this.show('modes'), { icon: '←' }),
      ]),
      grid,
    );
  }

  // ---------------------------------------------------------------------------
  // pause
  // ---------------------------------------------------------------------------

  showPause(): void {
    const t = (key: string) => this.i18n.t(key);
    clear(this.pauseOverlay);
    // the screens layer is hidden during a round; the pause menu lives there,
    // so bring it back but suppress the menu chrome behind the overlay
    this.root.classList.remove('is-hidden');
    this.root.classList.add('is-paused');
    this.pauseOverlay.hidden = false;
    this.pauseOverlay.appendChild(
      el('div', { class: 'card card-pause' }, [
        el('h2', { text: t('menu.pause.title') }),
        el('div', { class: 'btn-stack' }, [
          button(t('menu.resume'), () => {
            this.audio.play('uiSelect');
            this.cb.resumeRound();
            this.enterRound();
          }, { variant: 'primary', icon: '▶' }),
          button(t('menu.restart'), () => {
            this.audio.play('uiSelect');
            this.hidePause();
            this.cb.restartRound();
          }, { icon: '↻' }),
          button(t('menu.settings'), () => {
            this.hidePause();
            this.cb.discardRound();
            this.show('settings');
          }, { icon: '⚙️' }),
          button(t('menu.abort'), () => {
            this.audio.play('uiBack');
            this.hidePause();
            this.cb.quitRound();
          }, { variant: 'danger', icon: '✕' }),
        ]),
        el('p', { class: 'hint', text: t('howto.pauseKey') }),
      ]),
    );
  }

  hidePause(): void {
    this.pauseOverlay.hidden = true;
    this.root.classList.remove('is-paused');
  }

  /** Hide all DOM screens again while a round runs (resume from pause, launch). */
  enterRound(): void {
    this.hidePause();
    this.root.classList.add('is-hidden');
  }

  // ---------------------------------------------------------------------------
  // results
  // ---------------------------------------------------------------------------

  showResults(outcome: RoundOutcome): void {
    this.lastOutcome = outcome;
    this.current = 'results';
    this.hidePause();
    this.root.classList.remove('is-hidden');
    this.render();
  }

  private renderResults(): void {
    const t = (key: string) => this.i18n.t(key);
    const outcome = this.lastOutcome;
    if (!outcome) {
      this.show('title');
      return;
    }
    const m = outcome.metrics;
    const rank = outcome.rank;
    const rewards = outcome.rewards;
    const summary = outcome.saveSummary;

    const head = el('div', { class: 'result-head' }, [
      el('div', { class: 'rank', style: `color:${rankColor(rank.rank)}`, text: rank.rank }),
      el('div', { class: 'result-score', text: formatScore(outcome.score) }),
      el('div', { class: 'result-sub', text: `${t(MODES[outcome.mode].nameKey)} · ${t(MAPS[outcome.map].nameKey)} · #${outcome.seed.toString(36).toUpperCase()}` }),
      el('div', { class: 'rank-meter' }, [
        meter(rank.progress, rankColor(rank.rank), `${t('results.rank')} ${rank.rank}`),
        el('div', {
          class: 'rank-next',
          text: rank.nextRank ? `${rank.nextRank} ab ${formatScore(rank.nextAt ?? 0)}` : t('progress.maxLevel'),
        }),
      ]),
    ]);

    const stats = el('div', { class: 'stat-grid' });
    stats.append(
      stat(t('results.hits'), String(m.hits)),
      stat(t('results.misses'), String(m.misses)),
      stat(t('results.accuracy'), `${(m.accuracy * 100).toFixed(1)}%`),
      stat(t('results.perfect'), String(m.perfectHits)),
      stat(t('results.maxCombo'), String(m.maxCombo)),
      stat(t('common.time'), formatTime(m.timeSec)),
      stat(t('results.bossesDefeated'), String(m.bossKills)),
      stat(t('results.chainBonus'), String(outcome.chainRewardScore)),
      stat(t('results.secretsFound'), String(m.secretsFound)),
      stat(t('hud.longshot'), String(m.longshots)),
      stat(t('hud.trickshot'), String(m.trickshots)),
      stat(t('howto.env'), String(m.envHits)),
    );

    const rewardsCard = el('div', { class: 'card card-rewards' }, [
      el('h3', { text: t('results.xpGained') }),
      el('div', { class: 'reward-row' }, [
        el('span', { class: 'reward-xp', text: `+${rewards.xp} XP` }),
        el('span', { class: 'reward-coins', text: `+${rewards.coins} 💰` }),
      ]),
      el('div', { class: 'reward-breakdown' }, rewards.breakdown.map((b) => el('div', { class: 'breakdown-row' }, [el('span', { text: t(b.key) }), el('span', { text: String(b.value) })]))),
      summary.levelUp
        ? el('div', { class: 'levelup', text: this.i18n.t('results.levelUp', { level: summary.newLevel }) })
        : null,
      summary.isNewRecord
        ? el('div', { class: 'newrecord', text: `${t('results.newRecord')} · ${formatScore(summary.personalBest)}` })
        : el('div', { class: 'hint', text: `${t('results.personalBest')} ${formatScore(summary.personalBest)}` }),
    ]);

    const breakdownPairs: [string, string][] = [
      ['results.hits', String(m.hits)],
      ['results.perfect', String(m.perfectHits)],
      ['hud.longshot', String(m.longshots)],
      ['hud.trickshot', String(m.trickshots)],
      ['results.maxCombo', String(m.maxCombo)],
      ['results.eventBonus', String(m.eventsSeen)],
      ['howto.env', String(m.envHits)],
      ['results.chainBonus', formatScore(outcome.chainRewardScore)],
    ];
    const breakdown = el('div', { class: 'card card-breakdown' }, [
      el('h3', { text: t('results.breakdown') }),
      el('div', { class: 'breakdown-list' }, breakdownPairs.map(([key, value]) =>
        el('div', { class: 'breakdown-row' }, [el('span', { text: t(key) }), el('span', { text: value })]),
      )),
    ]);

    const unlockList = el('div', { class: 'card card-unlocks' });
    if (outcome.newChallenges.length > 0) {
      unlockList.appendChild(el('h3', { text: t('results.challenges') }));
      unlockList.appendChild(
        el('div', { class: 'chip-list' }, outcome.newChallenges.map((id) => el('span', { class: 'mini-chip is-new', text: `🏅 ${t(`chal.${id.replace('chal.', '')}`)}` }))),
      );
    }
    if (outcome.newAchievements.length > 0) {
      unlockList.appendChild(el('h3', { text: t('results.achievements') }));
      unlockList.appendChild(
        el('div', { class: 'chip-list' }, outcome.newAchievements.map((id) => el('span', { class: 'mini-chip is-new', text: `🏆 ${t(`ach.${id.replace('ach.', '')}`)}` }))),
      );
    }

    const actions = el('div', { class: 'btn-row btn-row-results' }, [
      button(t('results.retry'), () => this.cb.restartRound(), { variant: 'primary', icon: '↻' }),
      button(t('results.next'), () => this.show('maps'), { icon: '➡' }),
      button(t('results.menu'), () => this.show('title'), { icon: '🏠' }),
    ]);

    this.body.append(el('div', { class: 'card card-results' }, [head, stats, rewardsCard, breakdown, unlockList, actions]));
  }

  setPausedUI(isPaused: boolean): void {
    if (isPaused) this.showPause();
    else this.hidePause();
  }
}


