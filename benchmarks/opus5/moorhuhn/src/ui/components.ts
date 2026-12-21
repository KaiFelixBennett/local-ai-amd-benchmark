/**
 * Reusable menu building blocks in the game's hand-crafted "hunting lodge" style.
 */
import type { SfxId } from '../audio/ids';
import { h, type Child } from './dom';
import { icon, type IconName } from './icons';

export interface ButtonOptions {
  icon?: IconName;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'sign';
  disabled?: boolean;
  sfx?: SfxId;
  title?: string;
  class?: string;
  hotkey?: string;
}

export function button(label: Child, onClick: () => void, opts: ButtonOptions = {}): HTMLButtonElement {
  const btn = h(
    'button',
    {
      class: `btn btn-${opts.variant ?? 'secondary'} ${opts.class ?? ''}`,
      type: 'button',
      title: opts.title,
      disabled: opts.disabled,
      dataset: opts.sfx ? { sfx: opts.sfx } : undefined,
      on: {
        click: (e) => {
          e.stopPropagation();
          if (!btn.disabled) onClick();
        },
      },
    },
    opts.icon ? h('span', { class: 'btn-icon', html: icon(opts.icon) }) : null,
    h('span', { class: 'btn-label' }, label),
    opts.hotkey ? h('kbd', { class: 'btn-hotkey' }, opts.hotkey) : null,
  );
  return btn;
}

export function iconButton(name: IconName, onClick: () => void, title: string, cls = ''): HTMLButtonElement {
  return h('button', {
    class: `icon-btn ${cls}`,
    type: 'button',
    title,
    attrs: { 'aria-label': title },
    html: icon(name),
    on: {
      click: (e) => {
        e.stopPropagation();
        onClick();
      },
    },
  });
}

export function panel(title: Child, ...children: Child[]): HTMLElement {
  return h(
    'section',
    { class: 'panel' },
    title ? h('header', { class: 'panel-title' }, title) : null,
    ...children,
  );
}

export function screenHeader(
  title: string,
  onBack: (() => void) | null,
  backLabel: string,
  extra?: Child,
): HTMLElement {
  return h(
    'header',
    { class: 'screen-header' },
    onBack
      ? button(backLabel, onBack, { icon: 'back', variant: 'ghost', sfx: 'uiBack', class: 'back-btn' })
      : h('span'),
    h('h1', { class: 'screen-heading' }, title),
    h('div', { class: 'screen-header-extra' }, extra ?? null),
  );
}

export function progressBar(fraction: number, cls = ''): HTMLElement {
  const fill = h('div', {
    class: 'progress-fill',
    style: `width:${Math.round(Math.max(0, Math.min(1, fraction)) * 1000) / 10}%`,
  });
  return h('div', { class: `progress ${cls}` }, fill);
}

export interface SliderOptions {
  min: number;
  max: number;
  step: number;
  format?: (v: number) => string;
}

export function slider(
  label: string,
  value: number,
  onInput: (v: number) => void,
  opts: SliderOptions,
): HTMLElement {
  const out = h('output', { class: 'slider-value' }, opts.format ? opts.format(value) : String(value));
  const input = h('input', {
    type: 'range',
    attrs: {
      min: String(opts.min),
      max: String(opts.max),
      step: String(opts.step),
      value: String(value),
      'aria-label': label,
    },
    on: {
      input: () => {
        const v = Number(input.value);
        out.textContent = opts.format ? opts.format(v) : String(v);
        input.style.setProperty('--fill', `${((v - opts.min) / (opts.max - opts.min)) * 100}%`);
        onInput(v);
      },
    },
  });
  input.style.setProperty('--fill', `${((value - opts.min) / (opts.max - opts.min)) * 100}%`);
  return h('label', { class: 'field field-slider' }, h('span', { class: 'field-label' }, label), input, out);
}

export function toggle(
  label: string,
  value: boolean,
  onChange: (v: boolean) => void,
  hint?: string,
): HTMLElement {
  const input = h('input', {
    type: 'checkbox',
    attrs: { role: 'switch' },
    on: { change: () => onChange(input.checked) },
  });
  input.checked = value;
  return h(
    'label',
    { class: 'field field-toggle' },
    h(
      'span',
      { class: 'field-text' },
      h('span', { class: 'field-label' }, label),
      hint ? h('small', { class: 'field-hint' }, hint) : null,
    ),
    input,
    h('span', { class: 'switch', attrs: { 'aria-hidden': 'true' } }),
  );
}

export function segmented<T extends string>(
  label: string,
  options: readonly { value: T; label: string }[],
  value: T,
  onChange: (v: T) => void,
): HTMLElement {
  const group = h('div', { class: 'segmented', role: 'radiogroup' });
  const render = (current: T): void => {
    group.replaceChildren(
      ...options.map((o) =>
        h(
          'button',
          {
            class: `segment ${o.value === current ? 'active' : ''}`,
            type: 'button',
            attrs: { role: 'radio', 'aria-checked': String(o.value === current) },
            dataset: { sfx: 'uiToggle' },
            on: {
              click: () => {
                render(o.value);
                onChange(o.value);
              },
            },
          },
          o.label,
        ),
      ),
    );
  };
  render(value);
  return h('div', { class: 'field field-segmented' }, h('span', { class: 'field-label' }, label), group);
}

export function statTile(label: string, value: Child, iconName?: IconName, cls = ''): HTMLElement {
  return h(
    'div',
    { class: `stat-tile ${cls}` },
    iconName ? h('span', { class: 'stat-icon', html: icon(iconName) }) : null,
    h('span', { class: 'stat-value' }, value),
    h('span', { class: 'stat-label' }, label),
  );
}

export function tabs<T extends string>(
  items: readonly { id: T; label: string; icon?: IconName }[],
  active: T,
  onSelect: (id: T) => void,
): HTMLElement {
  return h(
    'nav',
    { class: 'tabs', role: 'tablist' },
    items.map((item) =>
      h(
        'button',
        {
          class: `tab ${item.id === active ? 'active' : ''}`,
          type: 'button',
          attrs: { role: 'tab', 'aria-selected': String(item.id === active) },
          dataset: { sfx: 'uiToggle' },
          on: { click: () => onSelect(item.id) },
        },
        item.icon ? h('span', { class: 'tab-icon', html: icon(item.icon) }) : null,
        item.label,
      ),
    ),
  );
}

export function quills(amount: number, formatted: string): HTMLElement {
  return h(
    'span',
    { class: 'quills', title: String(amount) },
    h('span', { class: 'quill-icon', html: icon('quill') }),
    formatted,
  );
}

export function rankBadge(rank: string, cls = ''): HTMLElement {
  return h('span', { class: `rank-badge rank-${rank.toLowerCase()} ${cls}` }, rank);
}
