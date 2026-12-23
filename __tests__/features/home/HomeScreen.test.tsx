import React from 'react';
import { BackHandler } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { HomeScreen } from '../../../src/features/home/screens/HomeScreen';
import { SidebarProvider } from '../../../src/features/home/context/SidebarContext';

const mockGetVideos = jest.fn();
const mockGetCollections = jest.fn();

jest.mock('../../../src/core/repositories', () => ({
  VideoRepository: { getVideos: () => mockGetVideos() },
  CollectionRepository: { getCollections: () => mockGetCollections() },
  videoQueryKeys: { all: ['videos'] },
  collectionQueryKeys: { all: ['collections'] },
}));
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: 'admin' }),
}));
jest.mock('../../../src/core/utils/mediaUrl', () => ({ getThumbnailUrl: () => null }));
jest.mock('react-native-vector-icons/MaterialIcons', () => 'MaterialIcons');
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
  useFocusEffect: (effect: () => void) => jest.requireActual('react').useEffect(effect, [effect]),
}));

const video = { id: 'v1', title: 'First video', author: 'Ann', tags: ['music'] };

let client: QueryClient;
let backHandlers: (() => boolean | null | undefined)[];

function renderHome() {
  render(
    <QueryClientProvider client={client}>
      <SidebarProvider>
        <HomeScreen onVideoPress={jest.fn()} />
      </SidebarProvider>
    </QueryClientProvider>
  );
}

describe('HomeScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
    mockGetVideos.mockResolvedValue([video]);
    mockGetCollections.mockResolvedValue([]);
    backHandlers = [];
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      backHandlers.push(handler);
      return {
        remove: () => {
          backHandlers = backHandlers.filter(h => h !== handler);
        },
      };
    });
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.restoreAllMocks();
  });

  test('an empty library says so', async () => {
    mockGetVideos.mockResolvedValue([]);
    renderHome();
    expect(await screen.findByText('emptyVideos')).toBeTruthy();
  });

  test('a failed history request is an error that can be retried', async () => {
    mockGetVideos.mockRejectedValue(new Error('Server down'));
    renderHome();
    fireEvent.press(screen.getByLabelText('tabHistory'));
    expect(await screen.findByText('Server down')).toBeTruthy();
    expect(screen.queryByText('No watch history yet.')).toBeNull();

    mockGetVideos.mockResolvedValue([video]);
    fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('No watch history yet.')).toBeTruthy();
  });

  test('a failed collections request is an error that can be retried', async () => {
    mockGetCollections.mockRejectedValue(new Error('Server down'));
    renderHome();
    fireEvent.press(screen.getByLabelText('tabCollections'));
    expect(await screen.findByText('Server down')).toBeTruthy();
    expect(screen.queryByText('No collections yet.')).toBeNull();

    mockGetCollections.mockResolvedValue([]);
    fireEvent.press(screen.getByText('Retry'));
    expect(await screen.findByText('No collections yet.')).toBeTruthy();
  });

  test('back closes the sidebar, and is only handled while it is open', async () => {
    renderHome();
    await screen.findByText('First video');
    expect(backHandlers).toHaveLength(0);

    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    expect(backHandlers).toHaveLength(1);

    let handled: boolean | null | undefined;
    act(() => {
      handled = backHandlers[0]();
    });
    expect(handled).toBe(true);
    expect(backHandlers).toHaveLength(0);
    await waitFor(() => expect(screen.queryByLabelText('Close sidebar')).toBeNull());
  });

  test('the sidebar offers tag and author filters only on the videos tab', async () => {
    renderHome();
    await screen.findByText('First video');
    fireEvent.press(screen.getByLabelText('Toggle sidebar'));
    expect(screen.getByText('music')).toBeTruthy();
    expect(screen.getByLabelText('Authors')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('tabHistory'));
    expect(screen.getByLabelText('Collections')).toBeTruthy();
    expect(screen.queryByText('music')).toBeNull();
    expect(screen.queryByLabelText('Authors')).toBeNull();
  });

  test('tabs expose their name and selection to screen readers', async () => {
    renderHome();
    await screen.findByText('First video');
    expect(screen.getByRole('tab', { name: 'tabAllVideos', selected: true })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'tabHistory', selected: false })).toBeTruthy();
  });
});
