import { describe, it, expect } from 'vitest';
import { clampSettings } from '../src/core/settings';
import { DEFAULT_SETTINGS } from '../src/core/config';

describe('clampSettings', () => {
  it('returns defaults for empty input', () => {
    const s = clampSettings(null);
    expect(s.defaultMode).toBe(DEFAULT_SETTINGS.defaultMode);
    expect(s.quality).toBe(DEFAULT_SETTINGS.quality);
  });

  it('clamps volumes to [0,1]', () => {
    const s = clampSettings({ masterVolume: 5, musicVolume: -1, sfxVolume: 0.5 });
    expect(s.masterVolume).toBe(1);
    expect(s.musicVolume).toBe(0);
    expect(s.sfxVolume).toBe(0.5);
  });

  it('clamps crosshair size to range', () => {
    const s = clampSettings({ crosshairSize: 99 });
    expect(s.crosshairSize).toBeLessThanOrEqual(2);
  });

  it('rejects invalid modes and maps silently', () => {
    const s = clampSettings({ defaultMode: 'nonsense', defaultMap: 'nowhere' });
    expect(s.defaultMode).toBe(DEFAULT_SETTINGS.defaultMode);
    expect(s.defaultMap).toBe(DEFAULT_SETTINGS.defaultMap);
  });

  it('accepts valid values', () => {
    const s = clampSettings({ defaultMode: 'blitz', defaultMap: 'cliffs', quality: 'low', language: 'de' });
    expect(s.defaultMode).toBe('blitz');
    expect(s.defaultMap).toBe('cliffs');
    expect(s.quality).toBe('low');
    expect(s.language).toBe('de');
  });

  it('coerces invalid quality to default', () => {
    const s = clampSettings({ quality: 'ultra' });
    expect(s.quality).toBe(DEFAULT_SETTINGS.quality);
  });
});
