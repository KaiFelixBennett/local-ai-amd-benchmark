/**
 * Achievements: summary, filter and a pin board of cards. Secret achievements
 * stay "???" until the moor decides you have earned the truth.
 */
import { ACHIEVEMENTS, type AchievementDef } from '../../progression/achievements';
import { progressBar, quills, screenHeader, segmented, statTile } from '../components';
import { h } from '../dom';
import { icon } from '../icons';
import type { ScreenFactory, UiContext } from '../types';
import { badgeMedal } from './progress';

type Filter = 'all' | 'unlocked' | 'locked';

const TILTS = [-0.7, 0.5, -0.3, 0.8, -0.5, 0.2, 0.6, -0.9];

const isFilter = (v: string | undefined): v is Filter => v === 'all' || v === 'unlocked' || v === 'locked';

function flavourKey(fraction: number): string {
  if (fraction <= 0) return 'achievements.flavour.0';
  if (fraction < 0.25) return 'achievements.flavour.1';
  if (fraction < 0.5) return 'achievements.flavour.2';
  if (fraction < 0.75) return 'achievements.flavour.3';
  if (fraction < 1) return 'achievements.flavour.4';
  return 'achievements.flavour.5';
}

function card(
  ctx: UiContext,
  def: AchievementDef,
  unlockedAt: number | undefined,
  index: number,
): HTMLElement {
  const { t } = ctx;
  const earned = unlockedAt !== undefined;
  const hidden = def.secret && !earned;
  let medalEl: HTMLElement;
  if (hidden) medalEl = h('span', { class: 'mt-medal is-secret' }, h('span', { class: 'mt-medal-q' }, '?'));
  else if (def.badge) medalEl = badgeMedal(def.badge, earned);
  else
    medalEl = h('span', {
      class: `mt-medal ${earned ? 'is-earned' : 'is-locked'}`,
      style: '--medal:#f2c14e',
      html: icon('medal'),
    });

  const date = earned
    ? t('achievements.unlockedOn', {
        date: new Date(unlockedAt).toLocaleDateString(ctx.app.i18n.lang === 'de' ? 'de-DE' : 'en-GB', {
          day: '2-digit',
          month: '2-digit',
          year: 'numeric',
        }),
      })
    : t('achievements.open');

  return h(
    'article',
    {
      class: `ac-card ${earned ? 'is-earned paper' : 'is-locked'} ${hidden ? 'is-secret' : ''}`,
      style: `--tilt:${TILTS[index % TILTS.length]}deg;--i:${index}`,
    },
    medalEl,
    h(
      'div',
      { class: 'ac-card-body' },
      h('h3', {}, hidden ? t('achievements.secretName') : t(`achievement.${def.id}.name`)),
      h('p', {}, hidden ? t('achievements.secretHint') : t(`achievement.${def.id}.desc`)),
      def.badge && !hidden
        ? h('small', { class: 'ac-card-badge' }, t('achievements.badge', { name: t(`badge.${def.badge}`) }))
        : null,
    ),
    h(
      'footer',
      { class: 'ac-card-foot' },
      quills(def.quills, `+${ctx.num(def.quills)}`),
      h('span', { class: 'ac-card-date' }, date),
    ),
    earned ? h('span', { class: 'ac-card-check', html: icon('check') }) : null,
  );
}

export const achievementsScreen: ScreenFactory = (ctx, params) => {
  const { t, app } = ctx;
  let filter: Filter = isFilter(params.tab) ? params.tab : 'all';
  const unlockedMap = app.profile.achievements;
  const at = (def: AchievementDef): number | undefined => unlockedMap[def.id];
  const total = ACHIEVEMENTS.length;
  const unlocked = ACHIEVEMENTS.filter((a) => at(a) !== undefined);
  const quillsEarned = unlocked.reduce((sum, a) => sum + a.quills, 0);
  const badgesTotal = ACHIEVEMENTS.filter((a) => a.badge).length;
  const badgesEarned = unlocked.filter((a) => a.badge).length;
  const fraction = total > 0 ? unlocked.length / total : 0;

  const grid = h('div', { class: 'ac-grid scroll' });
  const renderGrid = (): void => {
    params.tab = filter;
    const list = ACHIEVEMENTS.filter((a) =>
      filter === 'all' ? true : filter === 'unlocked' ? at(a) !== undefined : at(a) === undefined,
    );
    grid.replaceChildren(
      ...(list.length > 0
        ? list.map((a, i) => card(ctx, a, at(a), i))
        : [h('p', { class: 'ac-empty' }, t('achievements.emptyFilter'))]),
    );
    grid.scrollTop = 0;
  };
  renderGrid();

  const summary = h(
    'section',
    { class: 'ac-summary' },
    h(
      'div',
      { class: 'ac-summary-main' },
      h('div', { class: 'ac-count' }, h('strong', {}, String(unlocked.length)), h('span', {}, `/ ${total}`)),
      h(
        'div',
        { class: 'ac-summary-bar' },
        h('span', { class: 'ac-summary-label' }, t('achievements.unlocked', { n: unlocked.length, total })),
        progressBar(fraction),
        h('small', {}, t(flavourKey(fraction))),
      ),
    ),
    statTile(t('achievements.quillsEarned'), quills(quillsEarned, ctx.num(quillsEarned)), 'quill'),
    statTile(t('achievements.badgesEarned'), `${badgesEarned} / ${badgesTotal}`, 'badge'),
    segmented<Filter>(
      t('achievements.filter'),
      [
        { value: 'all', label: t('achievements.filter.all') },
        { value: 'unlocked', label: t('achievements.filter.unlocked') },
        { value: 'locked', label: t('achievements.filter.locked') },
      ],
      filter,
      (v) => {
        filter = v;
        renderGrid();
      },
    ),
  );

  const el = h(
    'div',
    {},
    screenHeader(t('achievements.title'), () => ctx.ui.back(), t('common.back')),
    summary,
    grid,
  );
  return { el };
};
