/** All menu screens: title, modes, maps, howto, stats, achievements, progress, highscores, credits. */
import type { AppContext } from '../app/context';
import { MAP_LIST, MAPS } from '../config/maps';
import { MODE_LIST, MODES } from '../config/modes';
import { SPECIES_LIST } from '../config/species';
import { ACHIEVEMENTS, evaluateAchievements } from '../config/progression';
import { RANK_COLORS } from '../systems/ranks';
import { dailyKey } from '../core/rng';
import type { MapId, ModeId, SaveData } from '../core/types';
import { clear, fmtDate, fmtDuration, fmtNum, fmtPercent, h } from './dom';
import type { ScreenContext } from './UIManager';

function ctxApp(ctx: ScreenContext): AppContext {
  return ctx.app as AppContext;
}

function header(title: string, backTo: string, ctx: ScreenContext): HTMLElement {
  const bar = h('div', {
    class: 'btn-row',
    style: 'width:min(94vw,980px);justify-content:space-between;align-items:center;',
  });
  const titleEl = h('div', {
    class: 'screen-title',
    style: 'font-size:clamp(22px,3.4vw,38px);',
    text: title,
  });
  const back = h('button', {
    class: 'btn ghost small',
    text: ctx.t('menu.back'),
    onclick: () => {
      ctxApp(ctx).audio.playUI('back');
      ctx.go(backTo);
    },
  });
  bar.append(back, titleEl, h('div', { style: 'width:80px;' }));
  return bar;
}

// ------------------------------------------------------------- title ----

export function titleScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const wrap = h('div', {
    class: 'center',
    style: 'display:flex;flex-direction:column;align-items:center;gap:26px;',
  });

  const logo = h('div', { class: 'logo' });
  logo.append(
    h(
      'div',
      { class: 'logo-main' },
      h('span', { class: 'logo-feather', text: '🪶 ' }),
      ctx.t('app.title'),
    ),
    h('div', { class: 'logo-sub', text: ctx.t('app.subtitle') }),
  );
  wrap.append(logo);

  const daily = app.save.data.dailyBests[dailyKey(new Date())];
  if (daily) {
    wrap.append(
      h(
        'div',
        { class: 'muted' },
        `${ctx.t('daily.today')}: ${fmtNum(daily.score)} · `,
        h('span', {
          class: 'rank-badge',
          style: `color:${RANK_COLORS[daily.rank]}`,
          text: daily.rank,
        }),
      ),
    );
  }

  const play = h('button', {
    class: 'btn primary',
    text: ctx.t('menu.play'),
    onclick: () => {
      app.audio.playUI('click');
      ctx.go('modes');
    },
  });
  wrap.append(play);

  wrap.append(
    h(
      'div',
      { class: 'btn-row' },
      btn(ctx, 'menu.howto', 'howto'),
      btn(ctx, 'menu.progress', 'progress'),
      btn(ctx, 'menu.achievements', 'achievements'),
      btn(ctx, 'menu.highscores', 'highscores'),
      btn(ctx, 'menu.stats', 'stats'),
      btn(ctx, 'menu.options', 'options'),
      btn(ctx, 'menu.credits', 'credits'),
    ),
  );

  const lvl = app.levelInfo();
  wrap.append(
    h(
      'div',
      { class: 'muted' },
      `${ctx.t('level', { level: lvl.level })} · 🪶 ${fmtNum(app.save.data.profile.feathers)}`,
    ),
  );

  return wrap;
}

function btn(ctx: ScreenContext, key: string, target: string): HTMLElement {
  return h('button', {
    class: 'btn',
    text: ctx.t(key),
    onclick: () => {
      ctxApp(ctx).audio.playUI('click');
      ctx.go(target);
    },
  });
}

// -------------------------------------------------------------- modes ----

export function modesScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:18px;width:100%;',
  });
  wrap.append(header(ctx.t('mode.select'), 'title', ctx));

  const grid = h('div', { class: 'card-grid' });
  for (const mode of MODE_LIST) {
    const unlocked = app.isModeUnlocked(mode.id);
    const key = `${mode.id}:all`;
    const best =
      app.save.data.highscores[key]?.[0]?.score ??
      Math.max(
        0,
        ...Object.entries(app.save.data.highscores)
          .filter(([k]) => k.startsWith(`${mode.id}:`))
          .map(([, v]) => v[0]?.score ?? 0),
      );
    const card = h('div', { class: `card${unlocked ? '' : ' locked'}` });
    card.append(
      h('span', { class: 'card-icon', text: mode.icon }),
      h('div', { class: 'card-name', text: ctx.t(mode.nameKey) }),
      h('div', { class: 'card-desc', text: ctx.t(mode.descKey) }),
    );
    if (!unlocked) {
      card.append(
        h('span', {
          class: 'card-lock',
          text: ctx.t('unlockAtLevel', { level: mode.unlockLevel }),
        }),
      );
    } else if (best > 0) {
      card.append(h('div', { class: 'card-best', text: `★ ${fmtNum(best)}` }));
    }
    if (unlocked) {
      card.addEventListener('click', () => {
        app.audio.playUI('click');
        ctx.go('maps', { mode: mode.id });
      });
    } else {
      card.addEventListener('click', () => app.audio.playUI('deny'));
    }
    grid.append(card);
  }
  wrap.append(grid);

  const notes = h('div', { class: 'muted center', style: 'max-width:640px;' });
  notes.textContent = ctx.t('precision.note', { ammo: 48 });
  wrap.append(notes);
  return wrap;
}

// --------------------------------------------------------------- maps ----

export function mapsScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const modeId = (ctx.params.mode ?? 'classic') as ModeId;
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:18px;width:100%;',
  });
  wrap.append(header(`${ctx.t('menu.maps')} · ${ctx.t(MODES[modeId].nameKey)}`, 'modes', ctx));

  const grid = h('div', { class: 'card-grid' });
  for (const map of MAP_LIST) {
    const unlocked = app.isMapUnlocked(map.id);
    const best = app.save.data.highscores[`${modeId}:${map.id}`]?.[0]?.score ?? 0;
    const card = h('div', { class: `card${unlocked ? '' : ' locked'}` });
    const preview = h('div', {
      style: `height:90px;border-radius:10px;margin-bottom:10px;background:linear-gradient(180deg, ${map.sky.top} 0%, ${map.sky.mid} 55%, ${map.sky.bottom} 100%);position:relative;overflow:hidden;`,
    });
    preview.append(
      h('div', {
        style: `position:absolute;top:12px;right:16px;width:34px;height:34px;border-radius:50%;background:radial-gradient(circle, ${map.sky.sun} 30%, ${map.sky.sunGlow}00 75%);`,
      }),
      h('div', {
        style: `position:absolute;bottom:0;left:0;right:0;height:34px;background:linear-gradient(180deg, transparent, ${map.fogColor}44);`,
      }),
    );
    card.append(
      preview,
      h('div', { class: 'card-name', text: ctx.t(map.nameKey) }),
      h('div', { class: 'card-desc', text: ctx.t(map.descKey) }),
    );
    if (!unlocked) {
      card.append(
        h('span', { class: 'card-lock', text: ctx.t('unlockAtLevel', { level: map.unlockLevel }) }),
      );
    } else if (best > 0) {
      card.append(h('div', { class: 'card-best', text: `★ ${fmtNum(best)}` }));
    }
    if (unlocked) {
      card.addEventListener('click', () => {
        app.audio.playUI('click');
        const tutorial = !app.save.data.profile.tutorialDone && modeId === 'classic';
        app.startRound(modeId, map.id, tutorial);
      });
    } else {
      card.addEventListener('click', () => app.audio.playUI('deny'));
    }
    grid.append(card);
  }
  wrap.append(grid);
  return wrap;
}

// -------------------------------------------------------------- howto ----

export function howtoScreen(ctx: ScreenContext): HTMLElement {
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(header(ctx.t('howto.title'), 'title', ctx));
  const panel = h('div', { class: 'panel' });
  const list = h('ul', { class: 'howto-list' });
  const items: Array<[string, string]> = [
    ['🖱️', 'howto.aim'],
    ['🔄', 'howto.reload'],
    ['🔥', 'howto.combo'],
    ['✨', 'howto.perfect'],
    ['🛢️', 'howto.props'],
    ['👑', 'howto.boss'],
    ['🌩️', 'howto.events'],
    ['📱', 'howto.mobile'],
  ];
  for (const [icon, key] of items) {
    list.append(
      h('li', {}, h('span', { class: 'howto-icon', text: icon }), h('span', { text: ctx.t(key) })),
    );
  }
  panel.append(list);

  panel.append(h('h3', { text: ctx.t('menu.maps') }));
  const speciesGrid = h('div', { class: 'ach-grid' });
  for (const sp of SPECIES_LIST) {
    if (sp.boss && sp.id !== 'bossIronbeak') continue;
    speciesGrid.append(
      h(
        'div',
        { class: 'ach-card' },
        h('span', { class: 'ach-icon', text: sp.boss ? '👑' : '🐦' }),
        h(
          'div',
          {},
          h('div', { class: 'ach-name', text: ctx.t(sp.nameKey) }),
          h('div', { class: 'ach-desc', text: ctx.t(sp.descKey) }),
        ),
      ),
    );
  }
  panel.append(speciesGrid);
  wrap.append(panel);
  return wrap;
}

// -------------------------------------------------------------- stats ----

export function statsScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const s = app.save.data.stats;
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(header(ctx.t('stats.title'), 'title', ctx));
  const panel = h('div', { class: 'panel', style: 'width:min(94vw,760px);' });
  const grid = h('div', { class: 'results-grid' });
  const cells: Array<[string, string, boolean?]> = [
    ['stats.rounds', fmtNum(s.roundsPlayed)],
    ['stats.shots', fmtNum(s.totalShots)],
    ['stats.hits', fmtNum(s.totalHits)],
    ['stats.accuracy', fmtPercent(s.totalShots > 0 ? s.totalHits / s.totalShots : 0)],
    ['stats.perfect', fmtNum(s.totalPerfect)],
    ['stats.bestScore', fmtNum(s.bestScore)],
    ['stats.totalScore', fmtNum(s.totalScore)],
    ['stats.playtime', fmtDuration(s.totalPlayMs)],
    ['stats.bosses', fmtNum(s.bossesDefeated)],
    ['stats.chains', fmtNum(s.chainsCompleted)],
    ['stats.decoys', fmtNum(s.decoysHit)],
    ['stats.feathers', fmtNum(s.totalFeathers)],
  ];
  for (const [label, value, gold] of cells) {
    grid.append(
      h(
        'div',
        { class: `stat-cell${gold ? ' gold' : ''}` },
        h('div', { class: 'stat-label', text: ctx.t(label) }),
        h('div', { class: 'stat-value', text: value }),
      ),
    );
  }
  panel.append(grid);

  const history = app.save.data.roundHistory.slice(-8).reverse();
  if (history.length > 0) {
    panel.append(h('h3', { text: ctx.t('highscores.title') }));
    const table = h('table', { class: 'table' });
    table.append(
      h(
        'tr',
        {},
        h('th', { text: ctx.t('menu.modes') }),
        h('th', { text: ctx.t('menu.maps') }),
        h('th', { text: ctx.t('highscores.score') }),
        h('th', { text: ctx.t('highscores.rank') }),
        h('th', { text: ctx.t('highscores.date') }),
      ),
    );
    for (const entry of history) {
      table.append(
        h(
          'tr',
          {},
          h('td', { text: ctx.t(MODES[entry.mode].nameKey) }),
          h('td', { text: ctx.t(MAPS[entry.mapId].nameKey) }),
          h('td', { text: fmtNum(entry.score) }),
          h(
            'td',
            {},
            h('span', {
              class: 'rank-badge',
              style: `color:${RANK_COLORS[entry.rank]}`,
              text: entry.rank,
            }),
          ),
          h('td', { text: fmtDate(entry.timestamp, app.lang) }),
        ),
      );
    }
    panel.append(table);
  }
  wrap.append(panel);
  return wrap;
}

// -------------------------------------------------------- achievements ----

export function achievementsScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(header(ctx.t('ach.title'), 'title', ctx));
  const panel = h('div', { class: 'panel', style: 'width:min(94vw,900px);' });
  const grid = h('div', { class: 'ach-grid' });
  for (const ach of ACHIEVEMENTS) {
    const stored = app.save.data.achievements[ach.id];
    const progress =
      stored?.progress ??
      evaluateAchievements(ach, { round: null, stats: app.save.data.stats, save: app.save.data });
    const unlocked = stored?.unlockedAt !== undefined && stored?.unlockedAt !== null;
    const card = h('div', { class: `ach-card${unlocked ? ' unlocked' : ''}` });
    const barFill = h('div', {
      class: 'fill',
      style: `width:${Math.round((progress / ach.target) * 100)}%`,
    });
    card.append(
      h('span', { class: 'ach-icon', text: unlocked ? '🏆' : ach.icon }),
      h(
        'div',
        { style: 'flex:1;' },
        h('div', { class: 'ach-name', text: ctx.t(ach.nameKey) }),
        h('div', { class: 'ach-desc', text: ctx.t(ach.descKey) }),
        unlocked
          ? h('div', {
              class: 'ach-desc',
              style: 'color:var(--good);',
              text: `${ctx.t('ach.unlocked')} · +${ach.featherReward} 🪶`,
            })
          : h('div', { class: 'ach-bar' }, barFill),
      ),
    );
    grid.append(card);
  }
  panel.append(grid);
  wrap.append(panel);
  return wrap;
}

// ----------------------------------------------------------- progress ----

export function progressScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const lvl = app.levelInfo();
  const save = app.save.data;
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(header(ctx.t('progress.title'), 'title', ctx));

  const levelHeader = h('div', { class: 'level-header' });
  levelHeader.append(
    h('div', { class: 'level-orb', text: String(lvl.level) }),
    h(
      'div',
      { class: 'xp-bar' },
      h(
        'div',
        {
          style: 'display:flex;justify-content:space-between;font-size:12px;color:var(--ink-dim);',
        },
        h('span', { text: `${ctx.t('progress.xp')}: ${fmtNum(save.profile.xp)}` }),
        h('span', { text: `${fmtNum(lvl.xpIntoLevel)} / ${fmtNum(lvl.xpForNext)}` }),
      ),
      h(
        'div',
        { class: 'bar' },
        h('div', { class: 'fill', style: `width:${Math.round(lvl.progress * 100)}%` }),
      ),
    ),
    h('div', { class: 'feather-count', text: `🪶 ${fmtNum(save.profile.feathers)}` }),
  );
  wrap.append(levelHeader);

  const panel = h('div', { class: 'panel', style: 'width:min(94vw,860px);' });

  // unlocks overview
  panel.append(h('h3', { text: ctx.t('progress.unlocks') }));
  const unlockList = h('div', { class: 'chip-row', style: 'display:flex;flex-wrap:wrap;gap:6px;' });
  const allUnlocks = [
    'mode:blitz',
    'map:cliffs',
    'mode:precision',
    'map:moon',
    'mode:endless',
    'crosshair:cross',
    'crosshair:ring',
    'hud:ember',
    'skin:midnight',
    'crosshair:feather',
  ];
  const levels: Record<string, number> = {
    'mode:blitz': 2,
    'map:cliffs': 3,
    'mode:precision': 5,
    'map:moon': 7,
    'mode:endless': 9,
    'crosshair:cross': 4,
    'crosshair:ring': 6,
    'hud:ember': 8,
    'skin:midnight': 10,
    'crosshair:feather': 12,
  };
  for (const u of allUnlocks) {
    const reached = lvl.level >= (levels[u] ?? 99);
    const [kind, id] = u.split(':');
    const label =
      kind === 'mode'
        ? ctx.t(MODES[id as ModeId].nameKey)
        : kind === 'map'
          ? ctx.t(MAPS[id as MapId].nameKey)
          : cosmeticLabel(ctx, kind, id);
    unlockList.append(
      h('span', {
        class: 'chip',
        style: reached ? 'border-color:var(--good);color:var(--good);' : 'opacity:0.55;',
        text: `${reached ? '✓ ' : '🔒 '}${label} · ${ctx.t('level', { level: levels[u] ?? 0 })}`,
      }),
    );
  }
  panel.append(unlockList);

  // cosmetics
  panel.append(h('h3', { text: ctx.t('progress.crosshairs') }));
  panel.append(cosmeticRow(ctx, 'crosshair'));
  panel.append(h('h3', { text: ctx.t('progress.hudThemes') }));
  panel.append(cosmeticRow(ctx, 'hud'));
  panel.append(h('h3', { text: ctx.t('progress.skins') }));
  panel.append(cosmeticRow(ctx, 'skin'));

  panel.append(h('p', { class: 'muted', style: 'margin-top:14px;', text: ctx.t('progress.note') }));
  wrap.append(panel);
  return wrap;
}

function cosmeticLabel(ctx: ScreenContext, kind: string, id: string): string {
  const prefixes: Record<string, string> = { crosshair: 'crosshair', hud: 'hud', skin: 'skin' };
  return ctx.t(`${prefixes[kind] ?? kind}.${id}`);
}

const COSMETIC_PRICES: Record<string, { price: number; level: number }> = {
  'crosshair:dot': { price: 0, level: 0 },
  'crosshair:cross': { price: 0, level: 4 },
  'crosshair:ring': { price: 120, level: 6 },
  'crosshair:feather': { price: 250, level: 12 },
  'hud:classic': { price: 0, level: 0 },
  'hud:ember': { price: 0, level: 8 },
  'hud:frost': { price: 200, level: 0 },
  'skin:walnut': { price: 0, level: 0 },
  'skin:midnight': { price: 0, level: 10 },
  'skin:gilded': { price: 300, level: 0 },
  'skin:leaf': { price: 180, level: 0 },
};

const COSMETIC_ICONS: Record<string, string> = {
  'crosshair:dot': '·',
  'crosshair:cross': '✚',
  'crosshair:ring': '◯',
  'crosshair:feather': '🪶',
  'hud:classic': '🎛️',
  'hud:ember': '🔥',
  'hud:frost': '❄️',
  'skin:walnut': '🔫',
  'skin:midnight': '🌙',
  'skin:gilded': '✨',
  'skin:leaf': '🍃',
};

function cosmeticRow(ctx: ScreenContext, kind: 'crosshair' | 'hud' | 'skin'): HTMLElement {
  const app = ctxApp(ctx);
  const grid = h('div', { class: 'cosmetic-grid' });
  const entries = Object.entries(COSMETIC_PRICES).filter(([key]) => key.startsWith(`${kind}:`));
  for (const [key, meta] of entries) {
    const id = key.split(':')[1];
    const save = app.save.data;
    const unlockedList =
      kind === 'crosshair'
        ? save.cosmetics.unlockedCrosshairs
        : kind === 'hud'
          ? save.cosmetics.unlockedHudThemes
          : save.cosmetics.unlockedWeaponSkins;
    const levelUnlocked = app.levelInfo().level >= meta.level;
    const owned = unlockedList.includes(id) || (meta.price === 0 && levelUnlocked);
    const equipped =
      kind === 'crosshair'
        ? save.settings.crosshairColor !== undefined && currentCosmetic(save, 'crosshair') === id
        : kind === 'hud'
          ? currentCosmetic(save, 'hud') === id
          : currentCosmetic(save, 'skin') === id;
    const card = h('div', {
      class: `cosmetic-card${equipped ? ' equipped' : ''}${!owned && !levelUnlocked ? ' locked' : ''}`,
    });
    card.append(
      h('div', { class: 'cos-preview', text: COSMETIC_ICONS[key] ?? '❔' }),
      h('div', { class: 'cos-name', text: cosmeticLabel(ctx, kind, id) }),
    );
    if (owned) {
      card.append(
        h('div', {
          class: 'cos-price',
          style: 'color:var(--good);',
          text: equipped ? ctx.t('equipped') : ctx.t('equip'),
        }),
      );
      card.addEventListener('click', () => {
        app.audio.playUI('click');
        app.save.update((s) => {
          if (kind === 'crosshair') {
            if (!s.cosmetics.unlockedCrosshairs.includes(id))
              s.cosmetics.unlockedCrosshairs.push(id);
            s.settings.crosshairSkin = id;
          }
          if (kind === 'hud') s.settings.hudTheme = id;
          if (kind === 'skin') s.settings.weaponSkin = id;
        });
        app.save.save();
        app.applySettings();
        ctx.rerender();
      });
    } else if (!levelUnlocked) {
      card.append(
        h('div', { class: 'cos-price', text: ctx.t('unlockAtLevel', { level: meta.level }) }),
      );
      card.addEventListener('click', () => app.audio.playUI('deny'));
    } else {
      card.append(h('div', { class: 'cos-price', text: ctx.t('buyFor', { price: meta.price }) }));
      card.addEventListener('click', () => {
        if (save.profile.feathers >= meta.price) {
          app.audio.playUI('buy');
          app.save.update((s) => {
            s.profile.feathers -= meta.price;
            if (kind === 'crosshair') s.cosmetics.unlockedCrosshairs.push(id);
            if (kind === 'hud') s.cosmetics.unlockedHudThemes.push(id);
            if (kind === 'skin') s.cosmetics.unlockedWeaponSkins.push(id);
            if (kind === 'hud') s.settings.hudTheme = id;
            if (kind === 'skin') s.settings.weaponSkin = id;
          });
          app.save.save();
          app.applySettings();
          ctx.rerender();
        } else {
          app.audio.playUI('deny');
        }
      });
    }
    grid.append(card);
  }
  return grid;
}

function currentCosmetic(save: SaveData, kind: 'crosshair' | 'hud' | 'skin'): string {
  if (kind === 'hud') return save.settings.hudTheme;
  if (kind === 'skin') return save.settings.weaponSkin;
  return save.settings.crosshairSkin;
}

// --------------------------------------------------------- highscores ----

export function highscoresScreen(ctx: ScreenContext): HTMLElement {
  const app = ctxApp(ctx);
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(header(ctx.t('highscores.title'), 'title', ctx));
  const panel = h('div', { class: 'panel', style: 'width:min(94vw,760px);' });

  const modeSel = h('select');
  for (const mode of MODE_LIST) {
    const opt = h('option', { value: mode.id, text: `${mode.icon} ${ctx.t(mode.nameKey)}` });
    if (mode.id === (ctx.params.mode ?? 'classic')) opt.selected = true;
    modeSel.append(opt);
  }
  const mapSel = h('select');
  for (const map of MAP_LIST) {
    const opt = h('option', { value: map.id, text: ctx.t(map.nameKey) });
    if (map.id === (ctx.params.map ?? 'moor')) opt.selected = true;
    mapSel.append(opt);
  }
  const selRow = h(
    'div',
    { class: 'btn-row', style: 'justify-content:flex-start;margin-bottom:12px;' },
    modeSel,
    mapSel,
  );
  panel.append(selRow);

  const tableHost = h('div');
  const renderTable = (): void => {
    clear(tableHost);
    const key = `${modeSel.value}:${mapSel.value}`;
    const list = app.save.data.highscores[key] ?? [];
    if (list.length === 0) {
      tableHost.append(h('p', { class: 'muted', text: ctx.t('highscores.empty') }));
      return;
    }
    const table = h('table', { class: 'table' });
    table.append(
      h(
        'tr',
        {},
        h('th', { text: '#' }),
        h('th', { text: ctx.t('highscores.score') }),
        h('th', { text: ctx.t('highscores.rank') }),
        h('th', { text: ctx.t('highscores.accuracy') }),
        h('th', { text: ctx.t('highscores.combo') ?? 'Combo' }),
        h('th', { text: ctx.t('highscores.date') }),
      ),
    );
    list.forEach((entry, i) => {
      table.append(
        h(
          'tr',
          {},
          h('td', { text: String(i + 1) }),
          h('td', { text: fmtNum(entry.score), style: 'font-weight:800;color:var(--gold);' }),
          h(
            'td',
            {},
            h('span', {
              class: 'rank-badge',
              style: `color:${RANK_COLORS[entry.rank]}`,
              text: entry.rank,
            }),
          ),
          h('td', { text: fmtPercent(entry.accuracy) }),
          h('td', { text: String(entry.combo) }),
          h('td', { text: fmtDate(entry.date, app.lang) }),
        ),
      );
    });
    tableHost.append(table);
  };
  modeSel.addEventListener('change', renderTable);
  mapSel.addEventListener('change', renderTable);
  panel.append(tableHost);
  renderTable();

  // daily bests
  panel.append(h('h3', { text: ctx.t('highscores.dailyTitle') }));
  const dailyEntries = Object.entries(app.save.data.dailyBests)
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .slice(0, 7);
  if (dailyEntries.length === 0) {
    panel.append(h('p', { class: 'muted', text: ctx.t('highscores.empty') }));
  } else {
    const table = h('table', { class: 'table' });
    table.append(
      h(
        'tr',
        {},
        h('th', { text: ctx.t('highscores.date') }),
        h('th', { text: ctx.t('highscores.score') }),
        h('th', { text: ctx.t('highscores.rank') }),
      ),
    );
    for (const [day, best] of dailyEntries) {
      table.append(
        h(
          'tr',
          {},
          h('td', { text: day }),
          h('td', { text: fmtNum(best.score) }),
          h(
            'td',
            {},
            h('span', {
              class: 'rank-badge',
              style: `color:${RANK_COLORS[best.rank]}`,
              text: best.rank,
            }),
          ),
        ),
      );
    }
    panel.append(table);
  }

  wrap.append(panel);
  return wrap;
}

// ------------------------------------------------------------- credits ----

export function creditsScreen(ctx: ScreenContext): HTMLElement {
  const wrap = h('div', {
    style: 'display:flex;flex-direction:column;align-items:center;gap:16px;width:100%;',
  });
  wrap.append(header(ctx.t('credits.title'), 'title', ctx));
  const panel = h('div', { class: 'panel center' });
  panel.append(
    h('p', { style: 'line-height:1.7;margin-bottom:14px;', text: ctx.t('credits.text') }),
    h('p', { class: 'muted', text: ctx.t('credits.tech') }),
    h('p', {
      class: 'muted',
      style: 'margin-top:18px;',
      text: 'Moorland Mayhem – Featherstorm · v1.0.0',
    }),
  );
  wrap.append(panel);
  return wrap;
}
