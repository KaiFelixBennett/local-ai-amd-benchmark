import { describe, expect, it } from 'vitest';
import { defaultSettings, type Settings } from '../save/schema';
import { settingsRows } from './settings-rows';

describe('settingsRows', () => {
  it('covers every settings field exactly once (keyBindings once per action)', () => {
    const rows = settingsRows(defaultSettings());
    const keys = rows.map((r) => r.key);
    // The keyBindings field backs three keybind rows (reload/pause/fullscreen);
    // every other field appears exactly once, in schema order.
    expect(rows.filter((r) => r.type === 'keybind')).toHaveLength(3);
    const others = keys.filter((k) => k !== 'keyBindings');
    expect(new Set(others).size).toBe(others.length);
    expect(others).toEqual(
      (Object.keys(defaultSettings()) as (keyof Settings)[]).filter((k) => k !== 'keyBindings'),
    );
  });

  it('mirrors current values from the store', () => {
    const settings: Settings = {
      ...defaultSettings(),
      language: 'en',
      masterVolume: 0.3,
      quality: 'low',
      crosshairSize: 1.5,
      colorblindMode: true,
    };
    const rows = settingsRows(settings);
    const byKey = new Map(rows.map((r) => [r.key, r]));
    expect(byKey.get('language')).toMatchObject({ type: 'choice', value: 'en' });
    expect(byKey.get('masterVolume')).toMatchObject({ type: 'slider', value: 0.3, percent: true });
    expect(byKey.get('quality')).toMatchObject({ type: 'choice', value: 'low' });
    expect(byKey.get('crosshairSize')).toMatchObject({ type: 'slider', value: 1.5, percent: false });
    expect(byKey.get('colorblindMode')).toMatchObject({ type: 'toggle', value: true });
  });

  it('gives every slider sane bounds', () => {
    const sliders = settingsRows(defaultSettings()).filter((r) => r.type === 'slider');
    expect(sliders.length).toBe(7);
    for (const row of sliders) {
      if (row.type !== 'slider') continue;
      expect(row.min).toBeLessThan(row.max);
      expect(row.value).toBeGreaterThanOrEqual(row.min);
      expect(row.value).toBeLessThanOrEqual(row.max);
      expect(row.step).toBeGreaterThan(0);
    }
  });

  it('offers language and quality choices with localized labels', () => {
    const rows = settingsRows(defaultSettings());
    const language = rows.find((r) => r.key === 'language');
    expect(language?.type === 'choice' && language.options.map((o) => o.value)).toEqual(['de', 'en']);
    const quality = rows.find((r) => r.key === 'quality');
    expect(quality?.type === 'choice' && quality.options.map((o) => o.value)).toEqual([
      'low',
      'medium',
      'high',
    ]);
    for (const row of rows) {
      expect(row.labelKey).toMatch(/^settings\./);
    }
  });
});