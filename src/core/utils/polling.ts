/**
 * Polling helpers aligned with 06-state-and-polling.md recommendations.
 */

import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import {
  useQuery,
  type QueryKey,
  type UseQueryResult,
} from '@tanstack/react-query';
import type { AppError } from '../api/client';

const BACKOFF_STEPS_MS = [2000, 5000, 10000, 20000, 60000];
const RATE_LIMIT_INTERVAL_MS = 60000;

export function getPollingRetryDelayMs(attempt: number): number {
  const index = Math.max(0, Math.min(BACKOFF_STEPS_MS.length - 1, attempt));
  return BACKOFF_STEPS_MS[index];
}

/** Add +/-20% jitter to avoid synchronized client bursts. */
export function getJitteredIntervalMs(baseMs: number): number {
  const factor = 0.8 + Math.random() * 0.4;
  return Math.max(1000, Math.round(baseMs * factor));
}

/**
 * 04-error-handling.md:
 * - auto-retry only transient network/server failures
 * - do not auto-retry 400/401/403/404/409/429
 */
export function shouldRetryPollingError(error: AppError | null): boolean {
  if (error == null) return true;
  return error.code === 'NETWORK' || error.code === 'SERVER';
}

interface PollingState {
  status: 'pending' | 'error' | 'success';
  error: AppError | null;
  errorUpdateCount: number;
}

/**
 * Build a function that turns a query's state and its base interval into the
 * next `refetchInterval`. React Query restarts the timer whenever the returned
 * value changes, so the jitter is only redrawn when the base interval does.
 */
export function createPollingInterval(): (
  state: PollingState,
  baseMs: number | false
) => number | false {
  let jitteredBaseMs: number | null = null;
  let jitteredMs = 0;
  let errorsBeforeStreak: number | null = null;

  const jitter = (baseMs: number): number => {
    if (baseMs !== jitteredBaseMs) {
      jitteredBaseMs = baseMs;
      jitteredMs = getJitteredIntervalMs(baseMs);
    }
    return jitteredMs;
  };

  return ({ status, error, errorUpdateCount }, baseMs) => {
    if (status === 'success') errorsBeforeStreak = errorUpdateCount;

    if (error != null) {
      if (error.code === 'UNAUTHENTICATED' || error.code === 'FORBIDDEN') {
        return false;
      }
      if (error.code === 'RATE_LIMIT') {
        return typeof error.retryAfterMs === 'number'
          ? Math.max(1000, error.retryAfterMs)
          : jitter(RATE_LIMIT_INTERVAL_MS);
      }
      if (shouldRetryPollingError(error)) {
        errorsBeforeStreak ??= errorUpdateCount - 1;
        const attempt = errorUpdateCount - errorsBeforeStreak - 1;
        return jitter(Math.max(baseMs || 0, getPollingRetryDelayMs(attempt)));
      }
    }
    return baseMs === false ? false : jitter(baseMs);
  };
}

/** True while the app is in the foreground and the current screen is focused. */
export function useCanPoll(): boolean {
  const isFocused = useIsFocused();
  const [appState, setAppState] = useState(AppState.currentState);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', setAppState);
    return () => subscription.remove();
  }, []);

  return isFocused && appState === 'active';
}

interface PollingQueryOptions<TData> {
  queryKey: QueryKey;
  queryFn: () => Promise<TData>;
  canPoll: boolean;
  /** Base interval for the latest data; false stops polling until resumed. */
  getIntervalMs: (data: TData | undefined) => number | false;
}

/**
 * useQuery with lifecycle-aware polling. Fetches once each time `canPoll`
 * becomes true, then at a stable jittered interval.
 */
export function usePollingQuery<TData>({
  queryKey,
  queryFn,
  canPoll,
  getIntervalMs,
}: PollingQueryOptions<TData>): UseQueryResult<TData, AppError> {
  const [getNextInterval] = useState(createPollingInterval);

  const query = useQuery<TData, AppError>({
    queryKey,
    queryFn,
    // Retries live in api/client.ts; after that, the next poll is the retry.
    retry: false,
    // The effect below owns the refetch on resume.
    refetchOnWindowFocus: false,
    refetchInterval: ({ state }) =>
      canPoll ? getNextInterval(state, getIntervalMs(state.data)) : false,
  });
  const { refetch } = query;

  useEffect(() => {
    if (!canPoll) return;
    // Join a request already in flight (e.g. the fetch on mount).
    refetch({ cancelRefetch: false }).catch(() => {});
  }, [canPoll, refetch]);

  return query;
}
