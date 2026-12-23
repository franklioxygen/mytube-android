import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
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
jest.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, params?: object) => (params ? `${key} ${JSON.stringify(params)}` : key),
  }),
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
  // React Query notifies on a timer.
  await act(() => new Promise<void>(resolve => setTimeout(resolve, 10)));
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
    client = createClient();
    mockGetStatus.mockResolvedValue({ activeDownloads: [], queuedDownloads: [] });
    mockGetHistory.mockResolvedValue([]);
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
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

    expect(screen.getByText('Progress: 0.5%')).toBeTruthy();
    expect(
      screen.getAllByText(`Finished: ${new Date(finishedAt).toLocaleString()}`)
    ).toHaveLength(2);
    expect(screen.getByText('downloadIncomplete {"count":3}')).toBeTruthy();
  });

  test('a section still loading is not reported as empty', async () => {
    mockGetHistory.mockReturnValue(new Promise(() => {}));
    await renderScreen();
    expect(screen.getByText('emptyDownloadQueue')).toBeTruthy();
    expect(screen.queryByText('emptyDownloadHistory')).toBeNull();
    expect(screen.getByText('loading')).toBeTruthy();
  });

  test('a section that failed shows its error, not an empty state', async () => {
    mockGetHistory.mockRejectedValue({ code: 'SERVER', message: 'boom' });
    await renderScreen();
    expect(screen.getByText('boom')).toBeTruthy();
    expect(screen.queryByText('emptyDownloadHistory')).toBeNull();
  });

  test('a failed refresh keeps the cached list and says so', async () => {
    client.setQueryData(['downloads', 'history'], [{ id: 'h', title: 'Cached' }], {
      updatedAt: 1,
    });
    mockGetHistory.mockRejectedValue({ code: 'NETWORK', message: 'offline' });
    await renderScreen();
    expect(screen.getByText('Cached')).toBeTruthy();
    expect(screen.getByText('refreshFailed {"message":"offline"}')).toBeTruthy();
  });
});
