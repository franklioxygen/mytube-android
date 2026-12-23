import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import {
  SafeAreaInsetsContext,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import { AppFrame } from '../../src/app/AppFrame';

function Insets() {
  return <Text testID="inner">{JSON.stringify(useSafeAreaInsets())}</Text>;
}

test('pads bottom and sides once and leaves the top inset to the screens', () => {
  render(
    <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 48, left: 10, right: 12 }}>
      <AppFrame>
        <Insets />
      </AppFrame>
    </SafeAreaInsetsContext.Provider>
  );

  const frame = StyleSheet.flatten(screen.getByTestId('app-frame').props.style);
  expect(frame).toMatchObject({ paddingBottom: 48, paddingLeft: 10, paddingRight: 12 });
  expect(frame.paddingTop).toBeUndefined();
  expect(JSON.parse(screen.getByTestId('inner').props.children)).toEqual({
    top: 24,
    bottom: 0,
    left: 0,
    right: 0,
  });
});
