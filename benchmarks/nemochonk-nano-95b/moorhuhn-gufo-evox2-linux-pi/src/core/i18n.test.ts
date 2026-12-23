import { describe, expect, it } from 'vitest';
import { translate } from './i18n';

describe('Lokalisierung', () => {
  it('nutzt deutsche Fallbacks für fehlende Schlüssels', () => {
    expect(translate('en', 'target.moor')).toBe('Fenflitter');
    expect(translate('en', 'not.a.key', 'Fallback')).toBe('Fallback');
    expect(translate('de', 'not.a.key')).toBe('not.a.key');
  });
});
