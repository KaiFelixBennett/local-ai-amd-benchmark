import { describe, expect, it } from 'vitest';
import {
  DEFAULT_KEY_BINDINGS,
  keyLabel,
  normalizeKeyBindings,
} from './keybindings';

describe('DEFAULT_KEY_BINDINGS', () => {
  it('matches the documented defaults', () => {
    expect(DEFAULT_KEY_BINDINGS).toEqual({ reload: 'KeyR', pause: 'KeyP', fullscreen: 'KeyF' });
  });
});

describe('keyLabel', () => {
  it('strips the Key and Digit prefixes', () => {
    expect(keyLabel('KeyR')).toBe('R');
    expect(keyLabel('KeyA')).toBe('A');
    expect(keyLabel('Digit1')).toBe('1');
    expect(keyLabel('Digit0')).toBe('0');
  });

  it('maps well-known special codes', () => {
    expect(keyLabel('Escape')).toBe('Esc');
    expect(keyLabel('Space')).toBe('Space');
    expect(keyLabel('Enter')).toBe('Enter');
    expect(keyLabel('NumpadEnter')).toBe('Num Enter');
    expect(keyLabel('ArrowUp')).toBe('Up');
    expect(keyLabel('ShiftLeft')).toBe('L-Shift');
  });

  it('passes unknown codes through unchanged', () => {
    expect(keyLabel('F13')).toBe('F13');
    expect(keyLabel('Weird')).toBe('Weird');
  });
});

describe('normalizeKeyBindings', () => {
  it('fills every field with its default for missing or non-object input', () => {
    expect(normalizeKeyBindings(undefined)).toEqual(DEFAULT_KEY_BINDINGS);
    expect(normalizeKeyBindings(null)).toEqual(DEFAULT_KEY_BINDINGS);
    expect(normalizeKeyBindings('KeyR')).toEqual(DEFAULT_KEY_BINDINGS);
    expect(normalizeKeyBindings(42)).toEqual(DEFAULT_KEY_BINDINGS);
  });

  it('accepts valid code-style strings', () => {
    const result = normalizeKeyBindings({ reload: 'KeyT', pause: 'Escape', fullscreen: 'F11' });
    expect(result).toEqual({ reload: 'KeyT', pause: 'Escape', fullscreen: 'F11' });
  });

  it('falls back per field for wrong-typed or malformed values', () => {
    const result = normalizeKeyBindings({
      reload: 7,
      pause: 'has space',
      fullscreen: 'KeyG',
    });
    expect(result).toEqual({ reload: 'KeyR', pause: 'KeyP', fullscreen: 'KeyG' });
  });

  it('rejects empty and over-long strings', () => {
    const result = normalizeKeyBindings({ reload: '', pause: 'x'.repeat(25), fullscreen: 'KeyK' });
    expect(result.reload).toBe(DEFAULT_KEY_BINDINGS.reload);
    expect(result.pause).toBe(DEFAULT_KEY_BINDINGS.pause);
    expect(result.fullscreen).toBe('KeyK');
  });
});