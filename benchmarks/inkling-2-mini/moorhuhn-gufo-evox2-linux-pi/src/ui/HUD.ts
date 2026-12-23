/**
 * DOM HUD: score/timer/combo/ammo/boss/event/challenge bar.
 * Talks to the GameScene via HudApi — scenes emit keys, HUD translates.
 */
import type { HudApi } from '../game/GameScene';

export class HUD implements HudApi {
  private root: HTMLElement;
  private scoreEl: HTMLElement;
  private bestEl: HTMLElement;
  private timerEl: HTMLElement;
  private comboEl: HTMLElement;
  private comboMultEl: HTMLElement;
  private comboBar: HTMLElement;
  private ammoEl: HTMLElement;
  private ammoLeftEl: HTMLElement;
  private ammoWrap: HTMLElement;
  private bossWrap: HTMLElement;
  private bossNameEl: HTMLElement;
  private bossBar: HTMLElement;
  private bossPhaseEl: HTMLElement;
  private eventWrap: HTMLElement;
  private eventNameEl: HTMLElement;
  private eventBar: HTMLElement;
  private challengeWrap: HTMLElement;
  private challengeNameEl: HTMLElement;
  private challengeValueEl: HTMLElement;
  private dailyChip: HTMLElement;
  private bannerEl: HTMLElement;
  private bannerTitle: HTMLElement;
  private bannerSub: HTMLElement;
  private hintEl: HTMLElement;
  private endRoundBtn: HTMLButtonElement;
  private pauseBtn: HTMLButtonElement;
  private crosshair: HTMLElement;
  private translate: (key: string) => string;
  private lang: 'de' | 'en' = 'de';
  private lastValues: Record<string, string> = {};
  private bannerTimer: number | null = null;
  private crosshairVisible = false;

  constructor(root: HTMLElement, translate: (key: string) => string, lang: 'de' | 'en') {
    this.root = root;
    this.translate = translate;
    this.lang = lang;
    root.innerHTML = `
      <div class="hud-top">
        <div class="hud-left">
          <div class="hud-pill hud-score"><span class="hud-label" data-t="hud.score">Punkte</span><span id="hud-score" class="hud-score-val">0</span></div>
          <div class="hud-pill hud-best" id="hud-best"></div>
          <div class="hud-pill hud-daily" id="hud-daily"></div>
        </div>
        <div class="hud-center">
          <div class="hud-pill hud-timer" id="hud-timer">120</div>
          <div class="hud-boss" id="hud-boss" hidden>
            <div class="hud-boss-name"><span id="hud-boss-name">BOSS</span><span id="hud-boss-phase" class="hud-boss-phase"></span></div>
            <div class="hud-boss-bar"><div class="hud-boss-fill" id="hud-boss-fill"></div></div>
          </div>
        </div>
        <div class="hud-right">
          <button class="hud-pause" id="hud-pause-btn" title="Pause" data-t="hud.pause">II</button>
          <div class="hud-pill hud-combo" id="hud-combo" hidden>
            <span class="hud-combo-label" data-t="hud.combo">KOMBO</span>
            <span class="hud-combo-count" id="hud-combo-count">×1.0</span>
            <div class="hud-combo-bar"><div class="hud-combo-fill" id="hud-combo-fill"></div></div>
          </div>
        </div>
      </div>
      <div class="hud-banner" id="hud-banner" hidden>
        <div class="hud-banner-title" id="hud-banner-title"></div>
        <div class="hud-banner-sub" id="hud-banner-sub"></div>
      </div>
      <div class="hud-hint" id="hud-hint" hidden></div>
      <div class="hud-event" id="hud-event" hidden>
        <span class="hud-event-label" data-t="hud.event">Ereignis</span>
        <span class="hud-event-name" id="hud-event-name"></span>
        <div class="hud-event-bar"><div class="hud-event-fill" id="hud-event-fill"></div></div>
      </div>
      <div class="hud-bottom">
        <div class="hud-ammo-wrap" id="hud-ammo-wrap">
          <div class="hud-ammo" id="hud-ammo"></div>
          <div class="hud-ammo-sub" id="hud-ammo-sub"></div>
        </div>
        <div class="hud-challenge" id="hud-challenge" hidden>
          <span class="hud-challenge-label" data-t="hud.challenge">Herausforderung</span>
          <span class="hud-challenge-name" id="hud-challenge-name"></span>
          <span class="hud-challenge-val" id="hud-challenge-val"></span>
        </div>
        <button class="hud-endround" id="hud-endround-btn" data-t="hud.endRun">Runde beenden</button>
      </div>
      <div class="hud-crosshair" id="hud-crosshair" hidden></div>
    `;

    const q = <T extends HTMLElement>(id: string): T => {
      const el = root.querySelector<T>(`#${id}`);
      if (!el) throw new Error(`HUD element #${id} missing`);
      return el;
    };

    this.scoreEl = q<HTMLElement>('hud-score');
    this.bestEl = q('hud-best');
    this.dailyChip = q('hud-daily');
    this.timerEl = q('hud-timer');
    this.comboEl = q('hud-combo');
    this.comboMultEl = q('hud-combo-count');
    this.comboBar = q('hud-combo-fill') as HTMLElement;
    this.ammoWrap = q('hud-ammo-wrap');
    this.ammoEl = q('hud-ammo');
    this.ammoLeftEl = q('hud-ammo-sub');
    this.bossWrap = q('hud-boss');
    this.bossNameEl = q('hud-boss-name');
    this.bossPhaseEl = q('hud-boss-phase');
    this.bossBar = q('hud-boss-fill') as HTMLElement;
    this.eventWrap = q('hud-event');
    this.eventNameEl = q('hud-event-name');
    this.eventBar = q('hud-event-fill') as HTMLElement;
    this.challengeWrap = q('hud-challenge');
    this.challengeNameEl = q('hud-challenge-name');
    this.challengeValueEl = q('hud-challenge-val');
    this.bannerEl = q('hud-banner');
    this.bannerTitle = q('hud-banner-title');
    this.bannerSub = q('hud-banner-sub');
    this.hintEl = q('hud-hint');
    this.endRoundBtn = q<HTMLButtonElement>('hud-endround-btn');
    this.pauseBtn = q<HTMLButtonElement>('hud-pause-btn');
    this.crosshair = q('hud-crosshair');

    this.ammoEl.innerHTML = '';

    // apply labels via translate
    root.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
      const key = el.getAttribute('data-t');
      if (key) el.textContent = this.translateRef(key);
    });
  }

  private translateRef(key: string): string {
    try {
      return this.translate(key);
    } catch {
      return key;
    }
  }

  setLanguage(lang: 'de' | 'en'): void {
    this.lang = lang;
    this.root.querySelectorAll<HTMLElement>('[data-t]').forEach((el) => {
      const key = el.getAttribute('data-t');
      if (key) el.textContent = this.translateRef(key);
    });
  }

  setScore(n: number): void {
    if (this.lastValues['score'] !== String(n)) {
      this.lastValues['score'] = String(n);
      this.scoreEl.textContent = n.toLocaleString();
    }
  }

  setBest(n: number | null): void {
    const txt = n !== null && n > 0 ? `${this.translateRef('common.best')}: ${n.toLocaleString()}` : '';
    if (this.lastValues['best'] !== txt) { this.lastValues['best'] = txt; this.bestEl.textContent = txt; this.bestEl.style.visibility = txt ? 'visible' : 'hidden'; }
  }

  setDailyChip(text: string | null): void {
    const t = text ?? '';
    if (this.lastValues['daily'] !== t) { this.lastValues['daily'] = t; this.dailyChip.textContent = t; this.dailyChip.style.visibility = t ? 'visible' : 'hidden'; }
  }

  setCombo(combo: number, mult: number, frac: number): void {
    if (combo <= 0) { this.comboEl.hidden = true; return; }
    this.comboEl.hidden = false;
    const mTxt = `×${mult.toFixed(1)} · ${combo}`;
    if (this.lastValues['combo'] !== mTxt) { this.lastValues['combo'] = mTxt; this.comboMultEl.textContent = mTxt; }
    this.comboBar.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  }

  setTimer(msLeft: number | null, totalMs: number | null): void {
    if (msLeft === null) { this.timerEl.textContent = '∞'; this.timerEl.classList.remove('urgent'); return; }
    const s = Math.ceil(msLeft / 1000);
    const txt = `${s}`;
    if (this.lastValues['timer'] !== txt) { this.lastValues['timer'] = txt; this.timerEl.textContent = txt; }
    const urgent = s <= 15;
    this.timerEl.classList.toggle('urgent', urgent);
    // ring shows progress
    if (totalMs && totalMs > 0) {
      const frac = Math.max(0, msLeft / totalMs);
      this.timerEl.style.setProperty('--timer-frac', String(frac));
    }
  }

  setAmmo(mag: number, size: number, left: number | null, reloading: boolean, frac: number, empty: boolean): void {
    const txt = `${mag}/${size}`;
    if (this.lastValues['ammo'] !== txt) {
      this.lastValues['ammo'] = txt;
      this.ammoEl.innerHTML = '';
      for (let i = 0; i < size; i++) {
        const pip = document.createElement('span');
        pip.className = `hud-pip${i < mag ? '' : ' pip-empty'}${reloading ? ' pip-reloading' : ''}`;
        this.ammoEl.appendChild(pip);
      }
    }
    this.ammoWrap.classList.toggle('reloading', reloading);
    this.ammoWrap.classList.toggle('empty', empty && !reloading);
    if (reloading) {
      this.ammoEl.classList.add('pip-anim');
      this.ammoLeftEl.textContent = `${this.translateRef('hud.reload')} ${Math.round(frac * 100)}%`;
    } else if (left !== null) {
      this.ammoEl.classList.remove('pip-anim');
      this.ammoLeftEl.textContent = `${this.translateRef('hud.ammo')}: ${left}`;
    } else {
      this.ammoEl.classList.remove('pip-anim');
      this.ammoLeftEl.textContent = '';
    }
  }

  setBoss(nameKey: string | null, frac: number, phase: number): void {
    const visible = nameKey !== null && frac > 0;
    this.bossWrap.hidden = !visible;
    if (!visible) return;
    const name = this.translateRef(nameKey!);
    if (this.lastValues['boss'] !== name) { this.lastValues['boss'] = name; this.bossNameEl.textContent = name; }
    this.bossPhaseEl.textContent = phase > 0 ? `· ${'III'.slice(0, phase)}` : '';
    this.bossBar.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  }

  setEvent(nameKey: string | null, frac: number): void {
    this.eventWrap.hidden = nameKey === null;
    if (nameKey === null) return;
    const name = this.translateRef(nameKey);
    if (this.lastValues['event'] !== name) { this.lastValues['event'] = name; this.eventNameEl.textContent = name; }
    this.eventBar.style.width = `${Math.max(0, Math.min(1, frac)) * 100}%`;
  }

  setChallenge(nameKey: string | null, text: string): void {
    this.challengeWrap.hidden = nameKey === null;
    if (!nameKey) return;
    const name = this.translateRef(nameKey);
    if (this.lastValues['challenge'] !== name) { this.lastValues['challenge'] = name; this.challengeNameEl.textContent = name; }
    this.challengeValueEl.textContent = text;
  }

  setHint(text: string | null): void {
    const t = text ?? '';
    if (this.lastValues['hint'] === t) return;
    this.lastValues['hint'] = t;
    this.hintEl.textContent = t;
    this.hintEl.hidden = !t;
  }

  setEndRoundVisible(b: boolean): void {
    this.endRoundBtn.hidden = !b;
  }

  showBanner(title: string, category?: string): void {
    if (this.bannerTimer !== null) { window.clearTimeout(this.bannerTimer); this.bannerTimer = null; }
    const isCategory = title.startsWith('chain.') || title.startsWith('event.') || title.startsWith('target.') || title === 'SWARM BONUS';
    const txt = isCategory ? this.translateRef(title) : title;
    this.bannerTitle.textContent = txt;
    this.bannerSub.textContent = category ? this.translateRef(`banner.${category}`) : '';
    this.bannerEl.dataset.cat = category ?? 'default';
    this.bannerEl.hidden = false;
    this.bannerEl.classList.remove('show');
    // force reflow for animation restart
    void this.bannerEl.offsetWidth;
    this.bannerEl.classList.add('show');
    this.bannerTimer = window.setTimeout(() => {
      this.bannerEl.classList.remove('show');
      this.bannerTimer = window.setTimeout(() => { this.bannerEl.hidden = true; }, 400);
    }, 2200);
  }

  showCrosshair(x: number, y: number, visible: boolean): void {
    if (!visible) {
      if (this.crosshairVisible) { this.crosshairVisible = false; this.crosshair.hidden = true; }
      return;
    }
    this.crosshairVisible = true;
    this.crosshair.hidden = false;
    this.crosshair.style.transform = `translate(${x}px, ${y}px)`;
    this.crosshair.style.left = '0px';
    this.crosshair.style.top = '0px';
  }

  updateDebug(_text: string): void { /* debug HUD handled by dev tool overlay */ }

  pauseButton(): HTMLButtonElement { return this.pauseBtn; }
  endRoundButton(): HTMLButtonElement { return this.endRoundBtn; }

  destroy(): void {
    this.root.innerHTML = '';
  }
}
