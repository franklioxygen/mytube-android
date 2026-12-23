import React from 'react';
import { Alert } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { CollectionDetailScreen } from '../../../src/features/collections/screens/CollectionDetailScreen';

const mockRepo = {
  getCollections: jest.fn(),
  createCollection: jest.fn(),
  updateCollection: jest.fn(),
  deleteCollection: jest.fn(),
};
const mockGetVideos = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  CollectionRepository: {
    getCollections: () => mockRepo.getCollections(),
    createCollection: (...args: unknown[]) => mockRepo.createCollection(...args),
    updateCollection: (...args: unknown[]) => mockRepo.updateCollection(...args),
    deleteCollection: (...args: unknown[]) => mockRepo.deleteCollection(...args),
  },
  VideoRepository: { getVideos: () => mockGetVideos() },
  collectionQueryKeys: { all: ['collections'] },
  videoQueryKeys: { all: ['videos'] },
}));
let mockRole: string | null = 'admin';
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: mockRole, loginRequired: true }),
}));
const mockSnackbar = { show: jest.fn(), showError: jest.fn() };
jest.mock('../../../src/app/providers', () => ({ useSnackbar: () => mockSnackbar }));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

// No garbage-collection timers: they would keep Jest from exiting.
const createClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
let client: QueryClient;

async function flush() {
  // React Query notifies on a timer. The timers are fake, so a slow machine cannot
  // make this return too early.
  await act(() => jest.advanceTimersByTimeAsync(10));
}

const EMPTY = 'No videos in this collection.';

async function renderScreen() {
  const props = { route: { params: { collectionId: 'c1' } } } as any;
  render(
    <QueryClientProvider client={client}>
      <CollectionDetailScreen {...props} />
    </QueryClientProvider>
  );
  await flush();
}

describe('CollectionDetailScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    jest.clearAllMocks();
    client = createClient();
    mockRepo.getCollections.mockResolvedValue([{ id: 'c1', name: 'Mix', videos: ['v1'] }]);
    mockGetVideos.mockResolvedValue([{ id: 'v1', title: 'First' }]);
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('shows loading, not empty, while the videos load', async () => {
    mockGetVideos.mockReturnValue(new Promise(() => {}));
    await renderScreen();
    expect(screen.getByText('Mix')).toBeTruthy();
    expect(screen.getByText('Loading…')).toBeTruthy();
    expect(screen.queryByText(EMPTY)).toBeNull();
  });

  test('offers a retry when the videos fail to load', async () => {
    mockGetVideos.mockRejectedValueOnce({ message: 'boom' });
    await renderScreen();
    expect(screen.getByText('boom')).toBeTruthy();
    expect(screen.queryByText(EMPTY)).toBeNull();

    fireEvent.press(screen.getByText('Retry'));
    await flush();
    expect(screen.getByText('First')).toBeTruthy();
  });

  test('shows the empty state for an empty collection', async () => {
    mockRepo.getCollections.mockResolvedValue([{ id: 'c1', name: 'Mix', videos: [] }]);
    await renderScreen();
    expect(screen.getByText(EMPTY)).toBeTruthy();
  });

  test('keeps cached videos and reports a failed refresh', async () => {
    client.setQueryData(['videos'], [{ id: 'v1', title: 'First' }], { updatedAt: 1 });
    mockGetVideos.mockRejectedValue({ message: 'offline' });
    await renderScreen();
    expect(screen.getByText('First')).toBeTruthy();
    expect(screen.getByText('Could not refresh: offline')).toBeTruthy();
  });

  test('confirms before removing a video', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    mockRepo.updateCollection.mockResolvedValue({});
    await renderScreen();
    fireEvent.press(screen.getByText('Remove'));
    expect(mockRepo.updateCollection).not.toHaveBeenCalled();

    const buttons = alert.mock.calls[0][2];
    act(() => buttons?.find(button => button.text === 'Remove')?.onPress?.());
    await flush();
    expect(mockRepo.updateCollection).toHaveBeenCalledWith('c1', {
      videoId: 'v1',
      action: 'remove',
    });
  });
});
