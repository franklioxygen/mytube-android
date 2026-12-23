import type { AppColors } from './colors';
import { useAppTheme } from './AppThemeProvider';

type MakeStyles<Styles> = (colors: AppColors) => Styles;

const cache = new WeakMap<MakeStyles<unknown>, WeakMap<AppColors, unknown>>();

/**
 * Styles for the current theme, created once per theme and shared by every component
 * using the same `makeStyles`. Define it at module level: an inline function would be
 * a new cache key on each render.
 *
 *   const makeStyles = (colors: AppColors) =>
 *     StyleSheet.create({ title: { color: colors.text } });
 */
export function useThemedStyles<Styles>(makeStyles: MakeStyles<Styles>): Styles {
  const { colors } = useAppTheme();
  let byTheme = cache.get(makeStyles);
  if (byTheme == null) {
    byTheme = new WeakMap();
    cache.set(makeStyles, byTheme);
  }
  let styles = byTheme.get(colors) as Styles | undefined;
  if (styles === undefined) {
    styles = makeStyles(colors);
    byTheme.set(colors, styles);
  }
  return styles;
}
