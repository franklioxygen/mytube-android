import React from 'react';
import { act, render } from '@testing-library/react-native';
import { RootNavigator } from '../../../src/app/navigation/RootNavigator';

const mockScreens: Record<string, React.ComponentType<object>> = {};
let mockDetailProps: { onVideoPress: (id: string, playback: object) => void; playback?: object };

jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ loginRequired: false, hasValidSession: true, loading: false }),
}));
jest.mock('react-i18next', () => ({ useTranslation: () => ({ t: (k: string) => k }) }));
jest.mock('@react-navigation/native', () => ({
  NavigationContainer: ({ children }: { children: React.ReactNode }) => children,
}));
jest.mock('@react-navigation/native-stack', () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    Screen: ({ name, component }: { name: string; component: React.ComponentType<object> }) => {
      mockScreens[name] = component;
      return null;
    },
  }),
}));
jest.mock('../../../src/features/player/screens/VideoDetailScreen', () => ({
  VideoDetailScreen: (props: typeof mockDetailProps) => {
    mockDetailProps = props;
    return null;
  },
}));
jest.mock('../../../src/features/auth/screens/LoginScreen', () => ({}));
jest.mock('../../../src/features/home/screens/HomeScreen', () => ({}));
jest.mock('../../../src/features/collections/screens/CollectionsScreen', () => ({}));
jest.mock('../../../src/features/collections/screens/CollectionDetailScreen', () => ({}));
jest.mock('../../../src/features/settings/screens/SettingsScreen', () => ({}));
jest.mock('../../../src/features/manage/screens/ManageScreen', () => ({}));
jest.mock('../../../src/features/author/screens/AuthorScreen', () => ({}));
jest.mock('../../../src/features/search/screens/SearchScreen', () => ({}));
jest.mock('../../../src/features/instruction/screens/InstructionScreen', () => ({}));
jest.mock('../../../src/features/downloads/screens/DownloadsScreen', () => ({}));
jest.mock('../../../src/features/subscriptions/screens/SubscriptionsScreen', () => ({}));
jest.mock('../../../src/app/components/AppTopBar', () => ({}));

test('Up Next replaces the player route, passing the playback state along', () => {
  render(<RootNavigator />);
  const VideoDetail = mockScreens.VideoDetail as React.ComponentType<{
    route: object;
    navigation: object;
  }>;
  const navigation = { navigate: jest.fn(), replace: jest.fn(), goBack: jest.fn() };
  render(<VideoDetail route={{ params: { videoId: 'a' } }} navigation={navigation} />);
  act(() => mockDetailProps.onVideoPress('b', { autoPlay: true }));
  expect(navigation.navigate).not.toHaveBeenCalled();
  expect(navigation.replace).toHaveBeenCalledWith('VideoDetail', {
    videoId: 'b',
    playback: { autoPlay: true },
  });
});
