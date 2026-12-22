import { ACHIEVEMENTS } from '../config/achievements';
import { COSMETICS, HUD_EQUIP_TO_UI, RETICLE_EQUIP_TO_UI, WEAPON_EQUIP_TO_UI, type CosmeticType } from '../config/cosmetics';
import { MAP_CONFIGS, MAP_IDS } from '../config/maps';
import { MODE_CONFIGS, PUBLIC_MODE_IDS, type ModeId, type PublicModeId } from '../config/modes';
import { TARGET_IDS } from '../config/targets';
import { levelProgress, mapUnlockEntries, modeUnlockEntries, xpForNextLevel } from '../core/progression';
import { MAX_LEVEL } from '../core/progression';
import {
  barHtml,
  bindClick,
  esc,
  fmtDate,
  fmtInt,
  fmtPct,
  fmtPlayTime,
  fmtSeed,
  rankCssClass,
  screenEl,
} from './components';
import type { ScreenApi, ScreenView } from './types';
import type { Settings } from '../core/types';

function isCosmeticEquipped(settings: Settings, id: string): boolean {
  const type = id.split('.')[0] as CosmeticType;
  if (type === 'reticle') return RETICLE_EQUIP_TO_UI[settings.reticle] === id;
  if (type === 'hud') return HUD_EQUIP_TO_UI[settings.hudTheme] === id;
  return WEAPON_EQUIP_TO_UI[settings.weaponSkin] === id;
}

export function renderHighscores(api: ScreenApi): ScreenView {
  const t = api.t;
  const filter = api.transient.highscoreFilter;
  const validFilter = filter === 'all' || PUBLIC_MODE_IDS.includes(filter) ? filter : 'all';
  const tabs: Array<'all' | PublicModeId> = ['all', ...PUBLIC_MODE_IDS];
  const entries = [...api.save.profile.highscores]
    .filter((entry) => validFilter === 'all' || entry.modeId === validFilter)
    .sort((a, b) => b.score - a.score)
    .slice(0, 50);

  const rows = entries
    .map((entry, index) => {
      const modeName = t(MODE_CONFIGS[entry.modeId]?.nameKey ?? 'mode.classic');
      const mapName = t(MAP_CONFIGS[entry.mapId]?.nameKey ?? 'map.nebelmoor');
      return `
        <tr class="${index === 0 ? 'score-row-top' : ''}">
          <td class="rank-cell"><span class="badge ${rankCssClass(entry.rank)}">${esc(entry.rank)}</span></td>
          <td class="num">${fmtInt(entry.score, api.language)}</td>
          <td>${esc(modeName)} · ${esc(mapName)}</td>
          <td class="num">${fmtPct(entry.accuracy, api.language, 1)}</td>
          <td class="num">${entry.maxCombo}</td>
          <td class="muted">${fmtDate(entry.date, api.language)}</td>
          <td class="muted">${fmtSeed(entry.seed)}</td>
        </tr>
      `;
    })
    .join('');

  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.highscores'))}</div>
          <h2 class="title head-title">${esc(t('highscores.title'))}</h2>
        </div>
        <div class="head-actions">
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.1cqh, 12px)">${esc(t('highscores.subtitle'))}</p>
      <div class="tabs">
        ${tabs
          .map(
            (id) =>
              `<button type="button" class="tab ${validFilter === id ? 'active' : ''}" data-filter="${id}">${
                id === 'all' ? esc(t('highscores.all')) : esc(t(MODE_CONFIGS[id].nameKey))
              }</button>`,
          )
          .join('')}
      </div>
      <div class="panel" style="padding: clamp(8px, 1cqw, 14px); overflow-x: auto">
        ${
          entries.length === 0
            ? `<div class="empty-state">${esc(t('highscores.empty'))}</div>`
            : `<table class="score-table">
                <thead>
                  <tr>
                    <th>${esc(t('highscores.rank'))}</th>
                    <th>${esc(t('highscores.score'))}</th>
                    <th>${esc(t('highscores.target'))}</th>
                    <th>${esc(t('highscores.accuracy'))}</th>
                    <th>${esc(t('highscores.combo'))}</th>
                    <th>${esc(t('highscores.date'))}</th>
                    <th>${esc(t('highscores.seed'))}</th>
                  </tr>
                </thead>
                <tbody>${rows}</tbody>
              </table>`
        }
      </div>
      <div class="select-actions">
        <span class="select-note">${esc(t('highscores.filter'))}: ${validFilter === 'all' ? esc(t('highscores.all')) : esc(t(MODE_CONFIGS[validFilter].nameKey))}</span>
        <button type="button" class="btn ghost" data-act="back">${esc(t('common.back'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);
  bindClick(element, '[data-filter]', (btn) => {
    const id = btn.dataset.filter;
    if (id === 'all' || PUBLIC_MODE_IDS.includes(id as PublicModeId)) {
      api.transient.highscoreFilter = id as 'all' | PublicModeId;
      api.actions.ui.playUi('click');
      api.rerender();
    }
  });
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  return { element };
}

export function renderStats(api: ScreenApi): ScreenView {
  const t = api.t;
  const stats = api.save.profile.stats;
  const hiddenTotal = MAP_IDS.reduce(
    (sum, mapId) => sum + MAP_CONFIGS[mapId].objects.filter((o) => o.hidden).length,
    0,
  );
  const tiles: Array<{ k: string; v: string; sub?: string }> = [
    { k: t('stats.rounds'), v: fmtInt(stats.roundsPlayed, api.language) },
    { k: t('stats.shots'), v: fmtInt(stats.totalShots, api.language) },
    { k: t('stats.hits'), v: fmtInt(stats.totalHits, api.language) },
    { k: t('stats.accuracy'), v: fmtPct(stats.bestAccuracy, api.language, 1) },
    { k: t('stats.perfect'), v: fmtInt(stats.totalPerfectHits, api.language) },
    { k: t('stats.bestCombo'), v: fmtInt(stats.bestCombo, api.language) },
    { k: t('stats.bestScore'), v: fmtInt(stats.bestScore, api.language) },
    { k: t('stats.lifetimeScore'), v: fmtInt(stats.totalScore, api.language) },
    { k: t('stats.playTime'), v: fmtPlayTime(stats.playTimeMs, api.language) },
    { k: t('stats.chains'), v: fmtInt(stats.chainsTriggered, api.language) },
    { k: t('stats.hidden'), v: `${fmtInt(stats.hiddenFound, api.language)} / ${fmtInt(hiddenTotal, api.language)}` },
    { k: t('stats.bosses'), v: fmtInt(stats.bossesDefeated, api.language) },
    { k: t('stats.swarms'), v: fmtInt(stats.swarmsCleared, api.language) },
    { k: t('stats.goldStorm'), v: fmtInt(stats.goldDuringStorm, api.language) },
  ];

  const byMode = PUBLIC_MODE_IDS.map((id) => ({
    id,
    name: t(MODE_CONFIGS[id].nameKey),
    count: stats.roundsByMode[id] ?? 0,
  })).filter((row) => row.count > 0);
  const byMap = MAP_IDS.map((id) => ({
    id,
    name: t(MAP_CONFIGS[id].nameKey),
    count: stats.roundsByMap[id] ?? 0,
  })).filter((row) => row.count > 0);
  const byTarget = TARGET_IDS.map((id) => ({
    id,
    name: t(`target.${id}`),
    count: stats.hitsByTarget[id] ?? 0,
  }))
    .filter((row) => row.count > 0)
    .sort((a, b) => b.count - a.count);

  const listLines = (rows: Array<{ id: string; name: string; count: number }>): string =>
    rows.length === 0
      ? `<div class="line"><span>${esc(t('stats.none'))}</span><span class="n">0</span></div>`
      : rows
          .map(
            (row) =>
              `<div class="line"><span>${esc(row.name)}</span><span class="n">${fmtInt(row.count, api.language)}</span></div>`,
          )
          .join('');

  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.stats'))}</div>
          <h2 class="title head-title">${esc(t('stats.title'))}</h2>
        </div>
        <div class="head-actions">
          ${stats.roundsByMode.tutorial ? `<span class="pill">${esc(t('stats.roundsCount', { count: stats.roundsByMode.tutorial }))} · ${esc(t('mode.tutorial'))}</span>` : ''}
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.1cqh, 12px)">${esc(t('stats.subtitle'))}</p>
      ${
        stats.roundsPlayed === 0 && stats.roundsByMode.tutorial === 0
          ? `<div class="panel"><div class="empty-state">${esc(t('stats.empty'))}</div></div>`
          : `
            <div class="stats-grid">
              ${tiles
                .map(
                  (tile) => `
                    <div class="stat-tile">
                      <span class="k">${esc(tile.k)}</span>
                      <span class="v">${esc(tile.v)}</span>
                      ${tile.sub ? `<span class="sub">${esc(tile.sub)}</span>` : ''}
                    </div>
                  `,
                )
                .join('')}
            </div>
            <div class="stat-columns">
              <div class="stat-list">
                <h4>${esc(t('stats.byMode'))}</h4>
                ${listLines(byMode)}
              </div>
              <div class="stat-list">
                <h4>${esc(t('stats.byMap'))}</h4>
                ${listLines(byMap)}
              </div>
              <div class="stat-list">
                <h4>${esc(t('stats.byTarget'))}</h4>
                ${listLines(byTarget)}
              </div>
            </div>
          `
      }
      <div class="select-actions">
        <span class="select-note">${esc(t('stats.lifetimeScore'))}: ${fmtInt(stats.totalScore, api.language)}</span>
        <button type="button" class="btn ghost" data-act="back">${esc(t('common.back'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  return { element };
}

export function renderProgress(api: ScreenApi): ScreenView {
  const t = api.t;
  const profile = api.save.profile;
  const lp = levelProgress(profile.xp);
  const shopTab: CosmeticType = api.transient.shopTab;
  const tabs: CosmeticType[] = ['reticle', 'hud', 'weapon'];
  const unlockedModes = modeUnlockEntries();
  const unlockedMaps = mapUnlockEntries();

  const unlockChips = (
    entries: Array<{ id: string; name: string; unlockLevel: number }>,
    lockedKey: string,
  ): string =>
    entries
      .map((entry) => {
        const done = api.level >= entry.unlockLevel;
        return `<span class="unlock-chip ${done ? 'done' : ''}">
          ${done ? '✓' : '🔒'} ${esc(entry.name)}
          <span class="lv">${done ? '' : esc(t(lockedKey, { level: entry.unlockLevel }))}</span>
        </span>`;
      })
      .join('');

  const modeChips = unlockChips(
    unlockedModes.map((entry) => ({
      id: entry.id,
      name: t(MODE_CONFIGS[entry.modeId].nameKey),
      unlockLevel: entry.unlockLevel,
    })),
    'progress.modeLocked',
  );
  const mapChips = unlockChips(
    unlockedMaps.map((entry) => ({
      id: entry.id,
      name: t(MAP_CONFIGS[entry.mapId].nameKey),
      unlockLevel: entry.unlockLevel,
    })),
    'progress.mapLocked',
  );

  const items = COSMETICS.filter((item) => item.type === shopTab);
  const cards = items
    .map((item) => {
      const owned = profile.cosmetics.includes(item.id);
      const equipped = owned && isCosmeticEquipped(api.settings, item.id);
      const canAfford = profile.feathers >= item.cost;
      const costText = item.cost === 0 ? t('progress.free') : fmtInt(item.cost, api.language);
      let actionBtn = '';
      if (equipped) {
        actionBtn = `<span class="pill accent">${esc(t('progress.equipped'))}</span>`;
      } else if (owned) {
        actionBtn = `<button type="button" class="btn small primary" data-equip="${item.id}">${esc(t('progress.equip'))}</button>`;
      } else if (canAfford) {
        actionBtn = `<button type="button" class="btn small primary" data-buy="${item.id}">${esc(t('progress.buy', { cost: costText }))}</button>`;
      } else {
        actionBtn = `<button type="button" class="btn small is-locked" disabled title="${esc(t('progress.notEnough', { cost: costText }))}">${esc(t('progress.notEnough', { cost: costText }))}</button>`;
      }
      return `
        <div class="shop-card ${equipped ? 'equipped' : ''}">
          <span class="shop-icon" style="color:${item.preview};border-color:${item.preview}66;background:${item.preview}22">${esc(item.icon)}</span>
          <div class="shop-info">
            <div class="n">${esc(t(item.nameKey))}</div>
            <div class="d">${esc(t(item.descKey))}</div>
          </div>
          <div class="shop-side">
            <span class="shop-price ${owned ? 'free' : canAfford ? '' : 'tooMuch'}">${owned ? esc(t('progress.owned')) : `${esc(costText)} 🪶`}</span>
            ${actionBtn}
          </div>
        </div>
      `;
    })
    .join('');

  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.progress'))}</div>
          <h2 class="title head-title">${esc(t('progress.title'))}</h2>
        </div>
        <div class="head-actions">
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.1cqh, 12px)">${esc(t('progress.subtitle'))}</p>

      <div class="progress-hero">
        <div class="level-card">
          <div class="lvl"><span>${esc(t('progress.level', { level: lp.level }))}</span><span>${esc(t('progress.xp', { current: fmtInt(lp.current, api.language), needed: fmtInt(lp.needed, api.language) }))}</span></div>
          ${barHtml(lp.fraction)}
          <div class="xp-note"><span>${
            lp.level >= MAX_LEVEL
              ? esc(t('progress.maxLevel'))
              : esc(t('progress.nextLevel', { needed: fmtInt(Math.max(0, xpForNextLevel(lp.level) - lp.current), api.language), level: lp.level + 1 }))
          }</span><span>${fmtInt(lp.totalXp, api.language)} XP</span></div>
        </div>
        <div class="wallet-card">
          <span class="label">${esc(t('progress.feathers', { count: '' }).trim())}</span>
          <span class="amount">🪶 ${fmtInt(profile.feathers, api.language)}</span>
        </div>
      </div>

      <div class="level-card" style="margin-bottom: clamp(8px, 1.1cqh, 14px)">
        <div class="lvl"><span>${esc(t('progress.unlocks'))}</span><span style="font-size:0.62em;color:rgba(248,237,214,0.52)">${esc(t('progress.unlocksSub'))}</span></div>
        <div class="unlock-list">${modeChips}${mapChips}</div>
      </div>

      <div class="level-card">
        <div class="lvl"><span>${esc(t('progress.shop'))}</span></div>
        <p class="xp-note" style="margin-top:0">${esc(t('progress.shopSub'))}</p>
        <div class="shop-tabs">
          ${tabs
            .map(
              (tab) =>
                `<button type="button" class="tab ${shopTab === tab ? 'active' : ''}" data-shop-tab="${tab}">${esc(t(`progress.tab.${tab}`))}</button>`,
            )
            .join('')}
        </div>
        <div class="shop-grid three">${cards}</div>
      </div>

      <div class="select-actions">
        <span class="select-note">${esc(t('progress.feathers', { count: fmtInt(profile.feathers, api.language) }))}</span>
        <button type="button" class="btn ghost" data-act="back">${esc(t('common.back'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);

  bindClick(element, '[data-shop-tab]', (btn) => {
    const tab = btn.dataset.shopTab as CosmeticType | undefined;
    if (tab && tabs.includes(tab)) {
      api.transient.shopTab = tab;
      api.actions.ui.playUi('click');
      api.rerender();
    }
  });
  bindClick(element, '[data-buy]', (btn) => {
    const id = btn.dataset.buy;
    if (id) {
      api.actions.settings.buy(id);
      api.rerender();
    }
  });
  bindClick(element, '[data-equip]', (btn) => {
    const id = btn.dataset.equip;
    if (id) {
      api.actions.settings.equip(id);
      api.rerender();
    }
  });
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  return { element };
}

export function renderAchievements(api: ScreenApi): ScreenView {
  const t = api.t;
  const profile = api.save.profile;
  const ctx = { lifetime: profile.stats, profile, level: api.level };
  const sections: Array<{ key: 'challenge' | 'achievement'; titleKey: string }> = [
    { key: 'challenge', titleKey: 'achievements.challenges' },
    { key: 'achievement', titleKey: 'achievements.achievements' },
  ];
  let doneTotal = 0;
  const sectionHtml = sections
    .map((section) => {
      const defs = ACHIEVEMENTS.filter((def) => def.category === section.key);
      const doneCount = defs.filter((def) => profile.achievements.includes(def.id)).length;
      doneTotal += doneCount;
      const cards = defs
        .map((def) => {
          const done = profile.achievements.includes(def.id);
          const live = def.progress(ctx);
          const best = profile.achievementBest[def.id] ?? 0;
          const value = done ? def.goal : Math.min(def.goal, Math.max(live, best));
          const fraction = done ? 1 : Math.max(0, Math.min(1, value / Math.max(1, def.goal)));
          return `
            <div class="ach-card ${done ? 'done' : ''}">
              <span class="ach-icon">${esc(def.icon)}</span>
              <div class="ach-body">
                <div class="n">${esc(t(def.nameKey))} <span class="pill ${done ? 'accent' : ''}">${esc(done ? t('achievements.done') : t('achievements.open'))}</span></div>
                <div class="d">${esc(t(def.descKey))}</div>
                <div class="ach-progress">
                  ${barHtml(fraction, done ? 'mint' : '')}
                  <span class="txt">${esc(t('achievements.progress', { value: fmtInt(value, api.language), goal: def.goal }))}</span>
                </div>
                <div class="ach-reward">${esc(t('achievements.reward', { count: def.rewardFeathers }))}</div>
              </div>
            </div>
          `;
        })
        .join('');
      return `
        <div class="ach-section">
          <h3>${esc(t(section.titleKey))} <span class="count">${esc(t('achievements.counter', { done: doneCount, total: defs.length }))}</span></h3>
          <div class="ach-grid">${cards}</div>
        </div>
      `;
    })
    .join('');

  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.achievements'))}</div>
          <h2 class="title head-title">${esc(t('achievements.title'))}</h2>
        </div>
        <div class="head-actions">
          <span class="pill accent">${esc(t('achievements.counter', { done: doneTotal, total: ACHIEVEMENTS.length }))}</span>
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.1cqh, 12px)">${esc(t('achievements.subtitle'))}</p>
      ${sectionHtml}
      <div class="select-actions">
        <span class="select-note">${esc(t('achievements.counter', { done: doneTotal, total: ACHIEVEMENTS.length }))} · ${esc(t('progress.feathers', { count: fmtInt(profile.feathers, api.language) }))}</span>
        <button type="button" class="btn ghost" data-act="back">${esc(t('common.back'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  return { element };
}

export function renderCredits(api: ScreenApi): ScreenView {
  const t = api.t;
  const items: Array<{ titleKey: string; textKey: string; icon: string }> = [
    { titleKey: 'credits.concept', textKey: 'credits.conceptText', icon: '✦' },
    { titleKey: 'credits.art', textKey: 'credits.artText', icon: '🎨' },
    { titleKey: 'credits.audio', textKey: 'credits.audioText', icon: '♫' },
    { titleKey: 'credits.tech', textKey: 'credits.techText', icon: '⚙' },
    { titleKey: 'credits.thanks', textKey: 'credits.thanksText', icon: '🪶' },
  ];
  const html = `
    <div class="screen-inner">
      <div class="content-head">
        <div class="title-wrap">
          <div class="eyebrow">${esc(t('menu.credits'))}</div>
          <h2 class="title head-title">${esc(t('credits.title'))}</h2>
        </div>
        <div class="head-actions">
          <button type="button" class="btn ghost small back-btn" data-act="back">← ${esc(t('common.back'))}</button>
        </div>
      </div>
      <p class="screen-sub" style="margin-bottom: clamp(8px, 1.1cqh, 12px)">${esc(t('app.tagline'))}</p>
      <div class="credits-grid">
        ${items
          .map(
            (item) => `
              <div class="credit-card">
                <h3>${esc(item.icon)} ${esc(t(item.titleKey))}</h3>
                <p>${esc(t(item.textKey))}</p>
              </div>
            `,
          )
          .join('')}
        <div class="credit-card">
          <h3>🏆 ${esc(t('credits.thanks'))}</h3>
          <p>${esc(t('credits.version'))}</p>
        </div>
      </div>
      <div class="select-actions">
        <span class="select-note">${esc(t('credits.version'))}</span>
        <button type="button" class="btn ghost" data-act="back">${esc(t('common.back'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('solid', html);
  bindClick(element, '[data-act="back"]', () => api.actions.nav.back());
  return { element };
}

export type { ModeId };
