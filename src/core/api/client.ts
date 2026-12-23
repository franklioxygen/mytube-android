/**
 * HTTP client with credentials for cookie-based session.
 * Plan Phase 2.2: baseURL, timeout, retry, cookie (withCredentials), ApiError, 401/429 handling.
 * Per 02-auth-session.md: withCredentials: true.
 */

import axios, {
  AxiosError,
  AxiosRequestConfig,
  InternalAxiosRequestConfig,
} from 'axios';
import { i18n } from '../../app/i18n';
import { API_TIMEOUT_MS } from '../utils/env';
import { parseApiError, AppError, shouldRetry } from './errors';
import { unwrap } from './unwrap';
import type { RawApiResult } from './unwrap';
import { withInFlightKey } from './inFlight';
import {
  CSRF_HEADER,
  captureCsrfToken,
  getCsrfToken,
  isCsrfRejection,
  refreshCsrfToken,
} from './csrf';
import { assertOutboundUrlAllowed, getRuntimeApiBaseUrl } from './runtimeBaseUrl';

const MAX_RETRIES = 2;
const RETRY_DELAY_MS = 1000;
const RETRYABLE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

export const api = axios.create({
  baseURL: getRuntimeApiBaseUrl(),
  withCredentials: true,
  timeout: API_TIMEOUT_MS,
  headers: {
    'Content-Type': 'application/json',
  },
});

let onUnauthorized: (() => void) | null = null;

export function setUnauthorizedHandler(handler: () => void): void {
  onUnauthorized = handler;
}

function getRetryAfterHeader(
  response: AxiosError['response']
): unknown {
  const headers = response?.headers;
  if (!headers) return undefined;

  const withGet = headers as { get?: (name: string) => unknown };
  if (typeof withGet.get === 'function') {
    return withGet.get('retry-after');
  }

  const record = headers as Record<string, unknown>;
  return record['retry-after'] ?? record['Retry-After'];
}

function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/** Axios's own messages are English, so the common failures are named here. */
function getTransportMessage(error: AxiosError): string {
  switch (error.code) {
    case AxiosError.ECONNABORTED:
    case AxiosError.ETIMEDOUT:
      return i18n.t('errorTimeout');
    case AxiosError.ERR_NETWORK:
      return i18n.t('errorNetwork');
    default:
      return error.message || i18n.t('errorNetwork');
  }
}

function isRetryableMethod(method: string | undefined): boolean {
  if (typeof method !== 'string') return false;
  const normalizedMethod = method.trim().toUpperCase();
  if (normalizedMethod.length === 0) return false;
  return RETRYABLE_METHODS.has(normalizedMethod);
}

function shouldTriggerReauth(
  method: string | undefined,
  appError: AppError
): boolean {
  if (appError.code === 'UNAUTHENTICATED') return true;
  // 06-state-and-polling.md requires 401/403 auth-state handling for polling/read flows.
  if (appError.code === 'FORBIDDEN' && isRetryableMethod(method)) return true;
  return false;
}

api.interceptors.request.use(config => {
  const baseUrl = getRuntimeApiBaseUrl();
  config.baseURL = baseUrl;
  assertOutboundUrlAllowed(api.getUri(config));
  // Attach CSRF token to every request; backend ignores it on GET/HEAD/OPTIONS.
  const csrfToken = getCsrfToken(baseUrl);
  if (csrfToken) {
    config.headers.set(CSRF_HEADER, csrfToken);
  } else {
    config.headers.delete(CSRF_HEADER);
  }
  return config;
});

api.interceptors.response.use(
  response => {
    captureCsrfToken(response.config.baseURL, response.headers);
    return response;
  },
  async (error: AxiosError) => {
    const config = (error.config ?? null) as (InternalAxiosRequestConfig & {
      _retryCount?: number;
      _csrfRetried?: boolean;
      _noRetry?: boolean;
    }) | null;
    if (!config) {
      const fallbackError = parseApiError(
        error.response?.status ?? 0,
        error.response?.data,
        getTransportMessage(error),
        getRetryAfterHeader(error.response)
      );
      if (fallbackError.code === 'UNAUTHENTICATED') onUnauthorized?.();
      return Promise.reject(fallbackError);
    }
    // Error responses rotate the CSRF cookie too (e.g. a 401 after a restart).
    captureCsrfToken(config.baseURL, error.response?.headers);
    const retryCount = config._retryCount ?? 0;

    const httpStatus = error.response?.status ?? 0;
    const body = error.response?.data;

    const appError = parseApiError(
      httpStatus,
      body,
      error.response ? undefined : getTransportMessage(error),
      getRetryAfterHeader(error.response)
    );

    if (
      !config._noRetry &&
      retryCount < MAX_RETRIES &&
      isRetryableMethod(config.method) &&
      shouldRetry(appError)
    ) {
      config._retryCount = retryCount + 1;
      await delay(RETRY_DELAY_MS * (retryCount + 1));
      return api.request(config);
    }

    // The backend rejects a bad CSRF token before running the handler, so the
    // write had no effect and is safe to replay once with a fresh token. Not if
    // the backend was switched meanwhile: the replay would go to the new one.
    const baseUrl = config.baseURL;
    if (
      baseUrl != null &&
      !config._csrfRetried &&
      isCsrfRejection(appError) &&
      (await refreshCsrfToken(baseUrl)) &&
      baseUrl === getRuntimeApiBaseUrl()
    ) {
      config._csrfRetried = true;
      return api.request(config);
    }

    if (shouldTriggerReauth(config.method, appError)) {
      onUnauthorized?.();
    }

    return Promise.reject(appError);
  }
);

export interface ApiGetOptions {
  timeoutMs?: number;
  /** Fail on the first network/5xx error instead of retrying. */
  noRetry?: boolean;
  signal?: AbortSignal;
}

/** Typed get; throws AppError on failure. */
export async function apiGet<T>(
  url: string,
  { timeoutMs = API_TIMEOUT_MS, noRetry = false, signal }: ApiGetOptions = {}
): Promise<T> {
  const config: AxiosRequestConfig & { _noRetry: boolean } = {
    timeout: timeoutMs,
    signal,
    _noRetry: noRetry,
  };
  const res = await api.get<RawApiResult<T>>(url, config);
  return unwrap(res.data, res.status);
}

/**
 * With an inFlightKey, an identical write already pending is shared and a
 * different one to the same target waits for its turn (see withInFlightKey).
 */
async function sendWrite<T>(
  method: 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  url: string,
  data: unknown,
  inFlightKey: string | undefined
): Promise<T> {
  const runRequest = async (): Promise<T> => {
    const res = await api.request<RawApiResult<T>>({ method, url, data });
    return unwrap(res.data, res.status);
  };
  if (inFlightKey == null) return runRequest();

  const baseUrl = getRuntimeApiBaseUrl();
  return withInFlightKey(
    `${baseUrl} ${inFlightKey}`,
    async () => {
      // It may have waited: never send one backend's write to another.
      if (baseUrl !== getRuntimeApiBaseUrl()) {
        const appError: AppError = {
          code: 'UNKNOWN',
          message: i18n.t('errorBackendChanged'),
        };
        throw appError;
      }
      return runRequest();
    },
    JSON.stringify(data) ?? ''
  );
}

/** Typed post; throws AppError on failure. */
export function apiPost<T>(
  url: string,
  data?: unknown,
  inFlightKey?: string
): Promise<T> {
  return sendWrite<T>('POST', url, data, inFlightKey);
}

/** Typed put; throws AppError on failure. */
export function apiPut<T>(
  url: string,
  data?: unknown,
  inFlightKey?: string
): Promise<T> {
  return sendWrite<T>('PUT', url, data, inFlightKey);
}

/** Typed patch; throws AppError on failure. */
export function apiPatch<T>(
  url: string,
  data?: unknown,
  inFlightKey?: string
): Promise<T> {
  return sendWrite<T>('PATCH', url, data, inFlightKey);
}

/** Typed delete; throws AppError on failure. */
export function apiDelete<T>(url: string, inFlightKey?: string): Promise<T> {
  return sendWrite<T>('DELETE', url, undefined, inFlightKey);
}

export type { AppError };

// Test-only helper.
export function __isRetryableMethodForTests(
  method: string | undefined
): boolean {
  return isRetryableMethod(method);
}

export function __shouldTriggerReauthForTests(
  method: string | undefined,
  appError: AppError
): boolean {
  return shouldTriggerReauth(method, appError);
}
