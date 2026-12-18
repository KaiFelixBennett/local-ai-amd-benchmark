import Phaser from 'phaser';
import type { SettingsStore } from '../../core/save/settings-store';

/**
 * Subscribes `onChange` to a scene, fires `rebuild` when the language
 * setting changes, and unsubscribes automatically on scene shutdown.
 */
export function watchLanguage(
  scene: Phaser.Scene,
  settings: SettingsStore,
  rebuild: () => void,
): void {
  const unsubscribe = settings.onChange((_settings, changed) => {
    if (changed.includes('language')) rebuild();
  });
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, unsubscribe, scene);
}