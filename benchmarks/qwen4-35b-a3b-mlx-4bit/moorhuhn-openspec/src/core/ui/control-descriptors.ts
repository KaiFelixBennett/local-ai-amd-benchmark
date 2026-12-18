/** Pure descriptor→control mapping for settings rows (no Phaser dependency). */
import type { Settings } from '../save/schema';
import type { SettingsRow, SettingsSection } from './settings-rows';

export interface ControlDescriptor {
  key: keyof Settings;
  kind: 'slider' | 'toggle' | 'choice' | 'keybind';
  labelKey: string;
  section: SettingsSection;
}

export function controlDescriptors(rows: readonly SettingsRow[]): ControlDescriptor[] {
  return rows.map((row) => ({
    key: row.key,
    kind: row.type,
    labelKey: row.labelKey,
    section: row.section,
  }));
}