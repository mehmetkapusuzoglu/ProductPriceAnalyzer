import React, {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from 'react';
import { useColorScheme } from 'react-native';
import { usePrefsStore } from '../store/prefsStore';
import { palette, space, typography, type Palette } from './tokens';

export interface Theme {
  mode: 'light' | 'dark';
  colors: Palette;
  space: typeof space;
  typography: typeof typography;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }): React.JSX.Element {
  const scheme = useColorScheme();
  const themeMode = usePrefsStore((s) => s.themeMode);

  const theme = useMemo<Theme>(() => {
    const resolved: 'light' | 'dark' =
      themeMode === 'system' ? (scheme === 'dark' ? 'dark' : 'light') : themeMode;
    return {
      mode: resolved,
      colors: palette[resolved],
      space,
      typography,
    };
  }, [scheme, themeMode]);

  return (
    <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): Theme {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
