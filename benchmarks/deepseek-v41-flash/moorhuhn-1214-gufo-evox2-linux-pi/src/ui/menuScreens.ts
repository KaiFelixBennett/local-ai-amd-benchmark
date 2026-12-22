import { EVENT_CONFIGS } from '../config/events';
import { MAP_CONFIG_LIST, MAP_CONFIGS } from '../config/maps';
import { MODE_CONFIG_LIST, MODE_CONFIGS, type ModeId } from '../config/modes';
import { dailyRecordFor } from '../core/save';
import { bestScoreFor, isMapUnlocked, isModeUnlocked, levelProgress } from '../core/progression';
import { mapPreviewDataUrl } from '../game/art/preview';
import {
  barHtml,
  bindClick,
  esc,
  fmtDailyDate,
  fmtInt,
  modeTempoKey,
  screenEl,
} from './components';
import type { ScreenApi, ScreenView } from './types';

export function renderMenu(api: ScreenApi): ScreenView {
  const t = api.t;
  const lp = levelProgress(api.save.profile.xp);
  const dailyCfg = MODE_CONFIGS.daily;
  const dailyUnlocked = isModeUnlocked('daily', api.level);
  const todayRecord = dailyRecordFor(api.save, api.todayKey);
  const dailyMap = isMapUnlocked(api.selectedMap, api.level) ? api.selectedMap : 'nebelmoor';
  const dailyMapName = t(MAP_CONFIGS[dailyMap].nameKey);

  const menuBtn = (action: string, icon: string, titleKey: string, subKey: string, extra = ''): string => `
    <button type="button" class="menu-btn ${extra}" data-menu="${action}">
      <span class="menu-btn-icon">${esc(icon)}</span>
      <span class="menu-btn-text">
        <span class="menu-btn-title">${esc(t(titleKey))}</span>
        <span class="menu-btn-sub">${esc(t(subKey))}</span>
      </span>
    </button>
  `;

  const html = `
    <div class="menu-top">
      <div class="brand">
        <div class="brand-title">Moorland <span class="accent">Mayhem</span></div>
        <div class="brand-sub">${esc(t('app.subtitle'))} · ${esc(t('app.tagline'))}</div>
      </div>
      <div class="profile-card">
        <div class="profile-avatar">🪶</div>
        <div class="profile-info">
          <div class="profile-name">${esc(t('menu.profile'))} <span class="pill accent">${esc(t('menu.level', { level: lp.level }))}</span></div>
          <div class="profile-meta"><span>${esc(t('menu.xp', { current: fmtInt(lp.current, api.language), needed: fmtInt(lp.needed, api.language) }))}</span><span>${lp.level >= 50 ? 'MAX' : ''}</span></div>
          ${barHtml(lp.fraction)}
        </div>
        <div class="profile-wallet">
          <span>${esc(t('common.feathers'))}</span>
          <span>🪶 ${fmtInt(api.save.profile.feathers, api.language)}</span>
        </div>
      </div>
    </div>

    <div class="menu-main">
      <div class="menu-left">
        <div class="daily-card">
          <div class="eyebrow">${esc(t('menu.daily'))} · ${esc(t('menu.dailyToday', { date: fmtDailyDate(api.todayKey, api.language) }))}</div>
          <h3>${esc(t('menu.daily'))}</h3>
          <p>${esc(t('menu.dailySub'))}</p>
          <div class="daily-row">
            <span>${esc(t('menu.dailyRecord'))}</span>
            <span>${todayRecord ? `${fmtInt(todayRecord.score, api.language)} · ${esc(t('map.' + todayRecord.mapId))}` : esc(t('menu.dailyNone'))}</span>
          </div>
          <div class="daily-row">
            <span>${esc(t('highscores.target'))}</span>
            <span>${esc(dailyMapName)}</span>
          </div>
          ${
            dailyUnlocked
              ? `<button type="button" class="btn primary small" data-menu="daily">${esc(t('menu.dailyPlay'))}</button>`
              : `<button type="button" class="btn small is-locked" disabled>${esc(t('mode.daily'))} · ${esc(t('mode.unlockAt', { level: dailyCfg.unlockLevel }))}</button>`
          }
        </div>
        <div class="attract-hint">🪶 ${esc(t('menu.attractHint'))}</div>
      </div>

      <div class="menu-right">
        <div class="menu-grid">
          ${menuBtn('play', '🎯', 'menu.play', 'menu.playSub', 'primary-menu wide')}
          ${menuBtn('tutorial', '🎓', 'menu.tutorial', 'menu.tutorialSub')}
          ${menuBtn('howto', '📖', 'menu.howto', 'menu.howtoSub')}
          ${menuBtn('progress', '🎒', 'menu.progress', 'progress.shopSub')}
          ${menuBtn('achievements', '🏅', 'menu.achievements', 'menu.achievements')}
          ${menuBtn('stats', '📊', 'menu.stats', 'menu.stats')}
          ${menuBtn('highscores', '🏆', 'menu.highscores', 'menu.highscores')}
          ${menuBtn('settings', '⚙', 'menu.settings', 'menu.settings')}
          ${menuBtn('credits', '✦', 'menu.credits', 'credits.concept', 'wide')}
        </div>
      </div>
    </div>

    <div class="menu-foot">
      <span class="attract-hint">🪶 ${esc(t('menu.footer'))}</span>
      <span>${esc(t('app.title'))} · ${esc(t('app.subtitle'))}</span>
    </div>
  `;
  const element = screenEl('menu-screen', html);

  bindClick(element, '[data-menu]', (btn) => {
    const action = btn.dataset.menu;
    switch (action) {
      case 'play':
        api.actions.nav.open('mode');
        break;
      case 'tutorial':
        api.actions.round.startTutorial();
        break;
      case 'daily':
        api.actions.round.startDaily();
        break;
      case 'howto':
        api.actions.nav.open('howto');
        break;
      case 'progress':
        api.actions.nav.open('progress');
        break;
      case 'achievements':
        api.actions.nav.open('achievements');
        break;
      case 'stats':
        api.actions.nav.open('stats');
        break;
      case 'highscores':
        api.actions.nav.open('highscores');
        break;
      case 'settings':
        api.actions.nav.open('settings');
        break;
      case 'credits':
        api.actions.nav.open('credits');
        break;
      default:
        break;
    }
  });

  return { element };
}

export function renderMode(api: ScreenApi): ScreenView {
  const t = api.t;
  const cards = MODE_CONFIG_LIST.map((cfg) => {
    const unlocked = isModeUnlocked(cfg.id, api.level);
    const selected = api.selectedMode === cfg.id;
    const best = bestScoreFor(api.save.profile.highscores, cfg.id, api.selectedMap);
    const durationText =
      cfg.durationMs === null ? t('mode.infinite') : t('mode.duration', { seconds: Math.round(cfg.durationMs / 1000) });
    const ammoText = cfg.reserveAmmo === null ? t('mode.ammoInfinite') : t('mode.ammoPrecision');
    const tempoText = t(modeTempoKey(cfg.id));
    const bestText = best === null ? t('mode.noBest') : t('mode.best', { score: fmtInt(best, api.language) });
    return `
      <button type="button" class="select-card mode-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-mode="${cfg.id}" ${unlocked ? '' : 'disabled'}>
        <div class="mode-card-top">
          <span class="mode-icon">${esc(cfg.icon)}</span>
          <span class="pill ${unlocked ? 'accent' : 'lock'}">${unlocked ? esc(t('common.unlocked')) : esc(t('mode.unlockAt', { level: cfg.unlockLevel }))}</span>
        </div>
        <h3>${esc(t(cfg.nameKey))}</h3>
        <p>${esc(t(cfg.descKey))}</p>
        <div class="mode-stats">
          <div class="mode-stat"><span class="k">${esc(t('mode.stat1'))}</span><span class="v">${esc(durationText)}</span></div>
          <div class="mode-stat"><span class="k">${esc(t('mode.stat2'))}</span><span class="v">${esc(ammoText)}</span></div>
          <div class="mode-stat"><span class="k">${esc(t('mode.stat3'))}</span><span class="v">${esc(tempoText)}</span></div>
        </div>
        <div class="card-foot">
          <span>${selected && !unlocked ? esc(t('mode.unlockAt', { level: cfg.unlockLevel })) : esc(bestText)}</span>
          ${selected ? `<span class="pill accent">${esc(t('common.play'))}</span>` : ''}
        </div>
      </button>
    `;
  }).join('');

  const html = `
    <div class="screen-inner">
      <div class="screen-head">
        <div>
          <div class="eyebrow">${esc(t('menu.play'))}</div>
          <h2 class="title screen-title">${esc(t('mode.selectTitle'))}</h2>
          <p class="screen-sub">${esc(t('mode.selectSub'))}</p>
        </div>
        <div class="head-actions">
          <span class="pill accent">${esc(t('map.' + api.selectedMap))}</span>
          <button type="button" class="btn ghost small" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <div class="card-grid">${cards}</div>
      <div class="select-actions">
        <span class="select-note">${esc(t('map.selectSub'))}</span>
        <button type="button" class="btn primary" data-act="next">${esc(t('mode.continueToMap'))} →</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);

  bindClick(element, '[data-mode]', (btn) => {
    const modeId = btn.dataset.mode as ModeId | undefined;
    if (modeId) api.actions.round.selectMode(modeId);
  });
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  bindClick(element, '[data-act="next"]', () => api.actions.nav.open('map'));

  return { element };
}

export function renderMap(api: ScreenApi): ScreenView {
  const t = api.t;
  const selectedModeName = t(MODE_CONFIGS[api.selectedMode].nameKey);
  const cards = MAP_CONFIG_LIST.map((map) => {
    const unlocked = isMapUnlocked(map.id, api.level);
    const selected = api.selectedMap === map.id;
    const preview = mapPreviewDataUrl(map.id, 480, 270);
    const best = bestScoreFor(api.save.profile.highscores, api.selectedMode, map.id);
    const special = t(EVENT_CONFIGS[map.specialEvent].nameKey);
    const weather = t(map.weatherLabelKey);
    return `
      <button type="button" class="select-card map-card ${selected ? 'selected' : ''} ${unlocked ? '' : 'locked'}" data-map="${map.id}" ${unlocked ? '' : 'disabled'}>
        <div class="map-preview">
          <img src="${preview}" alt="${esc(t(map.nameKey))}" draggable="false" />
          <span class="map-tag">${esc(t(map.subtitleKey))}</span>
        </div>
        <div class="mode-card-top">
          <span class="mode-icon">${map.id === 'nebelmoor' ? '🌾' : map.id === 'sturmklippen' ? '🌊' : '🌕'}</span>
          <span class="pill ${unlocked ? 'accent' : 'lock'}">${unlocked ? esc(t('common.unlocked')) : esc(t('map.unlockAt', { level: map.unlockLevel }))}</span>
        </div>
        <h3>${esc(t(map.nameKey))}</h3>
        <p>${esc(t(map.descKey))}</p>
        <div class="map-meta">
          <span class="pill">${esc(t('map.special'))}: ${esc(special)}</span>
          <span class="pill">${esc(t('map.objects'))}: ${map.objects.length}</span>
          <span class="pill">${esc(t('map.chains'))}: ${map.chains.length}</span>
        </div>
        <div class="card-foot">
          <span>${best !== null ? esc(t('map.best', { score: fmtInt(best, api.language) })) : esc(t('mode.noBest'))} · ${esc(t('map.weather'))}: ${esc(weather)}</span>
          ${selected ? `<span class="pill accent">${esc(selectedModeName)}</span>` : ''}
        </div>
      </button>
    `;
  }).join('');

  const html = `
    <div class="screen-inner">
      <div class="screen-head">
        <div>
          <div class="eyebrow">${esc(selectedModeName)}</div>
          <h2 class="title screen-title">${esc(t('map.selectTitle'))}</h2>
          <p class="screen-sub">${esc(t('map.selectSub'))}</p>
        </div>
        <div class="head-actions">
          <button type="button" class="btn ghost small" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <div class="card-grid maps">${cards}</div>
      <div class="select-actions">
        <span class="select-note">${esc(t('mode.stat1'))}: ${
          MODE_CONFIGS[api.selectedMode].durationMs === null
            ? esc(t('mode.infinite'))
            : esc(t('mode.duration', { seconds: Math.round((MODE_CONFIGS[api.selectedMode].durationMs ?? 0) / 1000) }))
        } · ${esc(t('mode.stat2'))}: ${esc(
          MODE_CONFIGS[api.selectedMode].reserveAmmo === null ? t('mode.ammoInfinite') : t('mode.ammoPrecision'),
        )}</span>
        <button type="button" class="btn primary" data-act="start">${esc(t('map.start'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);

  bindClick(element, '[data-map]', (btn) => {
    const mapId = btn.dataset.map as ScreenApi['selectedMap'] | undefined;
    if (mapId) api.actions.round.selectMap(mapId);
  });
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  bindClick(element, '[data-act="start"]', () => api.actions.round.start(api.selectedMode, api.selectedMap));

  return { element };
}

export function renderHowto(api: ScreenApi): ScreenView {
  const t = api.t;
  const steps = [1, 2, 3, 4, 5, 6]
    .map(
      (n) => `
      <div class="info-card">
        <span class="step-no">${String(n).padStart(2, '0')}</span>
        <h3>${esc(t(`howto.step${n}.title`))}</h3>
        <p>${esc(t(`howto.step${n}.desc`))}</p>
      </div>
    `,
    )
    .join('');
  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.howto'))}</div>
          <h2 class="title head-title">${esc(t('howto.title'))}</h2>
        </div>
        <div class="head-actions">
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('howto.backToMenu'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.2cqh, 14px)">${esc(t('howto.intro'))}</p>
      <div class="panel-grid">${steps}</div>
      <div class="tip-line">💡 ${esc(t('howto.tip'))}</div>
      <div class="select-actions">
        <span class="select-note">${esc(t('tutorial.hint'))}</span>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button type="button" class="btn ghost" data-act="back">${esc(t('howto.backToMenu'))}</button>
          <button type="button" class="btn primary" data-act="tutorial">${esc(t('howto.cta'))}</button>
        </div>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  bindClick(element, '[data-act="tutorial"]', () => api.actions.round.startTutorial());
  return { element };
}
