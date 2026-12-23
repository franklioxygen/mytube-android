import React from 'react';
import { AppState, RefreshControl } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { DownloadsScreen } from '../../../src/features/downloads/screens/DownloadsScreen';

const mockGetStatus = jest.fn();
const mockGetHistory = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  DownloadRepository: {
    getDownloadStatus: () => mockGetStatus(),
    getDownloadHistory: () => mockGetHistory(),
  },
  downloadQueryKeys: { status: ['downloads', 'status'], history: ['downloads', 'history'] },
}));
jest.mock('@react-navigation/native', () => ({ useIsFocused: () => true }));

// No garbage-collection timers: they would keep Jest from exiting.
const createClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { gcTime: Infinity },
    },
  });
let client: QueryClient;
const originalAppState = AppState.currentState;

async function flush() {
  // React Query notifies on a timer. The timers are fake, so a slow machine cannot
  // make this return too early.
  await act(() => jest.advanceTimersByTimeAsync(10));
}

async function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <DownloadsScreen />
    </QueryClientProvider>
  );
  await flush();
}

describe('DownloadsScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    client = createClient();
    mockGetStatus.mockResolvedValue({ activeDownloads: [], queuedDownloads: [] });
    mockGetHistory.mockResolvedValue([]);
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
    (AppState as { currentState: unknown }).currentState = originalAppState;
  });

  test('shows progress as a percentage and the time a download finished', async () => {
    const finishedAt = 1766000000000;
    mockGetStatus.mockResolvedValue({
      activeDownloads: [{ id: 'a', title: 'Active one', progress: 0.5 }],
      queuedDownloads: [],
    });
    mockGetHistory.mockResolvedValue([
      { id: 'h', title: 'Done one', status: 'success', finishedAt },
      {
        id: 'i',
        title: 'Gappy one',
        status: 'success',
        finishedAt,
        error: JSON.stringify({ kind: 'incomplete_download', skippedFragments: 3, gaps: [] }),
      },
    ]);
    await renderScreen();

    expect(screen.getByText('Status: active')).toBeTruthy();
    expect(screen.getByText('Progress: 0.5%')).toBeTruthy();
    expect(
      screen.getAllByText(`Finished: ${new Date(finishedAt).toLocaleString()}`)
    ).toHaveLength(2);
    expect(screen.getByText('Saved with missing content (3 fragments skipped).')).toBeTruthy();
  });

  test('translates known statuses and shows new ones as sent', async () => {
    mockGetHistory.mockResolvedValue([
      { id: 'a', title: 'A', status: 'pending_retry' },
      { id: 'b', title: 'B', status: 'archived' },
      { id: 'c', title: 'C' },
    ]);
    await renderScreen();
    expect(screen.getByText('Status: pending retry')).toBeTruthy();
    expect(screen.getByText('Status: archived')).toBeTruthy();
    expect(screen.getByText('Status: unknown')).toBeTruthy();
  });

  test('a section still loading is not reported as empty', async () => {
    mockGetHistory.mockReturnValue(new Promise(() => {}));
    await renderScreen();
    expect(screen.getByText('No active or queued downloads.')).toBeTruthy();
    expect(screen.queryByText('No download history yet.')).toBeNull();
    expect(screen.getByText('Loading…')).toBeTruthy();
  });

  test('a section that failed shows its error, not an empty state', async () => {
    mockGetHistory.mockRejectedValue({ code: 'SERVER', message: 'boom' });
    await renderScreen();
    expect(screen.getByText('boom')).toBeTruthy();
    expect(screen.queryByText('No download history yet.')).toBeNull();
  });

  test('tells a visitor that the history is for admins', async () => {
    mockGetHistory.mockRejectedValue({
      code: 'FORBIDDEN',
      message: 'Admin access is required.',
    });
    await renderScreen();
    expect(screen.getByText('Only admins can see the download history.')).toBeTruthy();
    expect(screen.queryByText('Admin access is required.')).toBeNull();
    expect(screen.getByText('No active or queued downloads.')).toBeTruthy();
  });

  test('shows the refresh spinner for a pull, not for polls', async () => {
    // Without this the app does not count as in the foreground, and nothing polls.
    (AppState as { currentState: string }).currentState = 'active';
    const status = { activeDownloads: [{ id: 'a', title: 'A' }], queuedDownloads: [] };
    mockGetStatus.mockResolvedValue(status);
    await renderScreen();
    const control = () => screen.UNSAFE_getByType(RefreshControl).props;
    let answer: (value: unknown) => void = () => {};
    const answerLater = () =>
      mockGetStatus.mockReturnValue(new Promise(resolve => { answer = resolve; }));

    answerLater();
    mockGetStatus.mockClear();
    await act(() => jest.advanceTimersByTimeAsync(3000));
    expect(mockGetStatus).toHaveBeenCalledTimes(1);
    expect(control().refreshing).toBe(false);
    await act(async () => answer(status));

    answerLater();
    act(() => { control().onRefresh(); });
    expect(control().refreshing).toBe(true);
    await act(async () => answer(status));
    await flush();
    expect(control().refreshing).toBe(false);
  });

  test('a failed refresh keeps the cached list and says so', async () => {
    client.setQueryData(['downloads', 'history'], [{ id: 'h', title: 'Cached' }], {
      updatedAt: 1,
    });
    mockGetHistory.mockRejectedValue({ code: 'NETWORK', message: 'offline' });
    await renderScreen();
    expect(screen.getByText('Cached')).toBeTruthy();
    expect(screen.getByText('Could not refresh: offline')).toBeTruthy();
  });
});
