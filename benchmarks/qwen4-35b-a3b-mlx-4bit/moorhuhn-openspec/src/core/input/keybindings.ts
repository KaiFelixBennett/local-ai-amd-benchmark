/** Pure key-binding model: defaults, display labels, and load-time validation. */

export type KeyAction = 'reload' | 'pause' | 'fullscreen';

/** Bindings store DOM `KeyboardEvent.code` values (layout-independent). */
export interface KeyBindings {
  reload: string;
  pause: string;
  fullscreen: string;
}

export const KEY_ACTIONS: readonly KeyAction[] = ['reload', 'pause', 'fullscreen'];

export const DEFAULT_KEY_BINDINGS: KeyBindings = {
  reload: 'KeyR',
  pause: 'KeyP',
  fullscreen: 'KeyF',
};

const CODE_PATTERN = /^[A-Za-z0-9]{1,24}$/;

const LABELS: Record<string, string> = {
  Escape: 'Esc',
  Space: 'Space',
  Enter: 'Enter',
  NumpadEnter: 'Num Enter',
  Backspace: 'Backspace',
  Tab: 'Tab',
  CapsLock: 'Caps',
  ArrowUp: 'Up',
  ArrowDown: 'Down',
  ArrowLeft: 'Left',
  ArrowRight: 'Right',
  ShiftLeft: 'L-Shift',
  ShiftRight: 'R-Shift',
  ControlLeft: 'L-Ctrl',
  ControlRight: 'R-Ctrl',
  AltLeft: 'L-Alt',
  AltRight: 'R-Alt',
};

/** Short display label for a key code; unknown codes pass through. */
export function keyLabel(code: string): string {
  if (LABELS[code] !== undefined) return LABELS[code] ?? code;
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  if (code.startsWith('Numpad')) return `Num ${code.slice(6)}`;
  return code;
}

/**
 * Validates a loaded `keyBindings` value per field: only non-empty
 * alphanumeric code-style strings are accepted; every other value falls back
 * to the default for that action independently.
 */
export function normalizeKeyBindings(value: unknown): KeyBindings {
  const source = (typeof value === 'object' && value !== null ? value : {}) as Record<string, unknown>;
  const pick = (action: KeyAction): string => {
    const candidate = source[action];
    return typeof candidate === 'string' && CODE_PATTERN.test(candidate)
      ? candidate
      : DEFAULT_KEY_BINDINGS[action];
  };
  return {
    reload: pick('reload'),
    pause: pick('pause'),
    fullscreen: pick('fullscreen'),
  };
}