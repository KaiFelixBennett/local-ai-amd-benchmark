/** Pure view-model descriptors for every settings control. */
import type { KeyAction } from '../input/keybindings';
import type { Settings } from '../save/schema';

export type SettingsSection = 'audio' | 'video' | 'accessibility' | 'general';

export interface SettingsRowBase {
  key: keyof Settings;
  labelKey: string;
  section: SettingsSection;
}

export interface SliderRow extends SettingsRowBase {
  type: 'slider';
  min: number;
  max: number;
  step: number;
  /** Render the value as a percentage (volumes, shake, particles). */
  percent: boolean;
  value: number;
}

export interface ToggleRow extends SettingsRowBase {
  type: 'toggle';
  value: boolean;
}

export interface ChoiceOption {
  value: string;
  labelKey: string;
}

export interface ChoiceRow extends SettingsRowBase {
  type: 'choice';
  options: readonly ChoiceOption[];
  value: string;
}

export interface KeybindRow extends SettingsRowBase {
  type: 'keybind';
  action: KeyAction;
  /** DOM `event.code` of the currently bound key. */
  value: string;
}

export type SettingsRow = SliderRow | ToggleRow | ChoiceRow | KeybindRow;

/** Fixed palette offered for the crosshair tint. */
export const CROSSHAIR_COLORS: readonly ChoiceOption[] = [
  { value: '#f5e9c8', labelKey: 'settings.crosshairColor.cream' },
  { value: '#ffffff', labelKey: 'settings.crosshairColor.white' },
  { value: '#ffd766', labelKey: 'settings.crosshairColor.gold' },
  { value: '#9ad1a0', labelKey: 'settings.crosshairColor.green' },
  { value: '#8fd3ff', labelKey: 'settings.crosshairColor.blue' },
  { value: '#ff9d9d', labelKey: 'settings.crosshairColor.red' },
];

function volumeSlider(key: keyof Settings, labelKey: string, value: number): SliderRow {
  return { key, labelKey, section: 'audio', type: 'slider', min: 0, max: 1, step: 0.05, percent: true, value };
}

/** One descriptor per `Settings` field, in display order. */
export function settingsRows(settings: Settings): SettingsRow[] {
  return [
    {
      key: 'language',
      labelKey: 'settings.language',
      section: 'general',
      type: 'choice',
      options: [
        { value: 'de', labelKey: 'settings.language.de' },
        { value: 'en', labelKey: 'settings.language.en' },
      ],
      value: settings.language,
    },
    {
      key: 'keyBindings',
      labelKey: 'settings.keyReload',
      section: 'general',
      type: 'keybind',
      action: 'reload',
      value: settings.keyBindings.reload,
    },
    {
      key: 'keyBindings',
      labelKey: 'settings.keyPause',
      section: 'general',
      type: 'keybind',
      action: 'pause',
      value: settings.keyBindings.pause,
    },
    {
      key: 'keyBindings',
      labelKey: 'settings.keyFullscreen',
      section: 'general',
      type: 'keybind',
      action: 'fullscreen',
      value: settings.keyBindings.fullscreen,
    },
    volumeSlider('masterVolume', 'settings.master', settings.masterVolume),
    volumeSlider('musicVolume', 'settings.music', settings.musicVolume),
    volumeSlider('sfxVolume', 'settings.sfx', settings.sfxVolume),
    volumeSlider('ambientVolume', 'settings.ambient', settings.ambientVolume),
    {
      key: 'quality',
      labelKey: 'settings.quality',
      section: 'video',
      type: 'choice',
      options: [
        { value: 'low', labelKey: 'settings.quality.low' },
        { value: 'medium', labelKey: 'settings.quality.medium' },
        { value: 'high', labelKey: 'settings.quality.high' },
      ],
      value: settings.quality,
    },
    {
      key: 'screenShake',
      labelKey: 'settings.screenShake',
      section: 'video',
      type: 'slider',
      min: 0,
      max: 1,
      step: 0.05,
      percent: true,
      value: settings.screenShake,
    },
    {
      key: 'particleDensity',
      labelKey: 'settings.particleDensity',
      section: 'video',
      type: 'slider',
      min: 0,
      max: 1,
      step: 0.05,
      percent: true,
      value: settings.particleDensity,
    },
    {
      key: 'crosshairSize',
      labelKey: 'settings.crosshairSize',
      section: 'video',
      type: 'slider',
      min: 0.5,
      max: 2,
      step: 0.1,
      percent: false,
      value: settings.crosshairSize,
    },
    {
      key: 'crosshairColor',
      labelKey: 'settings.crosshairColor',
      section: 'video',
      type: 'choice',
      options: CROSSHAIR_COLORS,
      value: settings.crosshairColor,
    },
    {
      key: 'colorblindMode',
      labelKey: 'settings.colorblind',
      section: 'accessibility',
      type: 'toggle',
      value: settings.colorblindMode,
    },
    {
      key: 'reducedMotion',
      labelKey: 'settings.reducedMotion',
      section: 'accessibility',
      type: 'toggle',
      value: settings.reducedMotion,
    },
    {
      key: 'reducedFlashes',
      labelKey: 'settings.reducedFlashes',
      section: 'accessibility',
      type: 'toggle',
      value: settings.reducedFlashes,
    },
    {
      key: 'highContrastHits',
      labelKey: 'settings.highContrastHits',
      section: 'accessibility',
      type: 'toggle',
      value: settings.highContrastHits,
    },
  ];
}