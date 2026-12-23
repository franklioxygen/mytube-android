import React from 'react';
import { StyleSheet, useColorScheme } from 'react-native';
import { renderHook } from '@testing-library/react-native';
import { useTheme } from 'react-native-paper';
import { AppThemeProvider, useAppTheme, useThemedStyles } from '../../src/app/theme';
import type { AppColors, ColorToken, ThemeMode } from '../../src/app/theme';
import { palettes } from '../../src/app/theme/colors';
import { LITERAL_TO_TOKENS } from '../../src/app/theme/literalTokens';

const makeStyles = (colors: AppColors) =>
  StyleSheet.create({ title: { color: colors.text } });

let mode: ThemeMode;
const wrapper = ({ children }: { children: React.ReactNode }) => (
  <AppThemeProvider mode={mode}>{children}</AppThemeProvider>
);

describe('useThemedStyles', () => {
  test('makes new styles when the theme switches and reuses them per theme', () => {
    mode = 'dark';
    const { result, rerender } = renderHook(() => useThemedStyles(makeStyles), { wrapper });
    const dark = result.current;
    expect(dark.title.color).toBe('#fff');

    rerender({});
    expect(result.current).toBe(dark);

    mode = 'light';
    rerender({});
    expect(result.current).not.toBe(dark);
    expect(result.current.title.color).toBe(palettes.light.text);

    mode = 'dark';
    rerender({});
    expect(result.current).toBe(dark);
  });

  test('is dark without a provider', () => {
    const { result } = renderHook(() => useAppTheme());
    expect(result.current).toEqual({ isDark: true, colors: palettes.dark });
  });
});

describe('AppThemeProvider', () => {
  test.each(['light', 'dark'] as const)(
    'gives Paper and the screens the same %s theme',
    scheme => {
      mode = scheme;
      const { result } = renderHook(() => ({ app: useAppTheme(), paper: useTheme() }), {
        wrapper,
      });
      const { app, paper } = result.current;
      expect(paper.dark).toBe(app.isDark);
      expect(app.colors).toBe(palettes[scheme]);
      expect(paper.colors.background).toBe(app.colors.background);
      expect(paper.colors.surface).toBe(app.colors.surface);
      expect(paper.colors.primary).toBe(app.colors.primary);
    }
  );

  test('follows the device in system mode, dark when it has no preference', () => {
    mode = 'system';
    const scheme = jest.mocked(useColorScheme);
    const { result, rerender } = renderHook(() => useAppTheme().isDark, { wrapper });
    expect(result.current).toBe(false);

    scheme.mockReturnValue(null as unknown as ReturnType<typeof useColorScheme>);
    rerender({});
    expect(result.current).toBe(true);
    scheme.mockReturnValue('light');
  });
});

describe('palettes', () => {
  test('every dark value is the literal it replaces', () => {
    const literalOf = new Map<ColorToken, string>();
    for (const [literal, choices] of Object.entries(LITERAL_TO_TOKENS)) {
      for (const { token } of choices) {
        expect(literalOf.has(token)).toBe(false);
        literalOf.set(token, literal);
      }
    }
    expect(Object.fromEntries(literalOf)).toEqual(palettes.dark);
  });

  test('on-video colours are the same in both themes', () => {
    const onVideo = (Object.keys(palettes.dark) as ColorToken[]).filter(token =>
      /^(video|onVideo|watched)/.test(token)
    );
    expect(onVideo.length).toBeGreaterThan(0);
    for (const token of onVideo) {
      expect({ [token]: palettes.light[token] }).toEqual({ [token]: palettes.dark[token] });
    }
  });

  const surfaces: ColorToken[] = [
    'background',
    'surface',
    'surfacePanel',
    'surfacePanelHeader',
    'surfacePopover',
    'control',
    'thumbnail',
    'authBackground',
    'authInput',
    'authPanel',
    'selected',
    'selectedSubtle',
    'selectedRow',
  ];
  const textTokens: ColorToken[] = [
    'text',
    'textSoft',
    'textBody',
    'textSecondary',
    'textMuted',
    'textSubtle',
    'textFaint',
    'accent',
    'brandText',
    'error',
    'warning',
  ];
  const pairs: [ColorToken, ColorToken][] = [
    ...textTokens.flatMap(text =>
      surfaces.map((surface): [ColorToken, ColorToken] => [text, surface])
    ),
    ['text', 'controlStrong'],
    ['textSecondary', 'controlStrong'],
    ['text', 'dangerControl'],
    ['text', 'dangerControlAlt'],
    ['onPrimary', 'primary'],
    ['onPrimary', 'danger'],
    ['onPrimary', 'controlDisabled'],
    ['onBrand', 'brand'],
    ['onSelected', 'selected'],
    ['onTag', 'tag'],
    ['onErrorSurface', 'errorSurface'],
    ['onErrorSurface', 'surface'],
    ['error', 'errorResult'],
    ['success', 'successResult'],
    ['onSnackbar', 'snackbar'],
  ];

  test('light text meets WCAG AA on its surfaces', () => {
    const failures = pairs.filter(
      ([text, surface]) => contrast(palettes.light[text], palettes.light[surface]) < 4.5
    );
    expect(failures).toEqual([]);
  });
});

function luminance(hex: string): number {
  const digits = hex.slice(1);
  const full = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;
  const [r, g, b] = [0, 2, 4].map(start => {
    const channel = parseInt(full.slice(start, start + 2), 16) / 255;
    return channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [light, dark] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (light + 0.05) / (dark + 0.05);
}
