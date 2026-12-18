/**
 * Feedback color palettes. The color-blind variant avoids the red/green axis
 * (white / amber / sky-blue) and keeps every pair separated in luminance so
 * hits stay readable for red-green color vision deficiency.
 */
export interface FeedbackPalette {
  /** Normal hit popup text. */
  hit: string;
  /** Perfect-hit popup text. */
  perfect: string;
  /** Bonus breakdown lines under a popup. */
  bonus: string;
  /** Combo HUD text. */
  combo: string;
  /** Combo HUD bar fill (hex int for Phaser). */
  comboBar: number;
}

export const STANDARD_FEEDBACK: FeedbackPalette = {
  hit: '#f5e9c8',
  perfect: '#ffd766',
  bonus: '#8fd3ff',
  combo: '#ffd766',
  comboBar: 0xffd766,
};

export const COLORBLIND_FEEDBACK: FeedbackPalette = {
  hit: '#ffffff',
  perfect: '#ffb000',
  bonus: '#56b4e9',
  combo: '#ffb000',
  comboBar: 0xffb000,
};

export function feedbackPalette(colorblind: boolean): FeedbackPalette {
  return colorblind ? COLORBLIND_FEEDBACK : STANDARD_FEEDBACK;
}