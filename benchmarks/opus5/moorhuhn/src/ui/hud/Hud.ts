/**
 * In-round heads-up display (DOM). Compact corner modules so the play field
 * stays clear; every write is diffed to keep layout work minimal.
 */
import { BOSSES } from '../../game/config/bosses';
import { formatTime } from '../../game/core/math';
import type { HudState, RoundStartOptions } from '../../game/RoundController';
import { challengeById } from '../../progression/challenges';
import { iconButton } from '../components';
import { h, setText, toggleClass } from '../dom';
import { EVENT_ICON, icon, MODE_ICON } from '../icons';
import type { UiContext } from '../types';

const RING = 2 * Math.PI * 44;

export class Hud {
  readonly el: HTMLElement;
  private readonly ctx: UiContext;
  private readonly options: RoundStartOptions;
  private readonly refs: {
    score: HTMLElement;
    scoreLabel: HTMLElement;
    combo: HTMLElement;
    comboCount: HTMLElement;
    comboMult: HTMLElement;
    comboBar: HTMLElement;
    streak: HTMLElement;
    bonus: HTMLElement;
    bonusBar: HTMLElement;
    bonusValue: HTMLElement;
    timer: HTMLElement;
    timerText: HTMLElement;
    timerLabel: HTMLElement;
    timerRing: SVGCircleElement;
    ammo: HTMLElement;
    shells: HTMLElement;
    reserve: HTMLElement;
    ammoStatus: HTMLElement;
    reloadBar: HTMLElement;
    events: HTMLElement;
    challenge: HTMLElement;
    challengeName: HTMLElement;
    challengeValue: HTMLElement;
    challengeBar: HTMLElement;
    boss: HTMLElement;
    bossName: HTMLElement;
    bossBar: HTMLElement;
    bossPhases: HTMLElement;
    bossTime: HTMLElement;
    letterbox: HTMLElement;
    finale: HTMLElement;
    tutorial: HTMLElement;
    touch: HTMLElement;
  };
  private last = {
    score: -1,
    combo: -1,
    mult: -1,
    time: '',
    ammo: -1,
    reserve: -2 as number | null,
    status: '',
    events: '',
    challenge: '',
    boss: '',
    magazine: -1,
  };
  private shellEls: HTMLElement[] = [];

  constructor(ctx: UiContext, options: RoundStartOptions) {
    this.ctx = ctx;
    this.options = options;
    const t = ctx.t;
    const svgNs = 'http://www.w3.org/2000/svg';
    const ringSvg = document.createElementNS(svgNs, 'svg');
    ringSvg.setAttribute('viewBox', '0 0 100 100');
    ringSvg.classList.add('timer-ring');
    const track = document.createElementNS(svgNs, 'circle');
    track.setAttribute('cx', '50');
    track.setAttribute('cy', '50');
    track.setAttribute('r', '44');
    track.classList.add('timer-track');
    const ring = document.createElementNS(svgNs, 'circle');
    ring.setAttribute('cx', '50');
    ring.setAttribute('cy', '50');
    ring.setAttribute('r', '44');
    ring.classList.add('timer-fill');
    ring.style.strokeDasharray = `${RING}`;
    ringSvg.append(track, ring);

    const refs = {
      score: h('div', { class: 'hud-score-value' }, '0'),
      scoreLabel: h('div', { class: 'hud-label' }, t('hud.score')),
      comboCount: h('span', { class: 'hud-combo-count' }, '0'),
      comboMult: h('span', { class: 'hud-combo-mult' }, '×1'),
      comboBar: h('div', { class: 'hud-combo-fill' }),
      streak: h('div', { class: 'hud-streak' }),
      bonusValue: h('span', {}, '×1.5'),
      bonusBar: h('div', { class: 'hud-bonus-fill' }),
      timerText: h('div', { class: 'hud-timer-text' }, '2:00'),
      timerLabel: h('div', { class: 'hud-timer-label' }),
      timerRing: ring,
      shells: h('div', { class: 'hud-shells' }),
      reserve: h('div', { class: 'hud-reserve' }),
      ammoStatus: h('div', { class: 'hud-ammo-status' }),
      reloadBar: h('div', { class: 'hud-reload-fill' }),
      events: h('div', { class: 'hud-events' }),
      challengeName: h('div', { class: 'hud-challenge-name' }),
      challengeValue: h('div', { class: 'hud-challenge-value' }),
      challengeBar: h('div', { class: 'hud-challenge-fill' }),
      bossName: h('div', { class: 'hud-boss-name' }),
      bossBar: h('div', { class: 'hud-boss-fill' }),
      bossPhases: h('div', { class: 'hud-boss-phases' }),
      bossTime: h('div', { class: 'hud-boss-time' }),
      tutorial: h('div', { class: 'tutorial-card hidden' }),
    };
    const combo = h(
      'div',
      { class: 'hud-combo' },
      h(
        'div',
        { class: 'hud-combo-row' },
        h('span', { class: 'hud-combo-icon', html: icon('flame') }),
        refs.comboCount,
        refs.comboMult,
      ),
      h('div', { class: 'hud-combo-bar' }, refs.comboBar),
      refs.streak,
    );
    const bonus = h(
      'div',
      { class: 'hud-bonus hidden' },
      h('span', { class: 'hud-bonus-icon', html: icon('sparkle') }),
      refs.bonusValue,
      h('div', { class: 'hud-bonus-bar' }, refs.bonusBar),
    );
    const timer = h(
      'div',
      { class: 'hud-timer' },
      ringSvg,
      h('div', { class: 'hud-timer-inner' }, refs.timerText, refs.timerLabel),
    );
    const reloadWrap = h('div', { class: 'hud-reload' }, refs.reloadBar);
    const ammo = h(
      'div',
      { class: 'hud-ammo' },
      h('div', { class: 'hud-ammo-row' }, refs.shells, refs.reserve),
      reloadWrap,
      refs.ammoStatus,
    );
    const challenge = h(
      'div',
      { class: 'hud-challenge hidden' },
      h('span', { class: 'hud-challenge-icon', html: icon('target') }),
      h(
        'div',
        { class: 'hud-challenge-body' },
        refs.challengeName,
        h('div', { class: 'hud-challenge-bar' }, refs.challengeBar),
      ),
      refs.challengeValue,
    );
    const boss = h(
      'div',
      { class: 'hud-boss hidden' },
      h(
        'div',
        { class: 'hud-boss-head' },
        h('span', { class: 'hud-boss-icon', html: icon('crown') }),
        refs.bossName,
        refs.bossTime,
      ),
      h('div', { class: 'hud-boss-bar' }, refs.bossBar, refs.bossPhases),
    );
    const letterbox = h(
      'div',
      { class: 'letterbox' },
      h('div', { class: 'letterbox-top' }),
      h('div', { class: 'letterbox-bottom' }),
    );
    const finale = h('div', { class: 'finale-glow' });
    const touch = h(
      'div',
      { class: 'hud-touch hidden' },
      h('button', {
        class: 'touch-btn touch-reload',
        type: 'button',
        html: icon('restart'),
        attrs: { 'aria-label': t('hud.reload') },
        on: {
          pointerdown: (e) => {
            e.stopPropagation();
            ctx.app.scene?.round?.reload();
          },
        },
      }),
    );

    const pauseBtn = iconButton('pause', () => ctx.app.pauseRound(), t('pause.title'), 'hud-pause');

    this.el = h(
      'div',
      { class: `hud hud-mode-${options.mode}` },
      finale,
      letterbox,
      h(
        'div',
        { class: 'hud-top-left' },
        h('div', { class: 'hud-score' }, refs.scoreLabel, refs.score, bonus),
        combo,
      ),
      h('div', { class: 'hud-top-center' }, timer, boss),
      h(
        'div',
        { class: 'hud-top-right' },
        h('div', { class: 'hud-mode-chip', html: icon(MODE_ICON[options.mode] ?? 'crosshair') }),
        refs.events,
        challenge,
        pauseBtn,
      ),
      h('div', { class: 'hud-bottom-left' }, ammo),
      refs.tutorial,
      touch,
    );
    this.refs = { ...refs, combo, bonus, timer, ammo, challenge, boss, letterbox, finale, touch };
    if (options.tutorial) this.refs.tutorial.classList.remove('hidden');
    this.refreshLabels();
  }

  refreshLabels(): void {
    const t = this.ctx.t;
    setText(this.refs.scoreLabel, t('hud.score'));
    this.last.status = '';
    this.last.events = '';
    this.last.challenge = '';
    this.last.boss = '';
  }

  enableTouch(): void {
    this.refs.touch.classList.remove('hidden');
  }

  tutorialStep(step: { step: number; total: number; key: string; done: boolean }): void {
    const t = this.ctx.t;
    const card = this.refs.tutorial;
    card.classList.remove('hidden');
    const dots = Array.from({ length: step.total }, (_, i) =>
      h('span', {
        class: `tut-dot ${i < step.step || (i === step.step && step.done) ? 'done' : i === step.step ? 'active' : ''}`,
      }),
    );
    card.replaceChildren(
      h(
        'div',
        { class: 'tut-head' },
        h('span', { class: 'tut-step' }, t('tutorial.title')),
        h('div', { class: 'tut-dots' }, dots),
      ),
      h(
        'div',
        { class: `tut-text ${step.done ? 'done' : ''}` },
        step.done ? h('span', { class: 'tut-check', html: icon('check') }) : null,
        t(step.key),
      ),
      h(
        'button',
        {
          class: 'tut-skip',
          type: 'button',
          on: { click: () => this.ctx.app.scene?.round?.session.beginEnd('tutorial') },
        },
        t('tutorial.skip'),
      ),
    );
    card.classList.remove('pop');
    void card.offsetWidth;
    card.classList.add('pop');
  }

  update(s: HudState): void {
    const r = this.refs;
    const t = this.ctx.t;

    // Score.
    if (s.score !== this.last.score) {
      const up = s.score > this.last.score && this.last.score >= 0;
      this.last.score = s.score;
      setText(r.score, this.ctx.num(s.score));
      if (up) {
        r.score.classList.remove('bump');
        void r.score.offsetWidth;
        r.score.classList.add('bump');
      }
    }
    toggleClass(r.bonus, 'hidden', s.bonusMultiplier <= 1);
    if (s.bonusMultiplier > 1) {
      setText(r.bonusValue, `×${s.bonusMultiplier.toFixed(1)}`);
      r.bonusBar.style.transform = `scaleX(${s.bonusMultiplierFraction.toFixed(3)})`;
    }

    // Combo.
    if (s.combo !== this.last.combo) {
      const grew = s.combo > this.last.combo;
      this.last.combo = s.combo;
      setText(r.comboCount, s.combo > 0 ? t('hud.combo', { n: s.combo }) : t('hud.noCombo'));
      toggleClass(r.combo, 'active', s.combo > 0);
      if (grew) {
        r.comboCount.classList.remove('bump');
        void r.comboCount.offsetWidth;
        r.comboCount.classList.add('bump');
      }
    }
    if (s.multiplier !== this.last.mult) {
      this.last.mult = s.multiplier;
      setText(r.comboMult, `×${s.multiplier.toFixed(1)}`);
      r.combo.dataset.tier = String(Math.min(6, Math.floor(s.multiplier)));
    }
    r.comboBar.style.transform = `scaleX(${s.comboWindow.toFixed(3)})`;
    setText(r.streak, s.streak >= 5 ? t('hud.streak', { n: s.streak }) : '');

    // Timer.
    let timeText: string;
    let fraction = 1;
    if (this.options.tutorial) {
      timeText = '—';
    } else if (!s.timed) {
      timeText = formatTime(s.elapsed);
    } else {
      timeText = s.timeLeft >= 10 ? formatTime(s.timeLeft) : s.timeLeft.toFixed(1);
      fraction = s.timeMax > 0 ? Math.min(1, s.timeLeft / s.timeMax) : 1;
    }
    if (timeText !== this.last.time) {
      this.last.time = timeText;
      setText(r.timerText, timeText);
      setText(
        r.timerLabel,
        s.timed ? (this.options.mode === 'endless' ? t('hud.timeBank') : t('hud.time')) : t('hud.zen'),
      );
    }
    r.timerRing.style.strokeDashoffset = `${(RING * (1 - fraction)).toFixed(1)}`;
    toggleClass(r.timer, 'warning', s.timed && s.timeLeft <= 10);
    toggleClass(r.timer, 'untimed', !s.timed);
    toggleClass(r.finale, 'active', s.finale);

    // Ammo.
    if (s.magazine !== this.last.magazine) {
      this.last.magazine = s.magazine;
      this.shellEls = Array.from({ length: s.magazine }, () =>
        h('span', { class: 'hud-shell', html: icon('shell') }),
      );
      r.shells.replaceChildren(...this.shellEls);
      this.last.ammo = -1;
    }
    if (s.ammo !== this.last.ammo) {
      const fired = s.ammo < this.last.ammo;
      this.shellEls.forEach((el, i) => {
        toggleClass(el, 'spent', i >= s.ammo);
        if (fired && i === s.ammo) {
          el.classList.remove('eject');
          void el.offsetWidth;
          el.classList.add('eject');
        }
      });
      this.last.ammo = s.ammo;
    }
    if (s.reserve !== this.last.reserve) {
      this.last.reserve = s.reserve;
      setText(r.reserve, s.reserve === null ? '' : `+${s.reserve}`);
    }
    const statusKey = s.weaponStatus;
    if (statusKey !== this.last.status) {
      this.last.status = statusKey;
      r.ammo.dataset.status = statusKey;
      setText(r.ammoStatus, statusKey === 'ready' ? '' : t(`hud.weapon.${statusKey}`));
    }
    r.reloadBar.style.transform = `scaleX(${s.weaponStatus === 'reloading' ? s.reloadProgress.toFixed(3) : 0})`;

    // Events.
    const evKey = s.events.map((e) => `${e.id}${e.announcing ? '!' : ''}`).join('|');
    if (evKey !== this.last.events) {
      this.last.events = evKey;
      r.events.replaceChildren(
        ...s.events.map((e) =>
          h(
            'div',
            {
              class: `hud-event ${e.announcing ? 'announcing' : ''}`,
              style: `--accent:${e.color}`,
              dataset: { event: e.id },
            },
            h('span', { class: 'hud-event-icon', html: icon(EVENT_ICON[e.id] ?? 'sparkle') }),
            h('span', { class: 'hud-event-name' }, t(`event.${e.id}.name`)),
            h('div', { class: 'hud-event-bar' }, h('div', { class: 'hud-event-fill' })),
          ),
        ),
      );
    }
    for (const e of s.events) {
      const fill = r.events.querySelector<HTMLElement>(`[data-event="${e.id}"] .hud-event-fill`);
      if (fill) fill.style.transform = `scaleX(${e.remaining.toFixed(3)})`;
    }

    // Challenge tracker.
    const ch = s.challenge;
    toggleClass(r.challenge, 'hidden', !ch || s.boss !== null);
    if (ch) {
      const key = `${ch.id}:${ch.progress}`;
      if (key !== this.last.challenge) {
        this.last.challenge = key;
        const def = challengeById(ch.id);
        setText(r.challengeName, def ? t(`challenge.${ch.id}.short`) : ch.id);
        setText(r.challengeValue, `${this.ctx.num(ch.progress)}/${this.ctx.num(ch.target)}`);
        r.challengeBar.style.transform = `scaleX(${Math.min(1, ch.progress / Math.max(1, ch.target)).toFixed(3)})`;
        toggleClass(r.challenge, 'complete', ch.progress >= ch.target);
      }
    }

    // Boss.
    const boss = s.boss;
    toggleClass(r.boss, 'hidden', !boss);
    toggleClass(r.timer, 'compact', !!boss);
    toggleClass(r.letterbox, 'active', !!boss && boss.status === 'intro');
    if (boss) {
      const key = `${boss.id}:${boss.phase}:${boss.phases}`;
      if (key !== this.last.boss) {
        this.last.boss = key;
        setText(
          r.bossName,
          `${t(`boss.${boss.id}.name`)} · ${t('hud.bossPhase', { n: boss.phase + 1, total: boss.phases })}`,
        );
        r.boss.style.setProperty('--accent', `#${BOSSES[boss.id].tint.toString(16).padStart(6, '0')}`);
        r.bossPhases.replaceChildren(
          ...BOSSES[boss.id].phases
            .slice(1)
            .map((p) => h('span', { class: 'hud-boss-marker', style: `left:${p.hpThreshold * 100}%` })),
        );
      }
      r.bossBar.style.transform = `scaleX(${boss.hpFraction.toFixed(3)})`;
      setText(r.bossTime, boss.status === 'fighting' ? `${Math.ceil(boss.timeLeft)}s` : '');
    }
  }

  destroy(): void {
    this.el.remove();
  }
}
