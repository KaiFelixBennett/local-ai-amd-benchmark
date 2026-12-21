/**
 * Credits: a slowly self-scrolling roll with the logo, the team, the toolbox,
 * the feathered cast and the small print. No auto-scroll with reduced motion.
 */
import { BOSS_IDS } from '../../game/config/bosses';
import { TARGET_IDS } from '../../game/config/targets';
import { screenHeader } from '../components';
import { h, type Child } from '../dom';
import { icon } from '../icons';
import { bossThumb, creatureThumb } from '../thumbs';
import type { ScreenFactory } from '../types';
import { logoSvg } from '../UIManager';

const ROLES = ['design', 'programming', 'art', 'audio'] as const;
const TECH = [
  { id: 'phaser', name: 'Phaser 3' },
  { id: 'vite', name: 'Vite' },
  { id: 'typescript', name: 'TypeScript' },
  { id: 'vitest', name: 'Vitest' },
] as const;

/** Scroll speed as a fraction of the visible roll height per second. */
const SPEED = 0.045;
const START_DELAY_MS = 1600;
const USER_PAUSE_MS = 3500;

function section(title: string, cls: string, ...children: Child[]): HTMLElement {
  return h('section', { class: `cr-section ${cls}` }, h('h2', {}, h('span', {}, title)), ...children);
}

export const creditsScreen: ScreenFactory = (ctx) => {
  const { t } = ctx;

  const inner = h(
    'div',
    { class: 'cr-inner' },
    h('div', { class: 'cr-logo', html: logoSvg(t('app.title'), t('app.subtitle')) }),
    h('p', { class: 'cr-tagline' }, t('credits.tagline')),
    section(
      t('credits.section.team'),
      'cr-team',
      ROLES.map((r) =>
        h(
          'div',
          { class: 'cr-role' },
          h('span', { class: 'cr-role-name' }, t(`credits.role.${r}`)),
          h('span', { class: 'cr-role-sep', html: icon('feather') }),
          h('span', { class: 'cr-role-person' }, t('credits.person')),
        ),
      ),
    ),
    section(
      t('credits.section.tech'),
      'cr-techs',
      h(
        'div',
        { class: 'cr-tech' },
        TECH.map((tech, i) =>
          h(
            'div',
            { class: 'cr-tech-card paper', style: `--tilt:${[-2, 1.5, -1, 2][i] ?? 0}deg` },
            h('strong', {}, tech.name),
            h('small', {}, t(`credits.tech.${tech.id}`)),
          ),
        ),
      ),
    ),
    section(
      t('credits.section.cast'),
      'cr-cast-section',
      h(
        'div',
        { class: 'cr-cast' },
        TARGET_IDS.map((id) =>
          h(
            'div',
            { class: 'cr-cast-row' },
            creatureThumb(id, 96),
            h('div', {}, h('strong', {}, t(`target.${id}.name`)), h('small', {}, t(`credits.cast.${id}`))),
          ),
        ),
      ),
    ),
    section(
      t('credits.section.guests'),
      'cr-guests-section',
      h(
        'div',
        { class: 'cr-guests' },
        BOSS_IDS.map((id) =>
          h(
            'div',
            { class: 'cr-guest' },
            bossThumb(id, 160),
            h('strong', {}, t(`boss.${id}.name`)),
            h('small', {}, t(`credits.cast.${id}`)),
          ),
        ),
      ),
    ),
    section(
      t('credits.section.notes'),
      'cr-notes',
      h('p', {}, t('credits.note.procedural')),
      h('p', {}, t('credits.note.original')),
      h('p', { class: 'cr-inspired paper' }, t('credits.note.inspired')),
      h('p', {}, t('credits.note.birds')),
    ),
    h('div', { class: 'cr-fin' }, h('p', {}, t('credits.thanks')), h('strong', {}, t('credits.fin'))),
  );

  const roll = h('div', { class: 'cr-roll scroll', tabIndex: 0 }, inner);

  let raf = 0;
  let last = 0;
  let pos = 0;
  let holdUntil = performance.now() + START_DELAY_MS;
  const autoScroll = !document.documentElement.classList.contains('reduced-motion');

  const tick = (now: number): void => {
    const dt = last > 0 ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    const max = roll.scrollHeight - roll.clientHeight;
    if (now >= holdUntil && max > 0 && pos < max) {
      pos = Math.min(max, pos + roll.clientHeight * SPEED * dt);
      roll.scrollTop = pos;
    }
    raf = requestAnimationFrame(tick);
  };

  const pauseForUser = (): void => {
    holdUntil = performance.now() + USER_PAUSE_MS;
    pos = roll.scrollTop;
  };

  if (autoScroll) {
    roll.addEventListener('wheel', pauseForUser, { passive: true });
    roll.addEventListener('pointerdown', pauseForUser);
    roll.addEventListener('keydown', pauseForUser);
    roll.addEventListener('scroll', () => {
      // A scroll that didn't come from us (scrollbar drag, touch) pauses the roll.
      if (Math.abs(roll.scrollTop - pos) > 3) pauseForUser();
    });
    raf = requestAnimationFrame(tick);
  }

  const el = h(
    'div',
    {},
    screenHeader(t('credits.title'), () => ctx.ui.back(), t('common.back')),
    roll,
  );
  return { el, dispose: () => cancelAnimationFrame(raf) };
};
