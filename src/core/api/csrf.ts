/**
 * CSRF token store for the backend's double-submit check.
 *
 * The backend (MyTube repo, backend/src/middleware/csrfMiddleware.ts) sends the
 * token in the `X-CSRF-Token` response header and requires it back, matching the
 * CSRF cookie, on every write. It validates before issuing, so a rejected write
 * carries no replacement token: a new one has to be fetched with a GET.
 */

import axios from 'axios';
import { API_TIMEOUT_MS } from '../utils/env';
import type { AppError } from './errors';
import { buildInFlightKey, withInFlightKey } from './inFlight';
import { assertOutboundUrlAllowed } from './runtimeBaseUrl';

export const CSRF_HEADER = 'X-CSRF-Token';

/** Public endpoint, so it answers (with a token) even without a session. */
const CSRF_REFRESH_PATH = '/settings/password-enabled';

/** Keyed by backend, so one server's token is never sent to another. */
const tokensByBaseUrl = new Map<string, string>();

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.trim().replace(/\/+$/, '');
}

export function getCsrfToken(baseUrl: string): string | null {
  return tokensByBaseUrl.get(normalizeBaseUrl(baseUrl)) ?? null;
}

/** Store the token from a response, if it has one. Returns whether it did. */
export function captureCsrfToken(
  baseUrl: string | undefined,
  headers: unknown
): boolean {
  if (baseUrl == null || headers == null) return false;
  const token = (headers as Record<string, unknown>)[CSRF_HEADER.toLowerCase()];
  if (typeof token !== 'string' || token.length === 0) return false;
  tokensByBaseUrl.set(normalizeBaseUrl(baseUrl), token);
  return true;
}

export function isCsrfRejection(error: AppError): boolean {
  return error.code === 'FORBIDDEN' && error.backendType === 'csrf';
}

/**
 * Fetch a token that matches the current CSRF cookie. Concurrent callers share
 * one request. Never rejects; resolves to whether a token was received.
 */
export function refreshCsrfToken(baseUrl: string): Promise<boolean> {
  const url = `${normalizeBaseUrl(baseUrl)}${CSRF_REFRESH_PATH}`;
  return withInFlightKey(buildInFlightKey('GET', url), async () => {
    try {
      assertOutboundUrlAllowed(url, baseUrl);
      const response = await axios.get(url, {
        withCredentials: true,
        timeout: API_TIMEOUT_MS,
        validateStatus: () => true,
      });
      return captureCsrfToken(baseUrl, response.headers);
    } catch {
      return false;
    }
  });
}

// Test-only helper.
export function __resetCsrfTokensForTests(): void {
  tokensByBaseUrl.clear();
}
