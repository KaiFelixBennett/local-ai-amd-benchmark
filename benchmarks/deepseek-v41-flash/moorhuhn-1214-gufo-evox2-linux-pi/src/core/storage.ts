import { STORAGE_KEY } from '../config/constants';
import { detectBrowserLanguage } from '../i18n';
import { createDefaultSave, migrateSave } from './save';
import type { LanguageCode, SaveData } from './types';

function storage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadSave(fallbackLanguage?: LanguageCode): SaveData {
  const language = fallbackLanguage ?? detectBrowserLanguage();
  const store = storage();
  if (!store) return createDefaultSave(language);
  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave(language);
    return migrateSave(JSON.parse(raw) as unknown, language);
  } catch (error) {
    console.warn('Moorland Mayhem: Save konnte nicht gelesen werden, verwende Standardwerte.', error);
    return createDefaultSave(language);
  }
}

export function persistSave(save: SaveData): void {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch (error) {
    console.warn('Moorland Mayhem: Save konnte nicht geschrieben werden.', error);
  }
}

export function clearSave(): void {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(STORAGE_KEY);
  } catch {
    /* Speicher nicht verfügbar */
  }
}
