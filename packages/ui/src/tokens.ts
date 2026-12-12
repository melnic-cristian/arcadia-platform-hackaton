// Design tokens: the one place colours, fonts and spacing are defined (DESIGN.md §2–3, Figma "Label tokens" and the Fan
// app styles). Apps import these; no hex value or font name appears in app code.

export const colors = {
  bgBase: '#0B0B10',
  bgSurface: '#15151D',
  bgSurface2: '#22222E',
  bgNav: '#0E0E14',
  borderDefault: '#2C2C38',
  borderStrong: '#3A3A48',
  textPrimary: '#F4F4F6',
  textMuted: '#A1A1AE',
  textSubtle: '#8E8E9C',
  textOnAccent: '#0B0B10',
  textOnLightMuted: '#55556A',
  lightSurface: '#F4F4F6',
  accent: '#D4FF3A',
  accentSoft: '#2A2F14',
  purpleText: '#C4B5FD',
  purpleSurface: '#1A1430',
  purpleBorder: '#3B2C6E',
  purpleStrong: '#2D2252',
  good: '#4ADE80',
  goodSoft: '#13291C',
  warning: '#FBBF24',
  warningSoft: '#2E2410',
  danger: '#FF6B6B',
  dangerSoft: '#2E1416',
  chartCompare: '#6B6B7B',
  overlay: 'rgba(11, 11, 16, 0.72)',
} as const;

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32, 10: 40 } as const;
export const radius = { tag: 6, input: 12, button: 14, card: 16, cardLarge: 20, hero: 24, pill: 999 } as const;

/** Font files in packages/ui/fonts. The family names are the PostScript names, which iOS, Android and web all accept. */
export const fonts = {
  regular: 'Inter-Regular',
  medium: 'Inter-Medium',
  semibold: 'Inter-SemiBold',
  bold: 'Inter-Bold',
  displayMedium: 'SpaceGrotesk-Medium',
  displayBold: 'SpaceGrotesk-Bold',
} as const;

type TextStyle = { fontFamily: string; fontSize: number; lineHeight: number; letterSpacing?: number; textTransform?: 'uppercase' };
const t = (fontFamily: string, fontSize: number, line: number, extra: Partial<TextStyle> = {}): TextStyle => ({ fontFamily, fontSize, lineHeight: Math.round(fontSize * line), ...extra });

/** Fan app text styles (Figma "Fan/…"). */
export const fanType = {
  display: t(fonts.displayBold, 30, 1.1),
  h1: t(fonts.displayBold, 28, 1.15),
  h2: t(fonts.displayBold, 20, 1.2),
  h3: t(fonts.displayMedium, 18, 1.25),
  body: t(fonts.regular, 15, 1.5),
  bodyStrong: t(fonts.semibold, 15, 1.4),
  small: t(fonts.regular, 13, 1.45),
  smallStrong: t(fonts.semibold, 13, 1.4),
  caption: t(fonts.medium, 12, 1.35),
  micro: t(fonts.medium, 11, 1.3),
  button: t(fonts.bold, 15, 1.2),
  overline: t(fonts.semibold, 12, 1.3, { letterSpacing: 0.96, textTransform: 'uppercase' }),
} as const;
export type FanTextVariant = keyof typeof fanType;

/** Label apps text styles (DESIGN.md §3), for Management, Scout and Artist. */
export const labelType = {
  display: t(fonts.displayBold, 30, 1.1),
  h1: t(fonts.displayBold, 26, 1.15),
  h2: t(fonts.displayBold, 20, 1.2),
  h3: t(fonts.displayMedium, 17, 1.25),
  kpi: t(fonts.displayBold, 24, 1.1),
  body: t(fonts.regular, 14, 1.5),
  bodyStrong: t(fonts.semibold, 14, 1.4),
  small: t(fonts.regular, 13, 1.45),
  smallStrong: t(fonts.semibold, 13, 1.4),
  caption: t(fonts.medium, 12, 1.35),
  micro: t(fonts.medium, 11, 1.3),
  button: t(fonts.bold, 14, 1.2),
  overline: t(fonts.semibold, 11, 1.3, { letterSpacing: 0.6, textTransform: 'uppercase' }),
} as const;

/** Breakpoints (ARCHITECTURE §4). */
export const breakpoints = { tablet: 768, desktop: 1024 } as const;
