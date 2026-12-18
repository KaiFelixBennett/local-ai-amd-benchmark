import { describe, expect, it } from 'vitest';
import { defaultSettings } from '../save/schema';
import { controlDescriptors } from './control-descriptors';
import { settingsRows } from './settings-rows';

describe('controlDescriptors', () => {
  it('maps every settings row to exactly one control', () => {
    const rows = settingsRows(defaultSettings());
    const descriptors = controlDescriptors(rows);
    expect(descriptors).toHaveLength(rows.length);
    expect(descriptors.map((d) => d.key)).toEqual(rows.map((r) => r.key));
  });

  it('preserves the control kind of each row', () => {
    const rows = settingsRows(defaultSettings());
    const descriptors = controlDescriptors(rows);
    rows.forEach((row, index) => {
      const descriptor = descriptors[index];
      expect(descriptor?.kind).toBe(row.type);
      expect(descriptor?.labelKey).toBe(row.labelKey);
      expect(descriptor?.section).toBe(row.section);
    });
  });

  it('covers sliders, toggles, choices and keybinds', () => {
    const kinds = controlDescriptors(settingsRows(defaultSettings())).map((d) => d.kind);
    expect(kinds.filter((k) => k === 'slider')).toHaveLength(7);
    expect(kinds.filter((k) => k === 'toggle')).toHaveLength(4);
    expect(kinds.filter((k) => k === 'choice')).toHaveLength(3);
    expect(kinds.filter((k) => k === 'keybind')).toHaveLength(3);
  });

  it('exposes the current key code on every keybind row', () => {
    const rows = settingsRows(defaultSettings()).filter((r) => r.type === 'keybind');
    expect(rows.map((r) => (r.type === 'keybind' ? r.value : null))).toEqual([
      'KeyR',
      'KeyP',
      'KeyF',
    ]);
    expect(rows.map((r) => (r.type === 'keybind' ? r.action : null))).toEqual([
      'reload',
      'pause',
      'fullscreen',
    ]);
  });
});