import { useColorScheme } from 'react-native';

const light = {
  background: '#fafafa',
  field: '#ededed',
  border: '#d4d4d4',
  text: '#111111',
  textMuted: '#5c5c5c',
  /** Main buttons. */
  accent: '#111111',
  onAccent: '#ffffff',
  /** Marks what to do next. The same yellow in both modes, always with onHighlight on top. */
  highlight: '#ffd400',
  onHighlight: '#111111',
  danger: '#b3261e',
  series: '#111111',
};

const dark: typeof light = {
  background: '#0e0e0e',
  field: '#242424',
  border: '#363636',
  text: '#f5f5f5',
  textMuted: '#a3a3a3',
  accent: '#f5f5f5',
  onAccent: '#111111',
  highlight: '#ffd400',
  onHighlight: '#111111',
  danger: '#ff8a80',
  series: '#ffd400',
};

export type Theme = typeof light;

export const space = { xs: 4, s: 8, m: 12, l: 16, xl: 24 };
export const radius = 4;
/** Condensed type for titles and numbers. Everything else uses the phone's own font. */
export const font = { semiBold: 'BarlowCondensed_600SemiBold', bold: 'BarlowCondensed_700Bold' };
/** Smallest comfortable touch target. */
export const touch = 48;

export const isDarkScheme = (scheme: ReturnType<typeof useColorScheme>) => scheme === 'dark';

export function useTheme(): Theme {
  return isDarkScheme(useColorScheme()) ? dark : light;
}
