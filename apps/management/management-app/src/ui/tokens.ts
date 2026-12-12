/** DESIGN.md §2 "Label tokens"; fonts are the shared files in packages/ui/fonts (linked with `npm run fonts`). */
export const colors = {
  bg: '#0B0B10', surface: '#15151D', surface2: '#22222E', nav: '#0E0E14', border: '#2C2C38', borderStrong: '#3A3A48',
  text: '#F4F4F6', muted: '#A1A1AE', subtle: '#8E8E9C', onAccent: '#0B0B10', accent: '#D4FF3A', accentSoft: '#2A2F14',
  purpleText: '#C4B5FD', purpleSurface: '#1A1430', purpleBorder: '#3B2C6E', good: '#4ADE80', goodSoft: '#13291C',
  warning: '#FBBF24', warningSoft: '#2E2410', danger: '#FF6B6B', dangerSoft: '#2E1416', compare: '#6B6B7B',
} as const;
export const fonts = {
  regular: 'Inter-Regular', medium: 'Inter-Medium', semibold: 'Inter-SemiBold', bold: 'Inter-Bold',
  displayBold: 'SpaceGrotesk-Bold', displayMedium: 'SpaceGrotesk-Medium',
} as const;
export const radius = { card: 16, control: 12, small: 8, chip: 999, tag: 6 } as const;
