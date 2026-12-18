import Phaser from 'phaser';
import { keyLabel, type KeyAction } from '../../core/input/keybindings';
import type { Localization } from '../../core/i18n/localization';
import type { Settings } from '../../core/save/schema';
import type { SettingsStore } from '../../core/save/settings-store';
import {
  settingsRows,
  type SettingsRow,
  type SettingsSection,
} from '../../core/ui/settings-rows';
import type { AudioSystem } from '../audio/AudioSystem';
import { MenuButton } from './MenuButton';
import { Slider } from './Slider';
import { Toggle } from './Toggle';
import { FONT, THEME } from './theme';

export { controlDescriptors, type ControlDescriptor } from '../../core/ui/control-descriptors';

export interface SettingsPanelOptions {
  settings: SettingsStore;
  i18n: Localization;
  /** Short-lived engine for menu clicks; volume binding runs through the store. */
  audio?: AudioSystem;
  /** Invoked after the language setting changed, before the panel rebuilds. */
  onLanguageChanged?: (language: Settings['language']) => void;
  /**
   * When set, the panel becomes scrollable: wheel input scrolls the content
   * and rows outside the viewport height are culled instead of clipped
   * (geometry masks are unreliable in this renderer, so culling is used).
   */
  viewportHeight?: number;
}

export interface SettingsPanel {
  container: Phaser.GameObjects.Container;
  /** Re-renders every label and control value (after a language switch). */
  rebuild(): void;
  destroy(): void;
}

const LABEL_X = -360;
const CONTROL_X = 200;
export const ROW_HEIGHT = 52;
export const SECTION_GAP = 30;

interface RowGroup {
  objects: (Phaser.GameObjects.GameObject & { visible: boolean })[];
  y0: number;
  y1: number;
}

/**
 * Builds every settings control from the pure `settingsRows` descriptors and
 * binds changes live to the `SettingsStore`. Volume sliders reach a running
 * `AudioSystem` through the store's existing change subscription.
 */
export function buildSettingsPanel(
  scene: Phaser.Scene,
  parent: Phaser.GameObjects.Container,
  options: SettingsPanelOptions,
): SettingsPanel {
  const container = scene.add.container(0, 0);
  parent.add(container);
  const content = scene.add.container(0, 0);
  container.add(content);

  const groups: RowGroup[] = [];
  let totalHeight = 0;
  let scrollY = 0;
  let disposed = false;

  function maxScroll(): number {
    if (options.viewportHeight === undefined) return 0;
    return Math.max(0, totalHeight - options.viewportHeight);
  }

  function applyScroll(): void {
    content.y = -scrollY;
    if (options.viewportHeight === undefined) return;
    const height = options.viewportHeight;
    for (const group of groups) {
      const visible = group.y1 - scrollY > 0 && group.y0 - scrollY < height;
      for (const object of group.objects) object.visible = visible;
    }
  }

  function onWheel(
    _pointer: Phaser.Input.Pointer,
    _gameObjects: Phaser.GameObjects.GameObject[],
    _deltaX: number,
    deltaY: number,
  ): void {
    if (disposed || options.viewportHeight === undefined) return;
    scrollY = Phaser.Math.Clamp(scrollY + deltaY * 0.6, 0, maxScroll());
    applyScroll();
  }

  if (options.viewportHeight !== undefined) {
    scene.input.on(Phaser.Input.Events.POINTER_WHEEL, onWheel);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      scene.input.off(Phaser.Input.Events.POINTER_WHEEL, onWheel);
    });
  }

  // --- Key-bind capture state -------------------------------------------------
  // Only one capture may run at a time; the capture-phase window listener
  // intercepts the next keydown before any gameplay handler sees it.
  let captureButton: MenuButton | null = null;
  let captureListener: ((event: KeyboardEvent) => void) | null = null;

  function endCapture(): void {
    if (captureListener !== null) {
      window.removeEventListener('keydown', captureListener, true);
      captureListener = null;
    }
    if (captureButton !== null) {
      captureButton.setLabel(keyLabel(currentBinding(captureButton)));
      captureButton = null;
    }
  }

  /** Reads the live binding for a captured button from the store. */
  function currentBinding(button: MenuButton): string {
    for (const row of settingsRows(options.settings.settings)) {
      if (row.type === 'keybind' && button === keybindButtons.get(row.action)) {
        return row.value;
      }
    }
    return '';
  }

  const keybindButtons = new Map<KeyAction, MenuButton>();

  function startCapture(row: Extract<SettingsRow, { type: 'keybind' }>, button: MenuButton): void {
    endCapture();
    captureButton = button;
    button.setLabel(options.i18n.t('settings.pressKey'));
    captureListener = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const code = event.code;
      endCapture();
      if (code === 'Escape') return; // cancel keeps the previous binding
      const bindings = { ...options.settings.settings.keyBindings, [row.action]: code };
      options.settings.set({ keyBindings: bindings });
      build();
    };
    window.addEventListener('keydown', captureListener, true);
  }

  function build(): void {
    endCapture();
    keybindButtons.clear();
    content.removeAll(true);
    groups.length = 0;
    const rows = settingsRows(options.settings.settings);
    let y = 0;
    let lastSection: SettingsSection | null = null;

    for (const row of rows) {
      if (row.section !== lastSection) {
        const header = scene.add.text(LABEL_X, y, options.i18n.t(`settings.${row.section}`), {
          ...FONT.small,
          color: THEME.accent,
        });
        content.add(header);
        groups.push({ objects: [header], y0: y, y1: y + SECTION_GAP });
        y += SECTION_GAP;
        lastSection = row.section;
      }

      const label = scene.add.text(LABEL_X, y + ROW_HEIGHT / 2, options.i18n.t(row.labelKey), FONT.body)
        .setOrigin(0, 0.5);
      content.add(label);
      const controls: RowGroup['objects'] = [label];

      switch (row.type) {
        case 'slider': {
          const slider = new Slider(scene, CONTROL_X + 120, y + ROW_HEIGHT / 2, 260, {
            min: row.min,
            max: row.max,
            step: row.step,
            value: row.value,
            percent: row.percent,
            audio: options.audio,
            onChange: (value) => options.settings.set({ [row.key]: value } as Partial<Settings>),
          });
          content.add(slider);
          controls.push(slider);
          break;
        }
        case 'toggle': {
          const toggle = new Toggle(scene, CONTROL_X + 150, y + ROW_HEIGHT / 2, {
            value: row.value,
            audio: options.audio,
            onChange: (value) => options.settings.set({ [row.key]: value } as Partial<Settings>),
          });
          content.add(toggle);
          controls.push(toggle);
          break;
        }
        case 'keybind': {
          const button = new MenuButton(scene, CONTROL_X + 150, y + ROW_HEIGHT / 2, keyLabel(row.value), {
            width: 220,
            height: 40,
            audio: options.audio,
            onPress: () => startCapture(row, button),
          });
          content.add(button);
          controls.push(button);
          keybindButtons.set(row.action, button);
          break;
        }
        case 'choice': {
          const button = new MenuButton(scene, CONTROL_X + 150, y + ROW_HEIGHT / 2, optionLabel(row), {
            width: 220,
            height: 40,
            audio: options.audio,
            onPress: () => {
              const next = nextOption(row);
              options.settings.set({ [row.key]: next } as Partial<Settings>);
              if (row.key === 'language') {
                options.onLanguageChanged?.(next as Settings['language']);
              }
              build();
            },
          });
          content.add(button);
          controls.push(button);
          break;
        }
      }
      groups.push({ objects: controls, y0: y, y1: y + ROW_HEIGHT });
      y += ROW_HEIGHT;
    }
    totalHeight = y;
    scrollY = Phaser.Math.Clamp(scrollY, 0, maxScroll());
    applyScroll();
  }

  function optionLabel(row: Extract<SettingsRow, { type: 'choice' }>): string {
    const option = row.options.find((o) => o.value === row.value) ?? row.options[0];
    return option ? options.i18n.t(option.labelKey) : row.value;
  }

  function nextOption(row: Extract<SettingsRow, { type: 'choice' }>): string {
    const index = row.options.findIndex((o) => o.value === row.value);
    const next = row.options[(index + 1) % row.options.length];
    return next ? next.value : row.value;
  }

  build();

  return {
    container,
    rebuild: build,
    destroy: () => {
      disposed = true;
      endCapture();
      if (options.viewportHeight !== undefined) {
        scene.input.off(Phaser.Input.Events.POINTER_WHEEL, onWheel);
      }
      container.destroy();
    },
  };
}