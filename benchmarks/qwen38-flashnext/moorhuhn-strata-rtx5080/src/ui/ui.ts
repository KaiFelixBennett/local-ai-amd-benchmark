import { MAP_DEFS } from '../config/maps';
import { MODE_DEFS } from '../config/modes';
import { TARGET_DEFS } from '../config/targetTypes';
import { ACHIEVEMENT_DEFS, CHALLENGE_DEFS } from '../core/achievements';
import type { AudioManager } from '../core/audio';
import { dailyKey, dailySeed } from '../core/dailySeed';
import type { EventBus } from '../core/eventBus';
import type { GameEvents, RoundFinished } from '../core/gameEvents';
import { t as translate } from '../core/i18n';
import type { SaveManager, SaveData } from '../core/save';
import { xpForLevel } from '../core/save';
import { defaultSettings } from '../core/settings';
import { COSMETICS, cosmeticsForSlot, isCosmeticUnlocked, type CosmeticDef } from '../config/unlocks';
import { STRINGS } from './strings';
import type { HudHandle } from './hud';
import { drawBird } from '../art/birds';
import { drawCrosshair } from '../art/crosshair';
import { drawGun } from '../art/props';
import {
  WORLD_W,
  WORLD_H,
  drawSky,
  drawFarLayer,
  drawNearLayer,
  drawGround,
  drawForeground,
} from '../art/backgrounds';
import type { Lang, MapId, ModeId } from '../types';

export type ScreenId =
  | 'start'
  | 'modes'
  | 'maps'
  | 'howto'
  | 'settings'
  | 'stats'
  | 'highscores'
  | 'progress'
  | 'achievements'
  | 'credits'
  | 'results'
  | 'pause';

type E = EventBus<GameEvents>;

export class UiManager implements HudHandle {
  private screenEl: HTMLElement;
  private overlayEl: HTMLElement;
  private toastsEl: HTMLElement;
  private hudEl: HTMLElement;
  private scoreEl: HTMLElement;
  private timeEl: HTMLElement;
  private phaseEl: HTMLElement;
  private comboWrap: HTMLElement;
  private comboXEl: HTMLElement;
  private comboNEl: HTMLElement;
  private comboBar: HTMLElement;
  private ammoPipsEl: HTMLElement;
  private ammoStateEl: HTMLElement;
  private missEl: HTMLElement;
  private challengeEl: HTMLElement;
  private bannerEl: HTMLElement;
  private coachEl: HTMLElement;
  private countdownEl: HTMLElement;
  private debugEl: HTMLElement;
  private bannerTimer = 0;
  private coachVisible = false;
  private pendingMode: ModeId | null = null;
  lastRound: { modeId: ModeId; mapId: MapId } = { modeId: 'classic', mapId: 'moor' };
  private mapThumbs: Partial<Record<MapId, string>> = {};
  private currentScreen: ScreenId = 'start';
  private roundLive = false;

  constructor(
    private save: SaveManager,
    private audio: AudioManager,
    private bus: E,
  ) {
    this.screenEl = document.getElementById('screen') as HTMLElement;
    this.overlayEl = document.getElementById('overlay') as HTMLElement;
    this.toastsEl = document.getElementById('toasts') as HTMLElement;
    this.hudEl = document.getElementById('hud') as HTMLElement;
    this.scoreEl = document.getElementById('hud-score') as HTMLElement;
    this.timeEl = document.getElementById('hud-time') as HTMLElement;
    this.phaseEl = document.getElementById('hud-phase') as HTMLElement;
    this.comboWrap = document.getElementById('hud-combo') as HTMLElement;
    this.comboXEl = document.getElementById('hud-combo-x') as HTMLElement;
    this.comboNEl = document.getElementById('hud-combo-n') as HTMLElement;
    this.comboBar = document.getElementById('hud-combo-bar') as HTMLElement;
    this.ammoPipsEl = document.getElementById('hud-ammo-pips') as HTMLElement;
    this.ammoStateEl = document.getElementById('hud-ammo-state') as HTMLElement;
    this.missEl = document.getElementById('hud-miss') as HTMLElement;
    this.challengeEl = document.getElementById('hud-challenge') as HTMLElement;
    this.bannerEl = document.getElementById('hud-banner') as HTMLElement;
    this.coachEl = document.getElementById('hud-coach') as HTMLElement;
    this.countdownEl = document.getElementById('hud-countdown') as HTMLElement;
    this.debugEl = document.getElementById('debug-panel') as HTMLElement;
  }

  // ------------------------------------------------------------------ i18n

  get lang(): Lang {
    return this.save.data_.settings.lang;
  }

  t(key: string, params?: Record<string, string | number>): string {
    return translate(STRINGS, this.lang, key, params);
  }

  // ------------------------------------------------------------------ Mount

  mount(): void {
    this.applyBodyClasses();
    this.buildMenuBg();
    this.overlayEl.addEventListener('click', (ev) => {
      const btn = (ev.target as HTMLElement).closest('[data-act]') as HTMLElement | null;
      if (!btn) return;
      const act = btn.dataset['act'] ?? '';
      this.audio.ensureContext();
      this.audio.playSfx('uiClick');
      this.handleAction(act, btn);
    });
    this.bus.on('toast', (p) =>
      this.toast(p.icon, this.t(p.titleKey, { n: p.n ?? 0 }), p.bodyKey ? this.t(p.bodyKey, { n: p.n ?? 0 }) : undefined, p.kind),
    );
    this.bus.on('achievement:unlocked', (id) => {
      const def = ACHIEVEMENT_DEFS.find((a) => a.id === id);
      this.toast(def?.icon ?? '🏆', this.t(`ach.${id}.name`), this.t(`ach.${id}.desc`), 'good');
      this.audio.playSfx('achievement');
    });
    this.show('start');
  }

  refreshLang(): void {
    this.show(this.currentScreen);
  }

  private applyBodyClasses(): void {
    const s = this.save.data_.settings;
    document.documentElement.lang = s.lang;
    document.body.dataset['hud'] = this.save.data_.profile.activeHud.replace('hud_', '');
    document.body.classList.toggle('reduce-motion', s.reducedMotion);
    document.body.classList.toggle('reduce-flashes', s.reducedFlashes);
  }

  private buildMenuBg(): void {
    const el = document.getElementById('menu-bg') as HTMLElement;
    el.style.backgroundImage = `url(${this.mapThumb('moor')})`;
  }

  mapThumb(mapId: MapId): string {
    const cached = this.mapThumbs[mapId];
    if (cached) return cached;
    const map = MAP_DEFS[mapId];
    const c = document.createElement('canvas');
    c.width = 640;
    c.height = 360;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.scale(640 / WORLD_W, 360 / WORLD_H);
      drawSky(ctx, map);
      drawFarLayer(ctx, map);
      drawNearLayer(ctx, map);
      drawGround(ctx, map);
      drawForeground(ctx, map);
    }
    const url = c.toDataURL('image/png');
    this.mapThumbs[mapId] = url;
    return url;
  }

  // ------------------------------------------------------------------ Screens

  show(screen: ScreenId): void {
    this.currentScreen = screen;
    // Pause/Einstellungen-bei-laufender-Runde behalten den In-Game-Zustand (Szene läuft eingefroren weiter).
    if (screen !== 'pause' && !this.roundLive) document.body.classList.remove('in-game');
    const fn: Record<ScreenId, () => string> = {
      start: this.viewStart,
      modes: this.viewModes,
      maps: this.viewMaps,
      howto: this.viewHowto,
      settings: this.viewSettings,
      stats: this.viewStats,
      highscores: this.viewHighscores,
      progress: this.viewProgress,
      achievements: this.viewAchievements,
      credits: this.viewCredits,
      results: () => this.viewResults,
      pause: this.viewPause,
    };
    this.screenEl.innerHTML = fn[screen]();
    if (screen === 'results' && this.resultsPayload) this.animateResults();
    this.screenEl.scrollIntoView({ block: 'start' });
  }

  private navBtn(act: string, key: string, cls = 'ghost'): string {
    return `<button class="btn ${cls}" data-act="${act}">${this.t(key)}</button>`;
  }

  private viewStart = (): string => {
    const p = this.save.data_.profile;
    const dk = dailyKey();
    const dailyBest = this.save.data_.daily[dk];
    return `
      <div class="panel">
        <h1 class="title">${this.t('app.title')}<small>${this.t('app.subtitle')}</small></h1>
        <p class="tagline">${this.t('app.tagline')}</p>
        <div class="row-actions">
          <span class="badge gold">${this.t('menu.level', { n: p.level })}</span>
          <span class="badge">${this.t('menu.coins', { n: p.coins })}</span>
          <span class="badge">${this.t('menu.dailyBest', { n: dailyBest ?? '—' })}</span>
        </div>
        <div class="menu-btns">
          ${this.navBtn('modes', p.tutorialDone ? 'menu.start' : 'mode.tutorial.title', 'big')}
          ${this.navBtn('daily', 'menu.daily', 'secondary')}
          <div class="menu-btns cols-3">
            ${this.navBtn('howto', 'menu.howto')}
            ${this.navBtn('settings', 'menu.settings')}
            ${this.navBtn('progress', 'menu.progress')}
            ${this.navBtn('achievements', 'menu.achievements')}
            ${this.navBtn('stats', 'menu.stats')}
            ${this.navBtn('highscores', 'menu.highscores')}
          </div>
          ${this.navBtn('credits', 'menu.credits')}
        </div>
      </div>`;
  };

  private viewModes = (): string => {
    const lvl = this.save.data_.profile.level;
    const cards = (Object.values(MODE_DEFS) as (typeof MODE_DEFS)[ModeId][])
      .filter((m) => m.id !== 'tutorial' || !this.save.data_.profile.tutorialDone)
      .map((m) => {
        const locked = lvl < m.unlockLevel;
        return `<button class="card ${locked ? 'locked' : ''}" data-act="pickmode" data-id="${m.id}" ${locked ? 'disabled' : ''}>
          <h3>${this.t(`mode.${m.id}.title`)}</h3>
          <p>${this.t(`mode.${m.id}.desc`)}</p>
          ${locked ? `<span class="lock">${this.t('common.levelRequired', { n: m.unlockLevel })}</span>` : ''}
        </button>`;
      })
      .join('');
    return `<div class="panel">
      <h2>${this.t('modeSelect.title')}</h2>
      <div class="cards">${cards}</div>
      <div class="row-actions" style="margin-top:16px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewMaps = (): string => {
    const lvl = this.save.data_.profile.level;
    const cards = Object.values(MAP_DEFS)
      .map((m) => {
        const locked = lvl < m.unlockLevel;
        return `<button class="card ${locked ? 'locked' : ''}" data-act="pickmap" data-id="${m.id}" ${locked ? 'disabled' : ''}>
          <div class="thumb" style="background-image:url(${this.mapThumb(m.id)})"></div>
          <h3>${this.t(`map.${m.id}.title`)}</h3>
          <p>${this.t(`map.${m.id}.desc`)}</p>
          ${locked ? `<span class="lock">${this.t('common.levelRequired', { n: m.unlockLevel })}</span>` : ''}
        </button>`;
      })
      .join('');
    return `<div class="panel">
      <h2>${this.t('mapSelect.title')}</h2>
      <div class="cards">${cards}</div>
      <div class="row-actions" style="margin-top:16px">${this.navBtn('modes', 'menu.back')}</div>
    </div>`;
  };

  private birdLegend(typeId: keyof typeof TARGET_DEFS): string {
    const def = TARGET_DEFS[typeId];
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 50;
    const ctx = c.getContext('2d');
    if (ctx) {
      ctx.scale(64 / (def.hitRadius * 2.8), 50 / (def.hitRadius * 2.2));
      ctx.translate(def.hitRadius * 1.4, def.hitRadius * 1.1);
      drawBird(ctx, def.id, def.hitRadius * 2.8, def.hitRadius * 2.2, 1, 3);
    }
    return `<div class="li" data-canvas="${typeId}"><b>${this.t(`target.${typeId}.name`)}</b><small>${this.t(`target.${typeId}.desc`)}</small></div>`;
  }

  private viewHowto = (): string => {
    const legend = (Object.keys(TARGET_DEFS) as (keyof typeof TARGET_DEFS)[]).map((id) => this.birdLegend(id)).join('');
    return `<div class="panel">
      <h2>${this.t('howto.title')}</h2>
      <p>${this.t('howto.basics')}</p>
      <p>${this.t('howto.combo')}</p>
      <p>${this.t('howto.env')}</p>
      <p style="color:#ffd36b">${this.t('howto.decoyWarn')}</p>
      <p class="footer-note">${this.t('howto.keys')}</p>
      <h3 style="color:var(--accent2);margin-top:18px">${this.t('howto.targets')}</h3>
      <div class="legend" id="howto-legend">${legend}</div>
      <div class="row-actions" style="margin-top:16px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewSettings = (): string => {
    const s = this.save.data_.settings;
    const row = (label: string, inner: string): string => `<div class="set-row"><label>${label}</label>${inner}</div>`;
    const range = (id: string, v: number): string =>
      `<input type="range" id="${id}" min="0" max="100" value="${Math.round(v * 100)}" /><span class="val" id="${id}-val">${Math.round(v * 100)}%</span>`;
    const quality = ['low', 'medium', 'high']
      .map((q) => `<button data-act="quality" data-id="${q}" class="${s.quality === q ? 'on' : ''}">${this.t(`set.quality.${q}`)}</button>`)
      .join('');
    const lang = ['de', 'en']
      .map((l) => `<button data-act="lang" data-id="${l}" class="${s.lang === l ? 'on' : ''}">${l.toUpperCase()}</button>`)
      .join('');
    const sw = (id: string, v: boolean): string =>
      `<label class="switch"><input type="checkbox" id="${id}" ${v ? 'checked' : ''} /><i></i></label>`;
    return `<div class="panel">
      <h2>${this.t('settings.title')}</h2>
      <div class="set-group"><h3>${this.t('set.audio')}</h3>
        ${row(this.t('set.master'), range('set-master', s.master))}
        ${row(this.t('set.music'), range('set-music', s.music))}
        ${row(this.t('set.sfx'), range('set-sfx', s.sfx))}
        ${row(this.t('set.ambient'), range('set-ambient', s.ambient))}
      </div>
      <div class="set-group"><h3>${this.t('set.video')}</h3>
        ${row(this.t('set.quality'), `<div class="seg">${quality}</div>`)}
        ${row(this.t('set.shake'), range('set-shake', s.shake))}
        ${row(this.t('set.particles'), range('set-particles', s.particles))}
      </div>
      <div class="set-group"><h3>${this.t('set.crosshair')}</h3>
        ${row(this.t('set.crossSize'), range('set-crosssize', (s.crosshairSize - 0.7) / 0.9))}
        ${row(this.t('set.crossColor'), `<input type="color" id="set-crosscolor" value="${s.crosshairColor}" />`)}
      </div>
      <div class="set-group"><h3>${this.t('set.a11y')}</h3>
        ${row(this.t('set.colorblind'), sw('set-colorblind', s.colorblind))}
        ${row(this.t('set.highContrast'), sw('set-contrast', s.highContrastHit))}
        ${row(this.t('set.reducedMotion'), sw('set-reducedmotion', s.reducedMotion))}
        ${row(this.t('set.reducedFlashes'), sw('set-reducedflashes', s.reducedFlashes))}
      </div>
      <div class="set-group"><h3>${this.t('set.general')}</h3>
        ${row(this.t('set.lang'), `<div class="seg">${lang}</div>`)}
        ${row(this.t('set.fullscreen'), this.navBtn('fullscreen', this.t('set.fullscreen')))}
        <p class="footer-note">${this.t('set.keys')}</p>
      </div>
      <div class="row-actions">
        ${this.navBtn('resetsettings', 'set.reset', 'danger')}
        ${this.navBtn(this.settingsFrom === 'pause' ? 'pauseback' : 'start', 'menu.back')}
      </div>
    </div>`;
  };

  private settingsFrom: 'menu' | 'pause' = 'menu';

  private wireSettings(): void {
    const s = () => this.save.data_.settings;
    const bindRange = (id: string, apply: (v: number) => void): void => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      const val = document.getElementById(`${id}-val`);
      if (!el) return;
      el.addEventListener('input', () => {
        const v = Number(el.value) / 100;
        if (val) val.textContent = `${el.value}%`;
        apply(v);
      });
    };
    bindRange('set-master', (v) => this.updateSettings((d) => (d.settings.master = v)));
    bindRange('set-music', (v) => this.updateSettings((d) => (d.settings.music = v)));
    bindRange('set-sfx', (v) => this.updateSettings((d) => (d.settings.sfx = v)));
    bindRange('set-ambient', (v) => this.updateSettings((d) => (d.settings.ambient = v)));
    bindRange('set-shake', (v) => this.updateSettings((d) => (d.settings.shake = v)));
    bindRange('set-particles', (v) => this.updateSettings((d) => (d.settings.particles = v)));
    const crossSizeEl = document.getElementById('set-crosssize') as HTMLInputElement | null;
    if (crossSizeEl) {
      const v = (s().crosshairSize - 0.7) / 0.9;
      crossSizeEl.value = String(Math.round(v * 100));
      crossSizeEl.addEventListener('input', () =>
        this.updateSettings((d) => (d.settings.crosshairSize = 0.7 + (Number(crossSizeEl.value) / 100) * 0.9)),
      );
    }
    const colorEl = document.getElementById('set-crosscolor') as HTMLInputElement | null;
    colorEl?.addEventListener('input', () => this.updateSettings((d) => (d.settings.crosshairColor = colorEl.value)));
    const bindSwitch = (id: string, apply: (v: boolean) => void): void => {
      const el = document.getElementById(id) as HTMLInputElement | null;
      el?.addEventListener('change', () => apply(el.checked));
    };
    bindSwitch('set-colorblind', (v) => this.updateSettings((d) => (d.settings.colorblind = v)));
    bindSwitch('set-contrast', (v) => this.updateSettings((d) => (d.settings.highContrastHit = v)));
    bindSwitch('set-reducedmotion', (v) => this.updateSettings((d) => (d.settings.reducedMotion = v)));
    bindSwitch('set-reducedflashes', (v) => this.updateSettings((d) => (d.settings.reducedFlashes = v)));
  }

  private updateSettings(mut: (d: SaveData) => void): void {
    this.save.mutate(mut);
    this.audio.setSettings({ ...this.save.data_.settings, maxConcurrentSfx: 12 });
    this.applyBodyClasses();
    this.bus.emit('settings:applied', this.save.data_.settings);
  }

  private viewStats = (): string => {
    const l = this.save.data_.lifetime;
    const acc = l.shots > 0 ? Math.round((l.hits / l.shots) * 100) : 0;
    const playMin = Math.floor(l.playtimeMs / 60000);
    const perMode = Object.entries(l.roundsPerMode ?? {})
      .map(([m, n]) => `<tr><td>${this.t(`mode.${m}.title`)}</td><td>${n}</td></tr>`)
      .join('');
    const byType = Object.entries(l.hitsPerType ?? {})
      .sort((a, b) => (b[1] as number) - (a[1] as number))
      .map(([tpe, n]) => `<tr><td>${this.t(`target.${tpe}.name`)}</td><td>${n}</td></tr>`)
      .join('');
    const hidden = Object.values(l.hiddenFound ?? {}).reduce((s: number, ids) => s + (ids?.length ?? 0), 0);
    const row = (k: string, v: string | number): string => `<tr><td>${this.t(k)}</td><td>${v}</td></tr>`;
    return `<div class="panel">
      <h2>${this.t('stats.title')}</h2>
      <table class="stats">
        ${row('stats.rounds', l.rounds)}
        ${row('stats.playtime', `${playMin} min`)}
        ${row('stats.shots', l.shots)}
        ${row('stats.hits', l.hits)}
        ${row('stats.misses', l.misses)}
        ${row('stats.accuracy', `${acc}%`)}
        ${row('stats.perfect', l.perfectHits)}
        ${row('stats.bosses', l.bossesDefeated)}
        ${row('stats.chains', l.chainsCompleted)}
        ${row('stats.longshots', l.longshots)}
        ${row('stats.trickshots', l.trickshots)}
        ${row('stats.hiddenFound', hidden)}
      </table>
      ${perMode ? `<h3 style="color:var(--accent2)">${this.t('stats.perMode')}</h3><table class="stats">${perMode}</table>` : ''}
      ${byType ? `<h3 style="color:var(--accent2)">${this.t('stats.byType')}</h3><table class="stats">${byType}</table>` : ''}
      <div class="row-actions" style="margin-top:16px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewHighscores = (): string => {
    const hs = this.save.data_.highscores.slice(0, 15);
    const body = hs.length
      ? hs
          .map(
            (h, i) =>
              `<tr><td>${i + 1}. <span class="badge">${this.t(`mode.${h.modeId}.title`)}</span> ${this.t(`map.${h.mapId}.title`)}${h.dailyKey ? ' 📅' : ''}</td><td>${h.score.toLocaleString()} · ${h.rank}</td></tr>`,
          )
          .join('')
      : `<tr><td>${this.t('hs.empty')}</td><td></td></tr>`;
    return `<div class="panel">
      <h2>${this.t('hs.title')}</h2>
      <table class="stats">${body}</table>
      <div class="row-actions" style="margin-top:16px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewProgress = (): string => {
    const p = this.save.data_.profile;
    const nextXp = xpForLevel(p.level + 1);
    const slotHtml = (slot: CosmeticDef['slot']): string => {
      const items = cosmeticsForSlot(slot)
        .map((c) => {
          const unlocked = isCosmeticUnlocked(c, p.unlockedCosmetics, p.level);
          const active = p[`active${slot.charAt(0).toUpperCase()}${slot.slice(1)}` as 'activeCrosshair' | 'activeHud' | 'activeWeaponSkin'] === c.id;
          const affordable = p.coins >= c.price;
          const lvlOk = p.level >= c.unlockLevel;
          let action = '';
          if (active) action = `<span class="badge gold">${this.t('progress.equipped')}</span>`;
          else if (!unlocked && !lvlOk) action = `<span class="badge">${this.t('progress.unlockLevel', { n: c.unlockLevel })}</span>`;
          else if (!unlocked)
            action = `<button class="btn secondary" data-act="buy" data-id="${c.id}" ${affordable ? '' : 'disabled'}>${this.t(affordable ? 'progress.buy' : 'progress.buyNeed', { n: c.price })}</button>`;
          else action = `<button class="btn" data-act="equip" data-id="${c.id}">${this.t('progress.equip')}</button>`;
          const preview =
            slot === 'crosshair'
              ? `<canvas data-cos="${c.id}" width="56" height="56"></canvas>`
              : slot === 'gun'
                ? `<canvas data-cos-gun="${c.gunTone ?? 'wood'}" width="120" height="70"></canvas>`
                : `<div style="height:56px;border-radius:8px;background:${c.hudTone === 'neon' ? 'linear-gradient(135deg,#0e2a3a,#123c52);border:2px solid #56e0ff' : c.hudTone === 'parchment' ? 'linear-gradient(135deg,#5a421e,#7a5c30);border:2px solid #caa76a' : 'linear-gradient(135deg,#23301f,#33452c);border:2px solid #58684a'}"></div>`;
          return `<div class="cos ${active ? 'active' : ''}">${preview}<b style="font-size:13px">${c.id}</b><div class="price">${c.price === 0 ? `Lv. ${c.unlockLevel}` : `${c.price} ⊙`}</div>${action}</div>`;
        })
        .join('');
      return `<h3 style="color:var(--accent2)">${this.t(`progress.slot.${slot}`)}</h3><div class="cos-grid">${items}</div>`;
    };
    const modeList = Object.values(MODE_DEFS)
      .map((m) => `<span class="badge ${p.unlockedModes.includes(m.id) ? 'gold' : ''}">${this.t(`mode.${m.id}.title`)}</span>`)
      .join(' ');
    return `<div class="panel">
      <h2>${this.t('progress.title')}</h2>
      <div class="row-actions">
        <span class="badge gold">${this.t('progress.level', { n: p.level })}</span>
        <span class="badge">${this.t('progress.xp', { xp: p.xp, next: nextXp })}</span>
        <span class="badge">${this.t('progress.coins', { n: p.coins })}</span>
      </div>
      ${slotHtml('crosshair')}
      ${slotHtml('hud')}
      ${slotHtml('gun')}
      <h3 style="color:var(--accent2)">${this.t('progress.modes')} & ${this.t('progress.maps')}</h3>
      <div style="display:flex;gap:6px;flex-wrap:wrap">${modeList} ${Object.values(MAP_DEFS).map((m) => `<span class="badge ${p.unlockedMaps.includes(m.id) ? 'gold' : ''}">${this.t(`map.${m.id}.title`)}</span>`).join(' ')}</div>
      <p class="footer-note">${this.t('progress.hint')}</p>
      <div class="row-actions" style="margin-top:10px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewAchievements = (): string => {
    const unlocked = new Set(this.save.data_.achievements);
    const achs = ACHIEVEMENT_DEFS.map((a) => {
      const got = unlocked.has(a.id);
      return `<div class="ach ${got ? 'got' : ''}"><span class="ico">${a.icon}</span><div><b>${this.t(`ach.${a.id}.name`)}</b><small>${this.t(`ach.${a.id}.desc`)}</small></div></div>`;
    }).join('');
    const chs = CHALLENGE_DEFS.map((c) => {
      const st = this.save.data_.challenges[c.id] ?? { progress: 0, done: false };
      return `<div class="ach ${st.done ? 'got' : ''}"><span class="ico">🏅</span><div><b>${this.t(`ch.${c.id}.name`)}</b><small>${this.t(`ch.${c.id}.desc`)}</small></div><span class="prog">${this.t('ach.progress', { a: st.progress, b: c.goal })}</span></div>`;
    }).join('');
    return `<div class="panel">
      <h2>${this.t('ach.title')}</h2>
      <h3 style="color:var(--accent2)">${this.t('ach.achievements')}</h3>
      <div class="ach-grid">${achs}</div>
      <h3 style="color:var(--accent2);margin-top:18px">${this.t('ach.challenges')}</h3>
      <div class="ach-grid">${chs}</div>
      <div class="row-actions" style="margin-top:16px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewCredits = (): string => {
    return `<div class="panel">
      <h2>${this.t('credits.title')}</h2>
      <h1 class="title" style="font-size:30px">${this.t('credits.game')}</h1>
      <table class="stats">
        <tr><td>${this.t('credits.role.design')}</td><td>Copilot 🤖</td></tr>
        <tr><td>${this.t('credits.role.art')}</td><td>Canvas 2D</td></tr>
        <tr><td>${this.t('credits.role.audio')}</td><td>Web Audio API</td></tr>
      </table>
      <p class="footer-note">${this.t('credits.engine')}<br/>${this.t('credits.assets')}<br/>${this.t('credits.note')}</p>
      <p style="text-align:center">${this.t('credits.thanks')}</p>
      <div class="row-actions" style="margin-top:10px">${this.navBtn('start', 'menu.back')}</div>
    </div>`;
  };

  private viewPause = (): string => {
    return `<div class="panel" style="max-width:420px;margin:0 auto">
      <h2 style="text-align:center">${this.t('pause.title')}</h2>
      <div class="menu-btns">
        ${this.navBtn('resume', 'pause.resume', 'big')}
        ${this.navBtn('restart', 'pause.restart', 'secondary')}
        ${this.navBtn('settingsFromPause', 'menu.settings')}
        ${this.navBtn('quit', 'pause.quit', 'danger')}
      </div>
    </div>`;
  };

  // ------------------------------------------------------------------ Results

  private resultsPayload: RoundFinished | null = null;

  showResults(p: RoundFinished): void {
    this.resultsPayload = p;
    this.roundLive = false;
    document.body.classList.remove('in-game', 'paused');
    this.hudEl.classList.add('hidden');
    this.show('results');
  }

  private viewResults = 'results-placeholder';

  private buildResultsHtml(p: RoundFinished): string {
    const s = p.summary;
    const pct = (v: number): string => `${Math.round(v * 100)}%`;
    const types = Object.entries(s.targetsByType)
      .map(([k, n]) => `${this.t(`target.${k}.name`)}: ${n}`)
      .join(' · ');
    const unlockedNames = p.newUnlocks.map((k) => `<span class="badge gold">${this.t(k)}</span>`).join(' ');
    const prev = this.save.data_.highscores
      .filter((h) => h.modeId === s.modeId && h.mapId === s.mapId && h.score < s.score)
      .reduce((m, h) => Math.max(m, h.score), 0);
    return `<div class="panel">
      <div class="rank-stamp">${s.rank}</div>
      <h2 style="margin-bottom:2px">${this.t('results.title')}</h2>
      <div class="big-score" id="res-score">${s.score.toLocaleString()}</div>
      <div>${p.newBest ? `<span class="new-record">${this.t('results.newRecord')}</span>` : prev ? this.t('results.prevBest', { n: prev.toLocaleString() }) : ''}
      ${p.newDailyBest ? ` <span class="badge gold">${this.t('results.dailyBest')}</span>` : ''}</div>
      <div class="result-grid">
        <div class="res-cell"><small>${this.t('results.shots')}</small><b>${s.shots}</b></div>
        <div class="res-cell"><small>${this.t('results.hits')}</small><b>${s.hits}</b></div>
        <div class="res-cell"><small>${this.t('results.misses')}</small><b>${s.misses}</b></div>
        <div class="res-cell"><small>${this.t('results.accuracy')}</small><b>${pct(s.accuracy)}</b></div>
        <div class="res-cell"><small>${this.t('results.perfect')}</small><b>${s.perfectHits}</b></div>
        <div class="res-cell"><small>${this.t('results.maxCombo')}</small><b>${s.maxCombo}</b></div>
        <div class="res-cell"><small>${this.t('results.bestHit')}</small><b>${s.bestHit.toLocaleString()}</b></div>
        <div class="res-cell"><small>${this.t('results.reaction')}</small><b>${s.avgReactionMs ? `${s.avgReactionMs} ms` : '—'}</b></div>
        <div class="res-cell"><small>${this.t('results.eventBonus')}</small><b>${s.eventBonus.toLocaleString()}</b></div>
        <div class="res-cell"><small>${this.t('results.chains')}</small><b>${s.chainsCompleted} (${s.longestChain})</b></div>
      </div>
      ${types ? `<p style="color:var(--ink-dim);font-size:13px">${types}</p>` : ''}
      <div class="row-actions">
        <span class="badge">${this.t('results.xp', { n: p.xpEarned })}</span>
        <span class="badge">${this.t('results.coins', { n: p.coinsEarned })}</span>
        ${p.levelUp ? `<span class="badge gold">${this.t('results.levelUp', { n: p.newLevel })}</span>` : ''}
        ${unlockedNames ? `<span>${unlockedNames}</span>` : ''}
      </div>
      ${p.achievementsGained.length ? `<p style="color:var(--accent)">${p.achievementsGained.map((id) => `🏆 ${this.t(`ach.${id}.name`)}`).join(' · ')}</p>` : ''}
      <div class="row-actions" style="margin-top:12px">
        ${this.navBtn('again', 'results.again', 'big')}
        ${this.navBtn('start', 'menu.backToMenu', 'secondary')}
      </div>
    </div>`;
  }

  private animateResults(): void {
    const p = this.resultsPayload;
    if (!p) return;
    this.screenEl.innerHTML = this.buildResultsHtml(p);
    const scoreEl = document.getElementById('res-score');
    if (!scoreEl) return;
    const target = p.summary.score;
    const start = performance.now();
    const dur = 900;
    const tick = (): void => {
      const k = Math.min(1, (performance.now() - start) / dur);
      const eased = 1 - Math.pow(1 - k, 3);
      scoreEl.textContent = Math.round(target * eased).toLocaleString();
      if (k < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  // ------------------------------------------------------------------ Actions

  private handleAction(act: string, el: HTMLElement): void {
    switch (act) {
      case 'start':
      case 'startfrompause':
        this.show('start');
        break;
      case 'modes':
        this.show('modes');
        break;
      case 'maps':
        this.show('maps');
        break;
      case 'howto':
        this.show('howto');
        this.paintHowtoCanvases();
        break;
      case 'settings':
        this.settingsFrom = 'menu';
        this.show('settings');
        this.wireSettings();
        break;
      case 'settingsFromPause':
        this.settingsFrom = 'pause';
        this.show('settings');
        this.wireSettings();
        break;
      case 'pauseback':
        this.show('pause');
        break;
      case 'stats':
        this.show('stats');
        break;
      case 'highscores':
        this.show('highscores');
        break;
      case 'progress':
        this.show('progress');
        this.paintCosmeticCanvases();
        break;
      case 'achievements':
        this.show('achievements');
        break;
      case 'credits':
        this.show('credits');
        break;
      case 'pickmode': {
        const id = el.dataset['id'] as ModeId;
        this.pendingMode = id;
        if (id === 'tutorial') {
          this.startRound('tutorial', 'moor');
        } else if (id === 'daily') {
          const maps: MapId[] = ['moor', 'cliffs', 'moonmire'];
          const seed = dailySeed();
          const unlockedMaps = maps.filter((m) => this.save.data_.profile.level >= MAP_DEFS[m].unlockLevel);
          this.startRound('daily', unlockedMaps[seed % Math.max(1, unlockedMaps.length)] ?? 'moor');
        } else {
          this.show('maps');
        }
        break;
      }
      case 'pickmap':
        if (this.pendingMode) this.startRound(this.pendingMode, el.dataset['id'] as MapId);
        break;
      case 'daily': {
        if (!this.save.data_.profile.unlockedModes.includes('daily')) {
          this.toast('🔒', this.t('mode.daily.title'), this.t('common.levelRequired', { n: 3 }), 'bad');
          break;
        }
        const maps: MapId[] = ['moor', 'cliffs', 'moonmire'];
        const seed = dailySeed();
        const unlockedMaps = maps.filter((m) => this.save.data_.profile.level >= MAP_DEFS[m].unlockLevel);
        this.startRound('daily', unlockedMaps[seed % Math.max(1, unlockedMaps.length)] ?? 'moor');
        break;
      }
      case 'again':
        this.startRound(this.lastRound.modeId, this.lastRound.mapId);
        break;
      case 'resume':
        this.bus.emit('pause:changed', false);
        break;
      case 'restart':
        this.bus.emit('round:start', this.lastRound);
        break;
      case 'quit':
        this.bus.emit('round:aborted');
        break;
      case 'fullscreen':
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen().catch(() => undefined);
        break;
      case 'quality': {
        const q = el.dataset['id'] as 'low' | 'medium' | 'high';
        this.updateSettings((d) => (d.settings.quality = q));
        this.show('settings');
        this.wireSettings();
        break;
      }
      case 'lang': {
        const l = el.dataset['id'] as Lang;
        this.updateSettings((d) => (d.settings.lang = l));
        this.show(this.currentScreen);
        if (this.currentScreen === 'settings') this.wireSettings();
        break;
      }
      case 'resetsettings': {
        this.save.mutate((d) => {
          d.settings = defaultSettings();
        });
        this.audio.setSettings({ ...this.save.data_.settings, maxConcurrentSfx: 12 });
        this.applyBodyClasses();
        this.bus.emit('settings:applied', this.save.data_.settings);
        this.show('settings');
        this.wireSettings();
        break;
      }
      case 'buy': {
        const c = COSMETICS.find((x) => x.id === el.dataset['id']);
        if (!c) break;
        this.save.mutate((d) => {
          if (d.profile.coins >= c.price && !d.profile.unlockedCosmetics.includes(c.id)) {
            d.profile.coins -= c.price;
            d.profile.unlockedCosmetics.push(c.id);
          }
        });
        this.audio.playSfx('achievement');
        this.show('progress');
        this.paintCosmeticCanvases();
        break;
      }
      case 'equip': {
        const c = COSMETICS.find((x) => x.id === el.dataset['id']);
        if (!c) break;
        this.save.mutate((d) => {
          const key = c.slot === 'crosshair' ? 'activeCrosshair' : c.slot === 'hud' ? 'activeHud' : 'activeWeaponSkin';
          d.profile[key] = c.id;
        });
        this.applyBodyClasses();
        this.bus.emit('settings:applied', this.save.data_.settings);
        this.show('progress');
        this.paintCosmeticCanvases();
        break;
      }
    }
  }

  startRound(modeId: ModeId, mapId: MapId): void {
    this.lastRound = { modeId, mapId };
    this.resultsPayload = null;
    this.roundLive = true;
    document.body.classList.remove('paused');
    document.body.classList.add('in-game');
    this.hudEl.classList.remove('hidden');
    this.resetHud();
    this.bus.emit('round:start', { modeId, mapId });
  }

  backToMenu(): void {
    this.roundLive = false;
    document.body.classList.remove('in-game', 'paused');
    this.hudEl.classList.add('hidden');
    this.show('start');
  }

  toast(icon: string, title: string, body?: string, kind: 'good' | 'bad' | 'info' = 'info'): void {
    const el = document.createElement('div');
    el.className = `toast ${kind}`;
    el.innerHTML = `<span class="ti">${icon}</span><div><b>${title}</b>${body ? `<small>${body}</small>` : ''}</div>`;
    this.toastsEl.appendChild(el);
    window.setTimeout(() => {
      el.classList.add('leaving');
      window.setTimeout(() => el.remove(), 350);
    }, 3600);
  }

  // ------------------------------------------------------------------ HUD impl

  private resetHud(): void {
    this.scoreEl.textContent = '0';
    this.phaseEl.textContent = '';
    this.comboWrap.classList.add('hidden');
    this.ammoStateEl.classList.add('hidden');
    this.missEl.classList.add('hidden');
    this.challengeEl.classList.add('hidden');
    this.bannerEl.classList.add('hidden');
    this.coachEl.classList.add('hidden');
    this.countdownEl.classList.add('hidden');
    this.debugEl.classList.add('hidden');
    this.ammoPipsEl.innerHTML = '';
    this.lastPipMag = -1;
  }

  setScore(v: number): void {
    const txt = v.toLocaleString();
    if (this.scoreEl.textContent !== txt) {
      this.scoreEl.textContent = txt;
      const wrap = this.scoreEl.parentElement;
      wrap?.classList.remove('pop');
      void (wrap?.offsetWidth as number);
      wrap?.classList.add('pop');
    }
  }

  setTimeLeft(ms: number, counting: boolean): void {
    const sec = Math.ceil(ms / 1000);
    this.timeEl.textContent = String(sec);
    this.timeEl.classList.toggle('low', counting && sec <= 10);
  }

  setElapsed(ms: number): void {
    this.timeEl.textContent = String(Math.floor(ms / 1000));
  }

  setPhaseKey(key: string): void {
    this.phaseEl.textContent = this.t(`phase.${key}`);
  }

  setCombo(count: number, mult: number, windowFrac: number): void {
    if (count > 0) {
      this.comboWrap.classList.remove('hidden');
      this.comboXEl.textContent = `×${mult.toFixed(1)}`;
      this.comboNEl.textContent = String(count);
      this.comboBar.style.width = `${Math.round(windowFrac * 100)}%`;
    } else {
      this.comboWrap.classList.add('hidden');
    }
  }

  comboPulse(big: boolean): void {
    this.comboWrap.classList.toggle('pulse', big);
    if (big) window.setTimeout(() => this.comboWrap.classList.remove('pulse'), 320);
  }

  private lastPipMag = -1;
  private lastPipSize = -1;

  setAmmo(mag: number, magSize: number, reserve: number, state: 'ready' | 'empty' | 'reloading', reloadFrac: number): void {
    if (magSize !== this.lastPipSize) {
      this.ammoPipsEl.innerHTML = '';
      for (let i = 0; i < magSize; i++) {
        const pip = document.createElement('i');
        pip.className = 'pip';
        this.ammoPipsEl.appendChild(pip);
      }
      this.lastPipSize = magSize;
      this.lastPipMag = -1;
    }
    if (mag !== this.lastPipMag) {
      [...this.ammoPipsEl.children].forEach((pip, i) => pip.classList.toggle('spent', i >= mag));
      this.lastPipMag = mag;
    }
    if (state === 'reloading') {
      this.ammoStateEl.classList.remove('hidden');
      this.ammoStateEl.classList.remove('empty');
      this.ammoStateEl.textContent = `${this.t('hud.reload')} ${Math.round(reloadFrac * 100)}%${Number.isFinite(reserve) ? ` · ${this.t('hud.reserve')} ${reserve}` : ''}`;
    } else if (mag === 0) {
      this.ammoStateEl.classList.remove('hidden');
      this.ammoStateEl.classList.add('empty');
      this.ammoStateEl.textContent = this.t('hud.empty');
    } else if (Number.isFinite(reserve)) {
      this.ammoStateEl.classList.remove('hidden');
      this.ammoStateEl.classList.remove('empty');
      this.ammoStateEl.textContent = `${this.t('hud.reserve')} ${reserve}`;
    } else {
      this.ammoStateEl.classList.add('hidden');
    }
  }

  setMissesLeft(n: number): void {
    this.missEl.classList.remove('hidden');
    this.missEl.textContent = `${this.t('hud.missesLeft')}: ${n}`;
  }

  setChallenge(text: string | null): void {
    if (text) {
      this.challengeEl.classList.remove('hidden');
      this.challengeEl.textContent = text;
    } else {
      this.challengeEl.classList.add('hidden');
    }
  }

  banner(title: string, hint?: string, ms = 2600): void {
    this.bannerEl.innerHTML = `<b>${title}</b>${hint ? `<small>${hint}</small>` : ''}`;
    this.bannerEl.classList.remove('hidden');
    this.bannerEl.style.animation = 'none';
    void this.bannerEl.offsetWidth;
    this.bannerEl.style.animation = '';
    window.clearTimeout(this.bannerTimer);
    this.bannerTimer = window.setTimeout(() => this.bannerEl.classList.add('hidden'), ms);
  }

  coach(text: string | null): void {
    if (text === null) {
      this.coachEl.classList.add('hidden');
      this.coachVisible = false;
      return;
    }
    this.coachEl.textContent = text;
    this.coachEl.classList.remove('hidden');
    this.coachVisible = true;
  }

  countdown(text: string | null): void {
    if (text === null) {
      this.countdownEl.classList.add('hidden');
      return;
    }
    this.countdownEl.textContent = text;
    this.countdownEl.classList.remove('hidden');
    this.countdownEl.style.animation = 'none';
    void this.countdownEl.offsetWidth;
    this.countdownEl.style.animation = '';
  }

  debug(text: string | null): void {
    if (text === null) {
      this.debugEl.classList.add('hidden');
      return;
    }
    this.debugEl.classList.remove('hidden');
    this.debugEl.textContent = text;
  }

  hitFlash(color = 'rgba(255,255,255,0.14)'): void {
    if (this.save.data_.settings.reducedFlashes) return;
    const d = document.createElement('div');
    d.className = 'hud-flash';
    d.style.cssText = `position:absolute;inset:0;background:${color};pointer-events:none;transition:opacity .25s;opacity:.8`;
    this.hudEl.appendChild(d);
    requestAnimationFrame(() => {
      d.style.opacity = '0';
      window.setTimeout(() => d.remove(), 280);
    });
  }

  get isCoachVisible(): boolean {
    return this.coachVisible;
  }

  // --------------------------------------------------- kleine Canvas-Vorschauen

  private paintHowtoCanvases(): void {
    const wrap = document.getElementById('howto-legend');
    if (!wrap) return;
    [...wrap.children].forEach((el) => {
      const id = (el as HTMLElement).dataset['canvas'] as keyof typeof TARGET_DEFS;
      if (!id || !TARGET_DEFS[id]) return;
      const def = TARGET_DEFS[id];
      const c = document.createElement('canvas');
      c.width = 60;
      c.height = 48;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.translate(30, 24);
        drawBird(ctx, def.id, 54, 40, 1, 3);
      }
      el.insertBefore(c, el.firstChild);
    });
  }

  private paintCosmeticCanvases(): void {
    const s = this.save.data_.settings;
    document.querySelectorAll<HTMLCanvasElement>('canvas[data-cos]').forEach((c) => {
      const cos = COSMETICS.find((x) => x.id === c.dataset['cos']);
      const ctx = c.getContext('2d');
      if (cos && ctx) drawCrosshair(ctx, 56, cos.style, s.crosshairColor, s.highContrastHit);
    });
    document.querySelectorAll<HTMLCanvasElement>('canvas[data-cos-gun]').forEach((c) => {
      const tone = c.dataset['cos-gun'] as 'wood' | 'brass' | 'rune';
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.scale(120 / 480, 70 / 300);
        drawGun(ctx, 480, 300, tone);
      }
    });
  }
}
