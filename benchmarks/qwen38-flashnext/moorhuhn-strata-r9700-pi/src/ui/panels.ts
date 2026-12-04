/** Menu panels: settings, progression, scores, stats, challenges, field guide, credits. */

import { el, button, stat, meter, formatScore, formatTime, clear } from './domKit';
import type { I18n } from '../i18n';
import type { SaveStore } from '../save/storage';
import type { SettingsSave } from '../save/schema';
import { LANGS } from '../i18n';
import { MODES } from '../config/modes';
import { MAPS, MAP_IDS } from '../config/maps';
import { TARGETS, TARGET_IDS } from '../config/targets';
import { ROUND_EVENTS } from '../config/events';
import { ENV_OBJECTS } from '../config/envObjects';
import { CHAINS } from '../config/envObjects';
import { MINI_BOSSES } from '../config/minibosses';
import { CHALLENGES, ACHIEVEMENTS } from '../config/challenges';
import { goalProgress, emptyRoundMetrics } from '../systems/metrics';
import { COSMETICS } from '../config/cosmetics';
import { UNLOCKS } from '../config/balance';
import { xpToNextLevel } from '../systems/roundReward';
import type { GameModeId, Lang, MapId, QualityTier } from '../core/types';
import type { AudioDirector } from '../audio/AudioDirector';

export interface PanelCtx {
  i18n: I18n;
  save: SaveStore;
  audio: AudioDirector;
  onChanged: () => void;
}

function sectionTitle(i18n: I18n, key: string): HTMLElement {
  return el('h3', { class: 'panel-subtitle', text: i18n.t(key) });
}

function row(label: string, control: HTMLElement): HTMLElement {
  return el('label', { class: 'row' }, [el('span', { class: 'row-label', text: label }), control]);
}

function slider(value: number, onChange: (v: number) => void, min = 0, max = 1, step = 0.05): HTMLInputElement {
  const input = el('input', {
    type: 'range',
    class: 'slider',
    min: String(min),
    max: String(max),
    step: String(step),
    value: String(value),
  });
  input.addEventListener('input', () => onChange(Number(input.value)));
  return input;
}

function select<T extends string>(
  value: T,
  options: { value: T; label: string }[],
  onChange: (v: T) => void,
): HTMLSelectElement {
  const sel = el('select', { class: 'select' });
  for (const opt of options) {
    const o = el('option', { value: opt.value, text: opt.label });
    if (opt.value === value) o.selected = true;
    sel.appendChild(o);
  }
  sel.addEventListener('change', () => onChange(sel.value as T));
  return sel;
}

function toggle(value: boolean, onChange: (v: boolean) => void): HTMLElement {
  const btn = el('button', {
    class: `toggle${value ? ' is-on' : ''}`,
    type: 'button',
    'aria-pressed': value ? 'true' : 'false',
  });
  btn.appendChild(el('span', { class: 'toggle-knob' }));
  btn.appendChild(el('span', { class: 'toggle-text', text: value ? 'on' : 'off' }));
  btn.addEventListener('click', () => {
    onChange(!value);
  });
  return btn;
}

export function buildSettingsPanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save, audio } = ctx;
  const s = save.settings;
  const wrap = el('div', { class: 'panel-body' });

  const apply = (patch: Partial<SettingsSave>) => {
    save.updateSettings(patch);
    audio.setVolumes({ master: save.settings.master, music: save.settings.music, sfx: save.settings.sfx, ambient: save.settings.ambient });
    ctx.onChanged();
  };

  wrap.append(sectionTitle(i18n, 'settings.audio'));
  for (const key of ['master', 'music', 'sfx', 'ambient'] as const) {
    const label = el('span', { class: 'row-value', text: `${Math.round(s[key] * 100)}%` });
    wrap.appendChild(
      row(i18n.t(`settings.${key}`), el('span', { class: 'row-stack' }, [slider(s[key], (v) => apply({ [key]: v } as Partial<SettingsSave>)), label])),
    );
  }

  wrap.append(sectionTitle(i18n, 'settings.video'));
  wrap.appendChild(
    row(i18n.t('settings.quality'), select<QualityTier>(s.quality, [
      { value: 'low', label: i18n.t('settings.quality.low') },
      { value: 'medium', label: i18n.t('settings.quality.medium') },
      { value: 'high', label: i18n.t('settings.quality.high') },
    ], (v) => apply({ quality: v }))),
  );
  wrap.appendChild(row(i18n.t('settings.particles'), slider(s.particleDensity, (v) => apply({ particleDensity: v }))));
  wrap.appendChild(row(i18n.t('settings.shake'), slider(s.screenShake, (v) => apply({ screenShake: v }))));
  wrap.appendChild(row(i18n.t('settings.crosshairSize'), slider(s.crosshairSize, (v) => apply({ crosshairSize: v }), 0.7, 1.6, 0.05)));
  wrap.appendChild(
    row(i18n.t('settings.colorblind'), select(s.colorblind, [
      { value: 'off', label: i18n.t('settings.colorblind.off') },
      { value: 'deuteranopia', label: i18n.t('settings.colorblind.deuteranopia') },
      { value: 'protanopia', label: i18n.t('settings.colorblind.protanopia') },
      { value: 'tritanopia', label: i18n.t('settings.colorblind.tritanopia') },
    ], (v) => apply({ colorblind: v }))),
  );
  const toggles: { key: keyof SettingsSave; labelKey: string }[] = [
    { key: 'reducedFlash', labelKey: 'settings.flash' },
    { key: 'reducedMotion', labelKey: 'settings.motion' },
    { key: 'highContrast', labelKey: 'settings.contrast' },
    { key: 'showFps', labelKey: 'settings.fps' },
    { key: 'gamepadEnabled', labelKey: 'settings.gamepad' },
  ];
  for (const t of toggles) {
    wrap.appendChild(row(i18n.t(t.labelKey), toggle(s[t.key] as boolean, (v) => apply({ [t.key]: v } as Partial<SettingsSave>))));
  }
  wrap.appendChild(el('p', { class: 'hint', text: i18n.t('settings.gamepadNote') }));
  wrap.appendChild(
    button(i18n.t('settings.fullscreen'), () => {
      const doc = document.documentElement as HTMLElement & { requestFullscreen?: () => Promise<void> };
      void doc.requestFullscreen?.();
    }, { icon: '⛶' }),
  );
  wrap.appendChild(
    el('p', { class: 'hint', text: i18n.t('settings.audioNote') }),
  );

  wrap.append(sectionTitle(i18n, 'common.language'));
  wrap.appendChild(
    row(i18n.t('common.language'), select<Lang>(i18n.lang, LANGS.map((l) => ({ value: l, label: l.toUpperCase() })), (v) => {
      apply({ lang: v });
      i18n.setLang(v);
    })),
  );

  wrap.append(sectionTitle(i18n, 'progress.cosmetics'));
  wrap.appendChild(
    row(i18n.t('settings.crosshair'), select(s.crosshairStyle, COSMETICS.crosshairs.map((c) => ({ value: c.id, label: i18n.t(c.nameKey) })), (v) => apply({ crosshairStyle: v }))),
  );
  wrap.appendChild(
    row(i18n.t('settings.crosshairColor'), select(s.crosshairColor, COSMETICS.colors.map((c) => ({ value: c.id, label: i18n.t(c.nameKey) })), (v) => apply({ crosshairColor: v }))),
  );

  wrap.append(sectionTitle(i18n, 'settings.resetProgress'));
  wrap.appendChild(el('p', { class: 'hint warn', text: i18n.t('settings.resetProgressWarn') }));
  wrap.appendChild(
    button(i18n.t('settings.resetProgress'), () => {
      if (window.confirm(i18n.t('settings.resetProgressWarn'))) {
        save.wipeProgress();
        ctx.onChanged();
      }
    }, { variant: 'danger', icon: '⚠️' }),
  );
  wrap.appendChild(
    button(i18n.t('settings.tutorialReplay'), () => {
      save.state.progress.tutorialSeen = false;
      save.flush();
      ctx.onChanged();
    }, { icon: '🎓' }),
  );

  return wrap;
}

export function buildProgressPanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save } = ctx;
  const progress = save.state.progress;
  const level = xpToNextLevel(progress.xp);
  const wrap = el('div', { class: 'panel-body' });

  wrap.append(
    el('div', { class: 'progress-hero' }, [
      el('div', { class: 'progress-level', text: `${i18n.t('common.level')} ${level.level}` }),
      meter(level.ratio, '#f3c14e', `${progress.xp} / ${level.needed} XP`),
      el('div', { class: 'progress-coins', text: `${i18n.t('common.coins')}: ${progress.coins}` }),
    ]),
  );

  wrap.append(sectionTitle(i18n, 'progress.maps'));
  for (const mapId of MAP_IDS) {
    const unlocked = progress.level >= UNLOCKS.mapUnlockLevel[mapId];
    wrap.appendChild(
      el('div', { class: `unlock-row${unlocked ? '' : ' is-locked'}` }, [
        el('span', { class: 'unlock-icon', text: MAPS[mapId].icon }),
        el('span', { class: 'row-label', text: i18n.t(MAPS[mapId].nameKey) }),
        el('span', {
          class: 'row-value',
          text: unlocked ? i18n.t('common.owned') : i18n.t('menu.locked', { level: UNLOCKS.mapUnlockLevel[mapId] }),
        }),
      ]),
    );
  }

  wrap.append(sectionTitle(i18n, 'progress.modes'));
  for (const mode of Object.values(MODES)) {
    const unlocked = progress.level >= mode.unlockLevel;
    wrap.appendChild(
      el('div', { class: `unlock-row${unlocked ? '' : ' is-locked'}` }, [
        el('span', { class: 'unlock-icon', text: mode.icon }),
        el('span', { class: 'row-label', text: i18n.t(mode.nameKey) }),
        el('span', {
          class: 'row-value',
          text: unlocked ? i18n.t('common.owned') : i18n.t('menu.locked', { level: mode.unlockLevel }),
        }),
      ]),
    );
  }

  wrap.append(sectionTitle(i18n, 'progress.cosmetics'));
  const shop = el('div', { class: 'shop-grid' });
  const buyRow = (
    id: string,
    nameKey: string,
    cost: number,
    equipped: boolean,
    onEquip: () => void,
  ) => {
    const owned = progress.ownedCosmetics.includes(id) || cost === 0;
    const canAfford = progress.coins >= cost;
    return el('div', { class: 'shop-item' }, [
      el('div', { class: 'shop-name', text: i18n.t(nameKey) }),
      el('div', { class: 'shop-cost', text: cost === 0 ? i18n.t('common.default') : `${cost}` }),
      owned
        ? button(equipped ? i18n.t('common.equipped') : i18n.t('common.equip'), onEquip, {
            variant: equipped ? 'chip' : 'primary',
            disabled: equipped,
          })
        : button(i18n.t('common.buy', { cost }), () => {
            if (save.addCosmetic(id, cost)) {
              save.equip(id);
              ctx.onChanged();
            }
          }, { variant: 'primary', disabled: !canAfford, hint: `${i18n.t('common.coins')}` }),
    ]);
  };

  COSMETICS.crosshairs.forEach((c, i) => {
    shop.appendChild(
      buyRow(c.id, c.nameKey, c.cost, progress.equippedCrosshair === c.id, () => {
        save.equip(c.id);
        ctx.onChanged();
      }),
    );
    void i;
  });
  COSMETICS.hudSkins.forEach((h) => {
    shop.appendChild(
      buyRow(h.id, h.nameKey, h.cost, progress.equippedHudSkin === h.id, () => {
        save.equip(h.id);
        ctx.onChanged();
      }),
    );
  });
  COSMETICS.weaponSkins.forEach((w) => {
    shop.appendChild(
      buyRow(w.id, w.nameKey, w.cost, progress.equippedWeaponSkin === w.id, () => {
        save.equip(w.id);
        ctx.onChanged();
      }),
    );
  });
  wrap.appendChild(shop);

  wrap.append(sectionTitle(i18n, 'progress.badges'));
  const unlockedCount = save.state.goals.achievementsUnlocked.length;
  wrap.appendChild(el('div', { class: 'badge-summary', text: `${unlockedCount} / ${ACHIEVEMENTS.length}` }));

  return wrap;
}

export function buildScoresPanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save } = ctx;
  const wrap = el('div', { class: 'panel-body' });
  const entries = save.highscores('all', 'all');
  if (entries.length === 0) {
    wrap.appendChild(el('p', { class: 'empty', text: i18n.t('scores.empty') }));
    return wrap;
  }
  const table = el('table', { class: 'score-table' });
  table.appendChild(
    el('thead', {}, [
      el('tr', {}, [
        el('th', { text: i18n.t('common.score') }),
        el('th', { text: i18n.t('common.rank') }),
        el('th', { text: i18n.t('scores.mode') }),
        el('th', { text: i18n.t('scores.map') }),
        el('th', { text: i18n.t('scores.seed') }),
        el('th', { text: i18n.t('scores.date') }),
      ]),
    ]),
  );
  const body = el('tbody');
  for (const e of entries.slice(0, 20)) {
    body.appendChild(
      el('tr', {}, [
        el('td', { text: formatScore(e.score) }),
        el('td', { text: e.rank }),
        el('td', { text: i18n.t(MODES[e.mode].nameKey) }),
        el('td', { text: i18n.t(MAPS[e.map].nameKey) }),
        el('td', { text: `#${e.seed.toString(36).toUpperCase()}` }),
        el('td', { text: e.dateISO.slice(0, 10) }),
      ]),
    );
  }
  table.appendChild(body);
  wrap.appendChild(table);
  return wrap;
}

export function buildStatsPanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save } = ctx;
  const stats = save.state.stats;
  const wrap = el('div', { class: 'panel-body' });
  const grid = el('div', { class: 'stat-grid' });
  const acc = stats.totalShots > 0 ? (stats.totalHits / stats.totalShots) * 100 : 0;
  grid.append(
    stat(i18n.t('stats.rounds'), String(stats.roundsPlayed)),
    stat(i18n.t('stats.bestScore'), formatScore(stats.bestScore)),
    stat(i18n.t('stats.totalScore'), formatScore(stats.totalScore)),
    stat(i18n.t('stats.accuracy'), `${acc.toFixed(1)}%`),
    stat(i18n.t('stats.totalShots'), formatScore(stats.totalShots)),
    stat(i18n.t('stats.totalHits'), formatScore(stats.totalHits)),
    stat(i18n.t('stats.totalMisses'), formatScore(stats.totalMisses)),
    stat(i18n.t('stats.perfect'), formatScore(stats.totalPerfect)),
    stat(i18n.t('stats.bestCombo'), String(stats.bestCombo)),
    stat(i18n.t('stats.bossKills'), String(stats.bossKills)),
    stat(i18n.t('stats.chains'), String(stats.chainsCompleted)),
    stat(i18n.t('stats.timePlayed'), formatTime(stats.timePlayedSec)),
  );
  wrap.appendChild(grid);

  wrap.append(sectionTitle(i18n, 'stats.targetBreakdown'));
  const seen = Object.entries(stats.targetsHitById).sort((a, b) => b[1] - a[1]);
  if (seen.length === 0)
    wrap.appendChild(
      el('p', { class: 'empty', text: i18n.t('stats.fieldGuideHint', { count: Object.keys(TARGETS).length }) }),
    );
  else {
    const list = el('div', { class: 'chip-list' });
    for (const [id, count] of seen) {
      const def = TARGETS[id as (typeof TARGET_IDS)[number]];
      list.appendChild(el('span', { class: 'mini-chip', text: `${def ? i18n.t(def.nameKey) : id} ×${count}` }));
    }
    wrap.appendChild(list);
  }

  wrap.append(sectionTitle(i18n, 'stats.perMode'));
  const modeGrid = el('div', { class: 'stat-grid' });
  for (const mode of Object.values(MODES)) {
    const entry = stats.perMode[mode.id];
    if (!entry) continue;
    modeGrid.appendChild(stat(i18n.t(mode.nameKey), `${entry.rounds} × / ${formatScore(entry.bestScore)}`));
  }
  wrap.appendChild(modeGrid);

  return wrap;
}

export function buildChallengesPanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save } = ctx;
  const wrap = el('div', { class: 'panel-body' });
  const metricCtx = {
    round: emptyRoundMetrics(),
    stats: save.state.stats,
    progress: save.state.progress,
    goals: save.state.goals,
  };

  wrap.append(sectionTitle(i18n, 'menu.challenges'));
  for (const goal of CHALLENGES) {
    const done = save.state.goals.challengesCompleted[goal.id] !== undefined;
    const ratio = done ? 1 : goalProgress(goal, metricCtx);
    wrap.appendChild(
      el('div', { class: `goal-row${done ? ' is-done' : ''}` }, [
        el('div', { class: 'goal-head' }, [
          el('span', { class: 'goal-name', text: i18n.t(goal.nameKey) }),
          el('span', { class: 'goal-flag', text: done ? '✅' : '⭕' }),
        ]),
        el('div', { class: 'goal-desc', text: i18n.t(goal.descKey) }),
        meter(ratio, done ? '#8ce8a0' : '#f3c14e', `${Math.round(ratio * 100)}%`),
      ]),
    );
  }

  wrap.append(sectionTitle(i18n, 'menu.achievements'));
  for (const goal of ACHIEVEMENTS) {
    const done = save.state.goals.achievementsUnlocked.includes(goal.id);
    wrap.appendChild(
      el('div', { class: `goal-row${done ? ' is-done' : ''}` }, [
        el('div', { class: 'goal-head' }, [
          el('span', { class: 'goal-name', text: i18n.t(goal.nameKey) }),
          el('span', { class: 'goal-flag', text: done ? '🏆' : '🔒' }),
        ]),
        el('div', { class: 'goal-desc', text: i18n.t(goal.descKey) }),
      ]),
    );
  }

  return wrap;
}

export function buildFieldGuidePanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save } = ctx;
  const seen = new Set(save.state.progress.seenTargets);
  const wrap = el('div', { class: 'panel-body' });

  wrap.append(sectionTitle(i18n, 'hud.targetTypes'));
  const grid = el('div', { class: 'guide-grid' });
  for (const id of TARGET_IDS) {
    const def = TARGETS[id];
    const known = seen.has(id) || save.state.stats.targetsHitById[id] !== undefined;
    grid.appendChild(
      el('div', { class: `guide-card${known ? '' : ' is-unknown'}` }, [
        el('div', {
          class: 'guide-swatch',
          style: `background:${known ? def.palette.body : 'linear-gradient(90deg,#3a4a44,#2a3630)'}`,
        }),
        el('div', { class: 'guide-name', text: known ? i18n.t(def.nameKey) : '???' }),
        el('div', { class: 'guide-blurb', text: known ? i18n.t(def.blurbKey) : i18n.t('guide.unknown') }),
        el('div', { class: 'guide-meta', text: known ? `${def.baseScore} · ${i18n.t(def.scoreHint)}` : '' }),
      ]),
    );
  }
  wrap.appendChild(grid);

  wrap.append(sectionTitle(i18n, 'howto.events'));
  const events = el('div', { class: 'chip-list' });
  for (const evt of ROUND_EVENTS) {
    events.appendChild(el('span', { class: 'mini-chip', style: `--accent:${evt.accent}`, text: `${evt.icon} ${i18n.t(evt.nameKey)}` }));
  }
  wrap.appendChild(events);

  wrap.append(sectionTitle(i18n, 'howto.env'));
  const env = el('div', { class: 'chip-list' });
  for (const obj of Object.values(ENV_OBJECTS)) {
    env.appendChild(el('span', { class: 'mini-chip', text: `🧱 ${i18n.t(obj.nameKey)}` }));
  }
  wrap.appendChild(env);

  wrap.append(sectionTitle(i18n, 'hud.chain'));
  const chains = el('div', { class: 'chip-list' });
  for (const chain of Object.values(CHAINS)) {
    const found = save.state.stats.secretChainsFound.includes(chain.id);
    chains.appendChild(
      el('span', {
        class: `mini-chip${chain.secret && !found ? ' is-unknown' : ''}`,
        text: `${chain.icon} ${i18n.t(chain.nameKey)}`,
      }),
    );
  }
  wrap.appendChild(chains);

  wrap.append(sectionTitle(i18n, 'hud.boss'));
  const bosses = el('div', { class: 'chip-list' });
  for (const boss of MINI_BOSSES) {
    bosses.appendChild(el('span', { class: 'mini-chip', style: `--accent:${boss.accentColor}`, text: `${boss.icon} ${i18n.t(boss.nameKey)}` }));
  }
  wrap.appendChild(bosses);

  return wrap;
}

export function buildHowtoPanel(ctx: PanelCtx): HTMLElement {
  const { i18n } = ctx;
  const wrap = el('div', { class: 'panel-body' });
  for (const key of ['shooting', 'reload', 'combo', 'perfect', 'env', 'events']) {
    wrap.appendChild(
      el('div', { class: 'howto-block' }, [
        el('h4', { text: i18n.t(`howto.${key}`) }),
        el('p', { text: i18n.t(`howto.${key}.body`) }),
      ]),
    );
  }
  const keys = el('div', { class: 'keylist' });
  for (const [action, key] of [
    ['🖱️ Click', 'howto.fire'],
    ['R', 'howto.reloadKey'],
    ['P / Esc', 'howto.pauseKey'],
    ['M', 'howto.muteKey'],
    ['Space', 'howto.secondary'],
  ] as const) {
    keys.appendChild(el('div', { class: 'keyrow' }, [el('kbd', { text: action }), el('span', { text: i18n.t(key) })]));
  }
  wrap.append(sectionTitle(i18n, 'howto.keys'));
  wrap.appendChild(keys);
  wrap.appendChild(
    el('p', { class: 'hint', text: `${i18n.t('crosshair.${crosshairById(save.settings.crosshairStyle).id}')}` }),
  );
  return wrap;
}

export function buildTutorialPanel(ctx: PanelCtx): HTMLElement {
  const { i18n, save } = ctx;
  const wrap = el('div', { class: 'panel-body tutorial' });
  wrap.appendChild(el('p', { class: 'lead', text: i18n.t('tutorial.intro') }));
  for (let i = 1; i <= 6; i++) {
    wrap.appendChild(el('li', { class: 'tutorial-step', text: i18n.t(`tutorial.step${i}`) }));
  }
  if (!save.state.progress.tutorialSeen) {
    save.markTutorialSeen();
  }
  return wrap;
}

export function buildCreditsPanel(ctx: PanelCtx): HTMLElement {
  const { i18n } = ctx;
  const wrap = el('div', { class: 'panel-body' });
  const values: Record<string, string> = {
    design: 'Moorland Mayhem Studio',
    code: 'TypeScript + Phaser 3 + Vite',
    art: 'Canvas 2D zur Laufzeit gezeichnet',
    audio: 'Web Audio API Synthese',
    text: 'DE / EN',
    engine: 'Phaser 3.90, Vitest, ESLint',
  };
  for (const key of ['design', 'code', 'art', 'audio', 'text', 'engine']) {
    wrap.appendChild(el('div', { class: 'credit-row' }, [el('span', { class: 'credit-label', text: i18n.t(`credits.${key}`) }), el('span', { text: values[key] ?? '' })]));
  }
  wrap.appendChild(el('p', { class: 'hint', text: i18n.t('credits.note') }));
  return wrap;
}

export function rerender(container: HTMLElement, node: HTMLElement): void {
  clear(container);
  container.appendChild(node);
}

export type PanelBuilder = (ctx: PanelCtx) => HTMLElement;

export function modeList(i18n: I18n): { id: GameModeId; label: string; icon: string }[] {
  return Object.values(MODES).map((m) => ({ id: m.id, label: i18n.t(m.nameKey), icon: m.icon }));
}

export function mapList(i18n: I18n): { id: MapId; label: string; icon: string }[] {
  return MAP_IDS.map((id) => ({ id, label: i18n.t(MAPS[id].nameKey), icon: MAPS[id].icon }));
}
