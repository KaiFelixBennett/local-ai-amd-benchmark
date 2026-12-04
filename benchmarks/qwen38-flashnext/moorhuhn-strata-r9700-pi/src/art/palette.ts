/** Colour helpers: shading, mixing and colour-vision-deficiency simulation. */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

export function hexToRgb(hex: string): Rgb {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full.slice(0, 6), 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp255 = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `#${[clamp255(r), clamp255(g), clamp255(b)].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  return rgbToHex({
    r: A.r + (B.r - A.r) * t,
    g: A.g + (B.g - A.g) * t,
    b: A.b + (B.b - A.b) * t,
  });
}

export function shade(hex: string, amount: number): string {
  return amount >= 0 ? mix(hex, '#ffffff', amount) : mix(hex, '#000000', -amount);
}

export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r},${g},${b},${Math.max(0, Math.min(1, alpha))})`;
}

export type ColorblindMode = 'off' | 'deuteranopia' | 'protanopia' | 'tritanopia';

/** Brettel/Viénot style linear approximations, used for the accessibility mode. */
const MATRICES: Record<Exclude<ColorblindMode, 'off'>, number[]> = {
  deuteranopia: [0.625, 0.375, 0, 0.7, 0.3, 0, 0, 0.3, 0.7],
  protanopia: [0.567, 0.433, 0, 0.558, 0.442, 0, 0, 0.242, 0.758],
  tritanopia: [0.95, 0.05, 0, 0, 0.433, 0.567, 0, 0.475, 0.525],
};

export function simulateColorblind(hex: string, mode: ColorblindMode): string {
  if (mode === 'off') return hex;
  const matrix = MATRICES[mode];
  const { r, g, b } = hexToRgb(hex);
  return rgbToHex({
    r: r * matrix[0] + g * matrix[1] + b * matrix[2],
    g: r * matrix[3] + g * matrix[4] + b * matrix[5],
    b: r * matrix[6] + g * matrix[7] + b * matrix[8],
  });
}

/** Palette applied to every generated texture so the accessibility mode is real. */
export interface ArtPalette {
  mode: ColorblindMode;
  color(hex: string): string;
}

export function createArtPalette(mode: ColorblindMode): ArtPalette {
  return {
    mode,
    color: (hex: string) => simulateColorblind(hex, mode),
  };
}
