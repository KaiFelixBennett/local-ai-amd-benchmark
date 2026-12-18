import { describe, expect, it } from 'vitest';
import {
  COLORBLIND_FEEDBACK,
  STANDARD_FEEDBACK,
  feedbackPalette,
} from './palette';

describe('feedbackPalette', () => {
  it('returns the standard palette when color-blind mode is off', () => {
    expect(feedbackPalette(false)).toBe(STANDARD_FEEDBACK);
  });

  it('returns the color-blind palette when color-blind mode is on', () => {
    expect(feedbackPalette(true)).toBe(COLORBLIND_FEEDBACK);
  });

  it('uses a different hue axis for perfect and hit feedback', () => {
    expect(COLORBLIND_FEEDBACK.perfect).not.toBe(STANDARD_FEEDBACK.perfect);
    expect(COLORBLIND_FEEDBACK.hit).not.toBe(STANDARD_FEEDBACK.hit);
    expect(COLORBLIND_FEEDBACK.bonus).not.toBe(STANDARD_FEEDBACK.bonus);
    expect(COLORBLIND_FEEDBACK.combo).not.toBe(STANDARD_FEEDBACK.combo);
  });

  it('keeps color-blind feedback colors distinct from each other', () => {
    const colors = [
      COLORBLIND_FEEDBACK.hit,
      COLORBLIND_FEEDBACK.perfect,
      COLORBLIND_FEEDBACK.bonus,
    ];
    expect(new Set(colors).size).toBe(colors.length);
  });
});