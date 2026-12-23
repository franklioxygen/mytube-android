import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen } from '@testing-library/react-native';
import '../../../src/app/i18n';
import { SubscriptionsScreen } from '../../../src/features/subscriptions/screens/SubscriptionsScreen';

const mockGetSubscriptions = jest.fn();
const mockGetTasks = jest.fn();
jest.mock('../../../src/core/repositories', () => ({
  SubscriptionRepository: {
    getSubscriptions: () => mockGetSubscriptions(),
    getTasks: () => mockGetTasks(),
  },
  subscriptionQueryKeys: { all: ['subscriptions'], tasks: ['subscriptions', 'tasks'] },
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

async function flush() {
  // React Query notifies on a timer. The timers are fake, so a slow machine cannot
  // make this return too early.
  await act(() => jest.advanceTimersByTimeAsync(10));
}

async function renderScreen() {
  render(
    <QueryClientProvider client={client}>
      <SubscriptionsScreen />
    </QueryClientProvider>
  );
  await flush();
}

describe('SubscriptionsScreen', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    client = createClient();
  });

  afterEach(() => {
    screen.unmount();
    client.clear();
    jest.useRealTimers();
  });

  test('renders the fields the backend sends', async () => {
    const lastCheck = 1766000000000;
    mockGetSubscriptions.mockResolvedValue([
      {
        id: 's1',
        author: 'Some Channel',
        authorUrl: 'https://example.com/c',
        lastCheck,
        downloadCount: 12,
        paused: 0,
      },
      { id: 's2', author: 'New Channel', lastCheck: null, downloadCount: 0, paused: 1 },
    ]);
    mockGetTasks.mockResolvedValue([
      {
        id: 't1',
        author: 'Some Channel',
        status: 'active',
        totalVideos: 40,
        currentVideoIndex: 10,
        error: '{"version":1}',
        planningError: { message: 'Planning failed' },
      },
    ]);
    await renderScreen();

    expect(screen.queryByText('https://example.com/c')).toBeNull();
    expect(screen.getAllByText(/Last check:/)).toHaveLength(1);
    expect(
      screen.getByText(`Last check: ${new Date(lastCheck).toLocaleString()}`)
    ).toBeTruthy();
    expect(screen.getByText('Downloaded: 12')).toBeTruthy();
    expect(screen.getByText('Progress: 25%')).toBeTruthy();
    expect(screen.getByText('Planning failed')).toBeTruthy();
  });

  test('distinguishes loading, failed and empty sections', async () => {
    mockGetSubscriptions.mockRejectedValue({ code: 'SERVER', message: 'boom' });
    mockGetTasks.mockResolvedValue([]);
    await renderScreen();
    expect(screen.getByText('No active subscription tasks.')).toBeTruthy();
    expect(screen.getByText('boom')).toBeTruthy();
    expect(screen.queryByText('No subscriptions found.')).toBeNull();
  });
});
