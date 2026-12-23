import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react-native';
import { filterVisibleForRole } from '../../src/core/utils/visibility';
import { useVisibleVideos } from '../../src/hooks/useVisibleVideos';

const videos = [
  { id: 'a', title: 'No flag' },
  { id: 'b', title: 'Visible', visibility: 1 },
  { id: 'c', title: 'Hidden', visibility: 0 },
];

jest.mock('../../src/core/repositories', () => ({
  VideoRepository: { getVideos: () => mockGetVideos() },
  videoQueryKeys: { all: ['videos'] },
}));
const mockGetVideos = jest.fn(() => Promise.resolve(videos));
let mockRole: string | null;
jest.mock('../../src/core/auth/AuthContext', () => ({ useAuth: () => ({ role: mockRole }) }));

// waitFor then counts fake time, not the speed of the machine.
beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const ids = (list: { id: string }[] | undefined) => list?.map(v => v.id);

test('only visitors have hidden videos left out', () => {
  expect(ids(filterVisibleForRole(videos, 'visitor'))).toEqual(['a', 'b']);
  expect(ids(filterVisibleForRole(videos, 'admin'))).toEqual(['a', 'b', 'c']);
  expect(ids(filterVisibleForRole(videos, null))).toEqual(['a', 'b', 'c']);
});

test('the hook follows the role without changing the shared cache', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  mockRole = 'visitor';
  const { result, rerender, unmount } = renderHook(() => useVisibleVideos(), {
    wrapper: ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  await waitFor(() => expect(ids(result.current.data)).toEqual(['a', 'b']));
  expect(client.getQueryData(['videos'])).toEqual(videos);

  mockRole = 'admin';
  rerender({});
  expect(ids(result.current.data)).toEqual(['a', 'b', 'c']);
  unmount();
  client.clear();
});
