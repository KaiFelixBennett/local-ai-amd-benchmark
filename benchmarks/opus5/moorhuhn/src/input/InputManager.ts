/**
 * Keyboard action mapping with rebinding support. Pointer and gamepad input
 * are handled by the game scene; this class owns the configurable key bindings.
 */
import type { ActionId, Settings } from '../save/schema';

type ActionHandler = (action: ActionId, event: KeyboardEvent) => void;

export class InputManager {
  private readonly getSettings: () => Settings;
  private readonly down = new Set<string>();
  private readonly handlers = new Set<ActionHandler>();
  private capture: ((code: string) => void) | null = null;
  private target: Window | null = null;

  constructor(getSettings: () => Settings) {
    this.getSettings = getSettings;
  }

  attach(target: Window): void {
    this.detach();
    this.target = target;
    target.addEventListener('keydown', this.onKeyDown);
    target.addEventListener('keyup', this.onKeyUp);
    target.addEventListener('blur', this.onBlur);
  }

  detach(): void {
    if (!this.target) return;
    this.target.removeEventListener('keydown', this.onKeyDown);
    this.target.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('blur', this.onBlur);
    this.target = null;
    this.down.clear();
  }

  /** Subscribe to action presses. */
  onAction(handler: ActionHandler): () => void {
    this.handlers.add(handler);
    return () => this.handlers.delete(handler);
  }

  isActionDown(action: ActionId): boolean {
    return this.getSettings().keybinds[action].some((code) => this.down.has(code));
  }

  actionForCode(code: string): ActionId | null {
    const binds = this.getSettings().keybinds;
    for (const action of Object.keys(binds) as ActionId[]) {
      if (binds[action].includes(code)) return action;
    }
    return null;
  }

  /** Capture the next key press (for rebinding). Escape cancels with ''. */
  captureNextKey(callback: (code: string) => void): void {
    this.capture = callback;
  }

  get capturing(): boolean {
    return this.capture !== null;
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (this.capture) {
      event.preventDefault();
      const cb = this.capture;
      this.capture = null;
      cb(event.code === 'Escape' ? '' : event.code);
      return;
    }
    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA')
    ) {
      if (event.code !== 'Escape') return;
    }
    const action = this.actionForCode(event.code);
    if (action && ['fire', 'panLeft', 'panRight', 'reload'].includes(action)) event.preventDefault();
    if (event.repeat) return;
    this.down.add(event.code);
    if (action) for (const h of this.handlers) h(action, event);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.down.delete(event.code);
  };

  private readonly onBlur = (): void => {
    this.down.clear();
  };
}

/** Human readable label for a KeyboardEvent.code. */
export function keyLabel(code: string): string {
  if (!code) return '—';
  if (code.startsWith('Key')) return code.slice(3);
  if (code.startsWith('Digit')) return code.slice(5);
  const map: Record<string, string> = {
    Space: 'Space',
    Escape: 'Esc',
    ArrowLeft: '←',
    ArrowRight: '→',
    ArrowUp: '↑',
    ArrowDown: '↓',
    ShiftLeft: 'Shift',
    ShiftRight: 'Shift R',
    ControlLeft: 'Ctrl',
    ControlRight: 'Ctrl R',
    AltLeft: 'Alt',
    Enter: 'Enter',
    Tab: 'Tab',
    Backspace: '⌫',
  };
  return map[code] ?? code;
}
