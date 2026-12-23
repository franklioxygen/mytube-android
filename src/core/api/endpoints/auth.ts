/**
 * Auth and session endpoints per 02-auth-session.md.
 */

import { i18n } from '../../../app/i18n';
import { apiGet, apiPost } from '../client';
import type { ApiGetOptions, AppError } from '../client';
import {
  CSRF_HEADER,
  captureCsrfToken,
  getCsrfToken,
  isCsrfRejection,
  refreshCsrfToken,
} from '../csrf';
import { parseApiError } from '../errors';
import { buildInFlightKey } from '../inFlight';
import { assertOutboundUrlAllowed } from '../runtimeBaseUrl';
import {
  LoginResponseSchema,
  PasswordEnabledSchema,
  parseWithSchema,
} from '../schemas';
import type {
  PasswordEnabledResponse,
  LoginResponse,
  PasskeysExistsResponse,
  PasskeyAuthBeginResponse,
} from '../../../types';
import axios from 'axios';

/** Short: the user has already moved on to another backend. */
const RESET_LOGOUT_TIMEOUT_MS = 5000;

export async function getPasswordEnabled(
  options?: ApiGetOptions
): Promise<PasswordEnabledResponse> {
  const raw = await apiGet<PasswordEnabledResponse>(
    '/settings/password-enabled',
    options
  );
  return parseWithSchema(
    PasswordEnabledSchema,
    raw,
    'getPasswordEnabled',
    { mode: 'throw' }
  );
}

/** Protected endpoint: answers only with a valid session or with login disabled. */
export async function probeSettings(options?: ApiGetOptions): Promise<object> {
  const raw = await apiGet<unknown>('/settings', options);
  // A captive portal or proxy can answer 200 with a page of its own.
  if (raw == null || typeof raw !== 'object') {
    const appError: AppError = {
      code: 'SERVER',
      message: i18n.t('errorInvalidResponse', { source: 'probeSettings' }),
      raw,
      recoverable: false,
    };
    throw appError;
  }
  return raw;
}

export function getPasskeysExists(): Promise<PasskeysExistsResponse> {
  return apiGet<PasskeysExistsResponse>('/settings/passkeys/exists');
}

export async function verifyAdminPassword(
  password: string
): Promise<LoginResponse> {
  const path = '/settings/verify-admin-password';
  const raw = await apiPost<LoginResponse>(path, { password }, buildInFlightKey('POST', path));
  return parseWithSchema(
    LoginResponseSchema,
    raw,
    'verifyAdminPassword',
    { mode: 'throw' }
  );
}

export async function verifyVisitorPassword(
  password: string
): Promise<LoginResponse> {
  const path = '/settings/verify-visitor-password';
  const raw = await apiPost<LoginResponse>(path, { password }, buildInFlightKey('POST', path));
  return parseWithSchema(
    LoginResponseSchema,
    raw,
    'verifyVisitorPassword',
    { mode: 'throw' }
  );
}

export function passkeysAuthenticate(): Promise<PasskeyAuthBeginResponse> {
  const path = '/settings/passkeys/authenticate';
  return apiPost<PasskeyAuthBeginResponse>(
    path,
    undefined,
    buildInFlightKey('POST', path)
  );
}

export async function passkeysAuthenticateVerify(
  body: Record<string, unknown>,
  challenge: string
): Promise<LoginResponse> {
  const path = '/settings/passkeys/authenticate/verify';
  const raw = await apiPost<LoginResponse>(path, { body, challenge }, buildInFlightKey('POST', path));
  return parseWithSchema(
    LoginResponseSchema,
    raw,
    'passkeysAuthenticateVerify',
    { mode: 'throw' }
  );
}

export function logout(): Promise<{ success: boolean; message?: string }> {
  const path = '/settings/logout';
  return apiPost<{ success: boolean; message?: string }>(
    path,
    undefined,
    buildInFlightKey('POST', path)
  );
}

export async function bestEffortLogoutFromBaseUrl(baseUrl: string): Promise<void> {
  const normalizedBaseUrl = baseUrl.trim().replace(/\/+$/, '');
  if (!normalizedBaseUrl) return;

  // Uses axios directly: the shared client always targets the current backend,
  // which has already changed by the time this request is sent.
  const logoutUrl = `${normalizedBaseUrl}/settings/logout`;
  const postLogout = () => {
    const csrfToken = getCsrfToken(normalizedBaseUrl);
    return axios.post(logoutUrl, undefined, {
      withCredentials: true,
      timeout: RESET_LOGOUT_TIMEOUT_MS,
      validateStatus: () => true,
      headers: {
        'Content-Type': 'application/json',
        ...(csrfToken ? { [CSRF_HEADER]: csrfToken } : {}),
      },
    });
  };

  try {
    assertOutboundUrlAllowed(logoutUrl, normalizedBaseUrl);
    let response = await postLogout();
    if (
      isCsrfRejection(parseApiError(response.status, response.data)) &&
      (await refreshCsrfToken(normalizedBaseUrl))
    ) {
      response = await postLogout();
    }
    captureCsrfToken(normalizedBaseUrl, response.headers);
  } catch {
    // Best-effort session invalidation: local reset still proceeds.
  }
}
