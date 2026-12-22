import { hudThemeClass } from '../game/art/dimensions';
import type { HudThemeId } from '../config/constants';
import { barHtml, eventIconForNameKey, fmtInt } from './components';
import type { LanguageCode, HudSnapshot } from '../core/types';
import type { TranslateFn } from './types';

function el<T extends HTMLElement>(root: ParentNode, selector: string): T {
  const found = root.querySelector(selector);
  if (!found) throw new Error(`HUD element not found: ${selector}`);
  return found as T;
}

/**
 * DOM-HUD, gespeist über den mm:hud-Event-Kanal aus der GameScene.
 * Aktualisiert nur geänderte Felder, damit 20 Hz Updates günstig bleiben.
 */
export class Hud {
  private container: HTMLElement;
  private root: HTMLElement | null = null;
  private t: TranslateFn;
  private language: LanguageCode;
  private tutorialMode = false;
  private snapshot: HudSnapshot | null = null;
  private cache = new Map<string, string>();

  constructor(container: HTMLElement, t: TranslateFn, language: LanguageCode) {
    this.container = container;
    this.t = t;
    this.language = language;
  }

  mount(): void {
    const root = document.createElement('div');
    root.className = 'hud hud-theme-classic';
    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-col left">
          <div class="hud-panel hud-score-panel">
            <span class="micro" data-h="score-label"></span>
            <span class="hud-score-value" data-h="score">0</span>
          </div>
          <div class="hud-panel hud-combo-panel">
            <span class="micro" data-h="combo-label"></span>
            <div class="hud-combo-row">
              <span class="hud-combo-count" data-h="combo-count">0</span>
              <span class="hud-combo-mult" data-h="combo-mult">×1.00</span>
            </div>
            <div class="hud-combo-bar"><div class="fill" data-h="combo-fill"></div></div>
          </div>
          <div class="hud-challenge" data-h="challenge">
            <span class="txt" data-h="challenge-text"></span>
            ${barHtml(0)}
          </div>
        </div>
        <div class="hud-col center">
          <div class="hud-center-stack">
            <div class="hud-panel hud-time-panel">
              <span class="micro" data-h="time-label"></span>
              <span class="hud-time-value" data-h="time-value">02:00</span>
              <div class="bar hud-time-bar" data-h="time-bar"><div class="fill" data-h="time-fill"></div></div>
            </div>
            <div class="hud-event-pill quiet" data-h="event-pill">
              <span class="hud-event-icon" data-h="event-icon">🪶</span>
              <div class="hud-event-body">
                <span class="hud-event-name" data-h="event-name"></span>
                <span class="hud-event-desc" data-h="event-desc"></span>
              </div>
              <span class="hud-event-left" data-h="event-left"></span>
            </div>
            <div class="hud-panel hud-boss-panel hidden" data-h="boss">
              <div class="hud-boss-head">
                <span class="hud-boss-name" data-h="boss-name"></span>
                <span class="hud-boss-phase" data-h="boss-phase"></span>
              </div>
              <div class="bar hud-boss-bar"><div class="fill" data-h="boss-fill"></div></div>
            </div>
          </div>
        </div>
        <div class="hud-col right">
          <div class="hud-panel hud-ammo-panel">
            <span class="micro" data-h="ammo-label"></span>
            <div class="hud-ammo-top">
              <div class="hud-ammo-pips" data-h="pips"></div>
              <span class="hud-empty hidden" data-h="empty"></span>
            </div>
            <div class="hud-ammo-meta">
              <span class="reload-label" data-h="ammo-state"></span>
              <span class="reserve" data-h="reserve"></span>
            </div>
            <div class="hud-reload-bar" data-h="reload-bar"><div class="fill" data-h="reload-fill"></div></div>
          </div>
          <div class="hud-boost-pill hidden" data-h="boost"></div>
        </div>
      </div>
      <div class="hud-tutorial-panel hidden" data-h="tutorial">
        <div class="hud-tutorial-head">
          <span class="hud-tutorial-title" data-h="tut-title"></span>
          <span class="hud-tutorial-progress" data-h="tut-progress"></span>
        </div>
        <div class="hud-tutorial-step" data-h="tut-step"></div>
        <div class="hud-tutorial-hint" data-h="tut-hint"></div>
      </div>
    `;
    this.root = root;
    this.container.innerHTML = '';
    this.container.appendChild(root);
    this.cache.clear();
    if (this.snapshot) this.applySnapshot(this.snapshot);
  }

  setTheme(theme: HudThemeId): void {
    if (!this.root) return;
    this.root.classList.remove('hud-theme-classic', 'hud-theme-minimal', 'hud-theme-brass');
    this.root.classList.add(hudThemeClass(theme));
  }

  setTranslations(t: TranslateFn, language: LanguageCode): void {
    this.t = t;
    this.language = language;
    this.cache.clear();
    if (this.snapshot) this.applySnapshot(this.snapshot);
  }

  setTutorialMode(enabled: boolean): void {
    this.tutorialMode = enabled;
    this.cache.clear();
    if (this.snapshot) this.applySnapshot(this.snapshot);
  }

  show(): void {
    this.container.classList.remove('hidden');
  }

  hide(): void {
    this.container.classList.add('hidden');
  }

  clear(): void {
    this.snapshot = null;
    this.cache.clear();
  }

  update(snapshot: HudSnapshot): void {
    this.snapshot = snapshot;
    if (!this.root) return;
    this.applySnapshot(snapshot);
  }

  private setText(key: string, node: HTMLElement | null, text: string): void {
    if (!node) return;
    const cacheKey = `${key}:${this.language}`;
    if (this.cache.get(cacheKey) === text) return;
    this.cache.set(cacheKey, text);
    node.textContent = text;
  }

  private setWidth(key: string, node: HTMLElement | null, fraction: number): void {
    if (!node) return;
    const width = `${(Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0)) * 100).toFixed(1)}%`;
    if (this.cache.get(key) === width) return;
    this.cache.set(key, width);
    node.style.width = width;
  }

  private toggle(key: string, node: HTMLElement | null, hidden: boolean): void {
    if (!node) return;
    const flag = hidden ? '1' : '0';
    if (this.cache.get(key) === flag) return;
    this.cache.set(key, flag);
    node.classList.toggle('hidden', hidden);
  }

  private applySnapshot(s: HudSnapshot): void {
    const root = this.root;
    if (!root) return;
    const t = this.t;
    this.setText('score-label', el(root, '[data-h="score-label"]'), t('hud.score'));
    this.setText('score', el(root, '[data-h="score"]'), fmtInt(s.score, this.language));
    this.setText('combo-label', el(root, '[data-h="combo-label"]'), t('hud.combo'));
    this.setText('combo-count', el(root, '[data-h="combo-count"]'), String(s.combo));
    this.setText('combo-mult', el(root, '[data-h="combo-mult"]'), `×${s.comboMultiplier.toFixed(2)}`);
    const comboCount = el(root, '[data-h="combo-count"]');
    const comboHot = s.combo >= 12;
    if (this.cache.get('combo-hot') !== String(comboHot)) {
      this.cache.set('combo-hot', String(comboHot));
      comboCount.classList.toggle('hot', comboHot);
    }
    this.setWidth('combo-fill', el(root, '[data-h="combo-fill"]'), s.comboTimerFraction);

    const chalWrap = el(root, '[data-h="challenge"]');
    const chalVisible = !this.tutorialMode && s.challengeText.length > 0;
    this.toggle('challenge-hidden', chalWrap, !chalVisible);
    if (chalVisible) {
      this.setText('challenge-text', el(root, '[data-h="challenge-text"]'), s.challengeText);
      const fill = chalWrap.querySelector<HTMLElement>('.bar > .fill');
      this.setWidth('challenge-fill', fill, s.challengeProgress);
    }

    this.setText('time-label', el(root, '[data-h="time-label"]'), t('hud.time'));
    const timeVal = el(root, '[data-h="time-value"]');
    this.setText('time-value', timeVal, s.timeText);
    const lowTime = s.timeFraction <= 0.15;
    if (this.cache.get('time-low') !== String(lowTime)) {
      this.cache.set('time-low', String(lowTime));
      timeVal.classList.toggle('urgent', lowTime);
      el(root, '[data-h="time-bar"]').classList.toggle('low', lowTime);
    }
    this.setWidth('time-fill', el(root, '[data-h="time-fill"]'), s.timeFraction);
    if (this.cache.get('time-frac-raw') !== String(s.timeFraction)) {
      this.cache.set('time-frac-raw', String(s.timeFraction));
    }

    const eventPill = el(root, '[data-h="event-pill"]');
    const hasEvent = Boolean(s.eventNameKey);
    const quietFlag = hasEvent ? '0' : '1';
    if (this.cache.get('event-quiet') !== quietFlag) {
      this.cache.set('event-quiet', quietFlag);
      eventPill.classList.toggle('quiet', !hasEvent);
    }
    const evColor = s.eventColor ?? '#ffd166';
    if (this.cache.get('event-color') !== evColor) {
      this.cache.set('event-color', evColor);
      eventPill.style.setProperty('--ev-color', evColor);
    }
    if (hasEvent && s.eventNameKey) {
      const icon = eventIconForNameKey(s.eventNameKey);
      this.setText('event-icon', el(root, '[data-h="event-icon"]'), icon);
      this.setText('event-name', el(root, '[data-h="event-name"]'), t(s.eventNameKey));
      this.setText('event-desc', el(root, '[data-h="event-desc"]'), s.eventDescKey ? t(s.eventDescKey) : '');
      this.setText(
        'event-left',
        el(root, '[data-h="event-left"]'),
        t('hud.eventLeft', { seconds: Math.max(1, Math.ceil(s.eventRemainingMs / 1000)) }),
      );
    } else {
      this.setText('event-icon', el(root, '[data-h="event-icon"]'), '🪶');
      this.setText('event-name', el(root, '[data-h="event-name"]'), t('hud.noEvent'));
      this.setText('event-desc', el(root, '[data-h="event-desc"]'), '');
      this.setText('event-left', el(root, '[data-h="event-left"]'), '');
    }

    const bossEl = el(root, '[data-h="boss"]');
    const boss = s.boss;
    const bossVisible = Boolean(boss && boss.active);
    this.toggle('boss-hidden', bossEl, !bossVisible);
    if (boss && boss.active) {
      this.setText('boss-name', el(root, '[data-h="boss-name"]'), t(boss.nameKey));
      this.setText(
        'boss-phase',
        el(root, '[data-h="boss-phase"]'),
        `${t('hud.boss')} · ${t('popup.bossPhase', { phase: boss.phase })}`,
      );
      const bossFill = bossEl.querySelector<HTMLElement>('[data-h="boss-fill"]');
      this.setWidth('boss-fill', bossFill, Math.max(0, Math.min(1, boss.hp / Math.max(1, boss.maxHp))));
    }

    this.setText('ammo-label', el(root, '[data-h="ammo-label"]'), t('hud.ammo'));
    const pipKey = `${this.language}|${s.magazine}|${s.magazineSize}|${s.reloading ? Math.floor(s.reloadFraction * 100) : 'r'}`;
    const pipsEl = el(root, '[data-h="pips"]');
    if (this.cache.get('pips') !== pipKey) {
      this.cache.set('pips', pipKey);
      const loading = s.reloading ? Math.ceil(s.reloadFraction * Math.max(0, s.magazineSize - s.magazine)) : 0;
      let html = '';
      for (let i = 0; i < s.magazineSize; i++) {
        let cls = 'hud-pip';
        if (i < s.magazine) cls += ' loaded';
        else if (s.reloading && i < s.magazine + loading) cls += ' reloading';
        else cls += ' spent';
        html += `<span class="${cls}"></span>`;
      }
      pipsEl.innerHTML = html;
    }
    const emptyEl = el(root, '[data-h="empty"]');
    this.toggle('empty-hidden', emptyEl, !s.empty);
    if (s.empty) this.setText('empty-text', emptyEl, t('hud.empty'));
    this.setText(
      'ammo-state',
      el(root, '[data-h="ammo-state"]'),
      s.reloading ? t('hud.reloading') : s.empty ? t('hud.reloadHint') : '',
    );
    const reserveText = s.reserve === null ? '∞' : fmtInt(s.reserve, this.language);
    this.setText('reserve', el(root, '[data-h="reserve"]'), `${t('hud.reserve')} ${reserveText}`);
    const reloadBar = el(root, '[data-h="reload-bar"]');
    this.toggle('reload-bar-hidden', reloadBar, !s.reloading);
    if (s.reloading) {
      this.setWidth('reload-fill', reloadBar.querySelector<HTMLElement>('.fill'), s.reloadFraction);
    }

    const boostEl = el(root, '[data-h="boost"]');
    const boostVisible = !this.tutorialMode && s.multiplierBoostMs > 0;
    this.toggle('boost-hidden', boostEl, !boostVisible);
    if (boostVisible) {
      this.setText(
        'boost-text',
        boostEl,
        `${t('hud.multiplier')} +${Math.ceil(s.multiplierBoostMs / 1000)}s`,
      );
    }

    const tutEl = el(root, '[data-h="tutorial"]');
    this.toggle('tut-hidden', tutEl, !this.tutorialMode);
    if (this.tutorialMode) {
      const step = Math.max(0, Math.min(3, s.tutorialStep));
      this.setText('tut-title', el(root, '[data-h="tut-title"]'), t('hud.tutorial', { step: Math.min(3, step + 1) }));
      let progress = '';
      if (step === 0) progress = t('hud.tutorial.hits', { hits: Math.min(3, s.tutorialHits) });
      else if (step === 1) progress = t('hud.tutorial.reload', { reloads: 0 });
      else if (step === 2) progress = t('hud.tutorial.combo', { hits: Math.min(6, s.tutorialHits) });
      else progress = t('hud.tutorial.combo', { hits: 6 });
      this.setText('tut-progress', el(root, '[data-h="tut-progress"]'), progress);
      const stepKey = step === 0 ? 'tutorial.step.aim' : step === 1 ? 'tutorial.step.reload' : step === 2 ? 'tutorial.step.combo' : 'tutorial.step.done';
      this.setText('tut-step', el(root, '[data-h="tut-step"]'), t(stepKey));
      this.setText('tut-hint', el(root, '[data-h="tut-hint"]'), t('tutorial.hint'));
    }

  }
}
