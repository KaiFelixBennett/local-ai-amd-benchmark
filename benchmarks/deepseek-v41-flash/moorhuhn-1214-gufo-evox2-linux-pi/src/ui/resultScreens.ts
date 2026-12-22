import { ACHIEVEMENTS_BY_ID } from '../config/achievements';
import { MAP_CONFIGS, MAP_IDS, type MapId } from '../config/maps';
import { MODE_CONFIGS, PUBLIC_MODE_IDS, type ModeId } from '../config/modes';
import { TARGET_IDS } from '../config/targets';
import {
  barHtml,
  bindClick,
  esc,
  fmtInt,
  fmtPct,
  fmtReaction,
  rankCssClass,
  screenEl,
  targetNameKey,
} from './components';
import type { ScreenApi, ScreenView } from './types';
import type { RoundResultPackage, ScoreBreakdown } from '../core/types';

function unlockLabel(id: string, api: ScreenApi): string {
  if (id.startsWith('mode:')) {
    const modeId = id.slice(5) as ModeId;
    return api.t(MODE_CONFIGS[modeId]?.nameKey ?? 'mode.classic');
  }
  if (id.startsWith('map:')) {
    const mapId = id.slice(4) as MapId;
    return api.t(MAP_CONFIGS[mapId]?.nameKey ?? 'map.nebelmoor');
  }
  return id;
}

function breakdownRows(bestHit: ScoreBreakdown, api: ScreenApi): string {
  const t = api.t;
  const factorRow = (labelKey: string, value: number): string =>
    `<tr><td>${esc(t(labelKey))}</td><td>×${value.toFixed(2)}</td></tr>`;
  let html = `
    <tr><td>${esc(t('score.base'))}</td><td>${fmtInt(bestHit.basePoints, api.language)}</td></tr>
    ${factorRow('score.speed', bestHit.speedFactor)}
    ${factorRow('score.depth', bestHit.depthFactor)}
    ${factorRow('score.size', bestHit.sizeFactor)}
    ${factorRow('score.precision', bestHit.precisionFactor)}
    ${factorRow('score.combo', bestHit.comboMultiplier)}
    ${factorRow('score.time', bestHit.timeFactor)}
    ${factorRow('score.event', bestHit.eventMultiplier)}
    ${factorRow('score.mode', bestHit.modeFactor)}
    <tr><td>${esc(t('score.core'))}</td><td>${fmtInt(bestHit.core, api.language)}</td></tr>
  `;
  for (const bonus of bestHit.bonuses) {
    html += `<tr class="bonus"><td>${esc(t(bonus.labelKey))}</td><td>+${fmtInt(bonus.points, api.language)}</td></tr>`;
  }
  html += `<tr class="total"><td>${esc(t('result.score'))}</td><td>${fmtInt(bestHit.total, api.language)}</td></tr>`;
  return html;
}

export function renderResults(api: ScreenApi, result: RoundResultPackage): ScreenView {
  const t = api.t;
  const summary = result.summary;
  const modeName = t(MODE_CONFIGS[summary.modeId]?.nameKey ?? 'mode.classic');
  const mapName = t(MAP_CONFIGS[summary.mapId]?.nameKey ?? 'map.nebelmoor');
  const rank = summary.rank;
  const prevText =
    result.previousBest === null ? t('result.noPrevious') : `${t('result.previousBest')} ${fmtInt(result.previousBest, api.language)}`;
  const reactionNote =
    summary.averageReactionMs > 0
      ? summary.averageReactionMs <= 900
        ? ` · ${t('result.reactionFast')}`
        : ` · ${t('result.reactionSlow')}`
      : '';
  const stats: Array<{ k: string; v: string; tone?: string }> = [
    { k: t('result.accuracy'), v: fmtPct(summary.accuracy, api.language, 1) },
    { k: t('result.shots'), v: fmtInt(summary.shots, api.language) },
    { k: t('result.hits'), v: fmtInt(summary.hits, api.language) },
    { k: t('result.misses'), v: fmtInt(summary.misses, api.language) },
    { k: t('result.perfect'), v: fmtInt(summary.perfectHits, api.language), tone: 'gold' },
    { k: t('result.combo'), v: `×${summary.maxCombo} · ${fmtInt(summary.maxCombo, api.language)}` },
    { k: t('result.reaction'), v: `${fmtReaction(summary.averageReactionMs, api.language)}${reactionNote}` },
    { k: t('result.eventBonus'), v: fmtInt(summary.eventBonus, api.language), tone: 'gold' },
    { k: t('result.targets'), v: fmtInt(summary.targetCount, api.language) },
  ];

  const hitTargets = TARGET_IDS.map((id) => ({ id, count: summary.targetsHit[id] ?? 0 })).filter((row) => row.count > 0);
  const targetChips = hitTargets
    .map(
      (row) =>
        `<span class="target-chip">${esc(t(`target.${row.id}`))} <b>×${fmtInt(row.count, api.language)}</b></span>`,
    )
    .join('');

  const newAch = result.newAchievements
    .map((id) => {
      const def = ACHIEVEMENTS_BY_ID[id];
      if (!def) return '';
      return `
        <div class="result-ach">
          <span class="i">${esc(def.icon)}</span>
          <span class="txt">
            <span class="n">${esc(t(def.nameKey))}</span>
            <span class="d">${esc(t(def.descKey))}</span>
          </span>
          <span class="r">+${def.rewardFeathers} 🪶</span>
        </div>
      `;
    })
    .join('');

  const unlockChips =
    result.unlockedByLevel.length > 0
      ? `<div class="targets-chips">${result.unlockedByLevel
          .map((id) => `<span class="target-chip">🔓 ${esc(unlockLabel(id, api))}</span>`)
          .join('')}</div>`
      : '';

  const bestHit = summary.bestHit;
  const bestHitTitle = summary.bestHitTargetNameKey ? t(summary.bestHitTargetNameKey) : t('result.noHits');
  const bestHitBlocks = bestHit
    ? `
        <div class="result-best-hit">
          <div class="headline">
            <span>${esc(t('result.bestHit'))} · ${esc(bestHitTitle)}</span>
            <span class="v">${fmtInt(bestHit.total, api.language)}</span>
          </div>
          <table class="breakdown-table">
            <tbody>${breakdownRows(bestHit, api)}</tbody>
          </table>
        </div>
      `
    : `<div class="result-best-hit"><div class="headline"><span>${esc(t('result.bestHit'))}</span><span class="v">${esc(t('result.noHits'))}</span></div></div>`;

  const confetti =
    result.confetti && !api.settings.reducedMotion
      ? `<div class="confetti-field" aria-hidden="true">${Array.from({ length: 34 }, (_, i) => {
          const colors = ['#ffd166', '#ef6f6c', '#7be5c7', '#8ea9ff', '#ff9f5a', '#f5e8c8'];
          const left = (i * 37 + 11) % 100;
          const duration = 2.6 + ((i * 13) % 18) / 10;
          const delay = ((i * 7) % 20) / 10;
          const drift = ((i * 29) % 140) - 70;
          const color = colors[i % colors.length] ?? '#ffd166';
          return `<span class="confetti-piece" style="left:${left}%;background:${color};animation-duration:${duration.toFixed(1)}s;animation-delay:${delay.toFixed(1)}s;--drift:${drift}px"></span>`;
        }).join('')}</div>`
      : '';

  const html = `
    ${confetti}
    <div class="results-inner">
      <div class="results-top">
        <div class="result-headline">
          <div class="rank-medallion ${rankCssClass(rank)}">
            <span class="r">${esc(rank)}</span>
            <span class="t">${esc(t('common.rank'))}</span>
          </div>
          <div class="result-titles">
            <div class="label">${esc(t('result.title'))} · ${esc(modeName)} · ${esc(mapName)}</div>
            <div class="score">${fmtInt(summary.score, api.language)}</div>
            <div class="subline">
              <span class="rank-name">${esc(t(`rank.${rank}`))}</span>
              <span>·</span>
              <span>${esc(t('result.subtitle'))}</span>
              ${result.newHighscore ? `<span class="new-record">★ ${esc(t('result.newRecord'))}</span>` : `<span class="pill">${esc(prevText)}</span>`}
            </div>
          </div>
        </div>
        <div class="result-rewards">
          <div class="reward-chip"><span class="k">${esc(t('result.xp'))}</span><span class="v">+${fmtInt(result.xpGained, api.language)}</span></div>
          <div class="reward-chip"><span class="k">${esc(t('result.feathers'))}</span><span class="v">+${fmtInt(result.feathersGained, api.language)}</span></div>
          <div class="reward-chip"><span class="k">${esc(t('menu.level', { level: result.levelAfter }))}</span><span class="v">${
            result.levelAfter > result.levelBefore
              ? esc(t('result.levelUp', { before: result.levelBefore, after: result.levelAfter }))
              : esc(t('common.level', { level: result.levelAfter }))
          }</span></div>
        </div>
      </div>

      <div class="results-body">
        <div class="result-card">
          <h3>${esc(t('result.title'))} <span class="tag">${result.newHighscore ? esc(t('result.saved')) : esc(t('rank.' + rank))}</span></h3>
          <div class="result-stats">
            ${stats
              .map(
                (stat) => `
                  <div class="result-stat">
                    <span class="k">${esc(stat.k)}</span>
                    <span class="v ${stat.tone ?? ''}">${esc(stat.v)}</span>
                  </div>
                `,
              )
              .join('')}
          </div>
          ${result.dailyBest !== null ? `<div class="targets-chips"><span class="pill accent">${esc(t('result.dailyBest', { score: fmtInt(result.dailyBest, api.language) }))}</span></div>` : ''}
          ${bestHitBlocks}
        </div>

        <div class="result-card">
          <h3>${esc(t('result.targets'))} <span class="tag">${esc(t('result.totalHits', { count: fmtInt(summary.hits, api.language) }))}</span></h3>
          <div class="targets-chips">
            ${targetChips || `<span class="pill">${esc(t('result.noHits'))}</span>`}
          </div>
          <div style="margin-top: clamp(8px, 1cqh, 12px)">
            <h3 style="font-size: clamp(11px, 1.15cqw, 17px)">${esc(t('result.achievements'))}</h3>
            <div class="result-achievements">
              ${newAch || `<span class="pill">${esc(t('achievements.open'))}</span>`}
            </div>
            ${result.unlockedByLevel.length > 0 ? `<div style="margin-top:8px"><h3 style="font-size: clamp(11px, 1.15cqw, 17px)">${esc(t('result.lockedNote'))}</h3>${unlockChips}</div>` : ''}
          </div>
        </div>
      </div>

      <div class="results-actions">
        <button type="button" class="btn primary" data-res="again">↻ ${esc(t('result.again'))}</button>
        <button type="button" class="btn" data-res="mode">${esc(t('result.changeMode'))}</button>
        <button type="button" class="btn ghost" data-res="menu">${esc(t('result.toMenu'))}</button>
      </div>
    </div>
  `;
  const element = screenEl('results-screen', html);

  bindClick(element, '[data-res="again"]', () => api.actions.results.again());
  bindClick(element, '[data-res="mode"]', () => api.actions.results.changeMode());
  bindClick(element, '[data-res="menu"]', () => api.actions.results.toMenu());

  return { element };
}

export function renderPause(api: ScreenApi): ScreenView {
  const t = api.t;
  const modeName = t(MODE_CONFIGS[api.selectedMode]?.nameKey ?? 'mode.classic');
  const mapName = t(MAP_CONFIGS[api.selectedMap]?.nameKey ?? 'map.nebelmoor');
  const html = `
    <div class="overlay">
      <div class="overlay-card">
        <div class="eyebrow">${esc(modeName)} · ${esc(mapName)}</div>
        <h2 class="overlay-title">${esc(t('pause.title'))}</h2>
        <p class="overlay-sub">${esc(t('pause.subtitle'))}</p>
        <div class="overlay-actions">
          <button type="button" class="btn primary" data-pause="resume">▶ ${esc(t('pause.resume'))}</button>
          <div class="row">
            <button type="button" class="btn" data-pause="restart">${esc(t('pause.restart'))}</button>
            <button type="button" class="btn danger" data-pause="end">${esc(t('pause.end'))}</button>
          </div>
          <div class="row">
            <button type="button" class="btn" data-pause="settings">⚙ ${esc(t('pause.settings'))}</button>
            <button type="button" class="btn ghost" data-pause="menu">${esc(t('pause.menu'))}</button>
          </div>
        </div>
        <div class="overlay-foot">${esc(t('pause.hint'))}</div>
      </div>
    </div>
  `;
  const element = document.createElement('div');
  element.innerHTML = html;
  const overlay = (element.firstElementChild as HTMLElement) ?? element;
  bindClick(overlay, '[data-pause]', (btn) => {
    switch (btn.dataset.pause) {
      case 'resume':
        api.actions.pause.resume();
        break;
      case 'restart':
        api.actions.pause.restart();
        break;
      case 'end':
        api.actions.pause.end();
        break;
      case 'settings':
        api.actions.pause.settings();
        break;
      case 'menu':
        api.actions.pause.menu();
        break;
      default:
        break;
    }
  });
  return { element: overlay };
}

export function renderTutorialDone(api: ScreenApi): ScreenView {
  const t = api.t;
  const html = `
    <div class="overlay tutorial-done">
      <div class="overlay-card">
        <div class="eyebrow">🎓 ${esc(t('mode.tutorial'))}</div>
        <h2 class="overlay-title">${esc(t('tutorial.doneTitle'))}</h2>
        <p class="overlay-sub">${esc(t('tutorial.doneDesc'))}</p>
        <div class="tutorial-reward">🪶 ${esc(t('tutorial.reward'))}</div>
        <div class="overlay-actions">
          <button type="button" class="btn primary" data-tut="menu">${esc(t('tutorial.toMenu'))}</button>
        </div>
        <div class="overlay-foot">${esc(t('tutorial.hint'))}</div>
      </div>
    </div>
  `;
  const element = document.createElement('div');
  element.innerHTML = html;
  const overlay = (element.firstElementChild as HTMLElement) ?? element;
  bindClick(overlay, '[data-tut="menu"]', () => api.actions.tutorialDone.toMenu());
  return { element: overlay };
}

void barHtml;
void PUBLIC_MODE_IDS;
void MAP_IDS;
void targetNameKey;
