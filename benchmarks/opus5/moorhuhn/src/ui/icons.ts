/**
 * Hand-drawn style inline SVG icons (24×24, stroke = currentColor).
 */
const wrap = (body: string, extra = ''): string =>
  `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${body}</svg>`;

export const ICONS = {
  play: wrap('<path d="M7 4.5v15l12.5-7.5z" fill="currentColor" stroke="none"/>'),
  crosshair: wrap(
    '<circle cx="12" cy="12" r="7"/><path d="M12 2v5M12 17v5M2 12h5M17 12h5"/><circle cx="12" cy="12" r="1.3" fill="currentColor"/>',
  ),
  calendar: wrap(
    '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="2.2" fill="currentColor" stroke="none"/>',
  ),
  trophy: wrap(
    '<path d="M8 4h8v5a4 4 0 0 1-8 0z"/><path d="M8 6H4.5a3 3 0 0 0 3.5 4M16 6h3.5a3 3 0 0 1-3.5 4M12 13v4M8.5 20h7l-.8-3h-5.4z"/>',
  ),
  chart: wrap('<path d="M4 20V10M10 20V4M16 20v-7M21 20H3"/>'),
  star: wrap('<path d="M12 3.2l2.6 5.5 6 .8-4.4 4.1 1.1 5.9L12 16.6l-5.3 2.9 1.1-5.9-4.4-4.1 6-.8z"/>'),
  medal: wrap(
    '<path d="M8 3l4 6 4-6M6.5 3h3M14.5 3h3"/><circle cx="12" cy="15" r="5.5"/><path d="M12 12.4l.9 1.8 2 .3-1.4 1.4.3 2-1.8-1-1.8 1 .3-2-1.4-1.4 2-.3z" fill="currentColor" stroke="none"/>',
  ),
  gear: wrap(
    '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.6M12 18.6v2.6M4.2 7.5l2.2 1.3M17.6 15.2l2.2 1.3M4.2 16.5l2.2-1.3M17.6 8.8l2.2-1.3"/><circle cx="12" cy="12" r="7"/>',
  ),
  book: wrap(
    '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H12v17H6.5A2.5 2.5 0 0 0 4 22.5z"/><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H12v17h5.5a2.5 2.5 0 0 1 2.5 2.5z"/>',
  ),
  info: wrap('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>'),
  back: wrap('<path d="M15 5l-7 7 7 7"/>'),
  pause: wrap('<path d="M8 5v14M16 5v14" stroke-width="3"/>'),
  restart: wrap('<path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4 3.5v4.5h4.5"/>'),
  home: wrap('<path d="M3.5 11L12 4l8.5 7"/><path d="M6 9.5V20h12V9.5"/><path d="M10 20v-5h4v5"/>'),
  lock: wrap('<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>'),
  check: wrap('<path d="M4.5 12.5l5 5 10-11"/>'),
  close: wrap('<path d="M6 6l12 12M18 6L6 18"/>'),
  quill: wrap(
    '<path d="M20 3.5C11 4 6.5 9.5 5 20"/><path d="M20 3.5c-1 6-4.5 10-10.5 11.5M9 11.5l3 1M11.5 8l3 1"/>',
  ),
  fullscreen: wrap('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>'),
  volume: wrap(
    '<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z"/><path d="M15.5 9a4.5 4.5 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  ),
  lightning: wrap('<path d="M13.5 2.5L5 13.5h6l-1.5 8 8.5-11h-6z" fill="currentColor" fill-opacity=".25"/>'),
  target: wrap(
    '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>',
  ),
  infinity: wrap('<path d="M12 12c-2.5-3.5-7.5-3.5-7.5 0s5 3.5 7.5 0 7.5-3.5 7.5 0-5 3.5-7.5 0z"/>'),
  leaf: wrap('<path d="M5 19C4 11 9 4.5 20 4c.5 10-6 16-14 15z"/><path d="M5 19c3.5-4.5 7-7 10.5-9"/>'),
  feather: wrap(
    '<path d="M19.5 4.5c-6-.5-12 3.5-12.5 11L5 19.5"/><path d="M19.5 4.5C19 11 15 15.5 8 16"/><path d="M11 9.5l3.5.5M9.5 12.5l3.5.5"/>',
  ),
  flame: wrap(
    '<path d="M12 21c-4 0-6.5-2.8-6.5-6.2 0-3.8 3.4-5.8 3.9-10.3 3.5 2 4.1 5 3.6 7 1.3-.4 2.2-1.6 2.4-3 2.2 2 3.1 4.2 3.1 6.3 0 3.4-2.5 6.2-6.5 6.2z"/>',
  ),
  clock: wrap('<circle cx="12" cy="13" r="8"/><path d="M12 9v4.5l3 2M9.5 2.5h5"/>'),
  eye: wrap(
    '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  ),
  controller: wrap(
    '<path d="M7 8h10a4.5 4.5 0 0 1 4.3 5.8l-1 3.3a2.3 2.3 0 0 1-3.9.8L14.5 16h-5l-1.9 1.9a2.3 2.3 0 0 1-3.9-.8l-1-3.3A4.5 4.5 0 0 1 7 8z"/><path d="M7.5 11v3M6 12.5h3"/><circle cx="16" cy="11.5" r=".8" fill="currentColor"/><circle cx="17.5" cy="13.5" r=".8" fill="currentColor"/>',
  ),
  globe: wrap(
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.8 3 2.8 15 0 18M12 3c-2.8 3-2.8 15 0 18"/>',
  ),
  reeds: wrap(
    '<path d="M7 21V9M12 21V5M17 21V10"/><rect x="5.8" y="5.5" width="2.4" height="5" rx="1.2" fill="currentColor"/><rect x="10.8" y="2.5" width="2.4" height="5" rx="1.2" fill="currentColor"/><path d="M4 21h16"/>',
  ),
  lighthouse: wrap(
    '<path d="M9.5 8h5l1.5 13H8z"/><path d="M9 8l1-3h4l1 3M12 2.5V5"/><path d="M8.8 13h6.4M8.3 17h7.4"/><path d="M16.5 5.5l4-1.5M16.5 7l4 1.5"/>',
  ),
  moon: wrap('<path d="M19.5 14.5A8 8 0 1 1 9.5 4.5a6.5 6.5 0 0 0 10 10z"/>'),
  fog: wrap('<path d="M4 8h12M7 12h13M4 16h10M9 20h9"/>'),
  wind: wrap('<path d="M3 9h11a3 3 0 1 0-3-3M3 14h15a3 3 0 1 1-3 3M3 19h6"/>'),
  storm: wrap(
    '<path d="M7 16a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5 3.8 3.8 0 0 1-.5 7.5"/><path d="M12.5 12l-2.5 4.5h3l-2 5"/>',
  ),
  rain: wrap(
    '<path d="M7 14a4.5 4.5 0 0 1-.5-9 6 6 0 0 1 11.5 1.5 3.8 3.8 0 0 1-.5 7.5"/><path d="M8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  ),
  balloon: wrap(
    '<path d="M12 3a6 6 0 0 1 6 6.2c0 4-3.3 7-6 7.3-2.7-.3-6-3.3-6-7.3A6 6 0 0 1 12 3z"/><path d="M11 16.5l1 1.5 1-1.5M12 18c-1 2 1 2.5 0 4"/>',
  ),
  frog: wrap(
    '<circle cx="8" cy="7.5" r="2.5"/><circle cx="16" cy="7.5" r="2.5"/><path d="M4.5 15c0-4 3-6 7.5-6s7.5 2 7.5 6-3.5 5-7.5 5-7.5-1-7.5-5z"/><path d="M9 15c1.8 1.2 4.2 1.2 6 0"/>',
  ),
  firefly: wrap(
    '<ellipse cx="12" cy="13" rx="3" ry="5"/><path d="M9.5 10C6 7 3.5 8.5 4 11s3.5 2 5.5 0M14.5 10c3.5-3 6-1.5 5.5 1s-3.5 2-5.5 0"/><circle cx="12" cy="17" r="1.6" fill="currentColor"/>',
  ),
  hourglass: wrap('<path d="M6.5 3h11M6.5 21h11M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9"/>'),
  crown: wrap('<path d="M4 18l-1-10 5 4 4-7 4 7 5-4-1 10z"/><path d="M4 21h16"/>'),
  swirl: wrap('<path d="M12 12a2 2 0 1 1 2-2 4 4 0 1 1-4-4 6 6 0 1 1-6 6 8 8 0 0 0 8 8"/>'),
  sun: wrap(
    '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.5M12 19v2.5M2.5 12H5M19 12h2.5M5.3 5.3l1.8 1.8M16.9 16.9l1.8 1.8M5.3 18.7l1.8-1.8M16.9 7.1l1.8-1.8"/>',
  ),
  eclipse: wrap(
    '<circle cx="12" cy="12" r="6.5" fill="currentColor" fill-opacity=".35"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
  ),
  shell: `<svg class="icon shell" viewBox="0 0 12 28" aria-hidden="true"><rect x="1" y="1" width="10" height="18" rx="3" fill="currentColor"/><rect x="0.5" y="18" width="11" height="9" rx="1.5" fill="#d9a441"/><rect x="0.5" y="21" width="11" height="1.6" fill="#8a6420"/></svg>`,
  keyboard: wrap(
    '<rect x="2.5" y="6" width="19" height="12" rx="2"/><path d="M6 10h.01M9 10h.01M12 10h.01M15 10h.01M18 10h.01M7 14h10"/>',
  ),
  touch: wrap(
    '<path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V11M12 9.5a1.5 1.5 0 0 1 3 0V12M15 11a1.5 1.5 0 0 1 3 0v4c0 3.5-2.5 6-6 6h-1a5 5 0 0 1-4.2-2.3L4 14.5a1.5 1.5 0 0 1 2.5-1.7L9 16"/>',
  ),
  badge: wrap(
    '<path d="M12 2.5l7 3v6c0 5-3.2 8.3-7 10-3.8-1.7-7-5-7-10v-6z"/><path d="M8.8 12l2.2 2.2 4.3-4.4"/>',
  ),
  sparkle: wrap(
    '<path d="M12 3v5M12 16v5M3 12h5M16 12h5M6 6l2.5 2.5M15.5 15.5L18 18M6 18l2.5-2.5M15.5 8.5L18 6"/>',
  ),
} as const;

export type IconName = keyof typeof ICONS;

export const icon = (name: IconName): string => ICONS[name];

export const EVENT_ICON: Record<string, IconName> = {
  fog: 'fog',
  crosswind: 'wind',
  thunderstorm: 'storm',
  goldenSwarm: 'sparkle',
  fullMoon: 'moon',
  reedRush: 'reeds',
  balloons: 'balloon',
  rainFront: 'rain',
  frogConcert: 'frog',
  fireflyNight: 'firefly',
  timeRift: 'hourglass',
  miniBoss: 'crown',
  featherstorm: 'swirl',
  spotlight: 'lighthouse',
  eclipse: 'eclipse',
};

export const MODE_ICON: Record<string, IconName> = {
  classic: 'crosshair',
  blitz: 'lightning',
  precision: 'target',
  endless: 'infinity',
  daily: 'calendar',
  zen: 'leaf',
};

export const MAP_ICON: Record<string, IconName> = {
  nebelmoor: 'reeds',
  sturmklippen: 'lighthouse',
  mondbruch: 'moon',
};
