import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { useTranslation } from 'react-i18next';
import { getCachedLanguage } from '../../../src/app/i18n/languageCache';
import { LanguageProvider } from '../../../src/app/providers/LanguageProvider';

let mockServerLanguage: string | undefined;

jest.mock('../../../src/app/i18n/deviceLocale', () => ({
  getDeviceLanguage: () => 'zh',
}));
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ loading: false, loginRequired: false, hasValidSession: true }),
}));
jest.mock('../../../src/core/repositories', () => ({
  useSettingsQuery: () => ({ data: { language: mockServerLanguage } }),
}));

function Label() {
  const { t } = useTranslation();
  return <Text>{t('settings')}</Text>;
}

const tree = () => (
  <LanguageProvider>
    <Label />
  </LanguageProvider>
);

test('starts in the device language, and a supported server language wins and is cached', () => {
  render(tree());
  expect(screen.getByText('设置')).toBeTruthy();

  mockServerLanguage = 'fr';
  screen.rerender(tree());
  expect(screen.getByText('设置')).toBeTruthy();
  expect(getCachedLanguage()).toBeUndefined();

  // Cached even though it is already showing.
  mockServerLanguage = 'zh';
  screen.rerender(tree());
  expect(getCachedLanguage()).toBe('zh');

  mockServerLanguage = 'es';
  screen.rerender(tree());
  expect(screen.getByText('Ajustes')).toBeTruthy();
  expect(getCachedLanguage()).toBe('es');
});

describe('language at startup', () => {
  const mockStored = new Map<string, string>();

  function startupLanguage(): string {
    let language = '';
    jest.isolateModules(() => {
      jest.doMock('../../../src/core/storage/keyValueStorage', () => ({
        createKeyValueStorage: () => ({
          getString: (key: string) => mockStored.get(key),
          set: (key: string, value: string) => mockStored.set(key, value),
          remove: (key: string) => mockStored.delete(key),
        }),
      }));
      language = require('../../../src/app/i18n').i18n.language;
    });
    return language;
  }

  test('is the cached choice, or else the device language', () => {
    expect(startupLanguage()).toBe('zh');
    mockStored.set('language', 'es');
    expect(startupLanguage()).toBe('es');
    mockStored.set('language', 'fr');
    expect(startupLanguage()).toBe('zh');
  });
});
