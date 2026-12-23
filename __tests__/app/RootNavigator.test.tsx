import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { RootNavigator } from '../../src/app/navigation/RootNavigator';
import { AppThemeProvider } from '../../src/app/theme';
import { palettes } from '../../src/app/theme/colors';

const mockAuth = {
  loading: false,
  loginRequired: true,
  hasValidSession: false,
  startupProbeFailed: false,
  error: null as { message: string } | null,
  refreshAuthConfig: jest.fn(() => Promise.resolve()),
};
jest.mock('../../src/core/auth/AuthContext', () => ({ useAuth: () => mockAuth }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
const mockContainer = jest.fn();
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: (props: { children: React.ReactNode }) => {
    mockContainer(props);
    return props.children;
  },
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: () => {
      const { Text } = require('react-native');
      const {
        useSidebar,
      } = require('../../src/features/home/context/SidebarContext');
      const { filter, setFilter } = useSidebar();
      return (
        <>
          <Text onPress={() => setFilter({ type: 'tag', value: 'news' })}>main</Text>
          <Text>{`filter: ${filter?.value ?? 'none'}`}</Text>
        </>
      );
    },
    Screen: () => null,
  }),
}));
jest.mock('../../src/features/auth/screens/LoginScreen', () => ({
  LoginScreen: () => {
    const { Text } = require('react-native');
    return <Text>login</Text>;
  },
}));
jest.mock('../../src/features/home/screens/HomeScreen', () => ({}));
jest.mock('../../src/features/player/screens/VideoDetailScreen', () => ({}));
jest.mock('../../src/features/collections/screens/CollectionsScreen', () => ({}));
jest.mock('../../src/features/collections/screens/CollectionDetailScreen', () => ({}));
jest.mock('../../src/features/settings/screens/SettingsScreen', () => ({}));
jest.mock('../../src/features/author/screens/AuthorScreen', () => ({}));
jest.mock('../../src/features/search/screens/SearchScreen', () => ({}));
jest.mock('../../src/features/instruction/screens/InstructionScreen', () => ({}));
jest.mock('../../src/features/downloads/screens/DownloadsScreen', () => ({}));
jest.mock('../../src/features/subscriptions/screens/SubscriptionsScreen', () => ({}));
jest.mock('../../src/app/components/AppTopBar', () => ({}));

describe('RootNavigator startup gate', () => {
  beforeEach(() => {
    Object.assign(mockAuth, {
      hasValidSession: false,
      startupProbeFailed: false,
      error: null,
    });
  });

  test('a failed probe offers retry and backend change instead of login or content', () => {
    Object.assign(mockAuth, {
      startupProbeFailed: true,
      error: { message: 'Request timeout' },
    });
    const onChange = jest.fn();
    render(<RootNavigator onRequestChangeBackendUrl={onChange} />);

    expect(screen.queryByText('login')).toBeNull();
    expect(screen.queryByText('main')).toBeNull();
    expect(screen.getByText('startupFailed')).toBeTruthy();
    expect(screen.getByText('Request timeout')).toBeTruthy();

    fireEvent.press(screen.getByText('retryStartup'));
    expect(mockAuth.refreshAuthConfig).toHaveBeenCalledTimes(1);
    fireEvent.press(screen.getByText('changeBackendUrl'));
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  test.each(['light', 'dark'] as const)('follows the %s theme', mode => {
    const colors = palettes[mode];
    const tree = () => (
      <AppThemeProvider mode={mode}>
        <RootNavigator onRequestChangeBackendUrl={jest.fn()} />
      </AppThemeProvider>
    );
    render(tree());
    expect(mockContainer).toHaveBeenLastCalledWith(
      expect.objectContaining({
        theme: expect.objectContaining({
          colors: expect.objectContaining({ background: colors.background }),
        }),
      })
    );

    mockAuth.startupProbeFailed = true;
    screen.rerender(tree());
    const colorOf = (label: string) =>
      StyleSheet.flatten(screen.getByText(label).props.style).color;
    expect(colorOf('retryStartup')).toBe(colors.onPrimary);
    expect(colorOf('changeBackendUrl')).toBe(colors.text);
  });

  test('the sidebar filter does not outlive the session', () => {
    mockAuth.hasValidSession = true;
    render(<RootNavigator />);
    fireEvent.press(screen.getByText('main'));
    expect(screen.getByText('filter: news')).toBeTruthy();

    mockAuth.hasValidSession = false;
    screen.rerender(<RootNavigator />);
    mockAuth.hasValidSession = true;
    screen.rerender(<RootNavigator />);
    expect(screen.getByText('filter: none')).toBeTruthy();
  });

  test('shows login without a session and content with one', () => {
    render(<RootNavigator />);
    expect(screen.getByText('login')).toBeTruthy();

    mockAuth.hasValidSession = true;
    screen.rerender(<RootNavigator />);
    expect(screen.getByText('main')).toBeTruthy();
  });
});
