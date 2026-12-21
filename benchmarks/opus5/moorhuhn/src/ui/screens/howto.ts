/**
 * How to play: controls, scoring, field guide of all targets and bosses, the
 * interactive world with events, and the game modes.
 */
import { BOSSES, BOSS_IDS } from '../../game/config/bosses';
import { EVENTS } from '../../game/config/events';
import { MAPS } from '../../game/config/maps';
import { MODE_IDS } from '../../game/config/modes';
import { TARGETS, TARGET_IDS } from '../../game/config/targets';
import type { EventId, MapId } from '../../game/types';
import { button, iconButton, screenHeader, tabs } from '../components';
import { h } from '../dom';
import { EVENT_ICON, icon, MAP_ICON, MODE_ICON, type IconName } from '../icons';
import { bossThumb, creatureThumb } from '../thumbs';
import type { ScreenFactory } from '../types';

type Tab = 'basics' | 'targets' | 'bosses' | 'world' | 'modes';

export const howtoScreen: ScreenFactory = (ctx, params) => {
  const { t, app, ui } = ctx;
  let tab: Tab = (params.tab as Tab | undefined) ?? 'basics';
  const body = h('div', { class: 'howto-body scroll' });
  const tabBar = h('div', { class: 'howto-tabs' });

  const tip = (iconName: IconName, title: string, text: string): HTMLElement =>
    h(
      'div',
      { class: 'howto-tip' },
      h('span', { class: 'howto-tip-icon', html: icon(iconName) }),
      h('div', {}, h('strong', {}, title), h('p', {}, text)),
    );

  const exclusiveMap = (id: string): MapId | null => {
    for (const map of Object.values(MAPS))
      if ((map.exclusiveTargets as readonly string[]).includes(id)) return map.id;
    return null;
  };

  const render = (): void => {
    switch (tab) {
      case 'basics':
        body.replaceChildren(
          h(
            'div',
            { class: 'howto-columns' },
            h(
              'section',
              { class: 'howto-section paper' },
              h('h3', {}, t('howto.controls')),
              h(
                'table',
                { class: 'controls-table' },
                h(
                  'tbody',
                  {},
                  (
                    [
                      ['howto.ctrl.aim', 'howto.ctrl.aimKeys'],
                      ['howto.ctrl.fire', 'howto.ctrl.fireKeys'],
                      ['howto.ctrl.reload', 'howto.ctrl.reloadKeys'],
                      ['howto.ctrl.pan', 'howto.ctrl.panKeys'],
                      ['howto.ctrl.pause', 'howto.ctrl.pauseKeys'],
                      ['howto.ctrl.fullscreen', 'howto.ctrl.fullscreenKeys'],
                    ] as const
                  ).map(([a, k]) => h('tr', {}, h('th', {}, t(a)), h('td', {}, t(k)))),
                ),
              ),
              h(
                'p',
                { class: 'howto-note' },
                h('span', { html: icon('controller') }),
                t('settings.gamepadHelp'),
              ),
              h('p', { class: 'howto-note' }, h('span', { html: icon('touch') }), t('settings.touchHelp')),
            ),
            h(
              'section',
              { class: 'howto-section panel' },
              h('h3', { class: 'panel-title' }, t('howto.scoring')),
              tip('shell', t('howto.weapon'), t('howto.weaponText')),
              tip('flame', t('howto.combo'), t('howto.comboText')),
              tip('star', t('howto.perfect'), t('howto.perfectText')),
              tip('lightning', t('howto.bonuses'), t('howto.bonusesText')),
              tip('close', t('howto.misses'), t('howto.missesText')),
              tip('trophy', t('howto.rank'), t('howto.rankText')),
            ),
          ),
        );
        break;
      case 'targets':
        body.replaceChildren(
          h(
            'div',
            { class: 'guide-grid' },
            TARGET_IDS.map((id) => {
              const cfg = TARGETS[id];
              const excl = exclusiveMap(id);
              return h(
                'article',
                { class: 'guide-card paper' },
                h('div', { class: 'guide-thumb' }, creatureThumb(id, 110)),
                h(
                  'div',
                  { class: 'guide-info' },
                  h('h4', {}, t(`target.${id}.name`)),
                  h('p', {}, t(`target.${id}.desc`)),
                  h(
                    'div',
                    { class: 'guide-tags' },
                    h(
                      'span',
                      { class: 'chip' },
                      id === 'taeuscher' ? t('howto.penalty') : t('howto.points', { n: cfg.baseScore }),
                    ),
                    cfg.hp > 1 ? h('span', { class: 'chip' }, t('howto.hp', { n: cfg.hp })) : null,
                    excl
                      ? h(
                          'span',
                          { class: 'chip', style: `--accent:${MAPS[excl].palette.uiAccent}` },
                          h('span', { html: icon(MAP_ICON[excl] ?? 'reeds') }),
                          t(`map.${excl}.name`),
                        )
                      : null,
                    cfg.spawn.requiresEvent
                      ? h(
                          'span',
                          { class: 'chip' },
                          h('span', { html: icon('storm') }),
                          t('howto.weatherOnly'),
                        )
                      : null,
                  ),
                ),
              );
            }),
          ),
        );
        break;
      case 'bosses':
        body.replaceChildren(
          h('p', { class: 'howto-lead' }, t('howto.bossLead')),
          h(
            'div',
            { class: 'boss-grid' },
            BOSS_IDS.map((id) =>
              h(
                'article',
                { class: 'boss-card panel' },
                bossThumb(id, 200),
                h('h4', {}, t(`boss.${id}.name`)),
                h('div', { class: 'boss-title' }, t(`boss.${id}.title`)),
                h('p', {}, t(`boss.${id}.desc`)),
                h(
                  'div',
                  { class: 'guide-tags' },
                  h('span', { class: 'chip' }, t('howto.bossPhases', { n: BOSSES[id].phases.length })),
                  h('span', { class: 'chip' }, t('howto.points', { n: BOSSES[id].reward.score })),
                ),
              ),
            ),
          ),
        );
        break;
      case 'world': {
        const events = (Object.keys(EVENTS) as EventId[]).map((id) =>
          h(
            'li',
            { style: `--accent:${EVENTS[id].color}` },
            h('span', { class: 'ev-icon', html: icon(EVENT_ICON[id] ?? 'sparkle') }),
            h('div', {}, h('strong', {}, t(`event.${id}.name`)), h('small', {}, t(`event.${id}.desc`))),
          ),
        );
        body.replaceChildren(
          h(
            'div',
            { class: 'howto-columns' },
            h(
              'section',
              { class: 'howto-section paper' },
              h('h3', {}, t('howto.world')),
              h('p', {}, t('howto.worldText')),
              h('h3', {}, t('howto.chains')),
              h('p', {}, t('howto.chainsText')),
              h(
                'ul',
                { class: 'howto-list' },
                h('li', {}, t('howto.chainExample1')),
                h('li', {}, t('howto.chainExample2')),
                h('li', {}, t('howto.chainExample3')),
              ),
              h('p', { class: 'howto-note' }, h('span', { html: icon('eye') }), t('howto.secretsText')),
            ),
            h(
              'section',
              { class: 'howto-section panel' },
              h('h3', { class: 'panel-title' }, t('howto.events')),
              h('ul', { class: 'event-list' }, events),
            ),
          ),
        );
        break;
      }
      case 'modes':
        body.replaceChildren(
          h(
            'div',
            { class: 'howto-modes' },
            MODE_IDS.map((m) =>
              h(
                'article',
                { class: 'howto-mode paper' },
                h('span', { class: 'hm-icon', html: icon(MODE_ICON[m] ?? 'crosshair') }),
                h('div', {}, h('h4', {}, t(`mode.${m}.name`)), h('p', {}, t(`mode.${m}.desc`))),
              ),
            ),
          ),
        );
        break;
    }
  };

  const renderTabs = (): void => {
    tabBar.replaceChildren(
      tabs<Tab>(
        [
          { id: 'basics', label: t('howto.tab.basics'), icon: 'crosshair' },
          { id: 'targets', label: t('howto.tab.targets'), icon: 'feather' },
          { id: 'bosses', label: t('howto.tab.bosses'), icon: 'crown' },
          { id: 'world', label: t('howto.tab.world'), icon: 'sparkle' },
          { id: 'modes', label: t('howto.tab.modes'), icon: 'play' },
        ],
        tab,
        (id) => {
          tab = id;
          renderTabs();
          render();
          body.scrollTop = 0;
        },
      ),
      params.overlay
        ? h('span')
        : button(
            t('howto.playTutorial'),
            () => void app.startRound({ mode: 'zen', map: 'nebelmoor', tutorial: true }),
            { variant: 'primary', icon: 'play', class: 'tutorial-btn' },
          ),
    );
  };
  renderTabs();
  render();

  const header = params.overlay
    ? h(
        'header',
        { class: 'screen-header' },
        h('span'),
        h('h1', { class: 'screen-heading' }, t('howto.title')),
        iconButton('close', () => ui.closeOverlay(), t('common.close')),
      )
    : screenHeader(t('howto.title'), () => ui.back(), t('common.back'));

  return {
    el: h('div', { class: `howto-root ${params.overlay ? 'overlay-card panel' : ''}` }, header, tabBar, body),
  };
};
