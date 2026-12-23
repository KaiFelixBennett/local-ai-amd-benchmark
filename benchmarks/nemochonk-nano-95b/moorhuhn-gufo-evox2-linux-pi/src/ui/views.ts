import { ACHIEVEMENTS } from '../core/achievements';
import {
  CHALLENGES,
  CROSSHAIRS,
  GUN_SKINS,
  HUD_SKINS,
  LOCATIONS,
  MODES,
  TARGETS,
} from '../core/config';
import type {
  HighscoreEntry,
  LocationId,
  ModeId,
  RoundResult,
  SaveData,
  Settings,
} from '../core/types';
import { dailyKey, dailySeed } from '../core/rng';
import { xpForLevel } from '../core/achievements';

export type Translate = (key: string, fallback?: string) => string;

const modeIcons: Record<ModeId, string> = {
  classic: '◉',
  blitz: 'ϟ',
  precision: '◎',
  endless: '∞',
  daily: '◷',
  zen: '≈',
};
const locationIcons: Record<LocationId, string> = { fen: '♒', cliffs: '♜', moon: '☾' };

export function birdEmblem(label = 'Featherstorm emblem'): string {
  return `<svg class="bird-emblem" viewBox="0 0 420 360" role="img" aria-label="${label}">
    <defs><linearGradient id="featherGold" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0ae"/><stop offset="1" stop-color="#e99a52"/></linearGradient></defs>
    <circle cx="210" cy="180" r="142" fill="none" stroke="currentColor" stroke-opacity=".18" stroke-width="2" stroke-dasharray="3 12"/>
    <circle cx="210" cy="180" r="112" fill="currentColor" fill-opacity=".06"/>
    <path d="M74 231C107 99 240 60 346 70" fill="none"/>
    <path d="M82 238C122 100 246 60 346 70C302 245 182 300 82 238Z" fill="url(#featherGold)"/>
    <path d="M91 252L330 70" stroke="#17282d" stroke-width="9" stroke-linecap="round"/>
    <path d="M142 202L115 157M180 174L159 119M222 148L211 96M263 126L269 79M302 108L319 70" stroke="#17282d" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
    <path d="M70 260C123 205 179 206 218 246C176 283 119 291 70 260Z" fill="#9fffd8" fill-opacity=".85"/>
    <circle cx="107" cy="246" r="8" fill="#17282d"/>
  </svg>`;
}

export function menuView(
  save: SaveData,
  selectedMode: ModeId,
  selectedLocation: LocationId,
  t: Translate,
): string {
  const bestKey =
    selectedMode === 'daily'
      ? `daily:${dailyKey()}:${selectedLocation}`
      : `${selectedMode}:${selectedLocation}`;
  const best = save.highscores[bestKey]?.[0]?.score ?? 0;
  const modes = (Object.keys(MODES) as ModeId[])
    .map((id) => {
      const config = MODES[id];
      const locked = !save.unlockedModes.includes(id);
      return `<button class="mode-card ${id === selectedMode ? 'selected' : ''} ${locked ? 'locked' : ''}" data-mode="${id}" ${locked ? 'disabled' : ''}>
      <span class="mode-icon">${modeIcons[id]}</span><span class="mode-copy"><strong>${t(`mode.${id}`)}</strong><small>${t(`mode.${id}Desc`)}</small></span>
      ${locked ? `<span class="lock">Lv. ${config.unlockLevel}</span>` : id === selectedMode ? '<span class="selected-dot"></span>' : ''}
    </button>`;
    })
    .join('');
  const locations = (Object.keys(LOCATIONS) as LocationId[])
    .map((id) => {
      const locked = !save.unlockedLocations.includes(id);
      return `<button class="location-card location-${id} ${id === selectedLocation ? 'selected' : ''} ${locked ? 'locked' : ''}" data-location="${id}" ${locked ? 'disabled' : ''}>
      <span class="location-thumb"><span>${locationIcons[id]}</span></span><span><strong>${t(`location.${id}`)}</strong><small>${t(`location.${id}Desc`)}</small></span>
    </button>`;
    })
    .join('');
  return `<section class="hero-panel">
    <div class="hero-copy">
      <div class="eyebrow"><span class="live-dot"></span>${t('menu.eyebrow')}</div>
      <h1>${t('app.title')}<span>${t('app.subtitle')}</span></h1>
      <p class="hero-description">${t('menu.description')}</p>
      <div class="hero-actions"><button class="button primary big" data-action="start">${t('menu.play')}<span>→</span></button><button class="button ghost" data-view="howto">${t('menu.howto')}</button></div>
      <div class="hero-meta"><span>6 ${t('menu.shots')}</span><i></i><span>3 ${t('menu.maps')}</span><i></i><span>∞ ${t('menu.fun')}</span></div>
    </div>
    <div class="hero-art">${birdEmblem(t('app.subtitle'))}<div class="art-stamp"><strong>100%</strong><span>${t('menu.ownWorld')}</span></div></div>
  </section>
  <section class="selection-panel">
    <div class="section-label">${t('menu.mode')}<span class="section-rule"></span></div>
    <div class="mode-grid">${modes}</div>
    <div class="section-label location-label">${t('menu.location')}<span class="section-rule"></span></div>
    <div class="location-grid">${locations}</div>
    <div class="launch-bar"><div class="best-block"><span>${t('menu.best')}</span><strong>${best.toLocaleString()}</strong>${selectedMode === 'daily' ? `<small>${t('menu.dailySeed')} · ${dailySeed().toString(16).toUpperCase()}</small>` : ''}</div><button class="button primary launch-button" data-action="start">${t('menu.play')}<span>→</span></button></div>
  </section>`;
}

export function panelTitle(title: string, subtitle = '', t?: Translate): string {
  return `<div class="panel-title"><div><div class="eyebrow">MOORLAND MAYHEM</div><h2>${title}</h2>${subtitle ? `<p>${subtitle}</p>` : ''}</div><button class="button ghost small" data-view="menu">← ${t ? t('common.back') : 'Back'}</button></div>`;
}

export function howtoView(t: Translate, reloadKey: 'r' | 'f' = 'r'): string {
  const targets = [
    'moor',
    'swift',
    'corkscrew',
    'armored',
    'gold',
    'fog',
    'decoy',
    'flock',
    'glider',
    'storm',
  ]
    .map((id) => `<span class="target-chip"><i></i>${t(`target.${id}`)}</span>`)
    .join('');
  return `${panelTitle(t('howto.title'), t('howto.subtitle'), t)}
    <div class="howto-grid">
      <article class="info-card"><span class="info-number">01</span><h3>${t('howto.controls')}</h3><p>${t('howto.step1')}</p><div class="key-row"><kbd>${t('howto.shoot').toUpperCase()}</kbd><span>${t('howto.shoot')}</span><kbd>${t('howto.rightClick')} / ${reloadKey.toUpperCase()}</kbd><span>${t('howto.reload')}</span><kbd>ESC</kbd><span>${t('howto.pause')}</span></div></article>
      <article class="info-card"><span class="info-number">02</span><h3>${t('howto.step2')}</h3><p>${t('howto.step3')}</p><div class="mini-diagram"><span class="diagram-ring"></span><span class="diagram-dot"></span><strong>PERFECT</strong></div></article>
      <article class="info-card wide"><span class="info-number">03</span><h3>${t('howto.workshop')}</h3><p>${t('howto.step4')}</p><div class="chain-diagram"><span>${t('howto.windmill')}</span><b>→</b><span>${t('howto.cans')}</span><b>→</b><span>${t('howto.bucket')}</span><b>→</b><span>${t('howto.bell')}</span><b>→</b><span class="gold">${t('howto.golden')}</span></div></article>
    </div><div class="target-legend">${targets}</div><div class="panel-actions"><button class="button primary" data-action="tutorial">${t('howto.start')}</button><button class="button ghost" data-view="menu">${t('common.back')}</button></div>`;
}

export function scoresView(save: SaveData, t: Translate): string {
  const entries: Array<HighscoreEntry & { key: string }> = Object.entries(save.highscores).flatMap(
    ([key, values]) => values.map((entry) => ({ ...entry, key })),
  );
  entries.sort((a, b) => b.score - a.score);
  const formatKey = (key: string): string => {
    const parts = key.split(':');
    if (parts[0] === 'daily')
      return `${t('mode.daily')} · ${parts[1] ?? ''} · ${t(`location.${parts[2] ?? 'fen'}`)}`;
    return `${t(`mode.${parts[0] ?? 'classic'}`)} · ${t(`location.${parts[1] ?? 'fen'}`)}`;
  };
  const rows = entries
    .slice(0, 12)
    .map(
      (entry, index) =>
        `<div class="score-row"><span class="score-rank">${index + 1}</span><span class="score-mode">${formatKey(entry.key)}</span><span class="score-accuracy">${entry.accuracy.toFixed(0)}% ✓</span><span class="score-value">${entry.score.toLocaleString()}</span><span class="rank-badge rank-${entry.rank}">${entry.rank}</span></div>`,
    )
    .join('');
  const daily = Object.entries(save.dailyBests)
    .map(
      ([key, value]) =>
        `<div class="daily-row"><span>${key}</span><strong>${value.toLocaleString()}</strong></div>`,
    )
    .join('');
  return `${panelTitle(t('scores.title'), t('scores.subtitle'), t)}
    <div class="scores-layout"><section class="info-card"><div class="score-head"><span>#</span><span>${t('scores.modeLocation')}</span><span>${t('scores.quote')}</span><span>${t('scores.points')}</span><span>${t('scores.rank')}</span></div>${rows || `<div class="empty-state"><span>⌖</span><h3>${t('scores.empty')}</h3><button class="button primary" data-view="menu">${t('menu.play')}</button></div>`}</section><aside class="info-card daily-card"><h3>${t('scores.dailyRecords')}</h3>${daily || `<p class="muted">${t('scores.noDaily')}</p>`}<div class="seed-note">${t('scores.dailySeed')}<br><strong>${dailySeed().toString(16).toUpperCase()}</strong></div></aside></div>`;
}

export function statsView(save: SaveData, t: Translate): string {
  const s = save.stats;
  const totalShots = Math.max(1, s.shots);
  const cards = [
    [t('stats.rounds'), s.rounds.toLocaleString(), '↻'],
    [t('stats.playTime'), `${Math.floor(s.playSeconds / 60)} ${t('stats.minutes')}`, '◷'],
    [t('stats.bestScore'), s.bestScore.toLocaleString(), '✦'],
    [t('stats.bestCombo'), `×${s.bestCombo}`, '⚡'],
    [t('stats.bosses'), s.bosses.toLocaleString(), '♜'],
    [t('stats.chains'), s.chains.toLocaleString(), '⚙'],
  ]
    .map(
      ([label, value, icon]) =>
        `<article class="stat-card"><span>${icon}</span><small>${label}</small><strong>${value}</strong></article>`,
    )
    .join('');
  return `${panelTitle(t('stats.title'), t('stats.subtitle'), t)}<div class="stats-grid">${cards}</div><section class="info-card accuracy-card"><div><h3>${t('stats.overallAccuracy')}</h3><p>${s.hits.toLocaleString()} ${t('stats.hitsShort')} · ${s.misses.toLocaleString()} ${t('stats.missesShort')} · ${s.perfectHits.toLocaleString()} ${t('stats.perfectShort')}</p></div><div class="big-accuracy">${Math.round((s.hits / totalShots) * 100)}<small>%</small></div><div class="progress-track"><span style="width:${Math.min(100, (s.hits / totalShots) * 100)}%"></span></div></section>`;
}

export function progressView(save: SaveData, t: Translate): string {
  const currentXp = xpForLevel(save.level);
  const nextXp = xpForLevel(save.level + 1);
  const progress = Math.min(100, ((save.xp - currentXp) / Math.max(1, nextXp - currentXp)) * 100);
  const challenges = CHALLENGES.map((challenge) => {
    const progress = save.challenges.find((item) => item.id === challenge.id);
    const value = Math.min(challenge.target, progress?.value ?? 0);
    return `<div class="challenge-row ${progress?.completedAt ? 'completed' : ''}"><span class="challenge-check">${progress?.completedAt ? '✓' : '○'}</span><div><strong>${t(challenge.key)}</strong><div class="progress-track"><span style="width:${(value / challenge.target) * 100}%"></span></div></div><b>${value}/${challenge.target}</b></div>`;
  }).join('');
  const crosshairs = Object.entries(CROSSHAIRS)
    .map(([id, config]) =>
      unlockCard(
        id,
        config.nameKey,
        config.unlockLevel,
        save.unlockedCrosshairs.includes(id),
        save.selectedCrosshair === id,
        'crosshair',
        t,
      ),
    )
    .join('');
  const huds = Object.entries(HUD_SKINS)
    .map(([id, config]) =>
      unlockCard(
        id,
        config.nameKey,
        config.unlockLevel,
        save.unlockedHuds.includes(id),
        save.selectedHud === id,
        'hud',
        t,
      ),
    )
    .join('');
  const skins = Object.entries(GUN_SKINS)
    .map(([id, config]) =>
      unlockCard(
        id,
        config.nameKey,
        config.unlockLevel,
        save.unlockedSkins.includes(id),
        save.selectedSkin === id,
        'skin',
        t,
      ),
    )
    .join('');
  return `${panelTitle(t('progress.title'), t('progress.subtitle'), t)}
    <section class="level-card"><div class="level-emblem">${save.level}</div><div class="level-copy"><small>${t('progress.level')}</small><h3>${t('progress.moorImp')} ${save.level}</h3><div class="progress-track"><span style="width:${progress}%"></span></div><p>${save.xp.toLocaleString()} ${t('progress.xp')} · ${Math.max(0, nextXp - save.xp).toLocaleString()} ${t('progress.toLevel')} ${save.level + 1}</p></div><div class="coin-purse"><span>●</span><strong>${save.coins}</strong><small>${t('progress.coins')}</small></div></section>
    <div class="progress-columns"><section><div class="section-label">${t('progress.challenges')}</div><div class="info-card challenge-list">${challenges}</div></section><section><div class="section-label">${t('progress.unlocks')}</div><div class="info-card unlock-list"><h3>${t('progress.crosshairs')}</h3><div class="unlock-grid">${crosshairs}</div><h3>${t('progress.huds')}</h3><div class="unlock-grid">${huds}</div><h3>${t('progress.skins')}</h3><div class="unlock-grid">${skins}</div></div></section></div>`;
}

function unlockCard(
  id: string,
  nameKey: string,
  level: number,
  unlocked: boolean,
  selected: boolean,
  type: string,
  t: Translate,
): string {
  const locked = !unlocked;
  return `<button class="unlock-card ${selected ? 'selected' : ''} ${locked ? 'locked' : ''}" data-unlock-type="${type}" data-unlock-id="${id}" ${locked ? 'disabled' : ''}><span class="unlock-swatch swatch-${id}"></span><span><strong>${t(nameKey)}</strong><small>${locked ? `${t('common.level')} ${level}` : selected ? t('progress.active') : t('progress.available')}</small></span></button>`;
}

export function achievementsView(save: SaveData, t: Translate): string {
  const cards = ACHIEVEMENTS.map((achievement) => {
    const unlocked = save.achievements.find((item) => item.id === achievement.id);
    return `<article class="achievement-card ${unlocked ? 'unlocked' : 'locked'}"><div class="achievement-icon">${unlocked ? achievement.icon : '?'}</div><div><h3>${t(achievement.key)}</h3><p>${unlocked ? `${t('achievements.unlocked')} · ${new Date(unlocked.unlockedAt).toLocaleDateString()}` : t('achievements.locked')}</p></div><span class="achievement-state">${unlocked ? '✓' : '◇'}</span></article>`;
  }).join('');
  return `${panelTitle(t('achievements.title'), `${save.achievements.length} / ${ACHIEVEMENTS.length} ${t('achievements.collected')}`, t)}<div class="achievement-grid">${cards}</div>`;
}

export function settingsView(
  settings: Settings,
  t: Translate,
  unlockedCrosshairs: string[] = [],
): string {
  const range = (key: keyof Settings, label: string) => {
    const min = key === 'crosshairSize' ? 0.6 : 0;
    const max = key === 'crosshairSize' ? 1.8 : 1;
    return `<label class="setting-row"><span>${label}</span><input type="range" min="${min}" max="${max}" step="0.05" value="${settings[key] as number}" data-setting="${key}"><output>${Math.round((settings[key] as number) * 100)}%</output></label>`;
  };
  const toggle = (key: keyof Settings, label: string) =>
    `<label class="setting-row toggle-row"><span>${label}</span><input type="checkbox" ${settings[key] ? 'checked' : ''} data-setting="${key}"><i class="toggle"></i></label>`;
  return `${panelTitle(t('nav.settings'), t('settings.saved'), t)}
    <div class="settings-columns"><section class="info-card"><h3>${t('settings.audio')}</h3>${range('masterVolume', t('settings.master'))}${range('musicVolume', t('settings.music'))}${range('sfxVolume', t('settings.sfx'))}${range('ambientVolume', t('settings.ambient'))}<h3 class="settings-subhead">${t('settings.gameplay')}</h3><label class="setting-row"><span>${t('settings.quality')}</span><select data-setting="quality"><option value="low" ${settings.quality === 'low' ? 'selected' : ''}>${t('settings.low')}</option><option value="medium" ${settings.quality === 'medium' ? 'selected' : ''}>${t('settings.medium')}</option><option value="high" ${settings.quality === 'high' ? 'selected' : ''}>${t('settings.high')}</option></select></label><label class="setting-row"><span>${t('settings.language')}</span><select data-setting="language"><option value="de" ${settings.language === 'de' ? 'selected' : ''}>Deutsch</option><option value="en" ${settings.language === 'en' ? 'selected' : ''}>English</option></select></label><label class="setting-row"><span>${t('settings.reloadKey')}</span><select data-setting="reloadKey"><option value="r" ${settings.reloadKey === 'r' ? 'selected' : ''}>R</option><option value="f" ${settings.reloadKey === 'f' ? 'selected' : ''}>F</option></select></label></section>
    <section class="info-card"><h3>${t('settings.imageFeedback')}</h3>${range('screenShake', t('settings.shake'))}${range('particleDensity', t('settings.particles'))}${range('crosshairSize', t('settings.crosshairSize'))}<label class="setting-row"><span>${t('settings.crosshairColor')}</span><select data-setting="crosshairColor">${Object.entries(
      CROSSHAIRS,
    )
      .filter(([id]) => unlockedCrosshairs.includes(id) || id === settings.crosshairColor)
      .map(
        ([id, config]) =>
          `<option value="${id}" ${settings.crosshairColor === id ? 'selected' : ''}>${t(config.nameKey)}</option>`,
      )
      .join(
        '',
      )}</select></label>${toggle('colorBlindSafe', t('settings.colorBlind'))}${toggle('highContrastHits', t('settings.contrast'))}${toggle('reducedMotion', t('settings.motion'))}${toggle('reducedFlashes', t('settings.flashes'))}${toggle('fullscreen', t('settings.fullscreen'))}<button class="button danger small" data-action="reset">${t('settings.reset')}</button></section></div>`;
}

export function creditsView(t: Translate): string {
  return `${panelTitle(t('credits.title'), '', t)}<div class="credits-hero">${birdEmblem(t('app.subtitle'))}<div><h2>${t('app.title')} <span>${t('app.subtitle')}</span></h2><p>${t('credits.text')}</p></div></div><div class="credits-grid"><article class="info-card"><h3>${t('credits.tech')}</h3><p>Vite · TypeScript Strict · Phaser 3 · Web Audio API<br>Vitest · ESLint · Prettier</p></article><article class="info-card"><h3>${t('credits.ownAssets')}</h3><p>${t('credits.assetText')}</p></article><article class="info-card"><h3>${t('credits.fairPlay')}</h3><p>${t('credits.fairText')}</p></article></div>`;
}

export function hudTemplate(t: Translate): string {
  return `<div class="hud-top"><div class="hud-block score-block"><small>${t('hud.score')}</small><strong id="hud-score">0</strong><span id="hud-multiplier">×1.00</span></div><div class="hud-timer"><small id="hud-time-label">${t('hud.time')}</small><strong id="hud-time">02:00</strong><div class="timer-ring"></div></div><div class="hud-block ammo-block"><small>${t('hud.ammo')}</small><div id="hud-bullets" class="bullets"></div><span id="hud-reserve">∞ ${t('hud.reserve')}</span></div></div>
    <div id="hud-combo" class="hud-combo"><span>${t('hud.combo')}</span><strong id="hud-combo-value">0</strong><div class="progress-track"><span id="hud-combo-bar"></span></div></div>
    <div id="hud-event" class="hud-event hidden"><small>${t('event.active')}</small><strong id="hud-event-name"></strong><span id="hud-event-time"></span></div>
    <div id="boss-hud" class="boss-hud hidden"><div><span id="boss-name"></span><b id="boss-health-text"></b></div><div class="boss-track"><span id="boss-health-bar"></span></div></div>
    <div id="challenge-hud" class="challenge-hud"><small>${t('hud.challenge')}</small><span id="hud-challenge-text"></span><div class="progress-track"><span id="hud-challenge-bar"></span></div></div>
    <button id="hud-pause" class="icon-button" aria-label="${t('hud.pause')}">Ⅱ</button><div id="tutorial-hud" class="tutorial-hud hidden"></div>`;
}

export function pauseView(t: Translate, showEnd = false): string {
  return `<div class="overlay-backdrop"><section class="modal-panel pause-panel"><div class="eyebrow">${t('pause.eyebrow')}</div><h2>${t('pause.title')}</h2><p>${t('pause.subtitle')}</p><button class="button primary wide" data-action="resume">${t('pause.resume')}</button><button class="button ghost wide" data-action="restart">${t('pause.restart')}</button><button class="button ghost wide" data-action="pause-settings">${t('pause.settings')}</button>${showEnd ? `<button class="button ghost wide" data-action="end-round">${t('pause.endRound')}</button>` : ''}<button class="button text wide" data-action="quit">${t('pause.quit')}</button></section></div>`;
}

export function resultsView(result: RoundResult, _save: SaveData, t: Translate): string {
  const breakdown = result.bestHitBreakdown;
  const breakdownRows = breakdown
    ? [
        ['result.base', breakdown.base],
        ['result.speed', breakdown.speed],
        ['result.depth', breakdown.depth],
        ['result.size', breakdown.size],
        ['result.precision', breakdown.precision],
        ['result.comboBonus', breakdown.combo],
        ['result.time', breakdown.time],
        ['result.event', breakdown.event],
        ['result.bonus', breakdown.bonus],
      ]
        .map(
          ([key, value]) =>
            `<div><span>${t(key as string)}</span><strong>${Number(value) >= 0 ? '+' : ''}${Number(value).toLocaleString()}</strong></div>`,
        )
        .join('')
    : `<p class="muted">${t('result.noBestHit')}</p>`;
  const hitTypes =
    result.hitTypes.length > 0
      ? result.hitTypes.map((kind) => t(TARGETS[kind].nameKey)).join(' · ')
      : t('result.noTargets');
  const stats = [
    ['result.accuracy', `${result.accuracy.toFixed(1)}%`],
    ['result.hits', result.hits],
    ['result.misses', result.misses],
    ['result.shots', result.shots],
    ['result.perfect', result.perfectHits],
    ['result.combo', `×${result.highestCombo}`],
    ['result.bestHit', result.bestHit.toLocaleString()],
    ['result.reaction', `${Math.round(result.reactionTime)} ms`],
    ['result.eventBonuses', result.eventBonuses.toLocaleString()],
    ['result.chainBonus', result.chainBonus.toLocaleString()],
  ]
    .map(
      ([label, value]) =>
        `<div class="result-stat"><span>${t(label as string)}</span><strong>${value}</strong></div>`,
    )
    .join('');
  return `<div class="overlay-backdrop results-backdrop"><section class="results-panel"><div class="result-top"><div><div class="eyebrow">${t('result.title')}</div><h2>${t('app.title')} <span>${t('app.subtitle')}</span></h2><p>${t(`location.${result.location}`)} · ${t(`mode.${result.mode}`)}</p>${result.newRecord ? `<div class="record-ribbon">${t('result.record')}</div>` : `<p class="previous-best">${t('result.previous')}: ${result.previousBest.toLocaleString()}</p>`}</div><div class="rank-display rank-${result.rank}"><small>${t('result.rank')}</small><strong>${result.rank}</strong></div></div>
    <div class="result-score"><small>${t('result.score')}</small><strong id="result-score-value">${result.score.toLocaleString()}</strong><div class="result-rewards"><span>+${result.xpEarned} ${t('result.xp')}</span><span>+${result.coinsEarned} ${t('result.coins')}</span><span>${t('result.level')} ${result.levelBefore} → ${result.levelAfter}</span></div></div>
    <div class="result-stats">${stats}</div><div class="result-targets"><span>${t('result.targetTypes')}</span><strong>${hitTypes}</strong></div><div class="result-bottom"><section class="info-card breakdown-card"><h3>${t('result.breakdown')}</h3><div class="breakdown-grid">${breakdownRows}</div></section><div class="result-actions"><button class="button primary wide" data-action="again">${t('result.again')} ↻</button><button class="button ghost wide" data-action="result-menu">${t('result.menu')}</button><button class="button text wide" data-view="scores">${t('nav.scores')}</button></div></div></section></div>`;
}
