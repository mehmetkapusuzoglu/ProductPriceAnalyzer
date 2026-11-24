import { Platform, type TextStyle } from 'react-native';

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
    nearTarget: '#C4A35A',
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
    nearTarget: '#A8893A',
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

/** Display / price faces — system fonts with character, no custom asset linking. */
const displayFont = Platform.select({
  ios: 'AvenirNext-DemiBold',
  android: 'sans-serif-condensed',
  default: undefined,
});

const priceFont = Platform.select({
  ios: 'AvenirNext-Bold',
  android: 'sans-serif-medium',
  default: undefined,
});

export const typography = {
  display: {
    fontSize: 26,
    fontWeight: '700' as const,
    fontFamily: displayFont,
    letterSpacing: 0.3,
  } satisfies TextStyle,
  title: {
    fontSize: 22,
    fontWeight: '600' as const,
    fontFamily: displayFont,
  } satisfies TextStyle,
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
  } satisfies TextStyle,
  price: {
    fontSize: 28,
    fontWeight: '700' as const,
    fontFamily: priceFont,
    fontVariant: ['tabular-nums'] as Array<'tabular-nums'>,
    letterSpacing: -0.4,
  } satisfies TextStyle,
  priceSm: {
    fontSize: 20,
    fontWeight: '700' as const,
    fontFamily: priceFont,
    fontVariant: ['tabular-nums'] as Array<'tabular-nums'>,
  } satisfies TextStyle,
  meta: {
    fontSize: 13,
    fontWeight: '400' as const,
  } satisfies TextStyle,
};

export const motion = {
  fast: 100,
  base: 140,
  slow: 180,
} as const;

/** Soft, trimmed corners for cards / sheets / modals. */
export const radii = {
  sm: 10,
  md: 14,
  lg: 18,
  sheet: 24,
  pill: 999,
} as const;
