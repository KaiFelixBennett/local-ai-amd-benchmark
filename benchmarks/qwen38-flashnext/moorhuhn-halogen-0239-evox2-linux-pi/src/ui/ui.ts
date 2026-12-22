/**
 * DOM UI layer: all menus, HUD overlay, results screen. Pure view code —
 * reads STATE, emits actions through callbacks. Localization via data-i18n.
 */

import { STATE, onStateChange } from '../core/state';
import { STRINGS } from '../logic/i18n';
import { bus } from '../core/bus';
import type { HudState, RoundEndData } from '../core/bus';
import { MODES } from '../config/modes';
import { MAPS } from '../config/maps';
import { CHALLENGES, SHOP_ITEMS } from '../config/challenges';
import { levelFromXp } from '../logic/rank';

export interface UiActions {
  startGame(mode: string, map: string, seed?: string | null): void;
  resume(): void;
  restart(): void;
  quitToMenu(): void;
  toggleFullscreen(): void;
  audioUi(kind: 'click' | 'hover' | 'back' | 'unlock'): void;
  applyAudioSettings(): void;
}

type ViewName =
  | 'start'
  | 'menu'
  | 'modes'
  | 'maps'
  | 'howto'
  | 'settings'
  | 'highscores'
  | 'stats'
  | 'progress'
  | 'achievements'
  | 'results'
  | 'pause';

export class UI {
  private root: HTMLElement;
  private actions: UiActions;
  private current: ViewName = 'start';
  private hudEl!: HTMLElement;
  private views = new Map<ViewName, HTMLElement>();
  private pendingMode = 'classic';
  private popupLayer!: HTMLElement;
  private bannerEl!: HTMLElement;
  private flashEl!: HTMLElement;
  private hudRefs: Record<string, HTMLElement | null> = {};
  private hudActive = false;

  constructor(root: HTMLElement, actions: UiActions) {
    this.root = root;
    this.actions = actions;
    this.build();
    onStateChange(() => this.render());
    bus.on('hud', (s) => this.updateHud(s));
    bus.on('hud.popup', (p) => this.showPopup(p));
    bus.on('hud.banner', (b) => this.showBanner(b));
    bus.on('hud.flash', (f) => this.flash(f.color, f.alpha));
    bus.on('game.roundEnd', (d) => this.showResults(d));
    bus.on('debug.stats', (d) => this.updateDebug(d));
  }

  t(key: string, params?: Record<string, string | number>): string {
    let s = STRINGS[STATE.lang][key] ?? STRINGS['de'][key] ?? key;
    if (params) for (const [k, v] of Object.entries(params)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  }

  setInGame(): void {
    this.current = 'start';
    this.views.forEach((el) => el.classList.remove('active'));
    this.setHudActive(true);
  }

  showView(name: ViewName): void {
    this.current = name;
    this.views.forEach((el, v) => el.classList.toggle('active', v === name));
    this.renderDynamic();
  }

  private rendering = false;

  private renderDynamic(): void {
    if (this.rendering) return;
    this.rendering = true;
    try {
      this.render();
    } finally {
      this.rendering = false;
    }
  }

  setHudActive(active: boolean): void {
    this.hudActive = active;
    this.hudEl.style.display = active ? 'flex' : 'none';
    this.popupLayer.style.display = active ? 'block' : 'none';
    this.bannerEl.style.display = active ? 'block' : 'none';
    if (!active) this.flashEl.style.opacity = '0';
  }

  showPause(): void {
    this.showView('pause');
  }

  hideAll(): void {
    this.showView('start');
    this.setHudActive(false);
  }

  // =========================================================================

  rebuild(): void {
    this.build();
    this.setHudActive(this.hudActive);
    const v = this.views.get(this.current);
    if (v) v.classList.add('active');
    this.renderDynamic();
  }

  private build(): void {
    this.root.innerHTML = '';
    this.buildHud();
    this.popupLayer = el('div', 'popup-layer');
    this.root.appendChild(this.popupLayer);
    this.bannerEl = el('div', 'banner-el');
    this.bannerEl.style.display = 'none';
    this.root.appendChild(this.bannerEl);
    this.flashEl = el('div', 'flash-layer');
    this.flashEl.style.opacity = '0';
    this.root.appendChild(this.flashEl);

    const views: [ViewName, () => HTMLElement][] = [
      ['start', () => this.viewStart()],
      ['menu', () => this.viewMenu()],
      ['modes', () => this.viewModes()],
      ['maps', () => this.viewMaps()],
      ['howto', () => this.viewHowto()],
      ['settings', () => this.viewSettings()],
      ['highscores', () => this.viewHighscores()],
      ['stats', () => this.viewStats()],
      ['progress', () => this.viewProgress()],
      ['achievements', () => this.viewAchievements()],
      ['results', () => this.viewResults()],
      ['pause', () => this.viewPause()],
    ];
    for (const [name, fn] of views) {
      const v = fn();
      v.classList.add('view');
      this.views.set(name, v);
      this.root.appendChild(v);
    }
    this.showView('start');
  }

  private buildHud(): void {
    this.hudEl = el('div', 'hud');
    this.hudEl.style.display = 'none';
    const top = el('div', 'hud-top');
    const time = el('div', 'hud-time');
    const scoreBox = el('div', 'hud-score');
    const combo = el('div', 'hud-combo');
    top.append(time, scoreBox, combo);
    const bottom = el('div', 'hud-bottom');
    const event = el('div', 'hud-event');
    const challenge = el('div', 'hud-challenge');
    const boss = el('div', 'hud-boss');
    bottom.append(event, challenge, boss);
    const ammo = el('div', 'hud-ammo');
    this.hudEl.append(top, bottom, ammo);
    const debug = el('div', 'debug');
    debug.style.display = 'none';
    this.root.appendChild(this.hudEl);
    this.root.appendChild(debug);
    this.hudRefs = {
      time,
      score: scoreBox,
      combo,
      event,
      challenge,
      boss,
      ammo,
      debug,
    };
    // static structure
    time.innerHTML = `<span class="label">${this.t('hud.time')}</span><span class="value"></span><div class="timebar"><i></i></div>`;
    scoreBox.innerHTML = `<span class="label">${this.t('hud.score')}</span><span class="value"></span>`;
    combo.innerHTML = `<span class="value"></span><div class="combobar"><i></i></div>`;
    event.innerHTML = `<span class="label"></span><span class="value"></span>`;
    challenge.innerHTML = `<span></span>`;
    boss.innerHTML = `<span class="label"></span><div class="bossbar"><i></i></div>`;
    ammo.innerHTML = '';
  }

  private updateHud(s: HudState): void {
    if (!this.hudActive) return;
    const scoreV = this.hudRefs['score']!.querySelector('.value')!;
    scoreV.textContent = s.score.toLocaleString();
    const timeV = this.hudRefs['time']!.querySelector('.value')!;
    const timeBar = this.hudRefs['time']!.querySelector('.timebar i')!;
    if (s.duration > 0) {
      const m = Math.floor(s.timeLeft / 60);
      const sec = Math.floor(s.timeLeft % 60);
      timeV.textContent = `${m}:${String(sec).padStart(2, '0')}`;
      (timeBar as HTMLElement).style.width =
        `${Math.max(0, Math.min(100, (s.timeLeft / s.duration) * 100))}%`;
    } else {
      timeV.textContent = '∞';
      (timeBar as HTMLElement).style.width = '0%';
    }
    const comboV = this.hudRefs['combo']!.querySelector('.value')!;
    comboV.textContent = s.combo > 0 ? `${s.combo} × ${s.comboMult.toFixed(1)}` : '';
    (this.hudRefs['combo']!.querySelector('.combobar i') as HTMLElement).style.width =
      `${s.comboWindowFrac * 100}%`;
    const ev = this.hudRefs['event']!;
    ev.querySelector('.label')!.textContent = s.eventLabel;
    ev.querySelector('.value')!.textContent = s.eventLabel ? `${Math.ceil(s.eventTimeLeft)}s` : '';
    ev.style.visibility = s.eventLabel ? 'visible' : 'hidden';
    const ch = this.hudRefs['challenge']!;
    ch.style.visibility = s.challengeLabel ? 'visible' : 'hidden';
    ch.querySelector('span')!.textContent = s.challengeLabel ?? '';
    const bossEl = this.hudRefs['boss']!;
    if (s.bossLabel) {
      bossEl.style.visibility = 'visible';
      bossEl.querySelector('.label')!.textContent = s.bossLabel;
      (bossEl.querySelector('.bossbar i') as HTMLElement).style.width =
        `${Math.max(0, s.bossFrac) * 100}%`;
    } else bossEl.style.visibility = 'hidden';
    // ammo pips
    const ammo = this.hudRefs['ammo']!;
    ammo.innerHTML = '';
    for (let i = 0; i < s.magSize; i++) {
      const pip = el('div', 'pip' + (i < s.ammo ? ' full' : ''));
      ammo.appendChild(pip);
    }
    if (s.reloadFrac > 0) {
      const bar = el('div', 'reloadbar');
      bar.style.setProperty('--p', String(s.reloadFrac));
      ammo.appendChild(bar);
    }
    if (s.reserve !== null) {
      const r = el('div', 'reserve');
      r.textContent = `+${s.reserve}`;
      ammo.appendChild(r);
    }
    if (s.strikesMax > 0) {
      const st = el('div', 'strikes');
      st.textContent = '✕ ' + (s.strikesMax - s.strikes) + ' ' + '✕'.repeat(0);
      ammo.appendChild(st);
    }
    if (s.seedLabel) {
      const seed = el('div', 'seed');
      seed.textContent = `${this.t('hud.dailySeed')}: ${s.seedLabel}`;
      ammo.appendChild(seed);
    }
  }

  private updateDebug(d: unknown): void {
    const dbg = this.hudRefs['debug']!;
    if (!d) return;
    dbg.style.display = 'block';
    const dd = d as Record<string, string | number>;
    dbg.textContent = Object.entries(dd)
      .map(([k, v]) => `${k}: ${typeof v === 'number' ? (v.toFixed?.(2) ?? v) : v}`)
      .join('\n');
  }

  // =========================================================================
  // Views

  private viewStart(): HTMLElement {
    const v = el('div', 'view start-view');
    const title = el('h1', 'game-title', this.t('game.title'));
    const sub = el('div', 'game-subtitle', this.t('game.subtitle'));
    const press = el('button', 'btn big', this.t('title.pressStart'));
    press.onclick = () => {
      this.actions.audioUi('click');
      this.showView('menu');
    };
    v.append(title, sub, press);
    return v;
  }

  private viewMenu(): HTMLElement {
    const v = el('div', 'view menu-view');
    const h = el('h2', 'view-title', this.t('game.title'));
    const list = el('div', 'menu-list');
    const items: [string, () => void][] = [
      [this.t('nav.play'), () => this.showView('modes')],
      [this.t('nav.howto'), () => this.showView('howto')],
      [this.t('nav.tutorial'), () => this.actions.startGame('tutorial', 'nebelfenn')],
      [this.t('nav.settings'), () => this.showView('settings')],
      [this.t('nav.highscores'), () => this.showView('highscores')],
      [this.t('nav.stats'), () => this.showView('stats')],
      [this.t('nav.progress'), () => this.showView('progress')],
      [this.t('nav.achievements'), () => this.showView('achievements')],
      [this.t('nav.credits'), () => this.showView('howto')],
    ];
    items.forEach(([label, fn], i) => {
      const b = el('button', 'btn menu-item', label);
      b.onclick = () => {
        this.actions.audioUi(i === 0 ? 'click' : 'click');
        fn();
      };
      list.appendChild(b);
    });
    v.append(h, list);
    return v;
  }

  private viewModes(): HTMLElement {
    const v = el('div', 'view modes-view');
    v.appendChild(el('h2', 'view-title', this.t('nav.modeSelect')));
    const grid = el('div', 'card-grid');
    for (const id of ['classic', 'blitz', 'precision', 'endless', 'daily', 'zen']) {
      const mode = MODES[id]!;
      const unlocked = STATE.save.progress.unlockedModes.includes(id) || mode.id === 'tutorial';
      const card = el('button', 'card' + (unlocked ? '' : ' locked'));
      card.innerHTML = `<div class="card-title">${this.t('mode.' + id)}</div><div class="card-desc">${this.t('mode.' + id + '.desc')}</div>${
        unlocked ? '' : `<div class="card-badge">🔒 ${this.t('locked')}</div>`
      }`;
      if (unlocked)
        card.onclick = () => {
          this.actions.audioUi('click');
          this.pendingMode = id;
          this.showView('maps');
        };
      grid.appendChild(card);
    }
    v.appendChild(grid);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private viewMaps(): HTMLElement {
    const v = el('div', 'view maps-view');
    v.appendChild(el('h2', 'view-title', this.t('nav.mapSelect')));
    const level = levelFromXp(STATE.save.progress.xp).level;
    const grid = el('div', 'card-grid');
    for (const id of ['nebelfenn', 'sturmklippen', 'mondbbruch']) {
      const map = MAPS[id]!;
      const unlocked = STATE.save.progress.unlockedMaps.includes(id) || level >= map.unlockLevel;
      const card = el('button', 'card' + (unlocked ? '' : ' locked'));
      card.innerHTML = `<div class="card-title">${this.t('map.' + id)}</div><div class="card-desc">${this.t('map.' + id + '.desc')}</div>${
        unlocked
          ? ''
          : `<div class="card-badge">🔒 ${this.t('levelRequired', { n: map.unlockLevel })}</div>`
      }`;
      if (unlocked)
        card.onclick = () => {
          this.actions.audioUi('click');
          const seed = this.pendingMode === 'daily' ? null : null;
          this.actions.startGame(this.pendingMode, id, seed);
        };
      grid.appendChild(card);
    }
    v.appendChild(grid);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('modes');
    };
    v.appendChild(back);
    return v;
  }

  private viewHowto(): HTMLElement {
    const v = el('div', 'view text-view');
    v.appendChild(el('h2', 'view-title', this.t('howto.title')));
    const p = el('div', 'howto-text');
    p.style.whiteSpace = 'pre-line';
    p.textContent = this.t('howto.text') + '\n\n' + this.t('credits.text');
    v.appendChild(p);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private viewSettings(): HTMLElement {
    const v = el('div', 'view settings-view');
    v.appendChild(el('h2', 'view-title', this.t('nav.settings')));
    const grid = el('div', 'settings-grid');
    const s = STATE.save.settings;
    const slider = (
      label: string,
      key:
        | 'masterVolume'
        | 'musicVolume'
        | 'sfxVolume'
        | 'ambientVolume'
        | 'shakeIntensity'
        | 'particleDensity'
        | 'crosshairSize',
      min = 0,
      max = 1,
    ) => {
      const row = el('div', 'setting-row');
      row.appendChild(el('span', 'setting-label', this.t(label)));
      const input = document.createElement('input');
      input.type = 'range';
      input.min = String(min);
      input.max = String(max);
      input.step = '0.05';
      input.value = String(s[key]);
      input.oninput = () => {
        (s as unknown as Record<string, number>)[key] = parseFloat(input.value);
        this.actions.applyAudioSettings();
      };
      input.onchange = () => {
        (s as unknown as Record<string, number>)[key] = parseFloat(input.value);
        this.actions.applyAudioSettings();
      };
      row.appendChild(input);
      return row;
    };
    grid.appendChild(slider('settings.master', 'masterVolume'));
    grid.appendChild(slider('settings.music', 'musicVolume'));
    grid.appendChild(slider('settings.sfx', 'sfxVolume'));
    grid.appendChild(slider('settings.ambient', 'ambientVolume'));
    grid.appendChild(slider('settings.shake', 'shakeIntensity'));
    grid.appendChild(slider('settings.particles', 'particleDensity'));
    grid.appendChild(slider('settings.crosshairSize', 'crosshairSize', 0.7, 2));

    const toggle = (
      label: string,
      key:
        'colorblindMode' | 'highContrastHits' | 'reducedMotion' | 'reducedFlashes' | 'fullscreen',
    ) => {
      const row = el('div', 'setting-row');
      row.appendChild(el('span', 'setting-label', this.t(label)));
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.checked = s[key];
      input.onchange = () => {
        s[key] = input.checked;
        if (key === 'fullscreen' && input.checked) this.actions.toggleFullscreen();
      };
      row.appendChild(input);
      return row;
    };
    grid.appendChild(toggle('settings.colorblind', 'colorblindMode'));
    grid.appendChild(toggle('settings.contrast', 'highContrastHits'));
    grid.appendChild(toggle('settings.reducedMotion', 'reducedMotion'));
    grid.appendChild(toggle('settings.reducedFlashes', 'reducedFlashes'));
    grid.appendChild(toggle('settings.fullscreen', 'fullscreen'));

    const pick = (label: string, key: 'quality' | 'language', options: [string, string][]) => {
      const row = el('div', 'setting-row');
      row.appendChild(el('span', 'setting-label', this.t(label)));
      const sel = document.createElement('select');
      for (const [val, lbl] of options) {
        const o = document.createElement('option');
        o.value = val;
        o.textContent = this.t(lbl);
        sel.appendChild(o);
      }
      sel.value = s[key];
      sel.onchange = () => {
        (s as unknown as Record<string, string>)[key] = sel.value;
        this.actions.applyAudioSettings();
      };
      row.appendChild(sel);
      return row;
    };
    grid.appendChild(
      pick('settings.quality', 'quality', [
        ['low', 'settings.quality.low'],
        ['medium', 'settings.quality.medium'],
        ['high', 'settings.quality.high'],
      ]),
    );
    grid.appendChild(
      pick('settings.language', 'language', [
        ['auto', 'auto'],
        ['de', 'Deutsch'],
        ['en', 'English'],
      ]),
    );

    v.appendChild(grid);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private viewHighscores(): HTMLElement {
    const v = el('div', 'view text-view');
    v.appendChild(el('h2', 'view-title', this.t('nav.highscores')));
    const body = el('div', 'hs-body');
    for (const [mode, entries] of Object.entries(STATE.save.highscores)) {
      if (!entries || entries.length === 0) continue;
      body.appendChild(el('div', 'hs-mode', this.t('mode.' + mode)));
      for (const e of entries.slice(0, 5)) {
        const row = el('div', 'hs-row');
        row.innerHTML = `<span class="hs-rank">${e.rank}</span><span class="hs-score">${e.score.toLocaleString()}</span><span class="hs-date">${e.date.slice(0, 10)}</span>`;
        body.appendChild(row);
      }
    }
    if (!body.children.length) body.appendChild(el('div', 'empty', '—'));
    v.appendChild(body);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private viewStats(): HTMLElement {
    const v = el('div', 'view text-view');
    v.appendChild(el('h2', 'view-title', this.t('nav.stats')));
    const t = STATE.save.progress.totals;
    const grid = el('div', 'stat-grid');
    const rows: [string, string][] = [
      [this.t('stats.rounds'), String(t.rounds)],
      [this.t('stats.score'), t.score.toLocaleString()],
      [this.t('stats.kills'), String(t.kills)],
      [this.t('stats.perfect'), String(t.perfectHits)],
      [
        this.t('stats.accuracy'),
        t.accuracyRounds ? ((t.accuracySum / t.accuracyRounds) * 100).toFixed(1) + '%' : '—',
      ],
      [this.t('stats.bestCombo'), String(t.bestCombo)],
      [this.t('stats.chains'), String(t.chainsCompleted)],
      [this.t('stats.bosses'), String(t.bossesDefeated)],
    ];
    for (const [k, val] of rows) {
      const row = el('div', 'stat-row');
      row.innerHTML = `<span class="k"></span><span class="v"></span>`;
      row.querySelector('.k')!.textContent = k;
      row.querySelector('.v')!.textContent = val;
      grid.appendChild(row);
    }
    v.appendChild(grid);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private viewProgress(): HTMLElement {
    const v = el('div', 'view text-view');
    v.appendChild(el('h2', 'view-title', this.t('nav.progress')));
    const lv = levelFromXp(STATE.save.progress.xp);
    const top = el('div', 'progress-top');
    top.innerHTML = `<div class="lvl">${this.t('progress.level', { n: lv.level })}</div><div class="xp">${this.t('progress.xp', { xp: lv.xpIntoLevel, need: lv.xpNeeded })}</div><div class="feathers">🪶 ${this.t('progress.feathers', { n: STATE.save.progress.feathers })}</div>`;
    const bar = el('div', 'xpbar');
    bar.innerHTML = `<i style="width:${Math.min(100, (lv.xpIntoLevel / lv.xpNeeded) * 100)}%"></i>`;
    v.append(top, bar);
    const shop = el('div', 'shop-grid');
    for (const item of SHOP_ITEMS) {
      const owned =
        item.kind === 'crosshair'
          ? STATE.save.progress.unlockedCrosshairs.includes(item.id)
          : item.kind === 'hud'
            ? STATE.save.progress.unlockedHudThemes.includes(item.id)
            : STATE.save.progress.unlockedWeaponSkins.includes(item.id);
      const card = el('button', 'card shop-card');
      const unlocked = STATE.save.progress.xp >= 0 && item.unlockLevel <= lv.level;
      card.innerHTML = `<div class="card-title">${this.t(item.nameKey)}</div>${
        owned
          ? `<div class="card-badge owned">${this.t('equipped')}</div>`
          : unlocked
            ? `<div class="card-badge">${this.t('buy', { n: item.cost })}</div>`
            : `<div class="card-badge">🔒 ${this.t('levelRequired', { n: item.unlockLevel })}</div>`
      }`;
      card.onclick = () => {
        if (!unlocked || owned) return;
        if (STATE.save.progress.feathers < item.cost) return;
        STATE.save.progress.feathers -= item.cost;
        (item.kind === 'crosshair'
          ? STATE.save.progress.unlockedCrosshairs
          : item.kind === 'hud'
            ? STATE.save.progress.unlockedHudThemes
            : STATE.save.progress.unlockedWeaponSkins
        ).push(item.id);
        this.actions.audioUi('unlock');
        this.render();
      };
      shop.appendChild(card);
    }
    v.appendChild(shop);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private viewAchievements(): HTMLElement {
    const v = el('div', 'view text-view');
    v.appendChild(el('h2', 'view-title', this.t('achievements.title')));
    const grid = el('div', 'ach-list');
    for (const ch of CHALLENGES) {
      const done = STATE.save.progress.completedChallenges.includes(ch.id);
      const row = el('div', 'ach-row' + (done ? ' done' : ''));
      row.innerHTML = `<span class="ach-check">${done ? '✔' : '○'}</span><span class="ach-name"></span><span class="ach-desc"></span>`;
      row.querySelector('.ach-name')!.textContent = this.t(ch.nameKey);
      row.querySelector('.ach-desc')!.textContent = this.t(ch.descKey);
      grid.appendChild(row);
    }
    v.appendChild(grid);
    const back = el('button', 'btn back', this.t('nav.back'));
    back.onclick = () => {
      this.actions.audioUi('back');
      this.showView('menu');
    };
    v.appendChild(back);
    return v;
  }

  private resultsData: RoundEndData | null = null;

  private viewResults(): HTMLElement {
    const v = el('div', 'view text-view results-view');
    v.appendChild(el('h2', 'view-title', this.t('result.title')));
    const rank = el('div', 'rank big');
    const rows = el('div', 'result-grid');
    const body = el('div', 'result-body');
    body.append(rank, rows);
    v.appendChild(body);
    const buttons = el('div', 'btn-row');
    const again = el('button', 'btn', this.t('menu.newRound'));
    again.onclick = () => {
      this.actions.audioUi('click');
      this.actions.restart();
    };
    const menu = el('button', 'btn', this.t('nav.quit'));
    menu.onclick = () => {
      this.actions.audioUi('back');
      this.actions.quitToMenu();
    };
    buttons.append(again, menu);
    v.appendChild(buttons);
    this.resultsRefs = { rank, rows, v };
    return v;
  }

  private resultsRefs: { rank: HTMLElement; rows: HTMLElement; v: HTMLElement } | null = null;

  private showResults(d: RoundEndData): void {
    this.resultsData = d;
    this.setHudActive(false);
    this.showView('results');
  }

  private viewPause(): HTMLElement {
    const v = el('div', 'view text-view pause-view');
    v.appendChild(el('h2', 'view-title', this.t('pause.title')));
    const row = el('div', 'btn-row');
    const resume = el('button', 'btn big', this.t('pause.resume'));
    resume.onclick = () => {
      this.actions.audioUi('click');
      this.actions.resume();
    };
    const restart = el('button', 'btn', this.t('pause.restart'));
    restart.onclick = () => {
      this.actions.audioUi('click');
      this.actions.restart();
    };
    const quit = el('button', 'btn danger', this.t('pause.quit'));
    quit.onclick = () => {
      this.actions.audioUi('back');
      this.actions.quitToMenu();
    };
    row.append(resume, restart, quit);
    v.appendChild(row);
    return v;
  }

  private render(): void {
    if (this.current === 'settings') this.showView('settings');
    if (this.current === 'highscores') this.showView('highscores');
    if (this.current === 'stats') this.showView('stats');
    if (this.current === 'progress') this.showView('progress');
    if (this.current === 'achievements') this.showView('achievements');
    // Re-apply static labels on language change
    const v = this.views.get(this.current);
    if (!v) return;
    v.querySelectorAll<HTMLElement>('.view-title').forEach((e) => {
      const label = e.textContent ?? '';
      if (label) e.textContent = this.t(this.keyForLabel(label));
    });
    const d = this.resultsData;
    if (this.current === 'results' && d) {
      const s = d.summary as Record<string, number | string | Record<string, number>>;
      const gr = this.resultsRefs?.rows;
      if (!gr || !this.resultsRefs) return;
      this.resultsRefs.rank.textContent = `Rang ${s['rank']}`;
      this.resultsRefs.rank.className = 'rank big rank-' + String(s['rank']).toLowerCase();
      const rowsHtml = [
        [this.t('result.score'), String((s['score'] as number).toLocaleString())],
        [this.t('result.hits'), String(s['hits'])],
        [this.t('result.misses'), String(s['misses'])],
        [this.t('result.shots'), String(s['shots'])],
        [this.t('result.accuracy'), ((s['accuracy'] as number) * 100).toFixed(1) + '%'],
        [this.t('result.perfect'), String(s['perfectHits'])],
        [this.t('result.bestCombo'), String(s['bestCombo'])],
        [this.t('result.reaction'), Math.round(s['avgReactionMs'] as number) + ' ms'],
        [this.t('result.eventBonuses'), String(s['eventBonuses'])],
        [
          this.t('result.personalBest'),
          d.seedLabel
            ? `🌱 ${(s['newBest'] as number).toLocaleString()}`
            : (s['newBest'] as number).toLocaleString(),
        ],
      ];
      gr.innerHTML = rowsHtml
        .map(
          ([k, val]) => `<div class="res-row"><span>${k}</span><span class="v">${val}</span></div>`,
        )
        .join('');
      if (s['personalBest']) {
        const rec = el('div', 'new-record', this.t('result.newRecord'));
        gr.prepend(rec);
      }
      void d;
    }
  }

  private keyForLabel(label: string): string {
    for (const lang of ['de', 'en'] as const) {
      for (const [k, v] of Object.entries(STRINGS[lang])) {
        if (v === label) return k;
      }
    }
    return label;
  }

  // =========================================================================
  // Popups & banners

  private showPopup(p: { text: string; kind: string; sx?: number; sy?: number }): void {
    if (!this.hudActive) return;
    const el2 = el('div', 'popup popup-' + p.kind, p.text);
    el2.style.left = (p.sx ?? window.innerWidth / 2) + 'px';
    el2.style.top = (p.sy ?? window.innerHeight / 2) + 'px';
    this.popupLayer.appendChild(el2);
    setTimeout(() => el2.remove(), 900);
  }

  private bannerTimer: ReturnType<typeof setTimeout> | null = null;

  private showBanner(b: { text: string; sub?: string; kind: string }): void {
    this.bannerEl.innerHTML = `<div class="banner-main b-${b.kind}">${b.text}</div>${b.sub ? `<div class="banner-sub">${b.sub}</div>` : ''}`;
    this.bannerEl.classList.add('show');
    if (this.bannerTimer) clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => this.bannerEl.classList.remove('show'), 2600);
  }

  private flash(color: number, alpha: number): void {
    const hex = '#' + color.toString(16).padStart(6, '0');
    this.flashEl.style.background = hex;
    this.flashEl.style.opacity = String(alpha);
    setTimeout(() => (this.flashEl.style.opacity = '0'), 120);
  }
}

function el(tag: string, cls: string, text?: string): HTMLElement {
  const e = document.createElement(tag);
  e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}
