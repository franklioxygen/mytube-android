import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { SnackbarProvider, useSnackbar } from '../../src/app/providers/SnackbarProvider';

jest.mock('react-native-paper', () => ({ Snackbar: 'Snackbar' }));

let snackbar: ReturnType<typeof useSnackbar>;
function Consumer() {
  snackbar = useSnackbar();
  return null;
}
const shown = () => screen.UNSAFE_getByType('Snackbar' as never).props;

test('shows the latest message, errors for longer, until dismissed', () => {
  render(
    <SnackbarProvider>
      <Consumer />
    </SnackbarProvider>
  );
  expect(shown().visible).toBe(false);

  act(() => snackbar.showError('Failed'));
  expect(shown()).toMatchObject({ visible: true, children: 'Failed', duration: 5000 });

  act(() => snackbar.show('Saved'));
  expect(shown()).toMatchObject({ visible: true, children: 'Saved', duration: 3000 });

  act(() => shown().onDismiss());
  expect(shown().visible).toBe(false);
});
