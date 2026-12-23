import React from 'react';
import { Alert, Linking } from 'react-native';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import i18n from 'i18next';
import { LanguageProvider } from '../../../src/app/providers/LanguageProvider';
import { SettingsScreen } from '../../../src/features/settings/screens/SettingsScreen';
import * as settingsEndpoints from '../../../src/core/api/endpoints/settings';

const mockShow = jest.fn();
const mockAuth = {
  role: 'admin' as 'admin' | 'visitor' | null,
  loading: false,
  loginRequired: true,
  hasValidSession: true,
  logout: jest.fn(),
};
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => mockAuth,
}));
jest.mock('../../../src/core/api/endpoints/settings');
jest.mock('../../../src/app/providers', () => ({
  useLanguage: jest.requireActual('../../../src/app/providers/LanguageProvider')
    .useLanguage,
  useSnackbar: () => ({ show: mockShow, showError: jest.fn() }),
}));

const api = jest.mocked(settingsEndpoints);
const onChangeBackendUrl = jest.fn();
const serverSettings = {
  language: 'en',
  websiteName: 'MyTube',
  defaultAutoPlay: true,
  isPasswordSet: true,
};

let queryClient: QueryClient;

/** Requests, query notifications and renders each take a turn of the timer queue. */
async function flush() {
  await act(async () => {
    for (let turn = 0; turn < 5; turn++) {
      await new Promise<void>(resolve => setTimeout(resolve, 0));
    }
  });
}

async function renderSettings() {
  queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
  render(
    <QueryClientProvider client={queryClient}>
      <LanguageProvider>
        <SettingsScreen onLogout={jest.fn()} onChangeBackendUrl={onChangeBackendUrl} />
      </LanguageProvider>
    </QueryClientProvider>
  );
  await flush();
}

function mockVersion(releaseUrl: string) {
  api.getSystemVersion.mockResolvedValue({
    currentVersion: '1.0.0',
    latestVersion: '1.1.0',
    hasUpdate: true,
    releaseUrl,
  });
}

describe('SettingsScreen', () => {
  beforeEach(async () => {
    jest.clearAllMocks();
    mockAuth.role = 'admin';
    api.getSettings.mockResolvedValue(serverSettings);
    api.updateSettings.mockImplementation(async payload => ({
      success: true,
      // Like the backend, without the computed isPasswordSet.
      settings: { language: 'en', websiteName: 'MyTube', ...payload },
    }));
    mockVersion('https://example.com/release');
    await i18n.changeLanguage('en');
  });

  afterEach(() => {
    queryClient.clear();
    jest.restoreAllMocks();
  });

  test('reads and writes auto-play under the backend key', async () => {
    await renderSettings();
    const toggle = screen.getByLabelText('Toggle auto-play video');
    expect(toggle).toHaveTextContent('On');

    fireEvent.press(toggle);
    fireEvent.press(screen.getByLabelText('Save settings'));
    await flush();
    expect(api.updateSettings).toHaveBeenCalledWith({ defaultAutoPlay: false });
  });

  test('keeps the saved language while the refresh is pending or fails', async () => {
    await renderSettings();
    const seen: string[] = [];
    const record = (lang: string) => seen.push(lang);
    i18n.on('languageChanged', record);

    let failRefresh: (error: Error) => void = () => {};
    api.getSettings.mockReturnValue(
      new Promise((_resolve, reject) => {
        failRefresh = reject;
      })
    );
    fireEvent.press(screen.getByLabelText('Language'));
    fireEvent.press(screen.getByText('Español'));
    fireEvent.press(screen.getByLabelText('Save settings'));
    await flush();
    await act(async () => failRefresh(new Error('offline')));
    await flush();
    i18n.off('languageChanged', record);

    expect(api.updateSettings).toHaveBeenCalledWith({ language: 'es' });
    expect(i18n.language).toBe('es');
    expect(mockShow).toHaveBeenCalledWith('Ajustes guardados.');
    expect(seen).not.toContain('en');
    expect(queryClient.getQueryData(['settings'])).toMatchObject({
      language: 'es',
      isPasswordSet: true,
    });
  });

  test('hides the token and shows the tunnel to admins only', async () => {
    await renderSettings();
    expect(
      screen.getByPlaceholderText('Cloudflared token').props.secureTextEntry
    ).toBe(true);
    screen.unmount();

    mockAuth.role = 'visitor';
    await renderSettings();
    expect(screen.getByText('MyTube')).toBeTruthy();
    expect(screen.queryByText('Cloudflare tunnel')).toBeNull();
    expect(screen.queryByLabelText('Save settings')).toBeNull();
  });

  test('confirms before changing the backend URL', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderSettings();
    fireEvent.press(screen.getByText('Change backend URL'));
    expect(onChangeBackendUrl).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2];
    buttons?.find(button => button.text === 'Change')?.onPress?.();
    expect(onChangeBackendUrl).toHaveBeenCalledTimes(1);
  });

  test('opens only web release links', async () => {
    const openURL = jest.spyOn(Linking, 'openURL').mockResolvedValue(true);
    await renderSettings();
    fireEvent.press(screen.getByText('Open release'));
    expect(openURL).toHaveBeenCalledWith('https://example.com/release');
    screen.unmount();

    mockVersion('intent://example#Intent;end');
    await renderSettings();
    expect(screen.getByText('Latest: 1.1.0')).toBeTruthy();
    expect(screen.queryByText('Open release')).toBeNull();
  });
});
