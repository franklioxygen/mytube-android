import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { AuthorScreen } from '../../../src/features/author/screens/AuthorScreen';

const mockGetVideos = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  VideoRepository: { getVideos: () => mockGetVideos() },
  videoQueryKeys: { all: ['videos'] },
}));
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: 'admin' }),
}));
const mockNavigation = { navigate: jest.fn(), push: jest.fn() };
jest.mock('@react-navigation/native', () => ({ useNavigation: () => mockNavigation }));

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

async function renderScreen(authorName?: string) {
  render(
    <QueryClientProvider client={client}>
      <AuthorScreen authorName={authorName} onVideoPress={jest.fn()} />
    </QueryClientProvider>
  );
  await flush();
}

describe('AuthorScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    client = createClient();
    mockGetVideos.mockResolvedValue([{ id: 'v1', title: 'First', author: 'Ann' }]);
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
  });

  test('opens an author as a new history entry', async () => {
    await renderScreen();
    fireEvent.press(screen.getByText('Ann'));
    expect(mockNavigation.push).toHaveBeenCalledWith('Author', { authorName: 'Ann' });
    expect(mockNavigation.navigate).not.toHaveBeenCalled();
  });

  test('shows empty states only once loaded', async () => {
    await renderScreen('Nobody');
    expect(screen.getByText('No videos for this author.')).toBeTruthy();
  });

  test('reports a failed refresh over cached data', async () => {
    client.setQueryData(['videos'], [{ id: 'v1', title: 'First', author: 'Ann' }], {
      updatedAt: 1,
    });
    mockGetVideos.mockRejectedValue({ message: 'offline' });
    await renderScreen('Ann');
    expect(screen.getByText('First')).toBeTruthy();
    expect(screen.getByText('Could not refresh: offline')).toBeTruthy();
  });
});
