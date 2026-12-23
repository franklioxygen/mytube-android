import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
} from 'axios';
import {
  api,
  apiGet,
  apiPost,
  setUnauthorizedHandler,
} from '../../../src/core/api/client';
import {
  __resetCsrfTokensForTests,
  getCsrfToken,
} from '../../../src/core/api/csrf';
import { bestEffortLogoutFromBaseUrl } from '../../../src/core/api/endpoints/auth';
import { setRuntimeApiBaseUrl } from '../../../src/core/api/runtimeBaseUrl';

const BASE = 'http://nas.test:5551/api';
const OTHER_BASE = 'http://other.test:5551/api';

interface SentRequest {
  method: string;
  url: string;
  token: string | undefined;
  data: unknown;
}

/**
 * Stand-in for the backend plus the native cookie jar. Same rules as the real
 * server: a write needs header === cookie, is rejected before a token is issued,
 * and any other response (errors included) replaces an invalid CSRF cookie.
 */
class FakeBackend {
  sent: SentRequest[] = [];
  cookie: string | null = null;
  loggedIn = true;
  offline = false;
  /** Makes every write fail its CSRF check, whatever token it carries. */
  rejectAllWrites = false;
  /** Resolves the response body late; the cookie is already stored by then. */
  bodyDelays: Record<string, Promise<void>> = {};
  onRequest: ((path: string) => void) | null = null;
  private secret = 0;
  private issued = 0;

  restart(): void {
    this.secret += 1;
    this.loggedIn = false;
  }

  private issueToken(): string {
    if (this.cookie?.startsWith(`s${this.secret}.`) !== true) {
      this.issued += 1;
      this.cookie = `s${this.secret}.${this.issued}`;
    }
    return this.cookie as string;
  }

  paths(): string[] {
    return this.sent.map(r => `${r.method} ${r.url.replace(/^.*\/api/, '')}`);
  }

  adapter: AxiosAdapter = async config => {
    const method = (config.method ?? 'get').toUpperCase();
    const url = /^https?:/.test(config.url ?? '')
      ? (config.url as string)
      : `${config.baseURL}${config.url}`;
    const path = url.replace(/^.*\/api/, '');
    const token = config.headers.get('X-CSRF-Token') as string | undefined;
    this.sent.push({ method, url, token, data: config.data });
    this.onRequest?.(path);
    if (this.offline) {
      throw new AxiosError('Network Error', AxiosError.ERR_NETWORK, config);
    }

    let status = 200;
    let data: unknown = { success: true };
    const headers = new AxiosHeaders();
    const badToken =
      token == null ||
      token !== this.cookie ||
      !token.startsWith(`s${this.secret}.`);
    if (method !== 'GET' && (badToken || this.rejectAllWrites)) {
      status = 403;
      data = { error: 'invalid csrf token', type: 'csrf' };
    } else {
      headers.set('x-csrf-token', this.issueToken());
      if (path === '/missing') {
        status = 404;
        data = { error: 'not found' };
      } else if (path === '/forbidden') {
        status = 403;
        data = { success: false, error: 'Visitor role' };
      } else if (path === '/settings/logout') {
        this.loggedIn = false;
      } else if (!path.startsWith('/settings/') && !this.loggedIn) {
        status = 401;
        data = { success: false, error: 'Authentication required' };
      }
    }
    await this.bodyDelays[path];

    const response: AxiosResponse = {
      status,
      statusText: '',
      data,
      headers,
      config,
    };
    if (config.validateStatus == null || config.validateStatus(status)) {
      return response;
    }
    throw new AxiosError('failed', undefined, config, null, response);
  };
}

describe('CSRF token handling', () => {
  const originalAdapter = axios.defaults.adapter;
  const onUnauthorized = jest.fn();
  let backend: FakeBackend;

  beforeEach(() => {
    backend = new FakeBackend();
    api.defaults.adapter = backend.adapter;
    axios.defaults.adapter = backend.adapter;
    __resetCsrfTokensForTests();
    setRuntimeApiBaseUrl(BASE);
    onUnauthorized.mockClear();
    setUnauthorizedHandler(onUnauthorized);
  });

  afterAll(() => {
    axios.defaults.adapter = originalAdapter;
  });

  test('sends the token from an earlier response with a write', async () => {
    await apiGet('/videos');
    await apiPost('/videos/1/rate', { rating: 5 });

    expect(backend.paths()).toEqual(['GET /videos', 'POST /videos/1/rate']);
    expect(backend.sent[1].token).toBe(backend.cookie);
  });

  test('keeps the token carried by an error response', async () => {
    await apiGet('/videos');
    backend.restart();
    backend.loggedIn = true;
    await expect(apiGet('/missing')).rejects.toMatchObject({ code: 'NOT_FOUND' });
    backend.sent = [];

    await apiPost('/videos/1/rate');

    // Accepted first time: no rejection, so no refresh was needed.
    expect(backend.paths()).toEqual(['POST /videos/1/rate']);
  });

  test('login works when the backend restarted behind the login screen', async () => {
    await apiGet('/settings/password-enabled');
    backend.restart();
    backend.sent = [];

    await apiPost('/settings/verify-admin-password', { password: 'pw' });

    expect(backend.paths()).toEqual([
      'POST /settings/verify-admin-password',
      'GET /settings/password-enabled',
      'POST /settings/verify-admin-password',
    ]);
    expect(backend.sent[2].data).toBe(backend.sent[0].data);
    expect(JSON.parse(backend.sent[2].data as string)).toEqual({ password: 'pw' });
  });

  test('a write after the session expired asks the user to log in again', async () => {
    await apiGet('/videos');
    backend.restart();

    await expect(apiPost('/videos/1/rate')).rejects.toMatchObject({
      code: 'UNAUTHENTICATED',
    });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  test('recovers when parallel reads leave a token that is not the cookie', async () => {
    await apiGet('/videos');
    let finishBody = () => {};
    backend.bodyDelays['/videos'] = new Promise<void>(resolve => {
      finishBody = resolve;
    });
    backend.restart();
    backend.loggedIn = true;
    const sent = new Promise<void>(resolve => {
      backend.onRequest = () => resolve();
    });
    const slow = apiGet('/videos');
    await sent;
    backend.cookie = null; // the second read was sent before the first answered
    await apiGet('/collections');
    finishBody();
    await slow;
    expect(getCsrfToken(BASE)).not.toBe(backend.cookie);

    await expect(apiPost('/videos/1/rate')).resolves.toBeDefined();
    expect(getCsrfToken(BASE)).toBe(backend.cookie);
  });

  test('concurrent rejected writes share one refresh', async () => {
    await apiGet('/videos');
    backend.restart();
    backend.loggedIn = true;
    backend.sent = [];

    await Promise.all([apiPost('/videos/1/rate'), apiPost('/videos/2/rate')]);

    expect(
      backend.paths().filter(p => p === 'GET /settings/password-enabled')
    ).toHaveLength(1);
  });

  test('replays a write only once', async () => {
    await apiGet('/videos');
    backend.rejectAllWrites = true;
    backend.sent = [];

    await expect(apiPost('/videos/1/rate')).rejects.toMatchObject({
      code: 'FORBIDDEN',
      backendType: 'csrf',
    });
    expect(backend.paths()).toEqual([
      'POST /videos/1/rate',
      'GET /settings/password-enabled',
      'POST /videos/1/rate',
    ]);
  });

  test('reports the original error when the refresh fails', async () => {
    await apiGet('/videos');
    backend.restart();
    backend.sent = [];
    backend.onRequest = path => {
      if (path === '/settings/password-enabled') backend.offline = true;
    };

    await expect(apiPost('/videos/1/rate')).rejects.toMatchObject({
      code: 'FORBIDDEN',
      backendType: 'csrf',
    });
    expect(backend.paths()).toEqual([
      'POST /videos/1/rate',
      'GET /settings/password-enabled',
    ]);
  });

  test('does not replay a 403 that is about permissions', async () => {
    await apiGet('/videos');
    backend.sent = [];

    await expect(apiPost('/forbidden')).rejects.toMatchObject({ code: 'FORBIDDEN' });
    expect(backend.paths()).toEqual(['POST /forbidden']);
  });

  test('does not send one backend\'s token to another', async () => {
    await apiGet('/videos');
    const oldToken = getCsrfToken(BASE);
    setRuntimeApiBaseUrl(OTHER_BASE);
    backend.sent = [];

    await apiGet('/videos');

    expect(oldToken).not.toBeNull();
    expect(backend.sent[0]).toMatchObject({
      url: `${OTHER_BASE}/videos`,
      token: undefined,
    });
  });

  test('does not replay a write on a backend chosen during the refresh', async () => {
    await apiGet('/videos');
    backend.restart();
    backend.sent = [];
    backend.onRequest = path => {
      if (path === '/settings/password-enabled') setRuntimeApiBaseUrl(OTHER_BASE);
    };

    await expect(apiPost('/videos/1/rate')).rejects.toMatchObject({
      backendType: 'csrf',
    });
    expect(backend.sent.every(r => r.url.startsWith(BASE))).toBe(true);
  });

  describe('logout when leaving a backend', () => {
    test('is accepted by the old backend after the URL has changed', async () => {
      await apiGet('/videos');
      backend.sent = [];

      const logout = bestEffortLogoutFromBaseUrl(`${BASE}/`);
      setRuntimeApiBaseUrl(OTHER_BASE);
      await logout;

      expect(backend.loggedIn).toBe(false);
      expect(backend.sent.map(r => r.url)).toEqual([`${BASE}/settings/logout`]);
    });

    test('refreshes an outdated token and tries again', async () => {
      await apiGet('/videos');
      backend.cookie = null;
      backend.sent = [];

      await bestEffortLogoutFromBaseUrl(BASE);

      expect(backend.loggedIn).toBe(false);
      expect(backend.paths()).toEqual([
        'POST /settings/logout',
        'GET /settings/password-enabled',
        'POST /settings/logout',
      ]);
    });

    test('sends nothing to a public http:// backend in release builds', async () => {
      const globals = globalThis as { __DEV__?: boolean };
      const originalDev = globals.__DEV__;
      globals.__DEV__ = false;
      try {
        await bestEffortLogoutFromBaseUrl('http://example.com/api');
        expect(backend.sent).toEqual([]);

        await bestEffortLogoutFromBaseUrl('http://192.168.1.5:5551/api');
        expect(backend.sent.length).toBeGreaterThan(0);
      } finally {
        globals.__DEV__ = originalDev;
      }
    });

    test('does not throw when the old backend is unreachable', async () => {
      backend.offline = true;
      await expect(bestEffortLogoutFromBaseUrl(BASE)).resolves.toBeUndefined();
    });
  });
});
