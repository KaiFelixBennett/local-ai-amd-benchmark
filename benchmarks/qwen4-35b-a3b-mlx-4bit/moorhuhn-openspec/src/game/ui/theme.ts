/** Shared palette and typography for all menu/UI views. */
export const THEME = {
  bg: 0x0b0e14,
  bgAlpha: 0.92,
  panelBg: 0x131a26,
  panelBorder: 0x2a3648,
  text: '#e8d9b0',
  textHex: 0xe8d9b0,
  accent: '#ffd766',
  accentHex: 0xffd766,
  good: '#9ad1a0',
  goodHex: 0x9ad1a0,
  warn: '#ff9d4d',
  muted: '#8fa3bf',
  buttonBg: 0x1c2534,
  buttonHover: 0x2a3648,
  buttonPressed: 0x121824,
  fontFamily: 'monospace',
} as const;

export const FONT = {
  title: { fontFamily: THEME.fontFamily, fontSize: '52px', color: THEME.accent },
  subtitle: { fontFamily: THEME.fontFamily, fontSize: '20px', color: THEME.muted },
  heading: { fontFamily: THEME.fontFamily, fontSize: '28px', color: THEME.text },
  body: { fontFamily: THEME.fontFamily, fontSize: '18px', color: THEME.text },
  small: { fontFamily: THEME.fontFamily, fontSize: '14px', color: THEME.muted },
  button: { fontFamily: THEME.fontFamily, fontSize: '22px', color: THEME.text },
} as const;