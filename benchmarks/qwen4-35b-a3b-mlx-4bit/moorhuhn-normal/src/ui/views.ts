/**
 * Shared DOM/i18n/format helpers plus builders for all menu-style views
 * (title, menu, modes, maps, howto, settings, highscores, stats, progress,
 * achievements, credits, pause). The results screen lives in results.ts.
 *
 * No Phaser imports in here — everything is plain DOM + CSS.
 */

import type { GameContext } from '../game/context';
import type { MapId, ModeId, Rank } from '../core/types';
import { xpForLevel } from '../config/balance';
import { ACHIEVEMENTS } from '../config/achievements';
import { MAPS } from '../config/maps';
import { MODES, getMode } from '../config/modes';
import { TARGETS } from '../config/targets';
import { localDateKey } from '../core/rng';
import { COSMETIC_UNLOCKS, isCosmeticUnlocked, levelForXp } from '../systems/progression';
import type { HighscoreEntry } from '../systems/save';

// ------------------------------------------------------------------ helpers

/** Create an element with optional class and text content. */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined && className !== '') node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** Chunky arcade button. */
export function makeButton(
  label: string,
  className: string,
  onClick: () => void,
  ariaLabel?: string,
): HTMLButtonElement {
  const btn = el('button', `btn ${className}`, label);
  btn.type = 'button';
  if (ariaLabel !== undefined) btn.setAttribute('aria-label', ariaLabel);
  btn.addEventListener('click', onClick);
  return btn;
}

export function localeOf(ctx: GameContext): string {
  return ctx.i18n.getLang() === 'de' ? 'de-DE' : 'en-EN';
}

export function makeFormatter(ctx: GameContext): Intl.NumberFormat {
  return new Intl.NumberFormat(localeOf(ctx));
}

/** 1234 → "1.234" (de) / "1,234" (en). */
export function fmtNum(ctx: GameContext, n: number): string {
  return makeFormatter(ctx).format(Math.round(n));
}

/** 0.87 → "87 %" / "87%". */
export function fmtPct(ctx: GameContext, frac: number): string {
  return `${fmtNum(ctx, frac * 100)}%`;
}

/** 119_400 → "1:59.4" (timer clock with tenths). */
export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 100));
  const tenths = total % 10;
  const secs = Math.floor(total / 10) % 60;
  const mins = Math.floor(total / 600);
  return `${mins}:${String(secs).padStart(2, '0')}.${tenths}`;
}

/** 7_540_000 → "2h 5m" (playtime / survived time). */
export function fmtPlaytime(ms: number): string {
  const totalMin = Math.floor(ms / 60_000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h <= 0) return `${m} min`;
  return `${h} h ${String(m).padStart(2, '0')} min`;
}

/** 95_000 → "1:35" (mm:ss without tenths). */
export function fmtMinSec(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function formatDate(ctx: GameContext, iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(localeOf(ctx), { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** dateKey ("YYYY-MM-DD") → localized date. */
export function formatDateKey(ctx: GameContext, key: string): string {
  return formatDate(ctx, `${key}T00:00:00`);
}

/**
 * iconKey may hold a raw emoji (achievements) or a dictionary key (modes).
 * Resolve dictionary keys via i18n, fall back to the raw value.
 */
export function iconFor(ctx: GameContext, iconKey: string): string {
  return ctx.i18n.has(iconKey) ? ctx.i18n.t(iconKey) : iconKey;
}

const RANKS: Rank[] = ['D', 'C', 'B', 'A', 'S', 'SS', 'SSS'];

/** Colored rank badge element. */
export function rankBadge(rank: string, small = false): HTMLElement {
  const known = (RANKS as string[]).includes(rank);
  const node = el(
    'span',
    `rank-badge ${small ? 'rank-small' : ''} rank-${known ? rank : 'D'}`,
    rank,
  );
  node.setAttribute('aria-label', rank);
  return node;
}

/** Hex string for a palette number (0xRRGGBB). */
export function hexOf(color: number): string {
  return `#${color.toString(16).padStart(6, '0')}`;
}

/** KeyboardEvent.code → friendly label. */
export function keyLabel(code: string): string {
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Arrow')) return code.slice(5);
  const known: Record<string, string> = {
    Escape: 'Esc',
    Space: 'Space',
    Enter: 'Enter',
    Tab: 'Tab',
    Backspace: 'Backspace',
    ShiftLeft: 'L-Shift',
    ShiftRight: 'R-Shift',
    ControlLeft: 'L-Strg',
    ControlRight: 'R-Strg',
    AltLeft: 'L-Alt',
    AltRight: 'R-Alt',
  };
  return known[code] ?? code;
}

/** Best (max score) highscore entry for a mode, or null. */
export function bestForMode(ctx: GameContext, modeId: ModeId): HighscoreEntry | null {
  let best: HighscoreEntry | null = null;
  for (const h of ctx.data.highscores) {
    if (h.modeId === modeId && (best === null || h.score > best.score)) best = h;
  }
  return best;
}

// ------------------------------------------------------------- page shell

export interface ViewHooks {
  /** Back button / Escape handling owned by UIManager. */
  back: () => void;
  /** Re-render the current view (language change, settings change). */
  refresh: () => void;
  selectMode: (modeId: ModeId) => void;
  startRound: (modeId: ModeId, mapId: MapId) => void;
  /** Mode selected on the modes screen, remembered for the maps screen. */
  currentMode: () => ModeId;
}

/**
 * Standard full-screen page: header (title + back) and scrollable body.
 */
function makePage(
  ctx: GameContext,
  titleKey: string,
  hooks: ViewHooks,
  extraClass = '',
): { root: HTMLElement; body: HTMLElement } {
  const root = el('section', `view page ${extraClass}`);
  const header = el('header', 'page-header');
  const title = el('h1', 'page-title', ctx.i18n.t(titleKey));
  const back = makeButton(ctx.i18n.t('ui.back'), 'btn-ghost btn-back', hooks.back);
  back.prepend(el('span', 'btn-icon', '‹'));
  header.append(title, back);
  const body = el('div', 'page-body');
  root.append(header, body);
  return { root, body };
}

/** Language toggle button (DE/EN) used on menu/title/settings. */
function languageToggle(ctx: GameContext, onDone: () => void): HTMLElement {
  const wrap = el('div', 'lang-toggle');
  const lang = ctx.i18n.getLang();
  for (const l of ['de', 'en'] as const) {
    const btn = makeButton(l.toUpperCase(), `btn-lang ${lang === l ? 'active' : ''}`, () => {
      if (ctx.i18n.getLang() !== l) {
        ctx.actions.setLanguage(l);
        onDone();
      }
    });
    btn.setAttribute('aria-label', ctx.i18n.t(`settings.lang.${l}`));
    wrap.append(btn);
  }
  return wrap;
}

/** XP bar for the current level. */
function xpBar(ctx: GameContext): HTMLElement {
  const wrap = el('div', 'xp-block');
  const level = levelForXp(ctx.data.progress.xp);
  const maxed = level >= 50;
  const line = el('div', 'xp-line');
  const xpText = el('span', 'xp-text', maxed ? ctx.i18n.t('ui.maxLevel') : '');
  line.append(el('span', 'xp-level', ctx.i18n.t('progress.level', { level })), xpText);
  const track = el('div', 'xp-track');
  const fill = el('div', 'xp-fill');
  if (!maxed) {
    const cur = xpForLevel(level);
    const next = xpForLevel(level + 1);
    const frac = Math.min(1, Math.max(0, (ctx.data.progress.xp - cur) / Math.max(1, next - cur)));
    fill.style.width = `${(frac * 100).toFixed(1)}%`;
    xpText.textContent = ctx.i18n.t('ui.xpToNext', {
      xp: fmtNum(ctx, next - ctx.data.progress.xp),
      level: level + 1,
    });
  } else {
    fill.style.width = '100%';
  }
  track.append(fill);
  wrap.append(line, track);
  return wrap;
}

// ------------------------------------------------------------------ title

export function buildTitle(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const root = el('section', 'view view-title');
  const sky = el('div', 'title-sky');
  sky.setAttribute('aria-hidden', 'true');
  // Drifting silhouette birds (pure CSS animation).
  const birds = el('div', 'title-birds');
  birds.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < 6; i += 1) {
    const bird = el('div', `title-bird title-bird-${i % 3}`);
    bird.style.setProperty('--dur', `${14 + i * 3.5}s`);
    bird.style.setProperty('--delay', `${-i * 4.2}s`);
    bird.style.setProperty('--top', `${12 + ((i * 13) % 46)}%`);
    bird.style.setProperty('--scale', `${0.6 + (i % 3) * 0.35}`);
    birds.append(bird);
  }
  const logo = el('div', 'title-logo');
  const wingL = el('div', 'title-wing title-wing-l');
  const wingR = el('div', 'title-wing title-wing-r');
  wingL.setAttribute('aria-hidden', 'true');
  wingR.setAttribute('aria-hidden', 'true');
  const main = el('div', 'title-main');
  main.append(
    el('h1', 'title-name', ctx.i18n.t('ui.title')),
    el('h2', 'title-sub', ctx.i18n.t('ui.subtitle')),
  );
  logo.append(wingL, main, wingR);

  // The press-start button navigates on its own click; clicks anywhere else
  // on the title screen navigate too (but never double-fire or hit the
  // language toggle).
  const press = makeButton(ctx.i18n.t('ui.pressStart'), 'btn-press title-press', () => {
    ctx.actions.navigate('menu');
  });
  const lang = languageToggle(ctx, hooks.refresh);
  root.append(sky, birds, logo, press, lang);
  root.addEventListener('click', (e) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('.lang-toggle, .btn-press')) return;
    ctx.actions.navigate('menu');
  });
  return root;
}

// ------------------------------------------------------------------- menu

export function buildMenu(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const root = el('section', 'view view-menu');
  const panel = el('div', 'menu-panel');

  const logo = el('div', 'menu-logo');
  logo.append(
    el('h1', 'menu-title', ctx.i18n.t('ui.title')),
    el('h2', 'menu-subtitle', ctx.i18n.t('ui.subtitle')),
  );

  panel.append(logo, xpBar(ctx));

  const play = makeButton(ctx.i18n.t('ui.menu.play'), 'btn-primary btn-big', () => {
    ctx.actions.navigate('modes');
  });
  play.prepend(el('span', 'btn-icon', '🎯'));
  panel.append(play);

  const grid = el('nav', 'menu-grid');
  grid.setAttribute('aria-label', ctx.i18n.t('ui.menu.modes'));
  const items: [string, string][] = [
    ['ui.menu.howto', '❓'],
    ['ui.menu.settings', '⚙️'],
    ['ui.menu.highscores', '🏆'],
    ['ui.menu.stats', '📊'],
    ['ui.menu.progress', '🌱'],
    ['ui.menu.achievements', '🅂'],
    ['ui.menu.credits', '🪶'],
  ];
  items.forEach(([key, icon], i) => {
    const btn = makeButton(ctx.i18n.t(key), 'btn-menu', () => ctx.actions.navigate(keyToView(key)));
    btn.prepend(el('span', 'btn-icon', icon));
    btn.style.setProperty('--i', String(i));
    grid.append(btn);
  });
  panel.append(grid);

  const foot = el('div', 'menu-foot');
  foot.append(languageToggle(ctx, hooks.refresh));
  root.append(panel, foot);
  return root;
}

function keyToView(
  key: string,
): 'howto' | 'settings' | 'highscores' | 'stats' | 'progress' | 'achievements' | 'credits' {
  switch (key) {
    case 'ui.menu.howto':
      return 'howto';
    case 'ui.menu.settings':
      return 'settings';
    case 'ui.menu.highscores':
      return 'highscores';
    case 'ui.menu.stats':
      return 'stats';
    case 'ui.menu.progress':
      return 'progress';
    case 'ui.menu.achievements':
      return 'achievements';
    default:
      return 'credits';
  }
}

// ------------------------------------------------------------------ modes

export function buildModes(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'ui.menu.modes', hooks);
  const level = ctx.data.progress.level;
  const grid = el('div', 'mode-grid');

  MODES.forEach((mode, i) => {
    const locked = level < mode.unlockLevel;
    const card = el('button', `mode-card card ${locked ? 'locked' : ''}`);
    card.type = 'button';
    card.style.setProperty('--i', String(i));
    card.disabled = locked;

    const top = el('div', 'card-top');
    top.append(
      el('span', 'card-icon', iconFor(ctx, mode.iconKey)),
      el('h3', 'card-name', ctx.i18n.t(mode.nameKey)),
    );
    card.append(top);
    card.append(el('p', 'card-desc', ctx.i18n.t(mode.descKey)));

    const badges = el('div', 'card-badges');
    if (mode.daily) {
      badges.append(el('span', 'badge badge-daily', ctx.i18n.t('ui.menu.daily')));
    } else if (mode.durationMs === null) {
      badges.append(el('span', 'badge', '∞'));
    } else {
      badges.append(el('span', 'badge', `${Math.round(mode.durationMs / 1000)} s`));
    }
    const best = bestForMode(ctx, mode.id);
    if (best) {
      const bestWrap = el('span', 'card-best');
      bestWrap.append(
        el('span', 'card-best-score', `${ctx.i18n.t('ui.best')}: ${fmtNum(ctx, best.score)}`),
        rankBadge(best.rank, true),
      );
      badges.append(bestWrap);
    }
    card.append(badges);

    if (mode.daily) {
      const daily = ctx.data.daily;
      const info = el('div', 'card-daily');
      if (daily && daily.key === localDateKey(new Date())) {
        info.append(
          el('span', '', `${ctx.i18n.t('results.dailyBest')}: ${fmtNum(ctx, daily.best)}`),
        );
        info.append(rankBadge(daily.rank, true));
      }
      info.append(
        el('span', '', ctx.i18n.t('results.dailyStreak', { streak: ctx.data.stats.dailyStreak })),
      );
      card.append(info);
    }

    if (locked) {
      const lock = el('div', 'lock-overlay');
      lock.append(
        el('span', 'lock-icon', '🔒'),
        el('span', '', ctx.i18n.t('ui.unlockAt', { level: mode.unlockLevel })),
      );
      card.append(lock);
    } else {
      card.addEventListener('click', () => {
        hooks.selectMode(mode.id);
        ctx.actions.navigate('maps');
      });
    }
    grid.append(card);
  });

  body.append(grid);
  return root;
}

// ------------------------------------------------------------------- maps

export function buildMaps(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'ui.menu.maps', hooks);
  const mode = getMode(hooks.currentMode());
  const modeChip = el('div', 'mode-chip');
  modeChip.append(
    el('span', 'mode-chip-icon', iconFor(ctx, mode.iconKey)),
    el('span', '', ctx.i18n.t(mode.nameKey)),
    makeButton(ctx.i18n.t('ui.menu.modes'), 'btn-ghost btn-small', () =>
      ctx.actions.navigate('modes'),
    ),
  );
  body.append(modeChip);

  const level = ctx.data.progress.level;
  const grid = el('div', 'map-grid');

  MAPS.forEach((map, i) => {
    const locked = level < map.unlockLevel;
    const card = el('button', `map-card card ${locked ? 'locked' : ''}`);
    card.type = 'button';
    card.style.setProperty('--i', String(i));
    card.disabled = locked;

    // CSS-art preview built from the map palette.
    const art = el('div', 'map-art');
    art.setAttribute('aria-hidden', 'true');
    const p = map.palette;
    art.style.setProperty('--sky-top', hexOf(p.skyTop));
    art.style.setProperty('--sky-bottom', hexOf(p.skyBottom));
    art.style.setProperty('--far', hexOf(p.far));
    art.style.setProperty('--mid', hexOf(p.mid));
    art.style.setProperty('--near', hexOf(p.near));
    art.style.setProperty('--ground', hexOf(p.ground));
    art.style.setProperty('--accent', hexOf(p.accent));
    art.style.setProperty('--light', hexOf(p.light));

    const info = el('div', 'map-info');
    info.append(el('h3', 'card-name', ctx.i18n.t(map.nameKey)));
    info.append(el('p', 'card-desc', ctx.i18n.t(map.descKey)));

    const facts = el('div', 'map-facts');
    const targets = el('span', 'map-fact');
    targets.append(
      el('span', 'map-fact-label', '🐦'),
      el('span', '', map.exclusiveTargets.map((t) => ctx.i18n.t(`targets.${t}.name`)).join(' · ')),
    );
    facts.append(targets);
    facts.append(
      el(
        'span',
        'map-fact',
        `🌪️ ${ctx.i18n.t('ui.event')}: ${ctx.i18n.t(`events.${map.specialEvent}.name`)}`,
      ),
    );
    const secretFound = ctx.data.stats.secretsFound.includes(map.id);
    facts.append(
      el(
        'span',
        `map-fact map-secret ${secretFound ? 'found' : ''}`,
        secretFound ? `🔎 ${ctx.i18n.t(map.secretChainKey)}` : '🔎 ???',
      ),
    );
    info.append(facts);

    if (locked) {
      const lock = el('div', 'lock-overlay');
      lock.append(
        el('span', 'lock-icon', '🔒'),
        el('span', '', ctx.i18n.t('ui.unlockAt', { level: map.unlockLevel })),
      );
      card.append(art, info, lock);
    } else {
      card.append(art, info);
      card.addEventListener('click', () => hooks.startRound(mode.id, map.id));
    }
    grid.append(card);
  });

  body.append(grid);
  return root;
}

// ------------------------------------------------------------------ howto

export function buildHowto(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'howto.title', hooks);
  const cols = el('div', 'howto-cols');

  const rules = el('div', 'howto-rules');
  const sections: [string, string[]][] = [
    ['🖱️', ['howto.aim', 'howto.shoot', 'howto.keys']],
    ['🔫', ['howto.magazine']],
    ['🎯', ['howto.perfect', 'howto.combo', 'howto.ranks']],
    ['⚠️', ['howto.decoy', 'howto.props', 'howto.events']],
  ];
  for (const [icon, keys] of sections) {
    const box = el('div', 'howto-box');
    box.append(el('h3', 'howto-box-title', icon));
    for (const key of keys) box.append(el('p', 'howto-line', ctx.i18n.t(key)));
    rules.append(box);
  }
  cols.append(rules);

  const legend = el('div', 'howto-legend');
  legend.append(el('h3', 'legend-title', `🐦 ${ctx.i18n.t('stats.targetsHit')}`));
  const list = el('div', 'legend-list');
  for (const target of TARGETS) {
    if (target.isBoss) continue;
    const row = el('div', 'legend-row');
    const swatch = el('span', 'legend-swatch');
    swatch.style.background = `#${target.color.toString(16).padStart(6, '0')}`;
    swatch.style.setProperty('--accent', `#${target.accentColor.toString(16).padStart(6, '0')}`);
    swatch.setAttribute('aria-hidden', 'true');
    const text = el('div', 'legend-text');
    text.append(
      el('span', 'legend-name', ctx.i18n.t(target.nameKey)),
      el('span', 'legend-desc', ctx.i18n.t(target.descKey)),
    );
    row.append(swatch, text, el('span', 'legend-points', `${target.basePoints}`));
    list.append(row);
  }
  legend.append(list);
  cols.append(legend);

  body.append(cols);
  return root;
}

// --------------------------------------------------------------- settings

interface SettingRowOpts {
  min: number;
  max: number;
  step: number;
  /** Receives the display value (same unit as min/max); the caller scales it. */
  onInput: (value: number) => void;
}

function sliderRow(
  ctx: GameContext,
  labelKey: string,
  value: number,
  opts: SettingRowOpts,
): HTMLElement {
  const row = el('div', 'set-row set-row-slider');
  const label = el('label', 'set-label', ctx.i18n.t(labelKey));
  const input = el('input', 'set-slider');
  input.type = 'range';
  input.min = String(opts.min);
  input.max = String(opts.max);
  input.step = String(opts.step);
  const out = el('output', 'set-value');
  const render = (v: number): void => {
    out.textContent = `${Math.round(v)} %`;
  };
  input.value = String(value);
  render(value);
  input.addEventListener('input', () => {
    const v = Number(input.value);
    render(v);
    opts.onInput(v);
  });
  const id = `slider-${labelKey.replace(/\W+/g, '-')}`;
  input.id = id;
  label.setAttribute('for', id);
  row.append(label, input, out);
  return row;
}

function toggleRow(
  ctx: GameContext,
  labelKey: string,
  value: boolean,
  onChange: (v: boolean) => void,
): HTMLElement {
  const row = el('div', 'set-row');
  const label = el('span', 'set-label', ctx.i18n.t(labelKey));
  const btn = el('button', `switch ${value ? 'on' : ''}`);
  btn.type = 'button';
  btn.setAttribute('role', 'switch');
  btn.setAttribute('aria-checked', String(value));
  btn.setAttribute('aria-label', ctx.i18n.t(labelKey));
  btn.append(el('span', 'switch-knob'));
  btn.addEventListener('click', () => {
    const next = btn.getAttribute('aria-checked') !== 'true';
    btn.setAttribute('aria-checked', String(next));
    btn.classList.toggle('on', next);
    onChange(next);
  });
  row.append(label, btn);
  return row;
}

function selectRow(
  ctx: GameContext,
  labelKey: string,
  value: string,
  options: [string, string][],
  onChange: (v: string) => void,
): HTMLElement {
  const row = el('div', 'set-row');
  const label = el('label', 'set-label', ctx.i18n.t(labelKey));
  const select = el('select', 'set-select');
  const id = `select-${labelKey.replace(/\W+/g, '-')}`;
  select.id = id;
  label.setAttribute('for', id);
  for (const [val, label2] of options) {
    const opt = el('option', '', label2);
    opt.value = val;
    if (val === value) opt.selected = true;
    select.append(opt);
  }
  select.addEventListener('change', () => onChange(select.value));
  row.append(label, select);
  return row;
}

function settingsSection(ctx: GameContext, titleKey: string): HTMLElement {
  const sec = el('section', 'set-section');
  sec.append(el('h3', 'set-section-title', ctx.i18n.t(titleKey)));
  return sec;
}

export function buildSettings(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'settings.title', hooks);
  const s = ctx.data.settings;
  const patch = (p: Parameters<GameContext['actions']['updateSettings']>[0]): void => {
    ctx.actions.updateSettings(p);
  };
  const scroll = el('div', 'settings-scroll');

  // --- audio ---------------------------------------------------------
  const audio = settingsSection(ctx, 'settings.audio');
  audio.append(
    sliderRow(ctx, 'settings.master', s.masterVolume * 100, {
      min: 0,
      max: 100,
      step: 1,
      onInput: (v) => patch({ masterVolume: v / 100 }),
    }),
    sliderRow(ctx, 'settings.music', s.musicVolume * 100, {
      min: 0,
      max: 100,
      step: 1,
      onInput: (v) => patch({ musicVolume: v / 100 }),
    }),
    sliderRow(ctx, 'settings.sfx', s.sfxVolume * 100, {
      min: 0,
      max: 100,
      step: 1,
      onInput: (v) => patch({ sfxVolume: v / 100 }),
    }),
    sliderRow(ctx, 'settings.ambient', s.ambientVolume * 100, {
      min: 0,
      max: 100,
      step: 1,
      onInput: (v) => patch({ ambientVolume: v / 100 }),
    }),
  );
  scroll.append(audio);

  // --- video ---------------------------------------------------------
  const video = settingsSection(ctx, 'settings.video');
  const fsRow = el('div', 'set-row');
  fsRow.append(el('span', 'set-label', ctx.i18n.t('settings.fullscreen')));
  fsRow.append(
    makeButton(
      s.fullscreen ? ctx.i18n.t('ui.on') : ctx.i18n.t('ui.off'),
      'btn-ghost btn-small',
      () => {
        ctx.actions.toggleFullscreen();
      },
    ),
  );
  video.append(
    fsRow,
    selectRow(
      ctx,
      'settings.quality',
      s.quality,
      [
        ['low', ctx.i18n.t('settings.quality.low')],
        ['medium', ctx.i18n.t('settings.quality.medium')],
        ['high', ctx.i18n.t('settings.quality.high')],
      ],
      (v) => patch({ quality: v as 'low' | 'medium' | 'high' }),
    ),
    sliderRow(ctx, 'settings.screenshake', s.screenshake * 100, {
      min: 0,
      max: 150,
      step: 1,
      onInput: (v) => patch({ screenshake: v / 100 }),
    }),
    sliderRow(ctx, 'settings.particles', s.particleDensity * 100, {
      min: 0,
      max: 150,
      step: 1,
      onInput: (v) => patch({ particleDensity: v / 100 }),
    }),
  );
  scroll.append(video);

  // --- gameplay ------------------------------------------------------
  const gameplay = settingsSection(ctx, 'settings.gameplay');
  const colorRow = el('div', 'set-row');
  const colorLabel = el('label', 'set-label', ctx.i18n.t('settings.crosshairColor'));
  const colorInput = el('input', 'set-color');
  colorInput.type = 'color';
  colorInput.value = /^#[0-9a-fA-F]{6}$/.test(s.crosshairColor) ? s.crosshairColor : '#ffdd55';
  const colorId = 'set-crosshair-color';
  colorInput.id = colorId;
  colorLabel.setAttribute('for', colorId);
  colorInput.addEventListener('input', () => patch({ crosshairColor: colorInput.value }));
  colorRow.append(colorLabel, colorInput);

  gameplay.append(
    sliderRow(ctx, 'settings.crosshairSize', s.crosshairSize * 100, {
      min: 60,
      max: 180,
      step: 1,
      onInput: (v) => patch({ crosshairSize: v / 100 }),
    }),
    colorRow,
    selectRow(
      ctx,
      'settings.crosshair',
      s.crosshairId,
      [
        ['classic', ctx.i18n.t('settings.crosshair.classic')],
        ['feather', ctx.i18n.t('settings.crosshair.feather')],
        ['ring', ctx.i18n.t('settings.crosshair.ring')],
        ['cross', ctx.i18n.t('settings.crosshair.cross')],
        ['moon', ctx.i18n.t('settings.crosshair.moon')],
        ['skull', ctx.i18n.t('settings.crosshair.skull')],
      ],
      (v) =>
        patch({ crosshairId: v as 'classic' | 'feather' | 'ring' | 'cross' | 'moon' | 'skull' }),
    ),
    selectRow(
      ctx,
      'settings.hudSkin',
      s.hudSkin,
      [
        ['standard', ctx.i18n.t('settings.hud.standard')],
        ['wood', ctx.i18n.t('settings.hud.wood')],
        ['minimal', ctx.i18n.t('settings.hud.minimal')],
        ['neon', ctx.i18n.t('settings.hud.neon')],
      ],
      (v) => patch({ hudSkin: v as 'standard' | 'wood' | 'minimal' | 'neon' }),
    ),
  );

  // Weapon skin: segmented buttons, locked ones grayed with unlock level.
  const skinRow = el('div', 'set-row set-row-skins');
  skinRow.append(el('span', 'set-label', ctx.i18n.t('settings.weaponSkin')));
  const skinBtns = el('div', 'skin-btns');
  const level = ctx.data.progress.level;
  for (const id of ['standard', 'moorland', 'moonlit', 'golden'] as const) {
    const unlocked = isCosmeticUnlocked('weaponSkin', id, level, ctx.data.achievements);
    const entry = COSMETIC_UNLOCKS.find((c) => c.kind === 'weaponSkin' && c.id === id);
    const btn = makeButton(
      ctx.i18n.t(`settings.weapon.${id}`),
      `btn-skin ${s.weaponSkin === id ? 'active' : ''} ${unlocked ? '' : 'locked'}`,
      () => {
        if (!unlocked) return;
        patch({ weaponSkin: id });
        for (const b of skinBtns.children) b.classList.remove('active');
        btn.classList.add('active');
      },
    );
    if (!unlocked) {
      btn.disabled = true;
      const req = entry?.achievement
        ? ctx.i18n.t(`achievements.${entry.achievement}.name`)
        : ctx.i18n.t('ui.unlockAt', { level: entry?.level ?? 1 });
      btn.title = req;
      btn.append(el('span', 'btn-lock', '🔒'));
    }
    skinBtns.append(btn);
  }
  skinRow.append(skinBtns);
  gameplay.append(
    skinRow,
    toggleRow(ctx, 'settings.redGreen', s.redGreenMode, (v) => patch({ redGreenMode: v })),
    toggleRow(ctx, 'settings.highContrastHits', s.highContrastHits, (v) =>
      patch({ highContrastHits: v }),
    ),
    toggleRow(ctx, 'settings.reducedMotion', s.reducedMotion, (v) => patch({ reducedMotion: v })),
    toggleRow(ctx, 'settings.reducedFlashes', s.reducedFlashes, (v) =>
      patch({ reducedFlashes: v }),
    ),
  );
  scroll.append(gameplay);

  // --- keys ------------------------------------------------------------
  const keys = settingsSection(ctx, 'settings.keys');
  const keyRows: [string, 'keyReload' | 'keyPause' | 'keyFullscreen' | 'keyDebug'][] = [
    ['settings.keyReload', 'keyReload'],
    ['settings.keyPause', 'keyPause'],
    ['settings.keyFullscreen', 'keyFullscreen'],
    ['settings.keyDebug', 'keyDebug'],
  ];
  for (const [labelKey, field] of keyRows) {
    const row = el('div', 'set-row');
    row.append(el('span', 'set-label', ctx.i18n.t(labelKey)));
    const btn = makeButton(keyLabel(ctx.data.settings[field]), 'btn-ghost btn-key', () => {
      captureKey(ctx, btn, field);
    });
    row.append(btn);
    keys.append(row);
  }
  scroll.append(keys);

  // --- language & reset --------------------------------------------------
  const langSec = settingsSection(ctx, 'settings.language');
  const langRow = el('div', 'set-row');
  langRow.append(el('span', 'set-label', ctx.i18n.t('settings.language')));
  langRow.append(languageToggle(ctx, hooks.refresh));
  langSec.append(langRow);

  const resetSec = el('section', 'set-section set-section-danger');
  const resetBtn = makeButton(ctx.i18n.t('settings.reset'), 'btn-danger', () => {
    if (resetBtn.dataset.confirm === 'true') {
      ctx.actions.resetProgress();
      return;
    }
    resetBtn.dataset.confirm = 'true';
    resetBtn.textContent = ctx.i18n.t('settings.resetConfirm');
    resetBtn.classList.add('armed');
  });
  resetSec.append(resetBtn);
  scroll.append(langSec, resetSec);

  body.append(scroll);
  return root;
}

/** Click-to-rebind: capture the next keydown as event.code. */
function captureKey(
  ctx: GameContext,
  btn: HTMLButtonElement,
  field: 'keyReload' | 'keyPause' | 'keyFullscreen' | 'keyDebug',
): void {
  if (btn.dataset.capturing === 'true') return;
  btn.dataset.capturing = 'true';
  btn.classList.add('capturing');
  btn.textContent = ctx.i18n.t('settings.keyPress');
  const onKey = (e: KeyboardEvent): void => {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key !== 'Escape') {
      ctx.actions.updateSettings({ [field]: e.code });
      btn.textContent = keyLabel(e.code);
    } else {
      btn.textContent = keyLabel(ctx.data.settings[field]);
    }
    cleanup();
  };
  const cleanup = (): void => {
    btn.dataset.capturing = 'false';
    btn.classList.remove('capturing');
    window.removeEventListener('keydown', onKey, true);
  };
  window.addEventListener('keydown', onKey, true);
}

// ------------------------------------------------------------- highscores

export function buildHighscores(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'highscores.title', hooks);
  let selected: ModeId = 'classic';

  const tabs = el('div', 'hs-tabs');
  tabs.setAttribute('role', 'tablist');
  const tableWrap = el('div', 'hs-table-wrap');

  const renderTabs = (): void => {
    tabs.replaceChildren();
    for (const mode of MODES) {
      const tab = makeButton(
        ctx.i18n.t(mode.nameKey),
        `hs-tab ${selected === mode.id ? 'active' : ''}`,
        () => {
          selected = mode.id;
          renderTabs();
          renderTable();
        },
      );
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-selected', String(selected === mode.id));
      tabs.append(tab);
    }
  };

  const renderTable = (): void => {
    tableWrap.replaceChildren();
    const entries = ctx.data.highscores
      .filter((h) => h.modeId === selected)
      .sort((a, b) => b.score - a.score)
      .slice(0, 20);
    if (entries.length === 0) {
      tableWrap.append(el('p', 'empty-state', ctx.i18n.t('highscores.empty')));
      return;
    }
    const table = el('table', 'hs-table');
    const head = el('thead');
    const headRow = el('tr');
    for (const key of [
      'highscores.col.rank',
      'highscores.col.score',
      'highscores.col.accuracy',
      'highscores.col.rankBadge',
      'highscores.col.map',
      'highscores.col.date',
    ]) {
      headRow.append(el('th', '', ctx.i18n.t(key)));
    }
    head.append(headRow);
    const tbody = el('tbody');
    entries.forEach((h, i) => {
      const tr = el('tr');
      if (i === 0) tr.classList.add('hs-first');
      const rankCell = el('td', 'hs-rank');
      rankCell.append(rankBadge(h.rank, true));
      tr.append(
        el('td', 'hs-pos', String(i + 1)),
        el('td', 'hs-score', fmtNum(ctx, h.score)),
        el('td', '', fmtPct(ctx, h.accuracy)),
        rankCell,
        el('td', '', ctx.i18n.t(`maps.${h.mapId}.name`)),
        el('td', '', formatDateKey(ctx, h.dateKey)),
      );
      tbody.append(tr);
    });
    table.append(head, tbody);
    tableWrap.append(table);
  };

  renderTabs();
  renderTable();
  body.append(tabs, tableWrap);
  return root;
}

// ------------------------------------------------------------------ stats

export function buildStats(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'stats.title', hooks);
  const st = ctx.data.stats;
  const grid = el('div', 'stats-grid');

  const tile = (labelKey: string, value: string): void => {
    const t = el('div', 'stat-tile');
    t.append(el('span', 'stat-value', value), el('span', 'stat-label', ctx.i18n.t(labelKey)));
    grid.append(t);
  };

  tile('stats.rounds', fmtNum(ctx, st.roundsPlayed));
  tile('stats.playtime', fmtPlaytime(st.playtimeMs));
  tile('stats.shots', fmtNum(ctx, st.totalShots));
  tile('stats.hits', fmtNum(ctx, st.totalHits));
  tile('stats.misses', fmtNum(ctx, st.totalMisses));
  tile('stats.accuracy', st.totalShots > 0 ? fmtPct(ctx, st.totalHits / st.totalShots) : '—');
  tile('stats.perfect', fmtNum(ctx, st.totalPerfect));
  tile('stats.bestScore', fmtNum(ctx, st.bestScore));
  tile('stats.maxCombo', `×${st.maxComboEver}`);
  tile('stats.dailyPlayed', fmtNum(ctx, st.dailyPlayed));
  tile('stats.dailyStreak', fmtNum(ctx, st.dailyStreak));
  tile('stats.secrets', `${st.secretsFound.length} / ${MAPS.length}`);
  tile('stats.chains', fmtNum(ctx, st.chainsTriggered));
  tile('stats.decoyHits', fmtNum(ctx, st.decoyHits));
  tile('stats.goldHits', fmtNum(ctx, st.goldHitsEver));
  tile('stats.zenRounds', fmtNum(ctx, st.zenRounds));
  tile('stats.endlessBest', st.endlessBestMs > 0 ? fmtMinSec(st.endlessBestMs) : '—');
  tile('stats.blitzBest', st.blitzBest > 0 ? fmtNum(ctx, st.blitzBest) : '—');
  tile(
    'stats.precisionBest',
    st.precisionBestAccuracy > 0 ? fmtPct(ctx, st.precisionBestAccuracy) : '—',
  );
  body.append(grid);

  // Bosses defeated (per boss).
  const bossSec = el('section', 'stats-section');
  bossSec.append(el('h3', '', `💀 ${ctx.i18n.t('stats.bosses')}`));
  const bossRow = el('div', 'stats-boss-row');
  for (const id of ['panzerhorst', 'akrobat', 'nachtschatten'] as const) {
    const cell = el('div', 'stats-boss');
    cell.append(
      el('span', 'stat-value', fmtNum(ctx, st.bossesDefeated[id] ?? 0)),
      el('span', 'stat-label', ctx.i18n.t(`targets.${id}.name`)),
    );
    bossRow.append(cell);
  }
  bossSec.append(bossRow);
  body.append(bossSec);

  // Per-target hit counts (top list).
  const targetSec = el('section', 'stats-section');
  targetSec.append(el('h3', '', `🐦 ${ctx.i18n.t('stats.targetsHit')}`));
  const entries = Object.entries(st.targetsHit)
    .filter(([, count]) => (count ?? 0) > 0)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .slice(0, 8);
  if (entries.length === 0) {
    targetSec.append(el('p', 'empty-state', ctx.i18n.t('highscores.empty')));
  } else {
    const list = el('div', 'stats-targets');
    const max = Math.max(1, entries[0]?.[1] ?? 1);
    for (const [id, count] of entries) {
      const row = el('div', 'stats-target');
      const bar = el('span', 'stats-target-bar');
      bar.style.setProperty('--frac', String(Math.min(1, (count ?? 0) / max)));
      row.append(
        el('span', 'stats-target-name', ctx.i18n.t(`targets.${id}.name`)),
        bar,
        el('span', 'stats-target-count', `×${fmtNum(ctx, count ?? 0)}`),
      );
      list.append(row);
    }
    targetSec.append(list);
  }
  body.append(targetSec);
  return root;
}

// --------------------------------------------------------------- progress

export function buildProgress(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'progress.title', hooks);
  body.append(xpBar(ctx));

  // Unlock timeline: maps + modes.
  const unlocks = el('section', 'prog-section');
  unlocks.append(el('h3', '', `🔓 ${ctx.i18n.t('progress.unlocks')}`));
  const timeline = el('div', 'prog-timeline');
  const level = ctx.data.progress.level;
  for (const map of MAPS) {
    const row = el('div', `prog-row ${level >= map.unlockLevel ? 'done' : ''}`);
    row.append(
      el('span', 'prog-row-icon', level >= map.unlockLevel ? '🗺️' : '🔒'),
      el('span', 'prog-row-name', ctx.i18n.t(map.nameKey)),
      el('span', 'prog-row-level', ctx.i18n.t('ui.level', { level: map.unlockLevel })),
    );
    timeline.append(row);
  }
  for (const mode of MODES) {
    const row = el('div', `prog-row ${level >= mode.unlockLevel ? 'done' : ''}`);
    row.append(
      el('span', 'prog-row-icon', level >= mode.unlockLevel ? iconFor(ctx, mode.iconKey) : '🔒'),
      el('span', 'prog-row-name', ctx.i18n.t(mode.nameKey)),
      el('span', 'prog-row-level', ctx.i18n.t('ui.level', { level: mode.unlockLevel })),
    );
    timeline.append(row);
  }
  unlocks.append(timeline);
  body.append(unlocks);

  // Cosmetics grid.
  const cosSec = el('section', 'prog-section');
  cosSec.append(el('h3', '', '🎨'));
  const groups: [string, 'crosshair' | 'hud' | 'weaponSkin'][] = [
    ['settings.crosshair', 'crosshair'],
    ['settings.hudSkin', 'hud'],
    ['settings.weaponSkin', 'weaponSkin'],
  ];
  for (const [groupKey, kind] of groups) {
    const group = el('div', 'prog-cos-group');
    group.append(el('h4', '', ctx.i18n.t(groupKey)));
    const items = el('div', 'prog-cos-grid');
    for (const entry of COSMETIC_UNLOCKS.filter((c) => c.kind === kind)) {
      const unlocked = isCosmeticUnlocked(kind, entry.id, level, ctx.data.achievements);
      const selected = ctx.data.cosmetics[kind] === entry.id;
      const nameKey = `settings.${kind === 'weaponSkin' ? 'weapon' : kind}.${entry.id}`;
      const item = el(
        'button',
        `prog-cos ${unlocked ? '' : 'locked'} ${selected ? 'selected' : ''}`,
      );
      item.type = 'button';
      const icon = el(
        'span',
        'prog-cos-icon',
        kind === 'crosshair' ? '🎯' : kind === 'hud' ? '🖥️' : '🔫',
      );
      icon.setAttribute('aria-hidden', 'true');
      item.append(icon, el('span', 'prog-cos-name', ctx.i18n.t(nameKey)));
      if (!unlocked) {
        const req = entry.achievement
          ? ctx.i18n.t(`achievements.${entry.achievement}.name`)
          : ctx.i18n.t('ui.unlockAt', { level: entry.level });
        item.append(el('span', 'prog-cos-req', `🔒 ${req}`));
        item.disabled = true;
      } else if (selected) {
        item.append(el('span', 'prog-cos-sel', `✓ ${ctx.i18n.t('ui.selected')}`));
      } else {
        item.addEventListener('click', () => ctx.actions.selectCosmetic(kind, entry.id));
      }
      items.append(item);
    }
    group.append(items);
    cosSec.append(group);
  }
  body.append(cosSec);

  // Badges.
  const badgeSec = el('section', 'prog-section');
  badgeSec.append(el('h3', '', `🅂 ${ctx.i18n.t('progress.badges')}`));
  if (ctx.data.progress.badges.length === 0) {
    badgeSec.append(el('p', 'empty-state', ctx.i18n.t('highscores.empty')));
  } else {
    const list = el('div', 'prog-badges');
    for (const badge of ctx.data.progress.badges) {
      let nameKey = badge;
      if (badge.startsWith('challenge:')) nameKey = `challenges.${badge.slice(10)}.name`;
      else if (badge.startsWith('achievement:')) nameKey = `achievements.${badge.slice(12)}.name`;
      list.append(el('span', 'prog-badge', ctx.i18n.t(nameKey)));
    }
    badgeSec.append(list);
  }
  body.append(badgeSec);

  // Daily info.
  const daily = ctx.data.daily;
  if (daily) {
    const dailySec = el('section', 'prog-section');
    dailySec.append(el('h3', '', `📅 ${ctx.i18n.t('progress.daily')}`));
    const row = el('div', 'prog-daily');
    row.append(
      el('span', '', ctx.i18n.t('progress.dailyPlayed')),
      el('span', '', ctx.i18n.t('progress.dailyStreak', { streak: ctx.data.stats.dailyStreak })),
      el('span', '', ctx.i18n.t('progress.dailyBest', { score: fmtNum(ctx, daily.best) })),
    );
    dailySec.append(row);
    body.append(dailySec);
  }
  return root;
}

// ----------------------------------------------------------- achievements

export function buildAchievements(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'ui.menu.achievements', hooks);
  const unlockedCount = ACHIEVEMENTS.filter(
    (a) => ctx.data.achievements[a.id]?.unlocked === true,
  ).length;
  body.append(
    el(
      'p',
      'ach-counter',
      ctx.i18n.t('progress.achievementsCount', {
        unlocked: unlockedCount,
        total: ACHIEVEMENTS.length,
      }),
    ),
  );
  const grid = el('div', 'ach-grid');
  ACHIEVEMENTS.forEach((ach, i) => {
    const record = ctx.data.achievements[ach.id];
    const unlocked = record?.unlocked === true;
    const card = el('div', `ach-card ${unlocked ? 'unlocked' : 'locked'}`);
    card.style.setProperty('--i', String(i));
    const icon = el('span', 'ach-icon', iconFor(ctx, ach.iconKey));
    icon.setAttribute('aria-hidden', 'true');
    card.append(icon);
    const text = el('div', 'ach-text');
    text.append(
      el('h4', 'ach-name', ctx.i18n.t(ach.nameKey)),
      el('p', 'ach-desc', ctx.i18n.t(ach.descKey)),
    );
    card.append(text);
    const foot = el('div', 'ach-foot');
    foot.append(el('span', 'ach-xp', `+${ach.xp} XP`));
    if (unlocked && record?.unlockedAt) {
      foot.append(el('span', 'ach-date', `✓ ${formatDate(ctx, record.unlockedAt)}`));
    } else {
      foot.append(el('span', 'ach-state', `🔒 ${ctx.i18n.t('ui.locked')}`));
    }
    card.append(foot);
    grid.append(card);
  });
  body.append(grid);
  return root;
}

// ---------------------------------------------------------------- credits

export function buildCredits(ctx: GameContext, hooks: ViewHooks): HTMLElement {
  const { root, body } = makePage(ctx, 'credits.title', hooks);
  const panel = el('div', 'credits-panel');
  const lines: [string, string][] = [
    ['🪶', ctx.i18n.t('credits.spec')],
    ['🎮', ctx.i18n.t('credits.built')],
    ['🔊', ctx.i18n.t('credits.audio')],
    ['🎨', ctx.i18n.t('credits.assets')],
    ['🧪', ctx.i18n.t('credits.benchmark')],
    ['💚', ctx.i18n.t('credits.thanks')],
  ];
  for (const [icon, text] of lines) {
    const row = el('p', 'credits-line');
    row.append(el('span', 'credits-icon', icon), el('span', '', text));
    panel.append(row);
  }
  panel.append(el('p', 'credits-fan', 'Moorland Mayhem – Featherstorm'));
  body.append(panel);
  return root;
}

// ------------------------------------------------------------------ pause

export interface PauseHooks {
  score: number;
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
}

export function buildPause(ctx: GameContext, hooks: PauseHooks): HTMLElement {
  const root = el('section', 'view view-pause');
  const panel = el('div', 'pause-panel');
  panel.append(el('h1', 'pause-title', ctx.i18n.t('pause.title')));

  const scoreRow = el('div', 'pause-score');
  scoreRow.append(
    el('span', 'pause-score-label', ctx.i18n.t('ui.score')),
    el('span', 'pause-score-value', fmtNum(ctx, hooks.score)),
  );
  panel.append(scoreRow);

  const btns = el('div', 'pause-btns');
  btns.append(makeButton(ctx.i18n.t('pause.resume'), 'btn-primary', hooks.onResume));
  btns.append(makeButton(ctx.i18n.t('pause.restart'), '', hooks.onRestart));
  btns.append(makeButton(ctx.i18n.t('pause.settings'), '', hooks.onSettings));

  // Quit with inline confirmation. The quit button itself must NOT call
  // onQuit directly — only the armed confirm row does.
  const quitBtn = makeButton(ctx.i18n.t('pause.quit'), 'btn-danger', () => undefined);
  let armed = false;
  quitBtn.addEventListener('click', () => {
    if (armed) return;
    armed = true;
    quitBtn.textContent = ctx.i18n.t('pause.quitConfirm');
    quitBtn.classList.add('armed');
    const confirmRow = el('div', 'pause-confirm');
    confirmRow.append(
      makeButton(ctx.i18n.t('ui.yes'), 'btn-danger btn-small', hooks.onQuit),
      makeButton(ctx.i18n.t('ui.no'), 'btn-ghost btn-small', () => {
        armed = false;
        quitBtn.textContent = ctx.i18n.t('pause.quit');
        quitBtn.classList.remove('armed');
        confirmRow.remove();
      }),
    );
    panel.append(confirmRow);
  });
  btns.append(quitBtn);
  panel.append(btns);
  root.append(panel);
  return root;
}
