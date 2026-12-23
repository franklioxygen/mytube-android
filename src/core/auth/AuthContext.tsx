/**
 * Auth state: startup probe, role, login/logout.
 * Per 02-auth-session.md: cookie-based session, store only role (no password).
 */

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { setUnauthorizedHandler } from '../api/client';
import {
  verifyAdminPassword,
  verifyVisitorPassword,
  logout as apiLogout,
} from '../api/endpoints/auth';
import { AuthRepository } from '../repositories';
import {
  clearNativeCookiesAfter,
  waitForCookieCleanup,
} from './nativeCookies';
import { getStoredRole, setStoredRole } from './roleStorage';
import { resolveStartupRole, runStartupProbe } from './startupProbe';
import type { StartupProbeResult } from './startupProbe';
import type { Role } from '../utils/roleGate';
import type {
  LoginResponse,
  PasswordEnabledResponse,
  PasskeyAuthBeginResponse,
} from '../../types';
import type { AppError } from '../api/client';

interface AuthState {
  role: Role;
  hasValidSession: boolean;
  loginRequired: boolean;
  /** The backend gave no answer at startup, so login and session are unknown. */
  startupProbeFailed: boolean;
  passwordEnabled: PasswordEnabledResponse | null;
  loading: boolean;
  error: AppError | null;
  waitTimeMs: number | null;
}

interface AuthContextValue extends AuthState {
  loginAsAdmin: (password: string) => Promise<boolean>;
  loginAsVisitor: (password: string) => Promise<boolean>;
  startPasskeyAuth: () => Promise<PasskeyAuthBeginResponse>;
  loginWithPasskey: (credentialResponse: unknown, challenge: string) => Promise<boolean>;
  logout: () => Promise<void>;
  clearError: () => void;
  refreshAuthConfig: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function isLoginSuccess(r: LoginResponse): r is { success: true; role: 'admin' | 'visitor' } {
  if (r == null || typeof r !== 'object') return false;
  const candidate = r as { success?: unknown; role?: unknown };
  return (
    candidate.success === true &&
    (candidate.role === 'admin' || candidate.role === 'visitor')
  );
}

function loginFailureErrorCode(body: { statusCode?: number }): AppError['code'] {
  return body.statusCode === 429 ? 'RATE_LIMIT' : 'UNAUTHENTICATED';
}

function safeGetStoredRole(): Role {
  try {
    return getStoredRole();
  } catch {
    return null;
  }
}

function safeSetStoredRole(role: Role): void {
  try {
    setStoredRole(role);
  } catch {
    // Ignore storage failures so auth bootstrap cannot get stuck.
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<AuthState>(() => ({
    role: safeGetStoredRole(),
    hasValidSession: false,
    loginRequired: false,
    startupProbeFailed: false,
    passwordEnabled: null,
    loading: true,
    error: null,
    waitTimeMs: null,
  }));

  const loginRequiredRef = useRef(state.loginRequired);
  useEffect(() => {
    loginRequiredRef.current = state.loginRequired;
  }, [state.loginRequired]);

  /** The running probe. Replacing or clearing it discards that probe's result. */
  const probeRef = useRef<AbortController | null>(null);

  const cancelProbe = useCallback(() => {
    probeRef.current?.abort();
    probeRef.current = null;
  }, []);

  const runProbe = useCallback(async (): Promise<StartupProbeResult | null> => {
    cancelProbe();
    const probe = new AbortController();
    probeRef.current = probe;

    await waitForCookieCleanup();
    if (probeRef.current !== probe) return null;
    const result = await runStartupProbe(safeGetStoredRole(), probe.signal);
    if (probeRef.current !== probe) return null;
    probeRef.current = null;

    if (result.status === 'resolved') {
      safeSetStoredRole(result.role);
      if (!result.hasValidSession) queryClient.clear();
      setState(s => ({
        ...s,
        passwordEnabled: result.passwordEnabled ?? s.passwordEnabled,
        loginRequired: result.loginRequired,
        hasValidSession: result.hasValidSession,
        startupProbeFailed: false,
        role: result.role,
        loading: false,
        error: null,
      }));
    }
    return result;
  }, [cancelProbe, queryClient]);

  const refreshAuthConfig = useCallback(async () => {
    setState(s => ({ ...s, loading: true, startupProbeFailed: false, error: null }));
    const result = await runProbe();
    if (result?.status !== 'failed') return;
    // Nothing is known about the session, so keep the stored role and assume
    // the restrictive case. RootNavigator offers a retry.
    setState(s => ({
      ...s,
      loginRequired: true,
      hasValidSession: false,
      startupProbeFailed: true,
      loading: false,
      error: result.error,
    }));
  }, [runProbe]);

  useEffect(() => {
    refreshAuthConfig();
    return cancelProbe;
  }, [refreshAuthConfig, cancelProbe]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      // The probe interprets its own 401.
      if (probeRef.current != null) return;

      if (!loginRequiredRef.current) {
        // Either login was enabled on the backend since startup, or a single
        // endpoint is forbidden. Ask again without leaving the current screen.
        runProbe();
        return;
      }

      safeSetStoredRole(null);
      queryClient.clear();
      setState(s => ({ ...s, role: null, hasValidSession: false }));
    });
    return () => setUnauthorizedHandler(() => {});
  }, [queryClient, runProbe]);

  const login = useCallback(
    async (
      request: () => Promise<LoginResponse>,
      defaultFailureMessage: string
    ): Promise<boolean> => {
      const fail = (error: AppError) => {
        setState(s => ({
          ...s,
          error,
          hasValidSession: false,
          waitTimeMs: error.waitTimeMs ?? null,
        }));
        return false;
      };

      setState(s => ({ ...s, error: null, waitTimeMs: null }));
      try {
        await waitForCookieCleanup();
        const res = await request();
        if (!isLoginSuccess(res)) {
          const body = res as { waitTime?: number; message?: string; statusCode?: number };
          return fail({
            code: loginFailureErrorCode(body),
            message: body.message ?? defaultFailureMessage,
            waitTimeMs: body.waitTime,
          });
        }
        safeSetStoredRole(res.role);
        setState(s => ({
          ...s,
          role: res.role,
          hasValidSession: true,
          error: null,
          waitTimeMs: null,
        }));
        return true;
      } catch (e) {
        return fail(e as AppError);
      }
    },
    []
  );

  const loginAsAdmin = useCallback(
    (password: string) => login(() => verifyAdminPassword(password), 'Login failed'),
    [login]
  );

  const loginAsVisitor = useCallback(
    (password: string) => login(() => verifyVisitorPassword(password), 'Login failed'),
    [login]
  );

  /** Never rejects: the local session ends even if the backend is unreachable. */
  const logout = useCallback(async () => {
    await clearNativeCookiesAfter(apiLogout());
    cancelProbe();
    safeSetStoredRole(null);
    // With login disabled the main screens stay mounted and there is no other
    // identity to hide their data from.
    if (loginRequiredRef.current) queryClient.clear();
    setState(s => ({
      ...s,
      role: null,
      hasValidSession: !s.loginRequired,
      error: null,
      waitTimeMs: null,
    }));
  }, [cancelProbe, queryClient]);

  const clearError = useCallback(() => {
    setState(s => ({ ...s, error: null }));
  }, []);

  const startPasskeyAuth = useCallback(
    async (): Promise<PasskeyAuthBeginResponse> => AuthRepository.passkeysAuthenticate(),
    []
  );

  const loginWithPasskey = useCallback(
    (credentialResponse: unknown, challenge: string) =>
      login(
        () =>
          AuthRepository.passkeysAuthenticateVerify(
            credentialResponse as Record<string, unknown>,
            challenge
          ),
        'Passkey login failed'
      ),
    [login]
  );

  const value: AuthContextValue = {
    ...state,
    loginAsAdmin,
    loginAsVisitor,
    startPasskeyAuth,
    loginWithPasskey,
    logout,
    clearError,
    refreshAuthConfig,
  };

  return (
    <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

// Test-only helper.
export function __resolveStartupRoleForTests(
  loginRequired: boolean,
  hasValidSession: boolean,
  probeRole: Role
): Role {
  return resolveStartupRole(loginRequired, hasValidSession, probeRole);
}
