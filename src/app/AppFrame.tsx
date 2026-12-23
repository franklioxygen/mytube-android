import React from 'react';
import { StatusBar, StyleSheet, View } from 'react-native';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { useAppTheme } from './theme';

/**
 * Keeps screens clear of the navigation bar and side cutouts, which Android 16 draws
 * over the app (forced edge-to-edge). Where the system already insets the window the
 * insets are 0. The top inset is left to the screens, whose top bar draws behind the
 * status bar.
 */
export function AppFrame({ children }: { children: React.ReactNode }) {
  const { colors, isDark } = useAppTheme();
  const { top, bottom, left, right } = useSafeAreaInsets();
  // The other insets are consumed here, so nothing inside applies them again.
  const innerInsets = React.useMemo(
    () => ({ top, bottom: 0, left: 0, right: 0 }),
    [top]
  );

  return (
    <View
      testID="app-frame"
      style={[
        styles.frame,
        {
          backgroundColor: colors.background,
          paddingBottom: bottom,
          paddingLeft: left,
          paddingRight: right,
        },
      ]}
    >
      <StatusBar
        barStyle={isDark ? 'light-content' : 'dark-content'}
        backgroundColor={colors.background}
      />
      <SafeAreaInsetsContext.Provider value={innerInsets}>
        {children}
      </SafeAreaInsetsContext.Provider>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { flex: 1 },
});
