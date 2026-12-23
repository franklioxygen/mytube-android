import { createElement, type ReactNode } from 'react';
import { AppState } from 'react-native';
import { act, renderHook } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  createPollingInterval,
  getJitteredIntervalMs,
  getPollingRetryDelayMs,
  shouldRetryPollingError,
  useCanPoll,
  usePollingQuery,
} from '../../../src/core/utils/polling';

let mockIsFocused = true;
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockIsFocused,
}));

describe('getPollingRetryDelayMs', () => {
  test('uses bounded backoff steps', () => {
    expect(getPollingRetryDelayMs(0)).toBe(2000);
    expect(getPollingRetryDelayMs(1)).toBe(5000);
    expect(getPollingRetryDelayMs(2)).toBe(10000);
    expect(getPollingRetryDelayMs(99)).toBe(60000);
  });
});

describe('getJitteredIntervalMs', () => {
  test('applies +/-20% jitter and keeps at least 1000ms', () => {
    const base = 2000;
    for (let i = 0; i < 20; i += 1) {
      const value = getJitteredIntervalMs(base);
      expect(value).toBeGreaterThanOrEqual(1600);
      expect(value).toBeLessThanOrEqual(2400);
    }

    expect(getJitteredIntervalMs(100)).toBeGreaterThanOrEqual(1000);
  });
});

describe('shouldRetryPollingError', () => {
  test('retries only transient network/server errors', () => {
    expect(
      shouldRetryPollingError({
        code: 'NETWORK',
        message: 'offline',
      } as any)
    ).toBe(true);

    expect(
      shouldRetryPollingError({
        code: 'SERVER',
        httpStatus: 503,
        message: 'unavailable',
      } as any)
    ).toBe(true);

    expect(
      shouldRetryPollingError({
        code: 'VALIDATION',
        httpStatus: 400,
        message: 'bad input',
      } as any)
    ).toBe(false);

    expect(
      shouldRetryPollingError({
        code: 'NOT_FOUND',
        httpStatus: 404,
        message: 'missing',
      } as any)
    ).toBe(false);
  });
});

describe('createPollingInterval', () => {
  const ok = { status: 'success' as const, error: null, errorUpdateCount: 0 };
  const failed = (code: string, errorUpdateCount: number, extra = {}) => ({
    status: 'error' as const,
    error: { code, message: code, ...extra } as any,
    errorUpdateCount,
  });

  test('keeps the jittered value until the base interval changes', () => {
    const next = createPollingInterval();
    const first = next(ok, 30000);
    for (let i = 0; i < 20; i += 1) expect(next(ok, 30000)).toBe(first);
    expect(next(ok, 5000)).toBeLessThanOrEqual(6000);
    expect(next(ok, false)).toBe(false);
  });

  test('backs off on repeated transient failures and starts over after a success', () => {
    jest.spyOn(Math, 'random').mockReturnValue(0.5);
    const next = createPollingInterval();
    expect(next(ok, 2000)).toBe(2000);
    expect(next(failed('NETWORK', 1), 2000)).toBe(2000);
    expect(next(failed('NETWORK', 2), 2000)).toBe(5000);
    expect(next(failed('SERVER', 3), 2000)).toBe(10000);
    // Never faster than the base, and still polling when the base is off.
    expect(next(failed('SERVER', 3), 30000)).toBe(30000);
    expect(next(failed('SERVER', 3), false)).toBe(10000);
    next({ ...ok, errorUpdateCount: 3 }, 2000);
    expect(next(failed('NETWORK', 4), 2000)).toBe(2000);
    jest.restoreAllMocks();
  });

  test('stops on auth errors and respects Retry-After', () => {
    const next = createPollingInterval();
    expect(next(failed('UNAUTHENTICATED', 1), 2000)).toBe(false);
    expect(next(failed('FORBIDDEN', 1), 2000)).toBe(false);
    expect(next(failed('RATE_LIMIT', 1, { retryAfterMs: 7000 }), 2000)).toBe(7000);
    expect(next(failed('RATE_LIMIT', 1), 2000)).toBeGreaterThanOrEqual(48000);
  });
});

describe('usePollingQuery', () => {
  let client: QueryClient;
  let onAppState: (state: string) => void;
  const fast = jest.fn();
  const slow = jest.fn();

  const wrapper = ({ children }: { children: ReactNode }) =>
    createElement(QueryClientProvider, { client }, children);

  const renderPair = () =>
    renderHook(
      () => {
        const canPoll = useCanPoll();
        const a = usePollingQuery({
          queryKey: ['fast'],
          queryFn: fast,
          canPoll,
          getIntervalMs: () => 2000,
        });
        const b = usePollingQuery({
          queryKey: ['slow'],
          queryFn: slow,
          canPoll,
          getIntervalMs: () => 5000,
        });
        // Subscribe to every state change, as the screens do.
        return [a.data, a.isRefetching, a.error, b.data, b.isRefetching, b.error];
      },
      { wrapper }
    );
  const advance = (ms: number) => act(() => jest.advanceTimersByTimeAsync(ms));

  beforeEach(() => {
    jest.useFakeTimers();
    mockIsFocused = true;
    client = new QueryClient({ defaultOptions: { queries: { staleTime: 60000, gcTime: Infinity } } });
    (AppState as { currentState: string }).currentState = 'active';
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
      onAppState = handler as (state: string) => void;
      return { remove: jest.fn() } as any;
    });
    let n = 0;
    fast.mockReset().mockImplementation(async () => (n += 1));
    slow.mockReset().mockImplementation(async () => (n += 1));
  });

  afterEach(() => {
    client.clear();
    jest.restoreAllMocks();
    jest.useRealTimers();
  });

  test('a faster query on the same screen does not starve the slower one', async () => {
    renderPair();
    await advance(0);
    expect(slow).toHaveBeenCalledTimes(1);
    await advance(20000);
    expect(slow.mock.calls.length).toBeGreaterThanOrEqual(4);
  });

  test('fetches once on mount and once on return to the foreground', async () => {
    renderPair();
    await advance(0);
    expect(fast).toHaveBeenCalledTimes(1);

    act(() => onAppState('background'));
    await advance(60000);
    expect(fast).toHaveBeenCalledTimes(1);

    act(() => onAppState('active'));
    await advance(0);
    expect(fast).toHaveBeenCalledTimes(2);
    expect(slow).toHaveBeenCalledTimes(2);
  });

  test('fetches once when mounting over stale cached data', async () => {
    client.setQueryData(['fast'], 0, { updatedAt: 1 });
    renderPair();
    await advance(0);
    expect(fast).toHaveBeenCalledTimes(1);
  });

  test('does not add retries of its own and does not poll while unfocused', async () => {
    fast.mockRejectedValue({ code: 'NETWORK', message: 'offline' });
    const { result, rerender } = renderPair();
    await advance(0);
    expect(result.current[2]).toMatchObject({ code: 'NETWORK' });
    await advance(1000);
    expect(fast).toHaveBeenCalledTimes(1);

    mockIsFocused = false;
    rerender({});
    await advance(60000);
    expect(fast).toHaveBeenCalledTimes(1);
  });
});
