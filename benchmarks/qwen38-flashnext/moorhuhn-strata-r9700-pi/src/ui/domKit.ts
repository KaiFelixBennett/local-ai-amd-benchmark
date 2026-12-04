/** Tiny DOM helpers for the menu/HUD layer (no framework, no external CSS). */

export type Elm = HTMLElement;

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number | boolean | undefined> = {},
  children: (Node | string | null | undefined)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === false) continue;
    if (key === 'class') node.className = String(value);
    else if (key === 'text') node.textContent = String(value);
    else if (key.startsWith('data-')) node.setAttribute(key, String(value));
    else if (value === true) node.setAttribute(key, '');
    else node.setAttribute(key, String(value));
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
}

export function clear(node: Elm): void {
  while (node.firstChild) node.removeChild(node.firstChild);
}

export function button(
  label: string,
  onClick: () => void,
  opts: { icon?: string; variant?: 'primary' | 'ghost' | 'danger' | 'chip'; disabled?: boolean; hint?: string } = {},
): HTMLButtonElement {
  const btn = el('button', {
    class: `btn ${opts.variant ?? 'ghost'}${opts.disabled ? ' is-disabled' : ''}`,
    type: 'button',
    disabled: opts.disabled,
  });
  if (opts.icon) btn.appendChild(el('span', { class: 'btn-icon', text: opts.icon }));
  btn.appendChild(el('span', { class: 'btn-label', text: label }));
  if (opts.hint) btn.appendChild(el('span', { class: 'btn-hint', text: opts.hint }));
  btn.addEventListener('click', onClick);
  return btn;
}

export function stat(label: string, value: string, accent?: string): Elm {
  return el('div', { class: 'stat' }, [
    el('span', { class: 'stat-label', text: label }),
    el('span', { class: 'stat-value', style: accent ? `color:${accent}` : undefined, text: value }),
  ]);
}

export function meter(ratio: number, accent: string, label?: string): Elm {
  const clamp = Math.max(0, Math.min(1, ratio));
  return el('div', { class: 'meter' }, [
    el('div', { class: 'meter-fill', style: `width:${(clamp * 100).toFixed(1)}%;background:${accent}` }),
    label ? el('span', { class: 'meter-label', text: label }) : null,
  ]);
}

export function formatScore(value: number): string {
  return Math.round(value).toLocaleString('de-DE');
}

export function formatTime(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}
