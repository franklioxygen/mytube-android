import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { useTranslation } from 'react-i18next';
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

test('starts in the device language and lets a supported server language win', () => {
  render(tree());
  expect(screen.getByText('设置')).toBeTruthy();

  mockServerLanguage = 'fr';
  screen.rerender(tree());
  expect(screen.getByText('设置')).toBeTruthy();

  mockServerLanguage = 'es';
  screen.rerender(tree());
  expect(screen.getByText('Ajustes')).toBeTruthy();
});
