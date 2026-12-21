/**
 * Main menu: signpost navigation on the left, the hunter's journal (profile,
 * challenges, daily teaser, tutorial prompt) on the right.
 */
import { dailySetup } from '../../game/systems/daily';
import type { Lang } from '../../game/types';
import { challengeById, challengeTarget } from '../../progression/challenges';
import { levelFromXp } from '../../progression/levels';
import { button, iconButton, progressBar, quills, rankBadge } from '../components';
import { h } from '../dom';
import { icon, MAP_ICON, type IconName } from '../icons';
import type { ScreenFactory, ScreenId } from '../types';
import { logoSvg } from '../UIManager';

export const mainScreen: ScreenFactory = (ctx) => {
  const { t, app, ui } = ctx;
  const profile = app.profile;
  const lvl = levelFromXp(profile.xp);

  const nav = (
    id: ScreenId,
    label: string,
    iconName: IconName,
    primary = false,
    hint?: string,
  ): HTMLElement =>
    h(
      'div',
      { class: 'menu-item' },
      button(
        h('span', { class: 'menu-label' }, label, hint ? h('small', { class: 'menu-hint' }, hint) : null),
        () => ui.showScreen(id),
        { icon: iconName, variant: primary ? 'primary' : 'secondary', class: 'menu-btn' },
      ),
    );

  const daily = dailySetup(new Date());
  const dailyBest = app.save.daily[daily.dateKey]?.best;

  const menu = h(
    'nav',
    { class: 'main-menu' },
    h('div', { class: 'main-logo', html: logoSvg(t('app.title'), t('app.subtitle')) }),
    nav('modes', t('menu.play'), 'play', true, t('menu.playHint')),
    nav('daily', t('menu.daily'), 'calendar', false, t(`daily.modifier.${daily.modifier.id}`)),
    nav('progress', t('menu.progress'), 'star'),
    nav('achievements', t('menu.achievements'), 'medal'),
    h(
      'div',
      { class: 'menu-row' },
      nav('highscores', t('menu.highscores'), 'trophy'),
      nav('stats', t('menu.stats'), 'chart'),
    ),
    h(
      'div',
      { class: 'menu-row' },
      nav('howto', t('menu.howto'), 'book'),
      nav('settings', t('menu.settings'), 'gear'),
    ),
    nav('credits', t('menu.credits'), 'info'),
  );

  const challenges = profile.challenges.active.map((cp) => {
    const def = challengeById(cp.id);
    if (!def) return null;
    const target = challengeTarget(def.goal);
    return h(
      'li',
      { class: `journal-challenge ${cp.done ? 'done' : ''}` },
      h('span', { class: 'jc-icon', html: icon(cp.done ? 'check' : 'target') }),
      h(
        'div',
        { class: 'jc-body' },
        h('div', { class: 'jc-name' }, t(`challenge.${cp.id}.name`)),
        h('div', { class: 'jc-desc' }, t(`challenge.${cp.id}.desc`)),
        progressBar(cp.progress / target, 'jc-progress'),
      ),
      h('div', { class: 'jc-reward' }, quills(def.reward.quills, `+${def.reward.quills}`)),
    );
  });

  const tutorialCard = profile.tutorialDone
    ? null
    : h(
        'div',
        { class: 'journal-card tutorial-prompt' },
        h('div', { class: 'tp-icon', html: icon('crosshair') }),
        h(
          'div',
          { class: 'tp-text' },
          h('strong', {}, t('main.tutorialTitle')),
          h('span', {}, t('main.tutorialText')),
        ),
        h(
          'div',
          { class: 'tp-actions' },
          button(
            t('main.tutorialStart'),
            () => void app.startRound({ mode: 'zen', map: 'nebelmoor', tutorial: true }),
            {
              variant: 'primary',
              icon: 'play',
            },
          ),
          button(
            t('main.tutorialSkip'),
            () => {
              app.store.update((d) => {
                d.profile.tutorialDone = true;
              }, true);
              ui.rerender();
            },
            { variant: 'ghost' },
          ),
        ),
      );

  const journal = h(
    'aside',
    { class: 'journal paper' },
    tutorialCard,
    h(
      'div',
      { class: 'journal-profile' },
      h(
        'div',
        { class: 'jp-level' },
        h('span', { class: 'jp-level-label' }, t('main.level')),
        h('span', { class: 'jp-level-value' }, String(lvl.level)),
      ),
      h(
        'div',
        { class: 'jp-xp' },
        h(
          'div',
          { class: 'jp-xp-row' },
          h('span', {}, t('main.xp')),
          h('span', {}, lvl.maxed ? t('main.maxed') : `${ctx.num(lvl.into)} / ${ctx.num(lvl.needed)}`),
        ),
        progressBar(lvl.maxed ? 1 : lvl.into / lvl.needed, 'jp-xp-bar'),
      ),
      h(
        'div',
        { class: 'jp-meta' },
        quills(profile.quills, ctx.num(profile.quills)),
        profile.equipped.badge
          ? h(
              'span',
              { class: 'jp-badge', title: t(`badge.${profile.equipped.badge}`) },
              h('span', { html: icon('badge') }),
              t(`badge.${profile.equipped.badge}`),
            )
          : null,
      ),
    ),
    h('h3', { class: 'journal-heading' }, h('span', { html: icon('target') }), t('main.challenges')),
    h('ul', { class: 'journal-challenges' }, challenges),
    h(
      'button',
      {
        class: 'journal-daily card-hover',
        type: 'button',
        on: { click: () => ui.showScreen('daily') },
      },
      h('span', { class: 'jd-icon', html: icon(MAP_ICON[daily.map] ?? 'calendar') }),
      h(
        'span',
        { class: 'jd-text' },
        h('strong', {}, t('main.dailyTitle')),
        h('small', {}, `${t(`map.${daily.map}.name`)} · ${t(`daily.modifier.${daily.modifier.id}`)}`),
      ),
      dailyBest !== undefined
        ? h(
            'span',
            { class: 'jd-best' },
            ctx.num(dailyBest),
            rankBadge(app.save.daily[daily.dateKey]!.rank, 'small'),
          )
        : h('span', { class: 'jd-new' }, t('main.dailyNew')),
    ),
  );

  const langSwitch = h(
    'div',
    { class: 'lang-switch compact' },
    (['de', 'en'] as Lang[]).map((lang) =>
      h(
        'button',
        {
          class: `lang-chip ${app.i18n.lang === lang ? 'active' : ''}`,
          type: 'button',
          on: {
            click: () =>
              app.updateSettings((s) => {
                s.language = lang;
              }),
          },
        },
        lang.toUpperCase(),
      ),
    ),
  );

  const muted = app.settings.volumes.master <= 0.001;
  const footer = h(
    'footer',
    { class: 'main-footer' },
    iconButton('fullscreen', () => app.toggleFullscreen(), t('settings.fullscreen')),
    iconButton(
      'volume',
      () => {
        app.updateSettings((s) => {
          s.volumes.master = muted ? 0.8 : 0;
        });
        ui.rerender();
      },
      muted ? t('main.unmute') : t('main.mute'),
      muted ? 'muted' : '',
    ),
    langSwitch,
    h('span', { class: 'main-version' }, t('main.footer')),
  );

  return {
    el: h('div', { class: 'main-root' }, menu, journal, footer),
    onEscape: () => true,
  };
};
