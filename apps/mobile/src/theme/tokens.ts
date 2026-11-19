export const palette = {
  dark: {
    bg: '#0B0F17',
    surface: '#121826',
    surface2: '#182032',
    border: '#243044',
    text: '#E8EDF5',
    textMuted: '#9AA6B2',
    drop: '#3F8F7A',
    target: '#4C7D9E',
    danger: '#B85C5C',
  },
  light: {
    bg: '#F5F6F8',
    surface: '#FFFFFF',
    surface2: '#EEF1F5',
    border: '#E2E6EC',
    text: '#1A2332',
    textMuted: '#667084',
    drop: '#2F7D68',
    target: '#3D6F8F',
    danger: '#A54E4E',
  },
} as const;

export type Palette = (typeof palette)['dark'] | (typeof palette)['light'];

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
} as const;

export const typography = {
  title: { fontSize: 22, fontWeight: '600' as const },
  body: { fontSize: 16, fontWeight: '400' as const },
  price: {
    fontSize: 28,
    fontWeight: '700' as const,
    fontVariant: ['tabular-nums'] as Array<'tabular-nums'>,
  },
  meta: { fontSize: 13, fontWeight: '400' as const },
};

export const motion = {
  fast: 150,
  base: 180,
  slow: 220,
} as const;

/** Soft, trimmed corners for cards / sheets / modals. */
export const radii = {
  sm: 10,
  md: 14,
  lg: 18,
  sheet: 24,
  pill: 999,
} as const;
