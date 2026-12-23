/**
 * Asks the backend whether login is required and whether the stored session
 * cookie is still valid.
 */

import { getPasswordEnabled, probeSettings } from '../api/endpoints/auth';
import type { ApiGetOptions, AppError } from '../api/client';
import type { PasswordEnabledResponse } from '../../types';
import type { Role } from '../utils/roleGate';

/** Per request. The user can retry, so fail fast instead of retrying silently. */
export const STARTUP_PROBE_TIMEOUT_MS = 8000;

export type StartupProbeResult =
  | {
      status: 'resolved';
      passwordEnabled: PasswordEnabledResponse | null;
      loginRequired: boolean;
      hasValidSession: boolean;
      role: Role;
    }
  /** The backend gave no usable answer: says nothing about login or session. */
  | { status: 'failed'; error: AppError };

function normalizeRole(role: unknown): Role {
  return role === 'admin' || role === 'visitor' ? role : null;
}

export function getReportedRole(response: unknown): Role {
  if (response == null || typeof response !== 'object') return null;
  const candidate = response as Record<string, unknown>;
  return (
    normalizeRole(candidate.authenticatedRole) ??
    normalizeRole(candidate.role) ??
    normalizeRole(candidate.userRole) ??
    normalizeRole(candidate.currentRole)
  );
}

export function resolveStartupRole(
  loginRequired: boolean,
  hasValidSession: boolean,
  probeRole: Role
): Role {
  if (!loginRequired) return null;
  return hasValidSession ? probeRole : null;
}

function isAuthRejection(error: AppError): boolean {
  return error.code === 'UNAUTHENTICATED' || error.code === 'FORBIDDEN';
}

export async function runStartupProbe(
  storedRole: Role,
  signal: AbortSignal
): Promise<StartupProbeResult> {
  const options: ApiGetOptions = {
    timeoutMs: STARTUP_PROBE_TIMEOUT_MS,
    noRetry: true,
    signal,
  };

  let passwordEnabled: PasswordEnabledResponse | null = null;
  try {
    passwordEnabled = await getPasswordEnabled(options);
  } catch (e) {
    const error = e as AppError;
    // Some backends do not support /settings/password-enabled reliably, so
    // /settings decides below. Pointless if the backend cannot be reached.
    if (error.code === 'NETWORK' || signal.aborted) {
      return { status: 'failed', error };
    }
  }

  if (passwordEnabled != null) {
    const loginRequired =
      passwordEnabled.loginRequired ?? passwordEnabled.enabled ?? false;
    if (!loginRequired) {
      return {
        status: 'resolved',
        passwordEnabled,
        loginRequired: false,
        hasValidSession: true,
        role: null,
      };
    }
  }

  try {
    const role = getReportedRole(await probeSettings(options)) ?? storedRole;
    // Without /settings/password-enabled, having a role is the only sign that
    // the backend uses login.
    const loginRequired = passwordEnabled != null || role != null;
    return {
      status: 'resolved',
      passwordEnabled,
      loginRequired,
      hasValidSession: true,
      role: resolveStartupRole(loginRequired, true, role),
    };
  } catch (e) {
    const error = e as AppError;
    if (!isAuthRejection(error)) return { status: 'failed', error };
    return {
      status: 'resolved',
      passwordEnabled,
      loginRequired: true,
      hasValidSession: false,
      role: null,
    };
  }
}
