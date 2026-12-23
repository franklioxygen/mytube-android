import React from 'react';
import { Alert, StyleSheet } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import '../../../src/app/i18n';
import { PasskeyClientError } from '../../../src/core/auth/passkey';
import { LoginScreen } from '../../../src/features/auth/screens/LoginScreen';

const mockAuth = {
  role: null,
  passwordEnabled: {} as Record<string, unknown>,
  loading: false,
  error: null,
  waitTimeMs: null as number | null,
  loginAsAdmin: jest.fn(),
  loginAsVisitor: jest.fn(),
  startPasskeyAuth: jest.fn(),
  loginWithPasskey: jest.fn(),
  clearError: jest.fn(),
};
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));
jest.mock('../../../src/core/repositories', () => ({
  AuthRepository: { getPasskeysExists: () => Promise.resolve({ exists: true }) },
}));

const onChangeBackendUrl = jest.fn();

async function renderLogin() {
  render(
    <SafeAreaInsetsContext.Provider value={{ top: 24, bottom: 0, left: 0, right: 0 }}>
      <LoginScreen onLoginSuccess={jest.fn()} onChangeBackendUrl={onChangeBackendUrl} />
    </SafeAreaInsetsContext.Provider>
  );
  await act(async () => {});
}

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAuth.passwordEnabled = {
      enabled: true,
      passwordLoginAllowed: true,
      visitorUserEnabled: true,
    };
    mockAuth.waitTimeMs = null;
    mockAuth.loginAsAdmin.mockResolvedValue(true);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('keeps clear of the status bar', async () => {
    await renderLogin();
    expect(StyleSheet.flatten(screen.root.props.style).paddingTop).toBe(24);
  });

  test('falls back to MyTube when the website name was cleared', async () => {
    mockAuth.passwordEnabled.websiteName = '';
    await renderLogin();
    expect(screen.getByText('MyTube')).toBeTruthy();
  });

  test('explains a cancelled passkey request in the app language', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const runtime = globalThis as { navigator?: unknown };
    const originalNavigator = runtime.navigator;
    runtime.navigator = { credentials: { get: jest.fn() } };
    mockAuth.startPasskeyAuth.mockRejectedValueOnce(
      new PasskeyClientError('PASSKEY_CANCELLED', 'raw message')
    );
    try {
      await renderLogin();
      await act(async () => {
        fireEvent.press(screen.getByText('Login with Passkey'));
      });
    } finally {
      runtime.navigator = originalNavigator;
    }
    expect(alert).toHaveBeenCalledWith('Passkey sign-in', 'Passkey request was cancelled.');
  });

  test('submits from the keyboard', async () => {
    await renderLogin();
    const input = screen.getByPlaceholderText('Password *');
    fireEvent.changeText(input, 'secret');
    await act(async () => {
      fireEvent(input, 'submitEditing');
    });
    expect(mockAuth.loginAsAdmin).toHaveBeenCalledWith('secret');
  });

  test('the password toggle says what pressing it does', async () => {
    await renderLogin();
    const isHidden = () => screen.getByPlaceholderText('Password *').props.secureTextEntry;
    expect(isHidden()).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
    expect(isHidden()).toBe(false);
    fireEvent.press(screen.getByRole('button', { name: 'Hide password' }));
    expect(isHidden()).toBe(true);
  });

  test('switching role clears the password and the last error', async () => {
    await renderLogin();
    fireEvent.changeText(screen.getByPlaceholderText('Password *'), 'secret');
    fireEvent.press(screen.getByText('VISITOR USER'));
    expect(screen.getByPlaceholderText('Password *').props.value).toBe('');
    expect(mockAuth.clearError).toHaveBeenCalled();
  });

  test('explains that sign-in is impossible when only passkeys are allowed', async () => {
    mockAuth.passwordEnabled = {
      enabled: false,
      passwordLoginAllowed: false,
      visitorUserEnabled: true,
    };
    await renderLogin();
    expect(screen.getByText(/this app does not support passkeys/)).toBeTruthy();
    expect(screen.queryByPlaceholderText('Password *')).toBeNull();
    expect(screen.queryByText('ADMIN')).toBeNull();
    expect(screen.getByText('Change backend URL')).toBeTruthy();
  });

  test('confirms before changing the backend URL', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderLogin();
    fireEvent.press(screen.getByText('Change backend URL'));
    expect(onChangeBackendUrl).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2];
    buttons?.find(button => button.text === 'Change')?.onPress?.();
    expect(onChangeBackendUrl).toHaveBeenCalledTimes(1);
  });

  test('the retry countdown follows the clock while timers are paused', async () => {
    jest.useFakeTimers();
    mockAuth.waitTimeMs = 60000;
    await renderLogin();
    expect(screen.getByText('Retry in 60s')).toBeTruthy();

    // In the background: time passes, no timer fires.
    jest.setSystemTime(Date.now() + 50000);
    act(() => jest.advanceTimersByTime(1000));
    expect(screen.getByText('Retry in 9s')).toBeTruthy();

    act(() => jest.advanceTimersByTime(9000));
    expect(screen.queryByText(/Retry in/)).toBeNull();
  });
});
