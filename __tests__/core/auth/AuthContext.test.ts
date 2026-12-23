import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AuthProvider, useAuth } from '../../../src/core/auth/AuthContext';
import type { AppError } from '../../../src/core/api/client';

jest.mock('../../../src/core/api/client', () => ({
  setUnauthorizedHandler: jest.fn(),
}));
jest.mock('../../../src/core/api/endpoints/auth', () => ({
  getPasswordEnabled: jest.fn(),
  probeSettings: jest.fn(),
  verifyAdminPassword: jest.fn(),
  verifyVisitorPassword: jest.fn(),
  passkeysAuthenticateVerify: jest.fn(),
  logout: jest.fn(),
}));
jest.mock('../../../src/core/auth/roleStorage', () => ({
  getStoredRole: jest.fn(),
  setStoredRole: jest.fn(),
}));
jest.mock('../../../src/core/auth/nativeCookies', () => ({
  clearNativeCookiesAfter: jest.fn((request: Promise<unknown>) =>
    request.then(
      () => {},
      () => {}
    )
  ),
  waitForCookieCleanup: jest.fn(() => Promise.resolve()),
}));

import { setUnauthorizedHandler } from '../../../src/core/api/client';
import * as authEndpoints from '../../../src/core/api/endpoints/auth';
import * as cookies from '../../../src/core/auth/nativeCookies';
import * as roleStorage from '../../../src/core/auth/roleStorage';

const endpoints = jest.mocked(authEndpoints);

const NETWORK_ERROR: AppError = { code: 'NETWORK', message: 'Network Error' };
const SERVER_ERROR: AppError = { code: 'SERVER', httpStatus: 503, message: 'Down' };
const UNAUTHENTICATED: AppError = {
  code: 'UNAUTHENTICATED',
  httpStatus: 401,
  message: 'Authentication required',
};

let storedRole: 'admin' | 'visitor' | null;
let queryClient: QueryClient;

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(r => {
    resolve = r;
  });
  return { promise, resolve };
}

function renderAuth() {
  return renderHook(() => useAuth(), {
    wrapper: ({ children }: { children: React.ReactNode }) =>
      React.createElement(
        QueryClientProvider,
        { client: queryClient },
        React.createElement(AuthProvider, null, children)
      ),
  });
}

async function renderSettledAuth() {
  const view = renderAuth();
  await waitFor(() => expect(view.result.current.loading).toBe(false));
  return view;
}

function triggerUnauthorized() {
  const handler = jest.mocked(setUnauthorizedHandler).mock.lastCall?.[0];
  handler?.();
}

beforeEach(() => {
  // findBy and waitFor then count fake time, not the speed of the machine.
  jest.useFakeTimers();
  jest.resetAllMocks();
  storedRole = null;
  queryClient = new QueryClient();
  queryClient.setQueryData(['videos'], ['cached']);
  jest.mocked(roleStorage.getStoredRole).mockImplementation(() => storedRole);
  jest.mocked(roleStorage.setStoredRole).mockImplementation(role => {
    storedRole = role;
  });
  jest.mocked(cookies.waitForCookieCleanup).mockResolvedValue();
  jest
    .mocked(cookies.clearNativeCookiesAfter)
    .mockImplementation(request => request.then(() => {}, () => {}));
  endpoints.getPasswordEnabled.mockResolvedValue({ enabled: true, loginRequired: true });
  endpoints.probeSettings.mockResolvedValue({ authenticatedRole: 'admin' });
});

afterEach(() => {
  queryClient.clear();
  jest.useRealTimers();
});

describe('startup probe', () => {
  test('restores the role the backend reports as authenticatedRole', async () => {
    const { result } = await renderSettledAuth();

    expect(result.current).toMatchObject({
      loginRequired: true,
      hasValidSession: true,
      role: 'admin',
      startupProbeFailed: false,
    });
    expect(storedRole).toBe('admin');
  });

  test('trusts the reported role over the stored one', async () => {
    storedRole = 'admin';
    endpoints.probeSettings.mockResolvedValue({ authenticatedRole: 'visitor' });
    const { result } = await renderSettledAuth();
    expect(result.current.role).toBe('visitor');
    expect(storedRole).toBe('visitor');
  });

  test('uses the stored role when the backend reports none', async () => {
    storedRole = 'visitor';
    endpoints.probeSettings.mockResolvedValue({});
    const { result } = await renderSettledAuth();
    expect(result.current.role).toBe('visitor');
  });

  test('clears the role when login is not required', async () => {
    storedRole = 'visitor';
    endpoints.getPasswordEnabled.mockResolvedValue({ enabled: false, loginRequired: false });
    const { result } = await renderSettledAuth();
    expect(result.current).toMatchObject({ loginRequired: false, role: null });
    expect(storedRole).toBeNull();
    expect(endpoints.probeSettings).not.toHaveBeenCalled();
  });

  test('asks for login when the session is rejected', async () => {
    storedRole = 'admin';
    endpoints.probeSettings.mockRejectedValue(UNAUTHENTICATED);
    const { result } = await renderSettledAuth();
    expect(result.current).toMatchObject({
      loginRequired: true,
      hasValidSession: false,
      startupProbeFailed: false,
      role: null,
      error: null,
    });
    expect(storedRole).toBeNull();
  });

  test.each([
    ['password-enabled is unreachable', NETWORK_ERROR, null],
    ['settings is unreachable', null, NETWORK_ERROR],
    ['settings answers 5xx', null, SERVER_ERROR],
    ['both answer 5xx', SERVER_ERROR, SERVER_ERROR],
  ])('keeps the stored role when %s', async (_name, first, second) => {
    storedRole = 'admin';
    if (first) endpoints.getPasswordEnabled.mockRejectedValue(first);
    if (second) endpoints.probeSettings.mockRejectedValue(second);
    const { result } = await renderSettledAuth();
    expect(result.current).toMatchObject({
      startupProbeFailed: true,
      hasValidSession: false,
      loginRequired: true,
      role: 'admin',
      error: first ?? second,
    });
    expect(storedRole).toBe('admin');
  });

  test('recovers the session on retry after a failure', async () => {
    storedRole = 'admin';
    endpoints.getPasswordEnabled.mockRejectedValueOnce(NETWORK_ERROR);
    const { result } = await renderSettledAuth();
    expect(result.current.startupProbeFailed).toBe(true);

    await act(() => result.current.refreshAuthConfig());

    expect(result.current).toMatchObject({
      startupProbeFailed: false,
      hasValidSession: true,
      role: 'admin',
      error: null,
    });
  });

  test('decides from /settings when password-enabled is unsupported', async () => {
    endpoints.getPasswordEnabled.mockRejectedValue({ code: 'NOT_FOUND', message: '404' });
    endpoints.probeSettings.mockRejectedValue(UNAUTHENTICATED);
    const { result } = await renderSettledAuth();
    expect(result.current).toMatchObject({ loginRequired: true, hasValidSession: false });
  });

  test('uses a short timeout without retries', async () => {
    await renderSettledAuth();
    for (const mock of [endpoints.getPasswordEnabled, endpoints.probeSettings]) {
      const options = mock.mock.calls[0][0];
      expect(options?.noRetry).toBe(true);
      expect(options?.timeoutMs).toBeLessThan(15000);
    }
  });

  test('a retry aborts the running probe and ignores its late result', async () => {
    const first = deferred<{ enabled: boolean; loginRequired: boolean }>();
    endpoints.getPasswordEnabled.mockReturnValueOnce(first.promise);
    const { result } = renderAuth();
    await waitFor(() => expect(endpoints.getPasswordEnabled).toHaveBeenCalledTimes(1));

    await act(() => result.current.refreshAuthConfig());
    expect(endpoints.getPasswordEnabled.mock.calls[0][0]?.signal?.aborted).toBe(true);
    expect(result.current).toMatchObject({ loginRequired: true, role: 'admin' });

    await act(async () => first.resolve({ enabled: false, loginRequired: false }));
    expect(result.current).toMatchObject({ loginRequired: true, role: 'admin' });
    expect(storedRole).toBe('admin');
  });

  test('waits for the previous backend cookies to be cleared', async () => {
    const cleanup = deferred<void>();
    jest.mocked(cookies.waitForCookieCleanup).mockReturnValueOnce(cleanup.promise);
    const { result } = renderAuth();
    await act(async () => {});
    expect(endpoints.getPasswordEnabled).not.toHaveBeenCalled();

    await act(async () => cleanup.resolve());
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(endpoints.getPasswordEnabled).toHaveBeenCalledTimes(1);
  });
});

describe('unauthorized responses', () => {
  test('end the session and clear cached data', async () => {
    const { result } = await renderSettledAuth();
    act(() => triggerUnauthorized());
    expect(result.current).toMatchObject({
      loginRequired: true,
      hasValidSession: false,
      role: null,
    });
    expect(storedRole).toBeNull();
    expect(queryClient.getQueryData(['videos'])).toBeUndefined();
  });

  test('during a probe do not start another one', async () => {
    endpoints.probeSettings.mockImplementation(async () => {
      triggerUnauthorized();
      throw UNAUTHENTICATED;
    });
    const { result } = await renderSettledAuth();
    expect(result.current.hasValidSession).toBe(false);
    expect(endpoints.getPasswordEnabled).toHaveBeenCalledTimes(1);
  });

  test('lead to login when it was enabled after startup', async () => {
    endpoints.getPasswordEnabled.mockResolvedValueOnce({ enabled: false, loginRequired: false });
    endpoints.probeSettings.mockRejectedValue(UNAUTHENTICATED);
    const { result } = await renderSettledAuth();
    expect(result.current.loginRequired).toBe(false);

    act(() => triggerUnauthorized());
    expect(result.current.loading).toBe(false);
    await waitFor(() => expect(result.current.loginRequired).toBe(true));
    expect(result.current.hasValidSession).toBe(false);
    expect(queryClient.getQueryData(['videos'])).toBeUndefined();
  });

  test('change nothing when login is still disabled', async () => {
    endpoints.getPasswordEnabled.mockResolvedValue({ enabled: false, loginRequired: false });
    const { result } = await renderSettledAuth();
    await act(async () => triggerUnauthorized());
    expect(endpoints.getPasswordEnabled).toHaveBeenCalledTimes(2);
    expect(result.current).toMatchObject({ loginRequired: false, hasValidSession: true });
    expect(queryClient.getQueryData(['videos'])).toEqual(['cached']);
  });
});

describe('login', () => {
  type Auth = ReturnType<typeof useAuth>;
  const methods: [string, () => jest.Mock, (auth: Auth) => Promise<boolean>, string][] = [
    [
      'admin',
      () => endpoints.verifyAdminPassword as jest.Mock,
      auth => auth.loginAsAdmin('pw'),
      'Login failed',
    ],
    [
      'visitor',
      () => endpoints.verifyVisitorPassword as jest.Mock,
      auth => auth.loginAsVisitor('pw'),
      'Login failed',
    ],
    [
      'passkey',
      () => endpoints.passkeysAuthenticateVerify as jest.Mock,
      auth => auth.loginWithPasskey({}, 'challenge'),
      'Passkey login failed',
    ],
  ];

  beforeEach(() => {
    endpoints.probeSettings.mockRejectedValue(UNAUTHENTICATED);
  });

  test.each(methods)('%s: success stores the role', async (_name, mock, login) => {
    mock().mockResolvedValue({ success: true, role: 'visitor' });
    const { result } = await renderSettledAuth();
    await act(async () => {
      expect(await login(result.current)).toBe(true);
    });
    expect(result.current).toMatchObject({
      role: 'visitor',
      hasValidSession: true,
      error: null,
    });
    expect(storedRole).toBe('visitor');
  });

  test.each(methods)(
    '%s: a rejected login reports the error',
    async (_name, mock, login, defaultMessage) => {
      mock().mockResolvedValue({ success: false, statusCode: 429, waitTime: 5000 });
      const { result } = await renderSettledAuth();
      await act(async () => {
        expect(await login(result.current)).toBe(false);
      });
      expect(result.current).toMatchObject({
        hasValidSession: false,
        waitTimeMs: 5000,
        error: { code: 'RATE_LIMIT', message: defaultMessage },
      });
      expect(storedRole).toBeNull();
    }
  );

  test.each(methods)('%s: a thrown error is reported', async (_name, mock, login) => {
    mock().mockRejectedValue({ ...UNAUTHENTICATED, waitTimeMs: 3000 });
    const { result } = await renderSettledAuth();
    await act(async () => {
      expect(await login(result.current)).toBe(false);
    });
    expect(result.current).toMatchObject({
      hasValidSession: false,
      waitTimeMs: 3000,
      error: { code: 'UNAUTHENTICATED' },
    });
  });
});

describe('logout', () => {
  test.each([
    ['succeeds', () => endpoints.logout.mockResolvedValue({ success: true })],
    ['fails', () => endpoints.logout.mockRejectedValue(NETWORK_ERROR)],
  ])('clears role, cache and cookies when the request %s', async (_name, arrange) => {
    arrange();
    const { result } = await renderSettledAuth();

    await act(() => result.current.logout());

    expect(result.current).toMatchObject({
      loginRequired: true,
      hasValidSession: false,
      role: null,
    });
    expect(storedRole).toBeNull();
    expect(queryClient.getQueryData(['videos'])).toBeUndefined();
    expect(cookies.clearNativeCookiesAfter).toHaveBeenCalledTimes(1);
  });
});
