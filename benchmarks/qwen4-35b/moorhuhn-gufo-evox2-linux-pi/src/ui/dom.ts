/** Tiny DOM helper: element creation with classes, attrs and children. */

export type Child = Node | string | null | undefined | false;

export type Attrs = Record<string, string | number | boolean | EventListener | null | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrsOrChildren?: Attrs | Child | Child[],
  ...rest: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  const children: Child[] = Array.isArray(attrsOrChildren)
    ? attrsOrChildren
    : rest.length > 0 || attrsOrChildren === undefined
      ? [attrsOrChildren as Child, ...rest]
      : [];
  if (attrsOrChildren && !Array.isArray(attrsOrChildren) && typeof attrsOrChildren === 'object') {
    for (const [key, value] of Object.entries(attrsOrChildren)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') el.className = String(value);
      else if (key === 'html') el.innerHTML = String(value);
      else if (key === 'text') el.textContent = String(value);
      else if (key.startsWith('on') && typeof value === 'function') {
        el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      } else if (key === 'style') {
        el.setAttribute('style', String(value));
      } else if (key === 'disabled' && value === true) {
        el.setAttribute('disabled', '');
      } else if (key === 'selected' && value === true) {
        el.setAttribute('selected', '');
      } else {
        el.setAttribute(key, String(value));
      }
    }
  }
  for (const child of children) {
    if (child === null || child === undefined || child === false) continue;
    el.append(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return el;
}

export function clear(el: HTMLElement): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function qs<T extends HTMLElement>(selector: string, root: ParentNode = document): T {
  const el = root.querySelector(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el as T;
}

/** Format a number with thin-space thousands separators. */
export function fmtNum(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ')
    .replace(/,/g, ' ');
}

export function fmtPercent(v: number): string {
  return `${Math.round(v * 100)}%`;
}

export function fmtMs(ms: number): string {
  const s = Math.round(ms / 100) / 10;
  return `${s.toFixed(1)}s`;
}

export function fmtDate(ts: number, lang: string): string {
  try {
    return new Date(ts).toLocaleDateString(lang === 'de' ? 'de-DE' : 'en-US', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    });
  } catch {
    return new Date(ts).toISOString().slice(0, 10);
  }
}

export function fmtDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  if (h > 0) return `${h}h ${m}min`;
  return `${m}min`;
}
