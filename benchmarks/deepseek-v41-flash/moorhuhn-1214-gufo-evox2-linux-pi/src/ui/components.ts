import type { LanguageCode } from '../core/types';

export function esc(value: unknown): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function localeFor(language: LanguageCode): string {
  return language === 'en' ? 'en-US' : 'de-DE';
}

export function fmtInt(value: number, language: LanguageCode): string {
  try {
    return new Intl.NumberFormat(localeFor(language)).format(Math.round(value));
  } catch {
    return String(Math.round(value));
  }
}

export function fmtPct(ratio: number, language: LanguageCode, digits = 0): string {
  const pct = Math.max(0, Math.min(1, Number.isFinite(ratio) ? ratio : 0)) * 100;
  try {
    return new Intl.NumberFormat(localeFor(language), {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(pct) + ' %';
  } catch {
    return `${pct.toFixed(digits)} %`;
  }
}

export function fmtClock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function fmtPlayTime(ms: number, language: LanguageCode): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  if (language === 'en') return `${minutes}m ${seconds}s`;
  return `${minutes}m ${seconds}s`;
}

export function fmtDailyDate(dateKey: string, language: LanguageCode): string {
  const date = new Date(`${dateKey}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateKey;
  try {
    return new Intl.DateTimeFormat(localeFor(language), {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  } catch {
    return dateKey;
  }
}

export function fmtDate(iso: string, language: LanguageCode): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  try {
    return new Intl.DateTimeFormat(localeFor(language), {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(date);
  } catch {
    return iso.slice(0, 10);
  }
}

export function fmtReaction(ms: number, language: LanguageCode): string {
  if (!Number.isFinite(ms) || ms <= 0) return '–';
  return `${fmtInt(ms, language)} ms`;
}

export function fmtSeed(seed: number): string {
  return `#${(seed >>> 0).toString(16).toUpperCase().padStart(8, '0')}`;
}

export function barHtml(fraction: number, tone = ''): string {
  const width = Math.max(0, Math.min(1, Number.isFinite(fraction) ? fraction : 0)) * 100;
  return `<div class="bar ${tone}"><div class="fill" style="width:${width.toFixed(1)}%"></div></div>`;
}

export function eventIconForNameKey(nameKey: string | null): string {
  switch (nameKey) {
    case 'event.fog':
      return '🌫';
    case 'event.crosswind':
      return '🌬';
    case 'event.thunderstorm':
      return '⚡';
    case 'event.goldenSwarm':
      return '✦';
    case 'event.fullMoon':
      return '🌕';
    case 'event.reedRush':
      return '🌾';
    case 'event.balloonBonus':
      return '🎈';
    case 'event.rainFront':
      return '🌧';
    case 'event.frogChoir':
      return '🐸';
    case 'event.fireflyNight':
      return '✨';
    case 'event.timeRift':
      return '⏳';
    case 'event.boss':
      return '♛';
    case 'event.featherstorm':
    default:
      return '🪶';
  }
}

export function rankCssClass(rank: string): string {
  return `rank-${rank.replace(/[^A-Z]/g, '')}`;
}

export function targetNameKey(targetType: string | undefined): string {
  if (!targetType) return '';
  if (targetType === 'boss') return 'hud.boss';
  if (targetType === 'env') return 'map.objects';
  if (targetType === 'balloon') return 'object.balloon';
  return `target.${targetType}`;
}

export function modeTempoKey(modeId: string): string {
  switch (modeId) {
    case 'classic':
      return 'mode.tempoClassic';
    case 'blitz':
      return 'mode.tempoBlitz';
    case 'precision':
      return 'mode.tempoPrecision';
    case 'endless':
      return 'mode.tempoEndless';
    case 'zen':
    case 'daily':
    default:
      return 'mode.tempoZen';
  }
}

export function setCssRootAttributes(settings: {
  reducedMotion: boolean;
  reducedFlashes: boolean;
  colorblindMode: boolean;
  highContrastHits: boolean;
  language: LanguageCode;
}): void {
  const root = document.documentElement;
  root.dataset.reducedMotion = String(settings.reducedMotion);
  root.dataset.reducedFlashes = String(settings.reducedFlashes);
  root.dataset.colorblind = String(settings.colorblindMode);
  root.dataset.highContrast = String(settings.highContrastHits);
  root.dataset.language = settings.language;
  root.lang = settings.language === 'en' ? 'en' : 'de';
}

export function screenEl(className: string, html: string): HTMLElement {
  const el = document.createElement('div');
  el.className = `screen ${className}`;
  el.innerHTML = html;
  return el;
}

export function bindClick(root: ParentNode, selector: string, handler: (el: HTMLElement, event: MouseEvent) => void): void {
  const nodes = root.querySelectorAll<HTMLElement>(selector);
  for (const node of nodes) {
    node.addEventListener('click', (event) => {
      if ((node as HTMLButtonElement).disabled) return;
      handler(node, event);
    });
  }
}

export function setCaptureCleanup(api: { actions: { settings: { setCapture(handler: ((e: KeyboardEvent) => void) | null): void } } }): void {
  api.actions.settings.setCapture(null);
}
