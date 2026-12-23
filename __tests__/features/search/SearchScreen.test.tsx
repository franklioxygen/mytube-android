import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { SearchScreen } from '../../../src/features/search/screens/SearchScreen';

const mockGetVideos = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  VideoRepository: { getVideos: () => mockGetVideos() },
  videoQueryKeys: { all: ['videos'] },
}));
jest.mock('../../../src/core/auth/AuthContext', () => ({
  useAuth: () => ({ role: 'admin' }),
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

async function renderScreen() {
  const props = { route: { params: {} }, navigation: { navigate: jest.fn() } } as any;
  render(
    <QueryClientProvider client={client}>
      <SearchScreen {...props} />
    </QueryClientProvider>
  );
  await flush();
}

describe('SearchScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    client = createClient();
    mockGetVideos.mockRejectedValue({ message: 'offline' });
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
  });

  test('keeps the input when a search has no match after a failed refresh', async () => {
    client.setQueryData(['videos'], [{ id: 'v1', title: 'First' }], { updatedAt: 1 });
    await renderScreen();
    fireEvent.changeText(screen.getByPlaceholderText('Search videos'), 'zzz');
    expect(screen.getByPlaceholderText('Search videos').props.value).toBe('zzz');
    expect(screen.getByText('No matches found.')).toBeTruthy();
    expect(screen.getByText('Could not refresh: offline')).toBeTruthy();
  });

  test('shows the error screen when nothing was ever loaded', async () => {
    await renderScreen();
    expect(screen.getByText('offline')).toBeTruthy();
    expect(screen.getByText('Retry')).toBeTruthy();
  });
});
