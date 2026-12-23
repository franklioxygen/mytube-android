import React from 'react';
import { Alert } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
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
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));

const onChangeBackendUrl = jest.fn();

async function renderLogin() {
  render(<LoginScreen onLoginSuccess={jest.fn()} onChangeBackendUrl={onChangeBackendUrl} />);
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

  test('submits from the keyboard', async () => {
    await renderLogin();
    const input = screen.getByPlaceholderText('Password *');
    fireEvent.changeText(input, 'secret');
    await act(async () => {
      fireEvent(input, 'submitEditing');
    });
    expect(mockAuth.loginAsAdmin).toHaveBeenCalledWith('secret');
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
    expect(screen.getByText('Change Backend URL')).toBeTruthy();
  });

  test('confirms before changing the backend URL', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderLogin();
    fireEvent.press(screen.getByText('Change Backend URL'));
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
