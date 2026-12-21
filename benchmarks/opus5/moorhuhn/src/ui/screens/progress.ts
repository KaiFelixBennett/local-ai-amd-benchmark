/**
 * Progress: level & XP, the unlock roadmap, the cosmetic armory (earned quills
 * only – there is no real money anywhere), active challenges and pinnable badges.
 */
import { MAPS, MAP_IDS } from '../../game/config/maps';
import { MODES, MODE_IDS } from '../../game/config/modes';
import type { GunSkinId } from '../../game/render/art/contracts';
import type { MapId, ModeId } from '../../game/types';
import { ACHIEVEMENTS } from '../../progression/achievements';
import {
  challengeById,
  challengeTarget,
  isCumulative,
  type ChallengeGoal,
} from '../../progression/challenges';
import {
  canPurchase,
  COSMETICS,
  cosmeticKey,
  type CosmeticCategory,
  type CosmeticDef,
  type CrosshairStyle,
} from '../../progression/cosmetics';
import { levelFromXp } from '../../progression/levels';
import { button, progressBar, quills, screenHeader, statTile, tabs } from '../components';
import { h } from '../dom';
import { icon, MAP_ICON, MODE_ICON, type IconName } from '../icons';
import { crosshairThumb, gunThumb } from '../thumbs';
import type { ScreenFactory, UiContext } from '../types';

type Tab = 'unlocks' | 'armory' | 'challenges' | 'badges';

const TAB_ICON: Record<Tab, IconName> = {
  unlocks: 'star',
  armory: 'crosshair',
  challenges: 'target',
  badges: 'badge',
};
const TAB_IDS = Object.keys(TAB_ICON) as Tab[];
const isTab = (v: string | undefined): v is Tab =>
  v !== undefined && Object.prototype.hasOwnProperty.call(TAB_ICON, v);
const SHELVES: readonly CosmeticCategory[] = ['crosshair', 'hud', 'skin'];
const SHELF_ICON: Record<CosmeticCategory, IconName> = { crosshair: 'crosshair', hud: 'gear', skin: 'shell' };
const ROADMAP_LEVELS = 12;
const TILTS = [-0.8, 0.6, -0.4, 0.9, -0.6, 0.3, 0.7, -0.9];

const GOAL_ICON: Record<ChallengeGoal['kind'], IconName> = {
  streak: 'lightning',
  perfectStreak: 'star',
  swarmCleared: 'feather',
  bossNoMiss: 'crown',
  allHidden: 'eye',
  accuracyRound: 'crosshair',
  chainStations: 'swirl',
  goldInStorm: 'storm',
  hitType: 'target',
  scoreRound: 'trophy',
  comboRound: 'flame',
  envHits: 'reeds',
};

/** Medal look of every badge (shared with the achievements screen). */
export const BADGE_STYLE: Record<string, { icon: IconName; color: string }> = {
  eagleEye: { icon: 'eye', color: '#7fdcea' },
  comboCrown: { icon: 'crown', color: '#ff9a3c' },
  goldFeather: { icon: 'feather', color: '#ffd24d' },
  ironNerves: { icon: 'badge', color: '#b8c4cc' },
  flawlessWing: { icon: 'sparkle', color: '#f3e6c8' },
  chainLink: { icon: 'swirl', color: '#8fd16a' },
  moonMask: { icon: 'eclipse', color: '#b9a3ff' },
  bottleCap: { icon: 'star', color: '#5cc3cf' },
  bossTrophy: { icon: 'trophy', color: '#e8553a' },
  fieldGuide: { icon: 'book', color: '#a6d48a' },
  tripleS: { icon: 'medal', color: '#ff7ad9' },
};

export function badgeMedal(id: string, earned: boolean, cls = ''): HTMLElement {
  const style = BADGE_STYLE[id] ?? { icon: 'badge', color: '#f2c14e' };
  return h('span', {
    class: `mt-medal ${earned ? 'is-earned' : 'is-locked'} ${cls}`,
    style: `--medal:${style.color}`,
    html: icon(style.icon),
  });
}

function hudSwatch(theme: string): HTMLElement {
  return h(
    'div',
    { class: `pg-swatch pg-swatch-${theme}` },
    h('div', { class: 'pg-swatch-score' }, '12 480'),
    h('div', { class: 'pg-swatch-combo', html: icon('flame') }, '×4'),
    h(
      'div',
      { class: 'pg-swatch-shells' },
      [0, 1, 2, 3, 4].map((i) => h('span', { class: i < 3 ? 'is-full' : '' })),
    ),
  );
}

type Unlock =
  { kind: 'map'; id: MapId } | { kind: 'mode'; id: ModeId } | { kind: CosmeticCategory; id: string };

function unlocksAt(level: number): Unlock[] {
  const list: Unlock[] = [];
  for (const id of MAP_IDS) if (MAPS[id].unlockLevel === level) list.push({ kind: 'map', id });
  for (const id of MODE_IDS) if (MODES[id].unlockLevel === level) list.push({ kind: 'mode', id });
  for (const c of COSMETICS) if (c.level === level) list.push({ kind: c.category, id: c.id });
  return list;
}

function unlockVisual(u: Unlock): HTMLElement {
  switch (u.kind) {
    case 'map':
      return h('span', {
        class: 'pg-chip-visual',
        style: `color:${MAPS[u.id].palette.uiAccent}`,
        html: icon(MAP_ICON[u.id] ?? 'globe'),
      });
    case 'mode':
      return h('span', { class: 'pg-chip-visual', html: icon(MODE_ICON[u.id] ?? 'play') });
    case 'crosshair':
      return h('span', { class: 'pg-chip-visual' }, crosshairThumb(u.id as CrosshairStyle, 48));
    case 'skin':
      return h('span', { class: 'pg-chip-visual' }, gunThumb(u.id as GunSkinId, 96));
    default:
      return h('span', { class: 'pg-chip-visual' }, h('span', { class: `pg-swatch-dot pg-swatch-${u.id}` }));
  }
}

function unlockLabel(ctx: UiContext, u: Unlock): string {
  if (u.kind === 'map') return ctx.t(`map.${u.id}.name`);
  if (u.kind === 'mode') return ctx.t(`mode.${u.id}.name`);
  return ctx.t(`cosmetic.${u.kind}.${u.id}`);
}

function levelCard(ctx: UiContext): HTMLElement {
  const { app, t } = ctx;
  const info = levelFromXp(app.profile.xp);
  const badgeId = app.profile.equipped.badge;
  return h(
    'section',
    { class: 'pg-level' },
    h(
      'div',
      { class: 'pg-level-medal' },
      h('small', {}, t('progress.levelLabel')),
      h('strong', {}, String(info.level)),
    ),
    h(
      'div',
      { class: 'pg-level-xp' },
      h(
        'div',
        { class: 'pg-level-row' },
        h('strong', {}, t('common.level', { n: info.level })),
        h(
          'span',
          {},
          info.maxed
            ? t('progress.xpMax')
            : t('progress.xp', { into: ctx.num(info.into), needed: ctx.num(info.needed) }),
        ),
      ),
      progressBar(info.maxed ? 1 : info.into / info.needed, 'pg-xp-bar'),
      h(
        'small',
        { class: 'pg-level-next' },
        info.maxed
          ? ''
          : t('progress.toNext', { n: ctx.num(info.needed - info.into), level: info.level + 1 }),
      ),
    ),
    h(
      'div',
      { class: 'pg-level-purse' },
      h('small', {}, t('progress.quills')),
      quills(app.profile.quills, ctx.num(app.profile.quills)),
    ),
    h(
      'div',
      { class: 'pg-level-badge' },
      h('small', {}, t('progress.badge')),
      badgeId
        ? h('span', { class: 'pg-badge-chip' }, badgeMedal(badgeId, true, 'is-mini'), t(`badge.${badgeId}`))
        : h('em', {}, t('progress.noBadge')),
    ),
  );
}

function roadmapView(ctx: UiContext): HTMLElement {
  const { t } = ctx;
  const level = ctx.app.level;
  const nodes: HTMLElement[] = [];
  for (let lv = 1; lv <= ROADMAP_LEVELS; lv++) {
    const items = unlocksAt(lv);
    const state = lv < level ? 'is-reached' : lv === level ? 'is-current' : 'is-future';
    let marker: HTMLElement;
    if (lv === level) marker = h('span', { class: 'pg-here' }, t('progress.unlocks.here'));
    else if (lv < level) marker = h('span', { class: 'pg-node-mark is-check', html: icon('check') });
    else marker = h('span', { class: 'pg-node-mark', html: icon('lock') });
    nodes.push(
      h(
        'li',
        { class: `pg-node ${state}` },
        h('div', { class: 'pg-node-head' }, h('span', { class: 'pg-node-level' }, String(lv)), marker),
        h(
          'ul',
          { class: 'pg-node-items' },
          items.length > 0
            ? items.map((u) =>
                h(
                  'li',
                  { class: `pg-chip pg-chip-${u.kind}` },
                  unlockVisual(u),
                  h(
                    'span',
                    { class: 'pg-chip-text' },
                    unlockLabel(ctx, u),
                    h('small', {}, t(`progress.unlocks.kind.${u.kind}`)),
                  ),
                ),
              )
            : h('li', { class: 'pg-node-none' }, t('progress.unlocks.nothing')),
        ),
      ),
    );
  }
  return h(
    'div',
    { class: 'pg-roadmap scroll' },
    h('ol', { class: 'pg-trail' }, nodes),
    h(
      'div',
      { class: `pg-beyond ${level > ROADMAP_LEVELS ? 'is-current' : ''}` },
      h('span', { html: icon('crown') }),
      level > ROADMAP_LEVELS ? h('strong', { class: 'pg-here' }, t('progress.unlocks.here')) : null,
      t('progress.unlocks.beyond'),
    ),
  );
}

function preview(def: CosmeticDef): HTMLElement {
  if (def.category === 'crosshair')
    return h(
      'div',
      { class: 'pg-preview pg-preview-crosshair' },
      crosshairThumb(def.id as CrosshairStyle, 96),
    );
  if (def.category === 'skin')
    return h('div', { class: 'pg-preview pg-preview-skin' }, gunThumb(def.id as GunSkinId, 240));
  return h('div', { class: 'pg-preview pg-preview-hud' }, hudSwatch(def.id));
}

function itemCard(ctx: UiContext, def: CosmeticDef, index: number, rerender: () => void): HTMLElement {
  const { app, t } = ctx;
  const name = t(`cosmetic.${def.category}.${def.id}`);
  const check = canPurchase(def, app.profile.ownedCosmetics, app.level, app.profile.quills);
  const equipped = check === 'owned' && app.profile.equipped[def.category] === def.id;
  const price =
    def.price > 0
      ? quills(def.price, ctx.num(def.price))
      : h('span', { class: 'pg-free' }, t('progress.shop.free'));

  const buy = (): void => {
    if (app.purchase(def.category, def.id)) {
      app.audio.play('purchase');
      ctx.ui.toast('quill', t('progress.shop.bought', { name }), t('progress.shop.boughtSub'), '#f2c14e');
      rerender();
    } else {
      app.audio.play('uiDenied');
      const missing = Math.max(0, def.price - app.profile.quills);
      ctx.ui.toast(
        'lock',
        t('progress.shop.poor'),
        t('progress.shop.tooExpensive', { n: ctx.num(missing) }),
        '#ff6b5a',
      );
    }
  };

  let foot: HTMLElement;
  if (equipped) {
    foot = h('span', { class: 'pg-stamp' }, h('span', { html: icon('check') }), t('progress.shop.equipped'));
  } else if (check === 'owned') {
    foot = button(
      t('progress.shop.equip'),
      () => {
        app.equip(def.category, def.id);
        rerender();
      },
      { variant: 'secondary', sfx: 'uiToggle', icon: 'check' },
    );
  } else if (check === 'locked') {
    foot = h(
      'div',
      { class: 'pg-buy' },
      h(
        'span',
        { class: 'pg-lock' },
        h('span', { html: icon('lock') }),
        t('progress.shop.lockedLevel', { n: def.level }),
      ),
      price,
    );
  } else {
    foot = h(
      'div',
      { class: 'pg-buy' },
      price,
      button(def.price > 0 ? t('progress.shop.buy') : t('progress.shop.claim'), buy, { variant: 'primary' }),
    );
  }

  const state = equipped
    ? 'is-equipped'
    : check === 'owned'
      ? 'is-owned'
      : check === 'locked'
        ? 'is-locked'
        : check === 'tooExpensive'
          ? 'is-poor'
          : 'is-buyable';
  return h(
    'article',
    { class: `pg-item paper ${state}`, style: `--tilt:${TILTS[index % TILTS.length]}deg` },
    preview(def),
    h('h3', {}, name),
    h('div', { class: 'pg-item-foot' }, foot),
  );
}

function armoryView(
  ctx: UiContext,
  shelf: CosmeticCategory,
  setShelf: (c: CosmeticCategory) => void,
  rerender: () => void,
): HTMLElement {
  const { t, app } = ctx;
  const nav = h(
    'nav',
    { class: 'pg-shelves' },
    SHELVES.map((cat) => {
      const defs = COSMETICS.filter((c) => c.category === cat);
      const owned = defs.filter((c) => app.profile.ownedCosmetics.includes(cosmeticKey(cat, c.id))).length;
      return h(
        'button',
        {
          class: `pg-shelf ${cat === shelf ? 'active' : ''}`,
          type: 'button',
          dataset: { sfx: 'uiToggle' },
          on: { click: () => setShelf(cat) },
        },
        h('span', { class: 'pg-shelf-icon', html: icon(SHELF_ICON[cat]) }),
        h('span', {}, t(`progress.shop.${cat}`)),
        h('small', {}, `${owned}/${defs.length}`),
      );
    }),
    h('p', { class: 'pg-shelf-note' }, t('progress.shop.note')),
  );
  const items = COSMETICS.filter((c) => c.category === shelf);
  return h(
    'div',
    { class: 'pg-armory' },
    nav,
    h(
      'div',
      { class: `pg-items pg-items-${shelf} scroll` },
      items.map((def, i) => itemCard(ctx, def, i, rerender)),
    ),
  );
}

function challengesView(ctx: UiContext): HTMLElement {
  const { t, app } = ctx;
  const { active, completedTotal } = app.profile.challenges;
  const cards = active.flatMap((cp, i) => {
    const def = challengeById(cp.id);
    if (!def) return [];
    const target = challengeTarget(def.goal);
    const value = cp.done ? target : Math.min(cp.progress, target);
    const text =
      def.goal.kind === 'accuracyRound' ? `${value}% / ${target}%` : `${ctx.num(value)} / ${ctx.num(target)}`;
    return [
      h(
        'article',
        {
          class: `pg-chal paper ${cp.done ? 'is-done' : ''}`,
          style: `--tilt:${[-1.2, 0.8, -0.5][i] ?? 0}deg`,
        },
        h(
          'div',
          { class: 'pg-chal-head' },
          h('span', { class: 'pg-chal-icon', html: icon(GOAL_ICON[def.goal.kind]) }),
          h('h3', {}, t(`challenge.${def.id}.name`)),
        ),
        h('p', { class: 'pg-chal-desc' }, t(`challenge.${def.id}.desc`)),
        h(
          'small',
          { class: 'pg-chal-type' },
          t(isCumulative(def.goal) ? 'progress.challenges.cumulative' : 'progress.challenges.single'),
        ),
        h(
          'div',
          { class: 'pg-chal-progress' },
          progressBar(target > 0 ? value / target : 0),
          h('span', {}, text),
        ),
        h(
          'div',
          { class: 'pg-chal-reward' },
          h('small', {}, t('progress.challenges.reward')),
          quills(def.reward.quills, `+${ctx.num(def.reward.quills)}`),
          h('span', { class: 'pg-chal-xp' }, t('progress.challenges.xp', { n: ctx.num(def.reward.xp) })),
        ),
        cp.done ? h('span', { class: 'pg-chal-stamp' }, t('progress.challenges.done')) : null,
      ),
    ];
  });
  return h(
    'div',
    { class: 'pg-challenges' },
    h(
      'div',
      { class: 'pg-chal-cards' },
      cards.length > 0 ? cards : h('p', { class: 'pg-chal-none' }, t('progress.challenges.none')),
    ),
    h(
      'aside',
      { class: 'pg-chal-side' },
      statTile(t('progress.challenges.completed'), ctx.num(completedTotal), 'trophy'),
      statTile(
        t('progress.challenges.current'),
        `${active.filter((c) => c.done).length} / ${active.length}`,
        'target',
      ),
      h('p', { class: 'pg-chal-note' }, t('progress.challenges.rotate')),
    ),
  );
}

function badgesView(ctx: UiContext, rerender: () => void): HTMLElement {
  const { t, app } = ctx;
  const list = ACHIEVEMENTS.flatMap((a) => (a.badge ? [{ id: a.badge, def: a }] : []));
  const earnedCount = list.filter((b) => app.profile.achievements[b.def.id] !== undefined).length;
  const pinned = app.profile.equipped.badge;
  return h(
    'div',
    { class: 'pg-badges' },
    h(
      'p',
      { class: 'pg-badges-intro' },
      h('span', {}, t('progress.badges.intro')),
      h('strong', {}, t('progress.badges.count', { n: earnedCount, total: list.length })),
    ),
    h(
      'div',
      { class: 'pg-badge-grid scroll' },
      list.map(({ id, def }, i) => {
        const earned = app.profile.achievements[def.id] !== undefined;
        const isOn = pinned === id;
        let hint: string;
        if (earned) hint = isOn ? t('progress.badges.unpin') : t('progress.badges.pin');
        else if (def.secret) hint = t('progress.badges.secretHint');
        else hint = t('progress.badges.hint', { name: t(`achievement.${def.id}.name`) });
        return h(
          'button',
          {
            class: `pg-badge ${earned ? 'is-earned' : 'is-locked'} ${isOn ? 'is-on' : ''}`,
            type: 'button',
            style: `--tilt:${TILTS[i % TILTS.length]}deg`,
            disabled: !earned,
            dataset: { sfx: 'uiToggle' },
            attrs: { 'aria-pressed': String(isOn) },
            on: {
              click: () => {
                app.equipBadge(isOn ? null : id);
                if (!isOn)
                  ctx.ui.toast(
                    BADGE_STYLE[id]?.icon ?? 'badge',
                    t('progress.badges.pinned', { name: t(`badge.${id}`) }),
                    undefined,
                    BADGE_STYLE[id]?.color,
                  );
                rerender();
              },
            },
          },
          badgeMedal(id, earned),
          h('strong', {}, earned || !def.secret ? t(`badge.${id}`) : '???'),
          h('small', {}, hint),
          isOn ? h('span', { class: 'pg-badge-ribbon' }, t('progress.badges.wearing')) : null,
        );
      }),
    ),
  );
}

export const progressScreen: ScreenFactory = (ctx, params) => {
  const { t } = ctx;
  let tab: Tab = isTab(params.tab) ? params.tab : 'unlocks';
  let shelf: CosmeticCategory = 'crosshair';
  let shown = '';
  const top = h('div', { class: 'pg-top' });
  const content = h('div', { class: 'pg-content' });

  const render = (): void => {
    const view = `${tab}:${shelf}`;
    const scrollTop = view === shown ? (content.querySelector('.scroll')?.scrollTop ?? 0) : 0;
    params.tab = tab;
    top.replaceChildren(
      levelCard(ctx),
      tabs(
        TAB_IDS.map((id) => ({ id, label: t(`progress.tab.${id}`), icon: TAB_ICON[id] })),
        tab,
        (id) => {
          tab = id;
          render();
        },
      ),
    );
    let body: HTMLElement;
    if (tab === 'unlocks') body = roadmapView(ctx);
    else if (tab === 'armory')
      body = armoryView(
        ctx,
        shelf,
        (c) => {
          shelf = c;
          render();
        },
        render,
      );
    else if (tab === 'challenges') body = challengesView(ctx);
    else body = badgesView(ctx, render);
    content.replaceChildren(body);
    const scroller = content.querySelector('.scroll');
    if (scroller) scroller.scrollTop = scrollTop;
    shown = view;
  };
  render();

  const el = h(
    'div',
    {},
    screenHeader(t('progress.title'), () => ctx.ui.back(), t('common.back')),
    top,
    content,
    h('p', { class: 'pg-footer' }, h('span', { html: icon('info') }), t('progress.footer')),
  );
  return { el };
};
