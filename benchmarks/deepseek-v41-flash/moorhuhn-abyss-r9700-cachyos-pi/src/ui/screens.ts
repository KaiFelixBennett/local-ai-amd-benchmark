import { MAPS, MODES, type MapId, type ModeId } from '../core/config';
import { ACHIEVEMENTS, CHALLENGES } from '../core/achievements';
import { BADGES, CROSSHAIRS, HUD_THEMES, WEAPON_SKINS, xpForLevel } from '../core/progression';
import type { SaveData } from '../core/save';
import type { I18n } from '../core/i18n';
import { accuracy } from '../core/scoring';

const esc = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const MODE_ICONS: Record<ModeId, string> = {
  classic: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/><path d="M12 1v5M12 18v5M1 12h5M18 12h5"/></svg>',
  blitz: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8z"/></svg>',
  precision: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/><circle cx="12" cy="12" r="4"/><circle cx="12" cy="12" r="1.2" fill="currentColor"/></svg>',
  endless: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 12a4 4 0 0 1 4-4c3 0 4 8 7 8a4 4 0 0 0 0-8c-3 0-4 8-7 8a4 4 0 0 1-4-4z"/></svg>',
  daily: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M3 10h18M8 2v5M16 2v5"/><path d="M9 15h6"/></svg>',
  zen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M12 21c0-7 4-10 9-9-1 6-4 9-9 9z"/><path d="M12 21C12 14 8 11 3 12c1 6 4 9 9 9z"/><path d="M12 21v-9"/></svg>',
};

const MAP_ICONS: Record<MapId, string> = {
  nebelfog: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M3 17c2-4 5-5 8-3s6 1 8-2"/><path d="M3 12c2-4 5-5 8-3"/><path d="M12 21v-6"/></svg>',
  sturmklippen: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 20l6-12 3 5 2-3 5 10z"/><path d="M15 4v4M18 5v3"/></svg>',
  mondbruch: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M17 12a6 6 0 1 1-9-5 5 5 0 1 0 9 5z"/><circle cx="17" cy="12" r="1" fill="currentColor"/></svg>',
};

export interface ScreenContext {
  i18n: I18n;
  save: SaveData;
  level: number;
  selectedMode: ModeId;
  selectedMap: MapId;
  devUnlocked: boolean;
}

export function titleScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const feathers = Array.from({ length: 16 }, (_, i) => {
    const left = (i * 6.4 + 2) % 100;
    const delay = (i * 1.7) % 12;
    const duration = 9 + (i % 5) * 2;
    return `<div class="feather" style="left:${left}%;animation-delay:${delay}s;animation-duration:${duration}s"></div>`;
  }).join('');
  return `
  <section class="screen title-screen screen-enter" data-screen-id="title">
    <div class="feathers">${feathers}</div>
    <div class="title-wrap">
      <div class="kicker">${esc(t('app.byline'))}</div>
      <div class="title-xl">Moorland<br>Mayhem</div>
      <div class="title-sub">Featherstorm</div>
      <button class="title-prompt" data-action="show" data-screen="menu">${esc(t('menu.play'))} · ${esc(t('title.click'))}</button>
    </div>
    <div class="title-version">${esc(t('common.version', { v: '1.0' }))}</div>
  </section>`;
}

export function menuScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const save = ctx.save;
  const level = ctx.level;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const pct = next > base ? Math.round(((save.progress.xp - base) / (next - base)) * 100) : 100;
  const mode = MODES[ctx.selectedMode];
  return `
  <section class="screen screen-enter" data-screen-id="menu">
    <div class="panel">
      <div class="panel-head">
        <div>
          <div class="kicker">Moorland Mayhem</div>
          <h2>${esc(t('menu.play'))}</h2>
        </div>
        <span class="sub">${esc(t('app.tagline'))}</span>
      </div>
      <div class="menu-hero">
        <div class="level-ring" style="--pct:${pct}%"><span>${level}</span></div>
        <div>
          <h3>${esc(t('common.level', { level }))}</h3>
          <p>${esc(t('progress.xp'))} ${save.progress.xp.toLocaleString()} · ${esc(t('progress.currency'))} ${save.progress.currency.toLocaleString()}</p>
        </div>
        <div class="meta">
          ${esc(t('stats.bestScore'))}
          <strong>${save.stats.bestScore.toLocaleString()}</strong>
        </div>
      </div>
      <div class="divider" style="margin:22px 0"></div>
      <div class="menu-grid">
        <button class="btn primary wide" data-action="start">
          ${esc(t('menu.play'))} · ${esc(t(mode.nameKey))}
          <span class="key">Enter</span>
        </button>
        <button class="btn wide" data-action="show" data-screen="modes">${esc(t('menu.modes'))}</button>
        <button class="btn wide" data-action="show" data-screen="maps">${esc(t('menu.maps'))}</button>
        <button class="btn wide" data-action="daily">${esc(t('menu.daily'))}</button>
        <button class="btn wide" data-action="show" data-screen="settings">${esc(t('menu.settings'))}</button>
        <button class="btn wide" data-action="show" data-screen="stats">${esc(t('menu.stats'))}</button>
        <button class="btn wide" data-action="show" data-screen="progress">${esc(t('menu.progress'))}</button>
        <button class="btn wide" data-action="show" data-screen="achievements">${esc(t('menu.achievements'))}</button>
        <button class="btn wide" data-action="show" data-screen="highscores">${esc(t('menu.highscores'))}</button>
        <button class="btn wide" data-action="show" data-screen="help">${esc(t('menu.help'))}</button>
        <button class="btn wide" data-action="show" data-screen="credits">${esc(t('menu.credits'))}</button>
      </div>
      <div class="panel-foot" style="justify-content:space-between">
        <span class="small muted">${esc(t('map.nebelfog'))} · ${esc(t(mode.nameKey))}</span>
        <span class="small muted" data-seed-hint>${esc(t('menu.daily.streak'))}: ${save.stats.dailyStreak}</span>
      </div>
    </div>
  </section>`;
}

export function modesScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const cards = Object.values(MODES)
    .map((mode) => {
      const locked = !ctx.devUnlocked && ctx.level < mode.unlockLevel;
      const selected = ctx.selectedMode === mode.id;
      return `
      <button class="card ${locked ? 'locked' : ''} ${selected ? 'selected' : ''}" data-action="select-mode" data-mode="${mode.id}" ${locked ? 'aria-disabled="true"' : ''}>
        ${locked ? `<span class="lock-badge">${esc(t('common.unlockAt', { level: mode.unlockLevel }))}</span>` : ''}
        <span class="card-icon">${MODE_ICONS[mode.id]}</span>
        <h3>${esc(t(mode.nameKey))}</h3>
        <p>${esc(t(mode.descKey))}</p>
        <span class="card-meta">
          <span>${mode.duration > 0 ? `${mode.duration} s` : '∞'}</span>
          <span>${esc(t('common.par'))} ${mode.par.toLocaleString('de-DE')}</span>
        </span>
      </button>`;
    })
    .join('');
  return `
  <section class="screen screen-enter" data-screen-id="modes">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.modes'))}</div><h2>${esc(t('menu.modes'))}</h2></div>
        <span class="sub">${esc(t('common.select'))}: ${esc(t(MODES[ctx.selectedMode].nameKey))}</span>
      </div>
      <div class="grid modes">${cards}</div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
        <button class="btn primary" data-action="start">${esc(t('common.start'))} · ${esc(t(MODES[ctx.selectedMode].nameKey))}</button>
      </div>
    </div>
  </section>`;
}

export function mapsScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const cards = MAPS.map((map) => {
    const locked = !ctx.devUnlocked && ctx.level < map.unlockLevel;
    const selected = ctx.selectedMap === map.id;
    const p = map.palette;
    const exclusive = map.exclusive
      .map((kind) => esc(t(`target.${kind}`)))
      .join(', ');
    return `
    <button class="card map-card ${locked ? 'locked' : ''} ${selected ? 'selected' : ''}"
      data-action="select-map" data-map="${map.id}" ${locked ? 'aria-disabled="true"' : ''}
      style="--c-top:${p.skyTop};--c-bottom:${p.skyBottom};--c-sun:${p.sun};--c-mid:${p.mid};--c-near:${p.near}">
      ${locked ? `<span class="lock-badge">${esc(t('common.unlockAt', { level: map.unlockLevel }))}</span>` : ''}
      <span class="card-icon">${MAP_ICONS[map.id]}</span>
      <h3>${esc(t(map.nameKey))}</h3>
      <p>${esc(t(map.descKey))}</p>
      <span class="card-meta">
        <span>${esc(t('map.exclusive', { kinds: exclusive }))}</span>
        <span>${esc(t('map.weatherLabel'))}: ${esc(t(`map.weather.${map.weather}`))}</span>
      </span>
    </button>`;
  }).join('');
  return `
  <section class="screen screen-enter" data-screen-id="maps">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.maps'))}</div><h2>${esc(t('menu.maps'))}</h2></div>
        <span class="sub">${esc(t('common.select'))}: ${esc(t((MAPS.find((m) => m.id === ctx.selectedMap) ?? MAPS[0]!).nameKey))}</span>
      </div>
      <div class="grid maps">${cards}</div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
        <button class="btn primary" data-action="start">${esc(t('common.start'))}</button>
      </div>
    </div>
  </section>`;
}

function settingRow(
  label: string,
  control: string,
  hint?: string,
): string {
  return `<div class="setting-row"><div><span class="label">${label}</span>${hint ? `<span class="hint">${hint}</span>` : ''}</div>${control}</div>`;
}

function range(key: string, value: number, min = 0, max = 1, step = 0.01): string {
  return `<input type="range" min="${min}" max="${max}" step="${step}" value="${value}" data-setting="${key}">`;
}

function toggle(key: string, on: boolean): string {
  return `<button class="switch ${on ? 'on' : ''}" data-action="toggle" data-key="${key}" aria-pressed="${on}"></button>`;
}

export function settingsScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const s = ctx.save.settings;
  const crosshairOptions = CROSSHAIRS.filter((item) => ctx.devUnlocked || ctx.level >= item.unlockLevel)
    .map((item) => `<option value="${item.id}" ${s.crosshairColor === item.id ? 'selected' : ''}>${esc(t(item.nameKey))}</option>`)
    .join('');
  const hudOptions = HUD_THEMES.filter((item) => ctx.devUnlocked || ctx.level >= item.unlockLevel)
    .map((item) => `<option value="${item.id}" ${s.hudTheme === item.id ? 'selected' : ''}>${esc(t(item.nameKey))}</option>`)
    .join('');
  const skinOptions = WEAPON_SKINS.filter((item) => ctx.devUnlocked || ctx.level >= item.unlockLevel)
    .map((item) => `<option value="${item.id}" ${s.weaponSkin === item.id ? 'selected' : ''}>${esc(t(item.nameKey))}</option>`)
    .join('');
  return `
  <section class="screen screen-enter" data-screen-id="settings">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.settings'))}</div><h2>${esc(t('settings.title'))}</h2></div>
        <span class="sub">${esc(t('settings.saved'))}</span>
      </div>
      <div class="panel-body settings-grid">
        <div class="setting-group">
          <h3>${esc(t('settings.audio'))}</h3>
          ${settingRow(esc(t('settings.master')), range('masterVolume', s.masterVolume))}
          ${settingRow(esc(t('settings.music')), range('musicVolume', s.musicVolume), esc(t('settings.musicVolumeNote')))}
          ${settingRow(esc(t('settings.sfx')), range('sfxVolume', s.sfxVolume))}
          ${settingRow(esc(t('settings.ambient')), range('ambientVolume', s.ambientVolume))}
        </div>
        <div class="setting-group">
          <h3>${esc(t('settings.video'))}</h3>
          ${settingRow(esc(t('settings.fullscreen')), `<button class="switch ${s.fullscreen ? 'on' : ''}" data-action="toggle" data-key="fullscreen"></button>`)}
          ${settingRow(esc(t('settings.quality')), `<select data-setting="quality">
            <option value="low" ${s.quality === 'low' ? 'selected' : ''}>${esc(t('quality.low'))}</option>
            <option value="medium" ${s.quality === 'medium' ? 'selected' : ''}>${esc(t('quality.medium'))}</option>
            <option value="high" ${s.quality === 'high' ? 'selected' : ''}>${esc(t('quality.high'))}</option>
          </select>`)}
          ${settingRow(esc(t('settings.shake')), range('shake', s.shake, 0, 1.5))}
          ${settingRow(esc(t('settings.particles')), range('particles', s.particles, 0.25, 1))}
          ${settingRow(esc(t('settings.sensitivity')), range('sensitivity', s.sensitivity, 0.4, 2.5))}
        </div>
        <div class="setting-group">
          <h3>${esc(t('settings.accessibility'))}</h3>
          ${settingRow(esc(t('settings.crosshairSize')), range('crosshairSize', s.crosshairSize, 0.5, 2))}
          ${settingRow(esc(t('settings.crosshairColor')), `<select data-setting="crosshairColor">${crosshairOptions}</select>`)}
          ${settingRow(esc(t('settings.hudTheme')), `<select data-setting="hudTheme">${hudOptions}</select>`)}
          ${settingRow(esc(t('settings.weaponSkin')), `<select data-setting="weaponSkin">${skinOptions}</select>`)}
          ${settingRow(esc(t('settings.colorblind')), toggle('colorblind', s.colorblind))}
          ${settingRow(esc(t('settings.highContrast')), toggle('highContrast', s.highContrast))}
          ${settingRow(esc(t('settings.reduceMotion')), toggle('reduceMotion', s.reduceMotion))}
          ${settingRow(esc(t('settings.reduceFlashes')), toggle('reduceFlashes', s.reduceFlashes))}
        </div>
        <div class="setting-group">
          <h3>${esc(t('settings.language'))}</h3>
          ${settingRow(
            esc(t('settings.language')),
            `<select data-setting="language">
              <option value="auto" ${s.language === 'auto' ? 'selected' : ''}>Auto</option>
              <option value="de" ${s.language === 'de' ? 'selected' : ''}>Deutsch</option>
              <option value="en" ${s.language === 'en' ? 'selected' : ''}>English</option>
            </select>`,
          )}
          ${settingRow(esc(t('settings.restartTutorial')), `<button class="btn small" data-action="restart-tutorial">${esc(t('common.reset'))}</button>`)}
          ${import.meta.env.DEV ? settingRow(esc(t('settings.devUnlock')), `<button class="btn small danger" data-action="dev-unlock">${esc(t('common.on'))}</button>`) : ''}
          ${settingRow(esc(t('stats.reset')), `<button class="btn small danger" data-action="reset-stats">${esc(t('common.reset'))}</button>`)}
          ${settingRow(esc(t('highscores.clear')), `<button class="btn small danger" data-action="clear-scores">${esc(t('common.reset'))}</button>`)}
        </div>
      </div>
      <div class="panel-foot">
        <span class="scroll-cue" aria-hidden="true">${esc(t('common.scrollForMore'))} <b>↓</b></span>
        <button class="btn ghost" data-action="settings-back">${esc(t('menu.back'))}</button>
      </div>
    </div>
  </section>`;
}

const fmt = (value: number): string => Math.round(value).toLocaleString();
const pct = (value: number): string => `${Math.round(value * 100)}%`;

export function statsScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const s = ctx.save.stats;
  const kinds = Object.entries(s.targets).sort((a, b) => b[1] - a[1]);
  const kindRows = kinds
    .map(
      ([kind, count]) =>
        `<tr><td>${esc(t(`target.${kind}`))}</td><td>${fmt(count)}</td></tr>`,
    )
    .join('');
  const empty = s.rounds === 0;
  const minutes = Math.floor(s.timePlayedMs / 60000);
  return `
  <section class="screen screen-enter" data-screen-id="stats">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.stats'))}</div><h2>${esc(t('stats.title'))}</h2></div>
        <span class="sub">${esc(t('common.level', { level: ctx.level }))}</span>
      </div>
      ${empty ? `<div class="empty-state">${esc(t('stats.empty'))}</div>` : ''}
      <div class="stat-grid">
        ${statBox(t('stats.rounds'), fmt(s.rounds))}
        ${statBox(t('stats.bestScore'), fmt(s.bestScore))}
        ${statBox(t('stats.shots'), fmt(s.shots))}
        ${statBox(t('stats.hits'), fmt(s.hits))}
        ${statBox(t('stats.accuracy'), pct(accuracy(s.hits, s.shots)))}
        ${statBox(t('stats.perfects'), fmt(s.perfects))}
        ${statBox(t('stats.bestCombo'), fmt(s.bestCombo))}
        ${statBox(t('stats.bestHit'), fmt(s.bestHit))}
        ${statBox(t('stats.bosses'), fmt(s.bosses))}
        ${statBox(t('stats.chains'), fmt(s.chains))}
        ${statBox(t('stats.dailyStreak'), fmt(s.dailyStreak))}
        ${statBox(t('stats.timePlayed'), `${minutes} min`)}
      </div>
      <div class="divider" style="margin:22px 0"></div>
      <div class="grid two">
        <div>
          <h3 style="font-size:15px;margin-bottom:10px">${esc(t('stats.targets'))}</h3>
          ${kindRows ? `<table class="table"><thead><tr><th>${esc(t('stats.targetKind'))}</th><th>${esc(t('stats.hits'))}</th></tr></thead><tbody>${kindRows}</tbody></table>` : `<div class="empty-state">${esc(t('stats.empty'))}</div>`}
        </div>
        <div>
          <h3 style="font-size:15px;margin-bottom:10px">${esc(t('stats.bestDaily'))}</h3>
          <div class="stat-box"><span class="k">${esc(t('menu.daily'))}</span><span class="v">${fmt(s.bestDaily)}</span></div>
          <p class="small muted" style="margin-top:10px">${esc(t('menu.daily.streak'))}: ${s.dailyStreak} · ${esc(t('highscores.daily'))}: ${ctx.save.daily.date || '—'}</p>
        </div>
      </div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
      </div>
    </div>
  </section>`;
}

function statBox(label: string, value: string): string {
  return `<div class="stat-box"><span class="k">${esc(label)}</span><span class="v">${esc(value)}</span></div>`;
}

export function progressScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const save = ctx.save;
  const level = ctx.level;
  const base = xpForLevel(level);
  const next = xpForLevel(level + 1);
  const pctW = next > base ? Math.min(100, ((save.progress.xp - base) / (next - base)) * 100) : 100;
  const unlockItem = (id: string, nameKey: string, color: string, equipped: boolean): string => {
    const unlocked = ctx.devUnlocked || save.progress.unlocked.includes(id);
    return `<div class="unlock-item ${unlocked ? '' : 'locked'} ${equipped ? 'equipped' : ''}">
      <span class="swatch" style="background:${color}"></span>
      <span>${esc(t(nameKey))}</span>
    </div>`;
  };
  const crosshairs = CROSSHAIRS.map((item) => unlockItem(item.id, item.nameKey, item.color, save.progress.equipped.crosshair === item.id)).join('');
  const hud = HUD_THEMES.map((item) => unlockItem(item.id, item.nameKey, item.color, save.progress.equipped.hudTheme === item.id)).join('');
  const skins = WEAPON_SKINS.map((item) => unlockItem(item.id, item.nameKey, item.color, save.progress.equipped.weaponSkin === item.id)).join('');
  const badges = BADGES.map((badge) => {
    const unlocked = ctx.devUnlocked || level >= badge.unlockLevel;
    return `<div class="unlock-item ${unlocked ? '' : 'locked'}"><span class="swatch" style="background:${unlocked ? '#e8c877' : '#333'}"></span><span>${esc(t(badge.nameKey))}</span></div>`;
  }).join('');
  const challenges = CHALLENGES.map((challenge) => {
    const state = save.progress.challenges[challenge.id];
    return `<div class="challenge-card ${state?.done ? 'done' : ''}"><span class="mark">${state?.done ? '✓' : '·'}</span><span>${esc(t(challenge.nameKey))}</span></div>`;
  }).join('');
  return `
  <section class="screen screen-enter" data-screen-id="progress">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.progress'))}</div><h2>${esc(t('progress.title'))}</h2></div>
        <span class="sub">${esc(t('common.level', { level }))}</span>
      </div>
      <div class="spread" style="margin-bottom:12px">
        <div><span class="kicker">${esc(t('progress.xp'))}</span><div class="results-sub">${save.progress.xp.toLocaleString()} XP</div></div>
        <div style="text-align:right"><span class="kicker">${esc(t('progress.currency'))}</span><div class="results-sub">${save.progress.currency.toLocaleString()}</div></div>
      </div>
      <div class="xp-bar"><i style="--w:${pctW}%"></i></div>
      <p class="small muted" style="margin-top:8px">${next > base ? esc(t('progress.toNext', { n: next - save.progress.xp, level: level + 1 })) : esc(t('progress.unlocked'))}</p>
      <div class="divider" style="margin:22px 0"></div>
      <div class="panel-body">
        <div><h3 style="font-size:15px;margin-bottom:10px">${esc(t('progress.crosshairs'))}</h3><div class="unlock-grid">${crosshairs}</div></div>
        <div><h3 style="font-size:15px;margin-bottom:10px">${esc(t('progress.hudThemes'))}</h3><div class="unlock-grid">${hud}</div></div>
        <div><h3 style="font-size:15px;margin-bottom:10px">${esc(t('progress.weaponSkins'))}</h3><div class="unlock-grid">${skins}</div></div>
        <div><h3 style="font-size:15px;margin-bottom:10px">${esc(t('progress.badges'))}</h3><div class="unlock-grid">${badges}</div></div>
        <div><h3 style="font-size:15px;margin-bottom:10px">${esc(t('progress.challenges'))}</h3><div class="challenge-grid">${challenges}</div></div>
      </div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
      </div>
    </div>
  </section>`;
}

export function achievementsScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const save = ctx.save;
  const unlocked = Object.keys(save.progress.achievements);
  const cards = ACHIEVEMENTS.map((achievement) => {
    const done = unlocked.includes(achievement.id);
    return `<div class="achievement-card ${done ? 'unlocked' : ''}">
      <div class="badge">${done ? '✦' : '·'}</div>
      <h4>${esc(t(achievement.nameKey))}</h4>
      <p>${esc(t(achievement.descKey))}</p>
    </div>`;
  }).join('');
  return `
  <section class="screen screen-enter" data-screen-id="achievements">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.achievements'))}</div><h2>${esc(t('achievements.title'))}</h2></div>
        <span class="sub">${esc(t('achievements.progress', { done: unlocked.length, total: ACHIEVEMENTS.length }))}</span>
      </div>
      <div class="achievement-grid">${cards}</div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
      </div>
    </div>
  </section>`;
}

export function helpScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const items: { key: string; text: string }[] = [
    { key: '🖱', text: t('help.move') },
    { key: 'LMB', text: t('help.shoot') },
    { key: 'RMB / R', text: t('help.reload') },
    { key: '6', text: t('help.ammo') },
    { key: 'ESC / P', text: t('help.pause') },
    { key: 'F11', text: t('help.fullscreen') },
    { key: '✦', text: t('help.combo') },
    { key: '◎', text: t('help.perfect') },
    { key: '🌾', text: t('help.env') },
    { key: '☁', text: t('help.events') },
    { key: '⚑', text: t('help.boss') },
  ];
  return `
  <section class="screen screen-enter" data-screen-id="help">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.help'))}</div><h2>${esc(t('help.title'))}</h2></div>
        <span class="sub">${esc(t('app.tagline'))}</span>
      </div>
      <div class="help-list">
        ${items.map((item) => `<div class="help-item"><span class="key">${esc(item.key)}</span><p>${esc(item.text)}</p></div>`).join('')}
      </div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
        <button class="btn" data-action="tutorial">${esc(t('help.tutorial'))}</button>
      </div>
    </div>
  </section>`;
}

export function creditsScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  return `
  <section class="screen screen-enter" data-screen-id="credits">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.credits'))}</div><h2>${esc(t('credits.title'))}</h2></div>
      </div>
      <div class="credits-list">
        <div class="credit-row"><span class="k">${esc(t('credits.code'))}</span><span class="v">${esc(t('credits.codeValue'))}</span></div>
        <div class="credit-row"><span class="k">${esc(t('credits.engine'))}</span><span class="v">${esc(t('credits.engineValue'))}</span></div>
        <div class="credit-row"><span class="k">${esc(t('credits.art'))}</span><span class="v">${esc(t('credits.artValue'))}</span></div>
        <div class="credit-row"><span class="k">${esc(t('credits.music'))}</span><span class="v">${esc(t('credits.musicValue'))}</span></div>
      </div>
      <p class="muted small" style="margin-top:18px">${esc(t('credits.thanks'))}</p>
      <p class="muted small" style="margin-top:6px">${esc(t('credits.legal'))}</p>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
      </div>
    </div>
  </section>`;
}

export function highscoresScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const scores = ctx.save.scores.slice(0, 15);
  const rows = scores
    .map(
      (entry, index) => `<tr>
        <td>${index + 1}</td>
        <td class="rank-cell">${esc(entry.rank)}</td>
        <td>${entry.score.toLocaleString()}</td>
        <td>${esc(t(`mode.${entry.mode}`) ?? entry.mode)}</td>
        <td>${esc(t(`map.${entry.map}`) ?? entry.map)}</td>
        <td>${Math.round(entry.accuracy * 100)}%</td>
        <td>${esc(entry.date)}</td>
      </tr>`,
    )
    .join('');
  return `
  <section class="screen screen-enter" data-screen-id="highscores">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('menu.highscores'))}</div><h2>${esc(t('highscores.title'))}</h2></div>
        <span class="sub">${esc(t('stats.bestScore'))}: ${ctx.save.stats.bestScore.toLocaleString()}</span>
      </div>
      ${scores.length === 0 ? `<div class="empty-state">${esc(t('highscores.empty'))}</div>` : `
      <table class="table">
        <thead><tr>
          <th>#</th><th>${esc(t('highscores.rank'))}</th><th>${esc(t('common.score'))}</th>
          <th>${esc(t('highscores.mode'))}</th><th>${esc(t('highscores.map'))}</th>
          <th>${esc(t('results.accuracy'))}</th><th>${esc(t('highscores.date'))}</th>
        </tr></thead>
        <tbody>${rows}</tbody>
      </table>`}
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('menu.back'))}</button>
      </div>
    </div>
  </section>`;
}

export interface ResultsView {
  rank: string;
  rankNameKey: string;
  score: number;
  hits: number;
  misses: number;
  shots: number;
  accuracy: number;
  perfects: number;
  bestCombo: number;
  bestHit: number;
  reactionMs: number;
  eventBonus: number;
  xp: number;
  currency: number;
  isNewBest: boolean;
  bestDelta: number;
  bestScore: number;
  modeId: ModeId;
  mapId: MapId;
  date: string;
  kinds: { kind: string; count: number }[];
  newAchievements: string[];
  newChallenges: string[];
}

export function resultsScreen(ctx: ScreenContext, view: ResultsView): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  const kindChips = view.kinds
    .map((entry) => `<span class="kind-chip">${esc(t(`target.${entry.kind}`))} × ${entry.count}</span>`)
    .join('');
  const achievements = view.newAchievements
    .map((id) => `<span class="kind-chip">✦ ${esc(t(`achievements.${id}`))}</span>`)
    .join('');
  const challenges = view.newChallenges
    .map((id) => `<span class="kind-chip">✓ ${esc(t(`challenge.${id}`))}</span>`)
    .join('');
  return `
  <section class="screen screen-enter" data-screen-id="results">
    <div class="panel">
      <div class="panel-head">
        <div><div class="kicker">${esc(t('results.title'))}</div><h2>${esc(t(`mode.${view.modeId}`))} · ${esc(t(`map.${view.mapId}`))}</h2></div>
        <span class="sub">${esc(view.date)}</span>
      </div>
      ${view.isNewBest ? `<div class="record-ribbon">✦ ${esc(t('results.newRecord'))}${view.bestDelta > 0 ? ` · ${esc(t('results.beatBest', { n: view.bestDelta.toLocaleString() }))}` : ''}</div>` : ''}
      <div class="results-layout" style="margin-top:14px">
        <div class="rank-box">
          <div class="rank-letter" data-rank="${view.rank}" data-count-rank>${esc(view.rank)}</div>
          <div class="rank-name">${esc(t(view.rankNameKey))}</div>
        </div>
        <div>
          <div class="results-score" data-count-score data-value="${view.score}">0</div>
          <div class="results-sub">${esc(t('results.score'))}</div>
          <div class="results-grid">
            ${resultItem(t('results.hits'), view.hits)}
            ${resultItem(t('results.misses'), view.misses)}
            ${resultItem(t('results.shots'), view.shots)}
            ${resultItem(t('results.accuracy'), pct(view.accuracy))}
            ${resultItem(t('results.perfects'), view.perfects)}
            ${resultItem(t('results.bestCombo'), view.bestCombo)}
            ${resultItem(t('results.bestHit'), fmt(view.bestHit))}
            ${resultItem(t('results.reaction'), view.reactionMs > 0 ? `${Math.round(view.reactionMs)} ms` : '—')}
            ${resultItem(t('results.eventBonus'), fmt(view.eventBonus))}
          </div>
          <div class="divider" style="margin:12px 0"></div>
          <div class="spread">
            <span class="small muted">${esc(t('results.xp'))} <strong class="gold">+${view.xp}</strong></span>
            <span class="small muted">${esc(t('results.currency'))} <strong class="gold">+${view.currency}</strong></span>
            <span class="small muted">${esc(t('common.best'))} <strong class="gold">${view.bestScore.toLocaleString()}</strong></span>
          </div>
          ${kindChips ? `<div class="kind-list">${kindChips}</div>` : ''}
          ${achievements || challenges ? `<div class="kind-list">${achievements}${challenges}</div>` : ''}
        </div>
      </div>
      <div class="panel-foot">
        <button class="btn ghost" data-action="show" data-screen="menu">${esc(t('results.menu'))}</button>
        <button class="btn" data-action="copy-result">${esc(t('results.share'))}</button>
        <button class="btn primary" data-action="retry">${esc(t('results.retry'))}</button>
      </div>
    </div>
  </section>`;
}

function resultItem(label: string, value: string | number): string {
  return `<div class="result-item"><span class="k">${esc(label)}</span><span class="v">${esc(String(value))}</span></div>`;
}

export function pauseScreen(ctx: ScreenContext): string {
  const t = ctx.i18n.t.bind(ctx.i18n);
  return `
  <section class="screen screen-enter" data-screen-id="pause">
    <div class="panel pause-panel">
      <h2>${esc(t('pause.title'))}</h2>
      <div class="panel-body">
        <button class="btn primary wide" data-action="resume">${esc(t('pause.resume'))}</button>
        <button class="btn wide" data-action="pause-settings">${esc(t('pause.settings'))}</button>
        <button class="btn wide" data-action="restart">${esc(t('pause.restart'))}</button>
        <button class="btn ghost wide" data-action="quit">${esc(t('pause.quit'))}</button>
      </div>
    </div>
  </section>`;
}
