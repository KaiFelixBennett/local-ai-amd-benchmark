/**
 * UI-Verkabelung: Navigation, Modus-/Kartenauswahl, Einstellungen, Highscores,
 * Statistik, Fortschritt, Erfolge, Herausforderungen, Credits und Pause.
 */
import { ACHIEVEMENTS, MODE_ORDER, MODES, MAP_ORDER, TARGETS, UNLOCKS } from '../core/config';
import {
  applyTranslations,
  detectLocale,
  formatNumber,
  formatPercent,
  formatTime,
  onLocaleChange,
  setLocale,
  t,
  tLoose,
} from '../core/localization';
import {
  findUnlock,
  isUnlocked,
  purchase,
  selectCosmetic,
  unlockAvailableByLevel,
  xpProgressInLevel,
} from '../core/progress';
import { achievementProgress } from '../core/achievements';
import { activeChallengeDefs, challengeProgressFor } from '../core/challenges';
import { todayKey } from '../core/daily';
import { bestFor, highscoreKey } from '../core/savegame';
import { DEFAULT_SETTINGS, exportSave, importSave, resetSave } from '../core/savegame';
import { MAPS } from '../render/maps';
import { CROSSHAIR_COLORS, CROSSHAIR_STYLES, WEAPON_SKINS } from '../render/textures';
import type { App } from '../game/app';
import type { MapId, ModeId } from '../core/types';
import { showResults } from './results';

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Element #${id} fehlt`);
  return el;
};
const inputEl = (id: string): HTMLInputElement => $(id) as HTMLInputElement;
const selectEl = (id: string): HTMLSelectElement => $(id) as HTMLSelectElement;

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className = '',
  text?: string,
): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
}

function unlockFor(type: 'map' | 'mode', id: string): string | null {
  const u = UNLOCKS.find((x) => x.type === type && x.id === `${type}_${id}`);
  return u ? u.id : null;
}

export function isModeUnlocked(app: App, id: ModeId): boolean {
  const key = unlockFor('mode', id);
  return key ? isUnlocked(app.save, key) : true;
}

export function isMapUnlocked(app: App, id: MapId): boolean {
  const key = unlockFor('map', id);
  return key ? isUnlocked(app.save, key) : true;
}

export function unlockLevelFor(type: 'map' | 'mode', id: string): number {
  const key = unlockFor(type, id);
  const def = key ? findUnlock(key) : undefined;
  return def ? def.level : 1;
}

type Selection = {
  mode: ModeId;
  map: MapId;
};

const COSMETIC_TYPES: ('crosshair' | 'hud' | 'weapon')[] = ['crosshair', 'hud', 'weapon'];
function isCosmeticType(ty: string): ty is 'crosshair' | 'hud' | 'weapon' {
  return COSMETIC_TYPES.includes(ty as 'crosshair' | 'hud' | 'weapon');
}

const selection: Selection = { mode: 'classic', map: 'mistmoor' };

export function initUi(app: App): void {
  app.applyBodyFlags();
  applyTranslations(document);
  syncLocaleSelect(app);

  // ---------------------------------------------------------- Titel
  $('btn-title-start').addEventListener('click', () => {
    void app.audio.unlock();
    app.audio.play('uiClick');
    app.audio.startMusic('menu', 0.4);
    app.navigate('menu');
    renderMenuStatus(app);
  });

  // ---------------------------------------------------------- Hauptmenü
  const click = (id: string, fn: () => void): void => {
    $(id).addEventListener('click', () => {
      void app.audio.unlock();
      app.audio.play('uiClick');
      fn();
    });
  };
  const hover = (): void => {
    document.querySelectorAll<HTMLButtonElement>('#ui button').forEach((b) => {
      if (b.dataset.hover) return;
      b.dataset.hover = '1';
      b.addEventListener('mouseenter', () => {
        app.audio.play('uiHover', { volume: 0.5 });
      });
    });
  };
  hover();
  const refreshHover = (): void => {
    hover();
  };

  click('btn-play', () => {
    renderPlay(app);
    app.navigate('play');
  });
  click('btn-tutorial', () => {
    app.startRound({ mode: 'classic', map: 'mistmoor', seed: 20240, tutorial: true });
  });
  click('btn-howto', () => {
    renderHowto();
    app.navigate('howto');
  });
  click('btn-daily', () => {
    app.startRound(app.dailyOptions());
  });
  click('btn-highscores', () => {
    renderHighscores(app);
    app.navigate('highscores');
  });
  click('btn-challenges', () => {
    renderChallenges(app);
    app.navigate('challenges');
  });
  click('btn-progress', () => {
    renderProgress(app);
    app.navigate('progress');
  });
  click('btn-achievements', () => {
    renderAchievements(app);
    app.navigate('achievements');
  });
  click('btn-stats', () => {
    renderStats(app);
    app.navigate('stats');
  });
  click('btn-settings', () => {
    renderSettings(app);
    app.openSettings('menu');
  });
  click('btn-credits', () => {
    app.navigate('credits');
  });
  click('btn-credits-back', () => {
    app.navigate('menu');
  });
  click('btn-howto-back', () => {
    app.navigate('menu');
  });
  click('btn-back-menu', () => {
    app.navigate('menu');
    renderMenuStatus(app);
  });
  click('btn-start', () => {
    if (!isModeUnlocked(app, selection.mode) || !isMapUnlocked(app, selection.map)) return;
    const seed = (Math.random() * 0xffffffff) >>> 0;
    app.startRound({ mode: selection.mode, map: selection.map, seed, tutorial: false });
  });
  for (const id of [
    'btn-hs-back',
    'btn-stats-back',
    'btn-progress-back',
    'btn-ach-back',
    'btn-challenges-back',
  ]) {
    click(id, () => {
      app.navigate('menu');
      renderMenuStatus(app);
    });
  }

  // ---------------------------------------------------------- Pause
  click('btn-resume', () => {
    app.audio.play('uiBack');
    app.navigate(null);
    app.bridge?.setPaused(false);
  });
  click('btn-pause-settings', () => {
    renderSettings(app);
    app.openSettings('pause');
  });
  click('btn-pause-restart', () => {
    app.restartRound();
  });
  click('btn-pause-end', () => app.bridge?.endRound());
  click('btn-pause-quit', () => {
    app.quitToMenu();
  });

  // ---------------------------------------------------------- Ergebnis
  click('btn-result-restart', () => {
    app.restartRound();
  });
  click('btn-result-menu', () => {
    app.quitToMenu();
  });

  // ---------------------------------------------------------- Einstellungen
  initSettings(app);

  // ---------------------------------------------------------- Tastatur
  window.addEventListener('keydown', (e) => {
    if (app.cancelConfirm()) {
      e.preventDefault();
      return;
    }
    const code = e.code;
    const s = app.settings;
    const isPause = s.bindings.pause.includes(code);
    if (isPause) {
      if (app.currentView === 'settings') {
        app.closeSettings();
      } else if (app.currentView === 'pause') {
        app.navigate(null);
        app.bridge?.setPaused(false);
      } else if (app.currentView === null) {
        app.togglePause();
      } else if (
        [
          'howto',
          'credits',
          'highscores',
          'stats',
          'progress',
          'achievements',
          'challenges',
          'play',
        ].includes(app.currentView)
      ) {
        app.navigate('menu');
        renderMenuStatus(app);
      }
      e.preventDefault();
      return;
    }
    if (app.currentView !== null) return;
    if (s.bindings.reload.includes(code)) {
      app.bridge?.reload();
      e.preventDefault();
    } else if (s.bindings.crosshairToggle.includes(code)) {
      app.bridge?.toggleCrosshair();
    } else if (code === 'KeyF') {
      void toggleFullscreen();
    } else if (code === 'F3' || (code === 'Backquote' && e.ctrlKey)) {
      app.bridge?.toggleDebug();
    }
  });

  // Automatische Pause bei Tab-Wechsel
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && app.isRoundActive() && app.currentView === null) app.togglePause();
  });
  window.addEventListener('blur', () => {
    if (app.isRoundActive() && app.currentView === null) app.togglePause();
  });

  app.onNavigate((v) => {
    if (v === 'results' && app.lastResult)
      showResults(
        app,
        app.lastResult.result,
        app.lastResult.rewards,
        app.lastResult.reason,
        app.lastResult.par,
      );
  });

  onLocaleChange(() => {
    applyTranslations(document);
    syncLocaleSelect(app);
    refreshHover();
    const v = app.currentView;
    if (v === 'play') renderPlay(app);
    if (v === 'howto') renderHowto();
    if (v === 'settings') renderSettings(app);
    if (v === 'highscores') renderHighscores(app);
    if (v === 'stats') renderStats(app);
    if (v === 'progress') renderProgress(app);
    if (v === 'achievements') renderAchievements(app);
    if (v === 'challenges') renderChallenges(app);
    if (v === 'menu') renderMenuStatus(app);
    if (v === 'results' && app.lastResult)
      showResults(
        app,
        app.lastResult.result,
        app.lastResult.rewards,
        app.lastResult.reason,
        app.lastResult.par,
      );
  });

  // Skalierung der UI (16:9, identisch zur Phaser-Skalierung)
  const resize = (): void => {
    const s = Math.min(window.innerWidth / 1920, window.innerHeight / 1080);
    const ui = $('ui');
    ui.style.transform = `translate(${(window.innerWidth - 1920 * s) / 2}px, ${(window.innerHeight - 1080 * s) / 2}px) scale(${s})`;
  };
  window.addEventListener('resize', resize);
  resize();
  setVersion();
}

function setVersion(): void {
  const v = document.getElementById('title-version');
  if (v) v.textContent = `v${__APP_VERSION__}`;
}

export async function toggleFullscreen(): Promise<void> {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    appToast('common.browserNoFullscreen');
  }
}

const toastFn: ((key: string) => void) | null = null;
function appToast(key: string): void {
  toastFn?.(key);
}

// ------------------------------------------------------------- Menü-Status

export function renderMenuStatus(app: App): void {
  const p = app.save.progress;
  $('menu-level').textContent = `${t('common.level')} ${p.level}`;
  $('menu-coins').textContent = `${t('menu.coins')} ${formatNumber(p.coins)}`;
  const today = todayKey();
  const daily = app.save.daily;
  $('menu-daily').textContent =
    daily.date === today && daily.best > 0
      ? `${t('menu.dailyTitle')}: ${t('common.today')} ${formatNumber(daily.best)}`
      : `${t('menu.dailyTitle')}: ${t('menu.new')}`;
}

// ------------------------------------------------------------- Modus & Karte

/** Tastatur-Aktivierung (Enter/Leertaste) für Karten-Elemente mit role="button". */
function onCardKey(activate: () => void): (e: KeyboardEvent) => void {
  return (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      activate();
    }
  };
}

function renderPlay(app: App): void {
  const modeGrid = $('mode-grid');
  modeGrid.innerHTML = '';
  for (const id of MODE_ORDER) {
    const m = MODES[id];
    const unlocked = isModeUnlocked(app, id);
    const card = el(
      'div',
      `card${selection.mode === id ? ' selected' : ''}${unlocked ? '' : ' locked'}`,
    );
    card.dataset.mode = id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.appendChild(el('h4', '', tLoose(m.nameKey)));
    card.appendChild(el('p', '', tLoose(m.descKey)));
    const meta = el('div', 'meta');
    meta.textContent = m.durationSec ? formatTime(m.durationSec) : '∞';
    card.appendChild(meta);
    if (!unlocked)
      card.appendChild(el('span', 'lock', `${t('menu.unlockAt')} ${unlockLevelFor('mode', id)}`));
    else {
      const best = bestFor(app.save, id, selection.map);
      if (best > 0) meta.textContent += ` · ${t('menu.best')} ${formatNumber(best)}`;
    }
    const activate = (): void => {
      if (!isModeUnlocked(app, id)) return;
      selection.mode = id;
      app.audio.play('uiClick');
      renderPlay(app);
    };
    card.addEventListener('click', activate);
    card.addEventListener('keydown', onCardKey(activate));
    modeGrid.appendChild(card);
  }
  const mapGrid = $('map-grid');
  mapGrid.innerHTML = '';
  for (const id of MAP_ORDER) {
    const m = MAPS[id];
    const unlocked = isMapUnlocked(app, id);
    const card = el(
      'div',
      `card${selection.map === id ? ' selected' : ''}${unlocked ? '' : ' locked'}`,
    );
    card.dataset.map = id;
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    const h = el('h4');
    const sw = el('span', 'swatch');
    sw.style.background = `linear-gradient(135deg, ${m.palette.skyTop}, ${m.palette.skyBottom})`;
    h.appendChild(sw);
    h.appendChild(document.createTextNode(tLoose(m.nameKey)));
    card.appendChild(h);
    card.appendChild(el('p', '', tLoose(m.descKey)));
    const meta = el('div', 'meta');
    const best = bestFor(app.save, selection.mode, id);
    meta.textContent = best > 0 ? `${t('menu.best')} ${formatNumber(best)}` : t('menu.noScore');
    card.appendChild(meta);
    if (!unlocked)
      card.appendChild(el('span', 'lock', `${t('menu.unlockAt')} ${unlockLevelFor('map', id)}`));
    const activate = (): void => {
      if (!isMapUnlocked(app, id)) return;
      selection.map = id;
      app.audio.play('uiClick');
      renderPlay(app);
    };
    card.addEventListener('click', activate);
    card.addEventListener('keydown', onCardKey(activate));
    mapGrid.appendChild(card);
  }
  const m = MODES[selection.mode];
  $('play-info').textContent =
    `${tLoose(m.nameKey)} · ${tLoose(MAPS[selection.map].nameKey)} · ${t('result.duration')} ${m.durationSec ? formatTime(m.durationSec) : '∞'}`;
  const ok = isModeUnlocked(app, selection.mode) && isMapUnlocked(app, selection.map);
  $('btn-start').toggleAttribute('disabled', !ok);
}

// ------------------------------------------------------------- Anleitung

function renderHowto(): void {
  const list = $('howto-targets');
  list.innerHTML = '';
  for (const def of Object.values(TARGETS)) {
    if (def.traits.includes('boss') || def.id === 'balloon') continue;
    const d = el('div');
    const b = el('b', '', `${tLoose(`target.${def.id}`)} `);
    const points = el('span', '', `(${def.baseScore} P)`);
    b.appendChild(points);
    d.appendChild(b);
    d.appendChild(el('span', '', ` – ${quipPreview(def.quipKey)}`));
    list.appendChild(d);
  }
}

function quipPreview(key: string): string {
  const text = tLoose(key);
  return text.length > 60 ? `${text.slice(0, 57)}…` : text;
}

// ------------------------------------------------------------- Highscores

let hsTab = 0;
function renderHighscores(app: App): void {
  const tabs = $('hs-tabs');
  tabs.innerHTML = '';
  const combos: { mode: ModeId; map: MapId }[] = [];
  for (const mode of MODE_ORDER)
    for (const map of MAP_ORDER)
      if (app.save.highscores[highscoreKey(mode, map)]?.length) combos.push({ mode, map });
  if (combos.length === 0) combos.push({ mode: 'classic', map: 'mistmoor' });
  hsTab = Math.min(hsTab, combos.length - 1);
  combos.forEach((c, i) => {
    const b = el(
      'button',
      `tab${i === hsTab ? ' active' : ''}`,
      `${tLoose(MODES[c.mode].nameKey)} · ${tLoose(MAPS[c.map].nameKey)}`,
    );
    b.addEventListener('click', () => {
      hsTab = i;
      renderHighscores(app);
    });
    tabs.appendChild(b);
  });
  const body = $('hs-body');
  body.innerHTML = '';
  const c = combos[hsTab];
  const list = (c ? app.save.highscores[highscoreKey(c.mode, c.map)] : undefined) ?? [];
  if (list.length === 0) {
    const tr = el('tr');
    const td = el('td', 'muted', t('highscores.empty'));
    td.colSpan = 6;
    tr.appendChild(td);
    body.appendChild(tr);
    return;
  }
  list.forEach((e, i) => {
    const tr = el('tr', i === 0 ? 'top' : '');
    const cells = [
      String(i + 1),
      formatNumber(e.score),
      e.rank,
      String(e.combo),
      formatPercent(e.accuracy),
      e.date.slice(0, 10),
    ];
    for (const v of cells) tr.appendChild(el('td', '', v));
    body.appendChild(tr);
  });
}

// ------------------------------------------------------------- Statistik

function renderStats(app: App): void {
  const s = app.save.stats;
  const grid = $('stats-grid');
  grid.innerHTML = '';
  const acc = s.totalShots > 0 ? (s.totalHits + s.envHits) / s.totalShots : 0;
  const cells: [string, string][] = [
    [t('stats.rounds'), formatNumber(s.roundsPlayed)],
    [t('stats.hits'), formatNumber(s.totalHits)],
    [t('stats.shots'), formatNumber(s.totalShots)],
    [t('stats.accuracy'), formatPercent(acc)],
    [t('stats.perfect'), formatNumber(s.perfectHits)],
    [t('stats.bestScore'), formatNumber(s.bestScore)],
    [t('stats.bestCombo'), formatNumber(s.bestCombo)],
    [t('stats.bosses'), formatNumber(s.bossesDefeated)],
    [t('stats.chains'), formatNumber(s.longestChain)],
    [t('stats.gold'), formatNumber(s.goldbeaks)],
    [t('stats.hidden'), formatNumber(s.hiddenObjectsFound)],
    [t('stats.swarms'), formatNumber(s.swarmClears)],
    [t('stats.clean'), formatNumber(s.cleanRounds)],
    [t('stats.playtime'), formatTime(s.playTimeSec)],
    [t('stats.env'), formatNumber(s.envHits)],
    [t('stats.trickster'), formatNumber(s.trickstersHit)],
  ];
  for (const [k, v] of cells) {
    const c = el('div', 'cell');
    c.appendChild(el('span', '', k));
    c.appendChild(el('b', '', v));
    grid.appendChild(c);
  }
  const targets = $('stats-targets');
  targets.innerHTML = '';
  for (const def of Object.values(TARGETS)) {
    const n = s.targetsHit[def.id] ?? 0;
    const d = el('div');
    d.appendChild(el('b', '', tLoose(`target.${def.id}`)));
    d.appendChild(el('span', '', ` – ${formatNumber(n)}`));
    targets.appendChild(d);
  }
  const footer = el('div', 'muted');
  footer.style.gridColumn = '1 / -1';
  footer.textContent = `${t('stats.maps')}: ${s.mapsPlayed.map((m) => tLoose(`map.${m}`)).join(', ') || t('common.none')} · ${t('stats.modes')}: ${s.modesPlayed.map((m) => tLoose(`mode.${m}`)).join(', ') || t('common.none')}`;
  targets.appendChild(footer);
}

// ------------------------------------------------------------- Fortschritt

let progressTab: 'crosshair' | 'hud' | 'weapon' | 'map' | 'mode' = 'crosshair';
function renderProgress(app: App): void {
  const p = app.save.progress;
  const summary = $('progress-summary');
  summary.innerHTML = '';
  const prog = xpProgressInLevel(p.xp, p.level);
  const items = [
    `${t('progress.level')} ${p.level} / 30`,
    `${t('progress.xp')} ${formatNumber(p.xp)}`,
    `${t('progress.next')} ${prog.needed > 0 ? `${formatNumber(prog.current)} / ${formatNumber(prog.needed)}` : t('progress.max')}`,
    `${t('progress.coins')} ${formatNumber(p.coins)}`,
  ];
  for (const i of items) summary.appendChild(el('span', '', i));
  $('progress-xp-fill').style.width =
    `${prog.needed > 0 ? Math.min(100, (prog.current / prog.needed) * 100) : 100}%`;
  const tabs = $('progress-tabs');
  tabs.innerHTML = '';
  const types: ('crosshair' | 'hud' | 'weapon' | 'map' | 'mode')[] = [
    'crosshair',
    'hud',
    'weapon',
    'map',
    'mode',
  ];
  for (const ty of types) {
    const b = el('button', `tab${progressTab === ty ? ' active' : ''}`, t(`progress.type.${ty}`));
    b.addEventListener('click', () => {
      progressTab = ty;
      renderProgress(app);
    });
    tabs.appendChild(b);
  }
  const grid = $('progress-grid');
  grid.innerHTML = '';
  for (const u of UNLOCKS.filter((x) => x.type === progressTab)) {
    const owned = isUnlocked(app.save, u.id);
    const byLevel = unlockAvailableByLevel(app.save, u.id);
    const card = el('div', `card small${owned ? ' done' : ''}${byLevel || owned ? '' : ' locked'}`);
    card.appendChild(el('h4', '', tLoose(u.nameKey)));
    const meta = el('div', 'meta');
    if (owned) {
      meta.textContent = t('settings.owned');
    } else if (u.cost === 0) {
      meta.textContent = `${t('menu.unlockAt')} ${u.level}`;
    } else if (byLevel) {
      meta.textContent = `${t('settings.buy')}: ${u.cost} ${t('menu.coins')}`;
    } else {
      meta.textContent = `${t('menu.unlockAt')} ${u.level} · ${u.cost} ${t('menu.coins')}`;
    }
    card.appendChild(meta);
    const progEl = el('div', 'progress');
    const fill = el('i');
    fill.style.width = `${Math.min(100, (p.level / Math.max(1, u.level)) * 100)}%`;
    progEl.appendChild(fill);
    card.appendChild(progEl);
    if (owned && isCosmeticType(u.type)) {
      const ty = u.type;
      const sel = el(
        'button',
        'btn btn-small',
        p.selected[ty] === u.id ? t('settings.selected') : t('settings.select'),
      );
      if (p.selected[ty] === u.id) sel.disabled = true;
      sel.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectCosmetic(app.save, ty, u.id);
        app.updateSettings({});
        renderProgress(app);
      });
      card.appendChild(sel);
    } else if (!owned && byLevel && u.cost > 0) {
      const buy = el('button', 'btn btn-small btn-primary', t('settings.buy'));
      buy.disabled = p.coins < u.cost;
      buy.addEventListener('click', (ev) => {
        ev.stopPropagation();
        const r = purchase(app.save, u.id);
        if (r.ok) {
          app.toast(`${t('announce.unlock')}: <b>${tLoose(u.nameKey)}</b>`, 'unlock');
          app.audio.play('levelUp');
        } else if (r.reason === 'coins') app.toast(t('common.notEnoughCoins'));
        app.updateSettings({});
        renderProgress(app);
      });
      card.appendChild(buy);
    }
    grid.appendChild(card);
  }
}

// ------------------------------------------------------------- Erfolge

function renderAchievements(app: App): void {
  const summary = $('ach-summary');
  summary.innerHTML = '';
  const unlockedCount = Object.keys(app.save.achievements).length;
  summary.appendChild(
    el('span', '', `${t('ach.progress')}: ${unlockedCount} / ${ACHIEVEMENTS.length}`),
  );
  const grid = $('ach-grid');
  grid.innerHTML = '';
  const ctx = { stats: app.save.stats, level: app.save.progress.level };
  for (const def of ACHIEVEMENTS) {
    const date = app.save.achievements[def.id];
    const prog = achievementProgress(def, ctx);
    const card = el('div', `card small${date ? ' done' : ''}`);
    card.appendChild(el('h4', '', tLoose(def.nameKey)));
    card.appendChild(el('p', '', tLoose(def.descKey)));
    const meta = el('div', 'meta');
    meta.textContent = date
      ? `${t('ach.locked')} ✓ · ${date.slice(0, 10)}`
      : `${formatNumber(prog.current)} / ${formatNumber(prog.target)}`;
    card.appendChild(meta);
    const bar = el('div', 'progress');
    const fill = el('i');
    fill.style.width = `${Math.min(100, (prog.current / prog.target) * 100)}%`;
    bar.appendChild(fill);
    card.appendChild(bar);
    grid.appendChild(card);
  }
}

// ------------------------------------------------------------- Herausforderungen

function renderChallenges(app: App): void {
  const list = $('challenge-list');
  list.innerHTML = '';
  const today = todayKey();
  const defs = activeChallengeDefs(app.save.challenges);
  const midnight = new Date(`${today}T00:00:00`);
  midnight.setDate(midnight.getDate() + 1);
  const remaining = Math.max(0, midnight.getTime() - Date.now());
  $('challenges-reset').textContent =
    `${t('challenges.resetIn')} ${formatTime(remaining / 1000)} · ${t('challenges.reward')}: ${t('menu.coins')}`;
  if (defs.length === 0) {
    list.appendChild(el('p', 'muted', t('highscores.empty')));
    return;
  }
  for (const def of defs) {
    const prog = challengeProgressFor(app.save.challenges, def.id);
    const c = el('div', `challenge${prog.done ? ' done' : ''}`);
    c.appendChild(el('h4', '', tLoose(def.nameKey)));
    c.appendChild(el('p', '', tLoose(def.descKey)));
    const meta = el('div', 'meta');
    const pct = def.isRatio
      ? formatPercent(prog.current)
      : `${formatNumber(prog.current)} / ${formatNumber(prog.target)}`;
    meta.textContent = `${pct} · ${t('challenges.reward')} +${def.reward} ${t('menu.coins')}${prog.done ? ` · ${t('challenges.done')}` : ''}`;
    c.appendChild(meta);
    const bar = el('div', 'progress');
    const fill = el('i');
    fill.style.width = `${def.isRatio ? prog.current * 100 : Math.min(100, (prog.current / prog.target) * 100)}%`;
    bar.appendChild(fill);
    c.appendChild(bar);
    list.appendChild(c);
  }
}

// ------------------------------------------------------------- Einstellungen

let captureBinding: 'reload' | 'pause' | 'crosshairToggle' | null = null;

function syncLocaleSelect(app: App): void {
  const sel = $('set-locale') as HTMLSelectElement;
  sel.value = app.settings.locale;
}

function initSettings(app: App): void {
  const S = app.settings;
  const slider = (
    id: string,
    key:
      | 'masterVolume'
      | 'musicVolume'
      | 'sfxVolume'
      | 'ambientVolume'
      | 'screenshake'
      | 'particleDensity'
      | 'crosshairSize',
    fmt: (v: number) => string = (v) => `${Math.round(v * 100)} %`,
  ): void => {
    const input = inputEl(id);
    const out = input.parentElement?.querySelector('output') as HTMLOutputElement | null;
    input.value = String(S[key]);
    if (out) out.textContent = fmt(S[key]);
    input.addEventListener('input', () => {
      const v = parseFloat(input.value);
      app.updateSettings({ [key]: v });
      if (out) out.textContent = fmt(v);
      if (key === 'sfxVolume') app.audio.play('uiClick');
    });
  };
  slider('set-master', 'masterVolume');
  slider('set-music', 'musicVolume');
  slider('set-sfx', 'sfxVolume');
  slider('set-ambient', 'ambientVolume');
  slider('set-shake', 'screenshake');
  slider('set-particles', 'particleDensity', (v) => `${Math.round(v * 100)} %`);
  slider('set-cross-size', 'crosshairSize', (v) => `${Math.round(v * 100)} %`);

  const toggle = (
    id: string,
    key: 'colorblindMode' | 'highContrastHits' | 'reducedMotion' | 'reducedFlashes' | 'showFps',
    after?: () => void,
  ): void => {
    const input = inputEl(id);
    input.checked = S[key];
    input.addEventListener('change', () => {
      app.updateSettings({ [key]: input.checked });
      after?.();
    });
  };
  toggle('set-colorblind', 'colorblindMode');
  toggle('set-contrast', 'highContrastHits');
  toggle('set-motion', 'reducedMotion');
  toggle('set-flashes', 'reducedFlashes');
  toggle('set-fps', 'showFps', () => app.bridge?.setShowFps(app.settings.showFps));

  const fs = inputEl('set-fullscreen');
  fs.checked = !!document.fullscreenElement;
  fs.addEventListener('change', () => {
    void toggleFullscreen();
  });
  document.addEventListener('fullscreenchange', () => {
    fs.checked = !!document.fullscreenElement;
  });

  const quality = selectEl('set-quality');
  quality.value = S.quality;
  quality.addEventListener('change', () => {
    app.updateSettings({ quality: quality.value as typeof S.quality });
    app.toast(t('common.confirm'));
  });

  const locale = selectEl('set-locale');
  locale.addEventListener('change', () => {
    app.updateSettings({ locale: locale.value as typeof S.locale });
    setLocale(
      locale.value === 'auto' ? detectLocale(navigator.language) : (locale.value as 'de' | 'en'),
    );
  });

  const colorSel = selectEl('set-cross-color');
  const fillColorSelect = (): void => {
    colorSel.innerHTML = '';
    for (const cname of Object.keys(CROSSHAIR_COLORS)) {
      const opt = document.createElement('option');
      opt.value = cname;
      opt.textContent = tLoose(`settings.color.${cname}`);
      colorSel.appendChild(opt);
    }
    colorSel.value = app.settings.crosshairColor;
  };
  fillColorSelect();
  colorSel.addEventListener('change', () => {
    app.updateSettings({ crosshairColor: colorSel.value });
  });

  // Kosmetik
  const fillCosmetics = (): void => {
    const cross = selectEl('set-crosshair');
    const hud = selectEl('set-hud');
    const weapon = selectEl('set-weapon');
    const lists: [HTMLSelectElement, 'crosshair' | 'hud' | 'weapon', string[]][] = [
      [cross, 'crosshair', CROSSHAIR_STYLES],
      [hud, 'hud', ['hud_amber', 'hud_moss', 'hud_ice', 'hud_ink']],
      [weapon, 'weapon', WEAPON_SKINS],
    ];
    for (const [sel, type, ids] of lists) {
      sel.innerHTML = '';
      for (const id of ids) {
        const opt = document.createElement('option');
        const key = type === 'hud' ? id : `cosmetic.${id}`;
        opt.value = id;
        opt.textContent = tLoose(key);
        const owned = isUnlocked(app.save, id);
        if (!owned) {
          opt.disabled = true;
          opt.textContent += ` (${t('settings.locked')})`;
        }
        sel.appendChild(opt);
      }
      const cur = app.save.progress.selected[type];
      sel.value = ids.includes(cur) ? cur : (ids[0] ?? '');
    }
    const box = $('cosmetics-list');
    box.innerHTML = '';
    for (const u of UNLOCKS.filter(
      (x) => x.type === 'crosshair' || x.type === 'hud' || x.type === 'weapon',
    )) {
      const owned = isUnlocked(app.save, u.id);
      const ty = u.type;
      if (!isCosmeticType(ty)) continue;
      const chip = el(
        'span',
        `cosmetic${owned ? ' owned' : ''}${app.save.progress.selected[ty] === u.id ? ' selected' : ''}`,
        tLoose(u.nameKey),
      );
      if (owned) {
        chip.addEventListener('click', () => {
          if (selectCosmetic(app.save, ty, u.id)) {
            app.updateSettings({});
            fillCosmetics();
          }
        });
      } else {
        chip.classList.add('locked');
        chip.title = `${t('menu.unlockAt')} ${u.level}${u.cost ? ` · ${u.cost} ${t('menu.coins')}` : ''}`;
      }
      box.appendChild(chip);
    }
  };
  fillCosmetics();
  app.cosmeticsRefresh = fillCosmetics;

  // Tastenbelegung
  const bindBtn = (id: string, key: 'reload' | 'pause' | 'crosshairToggle'): void => {
    const b = $(id);
    const label = (): string =>
      captureBinding === key ? t('settings.pressKey') : app.settings.bindings[key].join(' / ');
    b.textContent = label();
    b.addEventListener('click', () => {
      captureBinding = key;
      b.textContent = label();
      $('bind-hint').textContent = t('settings.pressKey');
    });
  };
  bindBtn('bind-reload', 'reload');
  bindBtn('bind-pause', 'pause');
  bindBtn('bind-cross', 'crosshairToggle');
  const refreshBinds = (): void => {
    for (const [id, key] of [
      ['bind-reload', 'reload'],
      ['bind-pause', 'pause'],
      ['bind-cross', 'crosshairToggle'],
    ] as [string, 'reload' | 'pause' | 'crosshairToggle'][]) {
      if (captureBinding !== key) $(id).textContent = app.settings.bindings[key].join(' / ');
    }
  };
  window.addEventListener('keydown', (e) => {
    if (!captureBinding) return;
    e.preventDefault();
    e.stopPropagation();
    const key = captureBinding;
    if (e.code !== 'Escape') {
      const b = app.settings.bindings;
      const conflict = (Object.keys(b) as (keyof typeof b)[]).some(
        (k) => k !== key && b[k].includes(e.code),
      );
      if (conflict) {
        $('bind-hint').textContent = t('common.keyConflict');
        return;
      }
      b[key] = [e.code];
      app.updateSettings({});
      $('bind-hint').textContent = '';
    }
    captureBinding = null;
    refreshBinds();
  });

  $('btn-settings-back').addEventListener('click', () => {
    app.audio.play('uiBack');
    app.closeSettings();
  });
  $('btn-settings-export').addEventListener('click', () => {
    const blob = new Blob([exportSave(app.save)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `moorland-mayhem-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
  const importFile = inputEl('settings-import-file');
  $('btn-settings-import').addEventListener('click', () => {
    importFile.click();
  });
  importFile.addEventListener('change', () => {
    const file = importFile.files?.[0];
    importFile.value = '';
    if (!file) return;
    void file.text().then((text) => {
      const imported = importSave(text);
      if (!imported) {
        app.toast(t('settings.importFailed'));
        return;
      }
      void app.confirm(t('settings.importConfirm')).then((ok) => {
        if (!ok) return;
        app.save = imported;
        app.audio.setSettings(app.save.settings);
        app.applyBodyFlags();
        app.persist();
        renderSettings(app);
        renderMenuStatus(app);
        app.toast(t('settings.imported'), 'unlock');
      });
    });
  });
  $('btn-settings-reset').addEventListener('click', () => {
    void (async () => {
      if (!(await app.confirm(t('settings.reset')))) return;
      Object.assign(app.save.settings, DEFAULT_SETTINGS);
      app.updateSettings({});
      renderSettings(app);
    })();
  });
  $('btn-progress-reset').addEventListener('click', () => {
    void (async () => {
      if (!(await app.confirm(t('menu.confirmReset')))) return;
      app.save = resetSave(app.storage);
      app.audio.setSettings(app.save.settings);
      app.applyBodyFlags();
      app.updateSettings({});
      renderProgress(app);
      app.toast(t('common.confirm'));
    })();
  });
}

export function renderSettings(app: App): void {
  const S = app.settings;
  const set = (id: string, v: string): void => {
    const input = inputEl(id);
    input.value = v;
    const out = input.parentElement?.querySelector('output') as HTMLOutputElement | null;
    if (out) out.textContent = `${Math.round(parseFloat(v) * 100)} %`;
  };
  set('set-master', String(S.masterVolume));
  set('set-music', String(S.musicVolume));
  set('set-sfx', String(S.sfxVolume));
  set('set-ambient', String(S.ambientVolume));
  set('set-shake', String(S.screenshake));
  set('set-particles', String(S.particleDensity));
  set('set-cross-size', String(S.crosshairSize));
  inputEl('set-colorblind').checked = S.colorblindMode;
  inputEl('set-contrast').checked = S.highContrastHits;
  inputEl('set-motion').checked = S.reducedMotion;
  inputEl('set-flashes').checked = S.reducedFlashes;
  inputEl('set-fps').checked = S.showFps;
  selectEl('set-quality').value = S.quality;
  syncLocaleSelect(app);
  selectEl('set-cross-color').value = S.crosshairColor;
  for (const [id, key] of [
    ['bind-reload', 'reload'],
    ['bind-pause', 'pause'],
    ['bind-cross', 'crosshairToggle'],
  ] as [string, 'reload' | 'pause' | 'crosshairToggle'][]) {
    $(id).textContent = S.bindings[key].join(' / ');
  }
  app.cosmeticsRefresh?.();
}
