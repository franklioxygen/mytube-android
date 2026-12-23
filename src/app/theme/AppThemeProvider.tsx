import React, { createContext, useContext } from 'react';
import { useColorScheme } from 'react-native';
import { MD3DarkTheme, MD3LightTheme, PaperProvider } from 'react-native-paper';
import { palettes, type AppColors } from './colors';

export type ThemeMode = 'light' | 'dark' | 'system';

export interface AppTheme {
  isDark: boolean;
  colors: AppColors;
}

const themes: Record<'dark' | 'light', AppTheme> = {
  dark: { isDark: true, colors: palettes.dark },
  light: { isDark: false, colors: palettes.light },
};

function paperColors(colors: AppColors) {
  return {
    primary: colors.primary,
    background: colors.background,
    surface: colors.surface,
    inverseSurface: colors.snackbar,
    inverseOnSurface: colors.onSnackbar,
  };
}

const paperThemes = {
  dark: {
    ...MD3DarkTheme,
    colors: { ...MD3DarkTheme.colors, ...paperColors(palettes.dark) },
  },
  light: {
    ...MD3LightTheme,
    colors: { ...MD3LightTheme.colors, ...paperColors(palettes.light) },
  },
};

/** Dark without a provider, so components can be rendered on their own in tests. */
const AppThemeContext = createContext<AppTheme>(themes.dark);

/** Themes Paper components and `useAppTheme`/`useThemedStyles` together. */
export function AppThemeProvider({
  mode,
  children,
}: {
  mode: ThemeMode;
  children: React.ReactNode;
}) {
  const systemScheme = useColorScheme() === 'light' ? 'light' : 'dark';
  const scheme = mode === 'system' ? systemScheme : mode;

  return (
    <AppThemeContext.Provider value={themes[scheme]}>
      <PaperProvider theme={paperThemes[scheme]}>{children}</PaperProvider>
    </AppThemeContext.Provider>
  );
}

export function useAppTheme(): AppTheme {
  return useContext(AppThemeContext);
}
