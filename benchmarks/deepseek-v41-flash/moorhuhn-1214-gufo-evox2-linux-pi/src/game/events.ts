import type { HudSnapshot, RoundSummary } from '../core/types';

export const GAME_EVENT_HUD = 'mm:hud';
export const GAME_EVENT_BANNER = 'mm:banner';
export const GAME_EVENT_TOAST = 'mm:toast';
export const GAME_EVENT_ROUND_SUMMARY = 'mm:round-summary';
export const GAME_EVENT_TUTORIAL_DONE = 'mm:tutorial-done';

export interface BannerPayload {
  titleKey: string;
  subtitleKey?: string;
  subtitleVars?: Record<string, string | number>;
  accent?: string;
  icon?: string;
}

export interface ToastPayload {
  textKey?: string;
  text?: string;
  vars?: Record<string, string | number>;
  icon?: string;
  accent?: string;
}

export interface TutorialDonePayload {
  hits: number;
  reloads: number;
}

export type HudPayload = HudSnapshot;
export type RoundSummaryPayload = RoundSummary;
