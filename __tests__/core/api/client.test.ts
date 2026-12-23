import { AxiosError } from 'axios';
import type { InternalAxiosRequestConfig } from 'axios';
import { i18n } from '../../../src/app/i18n';
import {
  __isRetryableMethodForTests,
  api,
  apiGet,
  apiPost,
  setUnauthorizedHandler,
} from '../../../src/core/api/client';
import {
  getRuntimeApiBaseUrl,
  setRuntimeApiBaseUrl,
} from '../../../src/core/api/runtimeBaseUrl';

describe('client retryable methods', () => {
  test('allows safe/idempotent read methods', () => {
    expect(__isRetryableMethodForTests('GET')).toBe(true);
    expect(__isRetryableMethodForTests('head')).toBe(true);
    expect(__isRetryableMethodForTests(' OPTIONS ')).toBe(true);
  });

  test('blocks write methods from automatic transport retries', () => {
    expect(__isRetryableMethodForTests('POST')).toBe(false);
    expect(__isRetryableMethodForTests('PUT')).toBe(false);
    expect(__isRetryableMethodForTests('DELETE')).toBe(false);
    expect(__isRetryableMethodForTests('PATCH')).toBe(false);
  });

  test('treats unknown/missing methods as non-retryable', () => {
    expect(__isRetryableMethodForTests(undefined)).toBe(false);
    expect(__isRetryableMethodForTests('')).toBe(false);
    expect(__isRetryableMethodForTests('   ')).toBe(false);
  });
});

describe('unauthorized handler', () => {
  const originalAdapter = api.defaults.adapter;
  const onUnauthorized = jest.fn();

  beforeEach(() => {
    onUnauthorized.mockClear();
    setUnauthorizedHandler(onUnauthorized);
  });
  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    setUnauthorizedHandler(() => {});
  });

  // A visitor gets a 403 for the download history and must stay logged in.
  test.each([
    [401, 'UNAUTHENTICATED', 1],
    [403, 'FORBIDDEN', 0],
  ])('a %i (%s) calls it %i time(s), for reads and writes', async (status, code, calls) => {
    api.defaults.adapter = async config => {
      throw new AxiosError('Rejected', AxiosError.ERR_BAD_REQUEST, config, null, {
        status,
        statusText: '',
        data: { success: false, error: 'Admin access is required.' },
        headers: {},
        config,
      });
    };
    await expect(apiGet('/downloads/history')).rejects.toMatchObject({ code });
    expect(onUnauthorized).toHaveBeenCalledTimes(calls);
    await expect(apiPost('/collections', {})).rejects.toMatchObject({ code });
    expect(onUnauthorized).toHaveBeenCalledTimes(calls * 2);
  });
});

describe('apiGet options', () => {
  const originalAdapter = api.defaults.adapter;

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
  });

  test('noRetry fails on the first network error, with the given timeout', async () => {
    const adapter = jest.fn(async (config: InternalAxiosRequestConfig) => {
      throw new AxiosError('Network Error', 'ERR_NETWORK', config);
    });
    api.defaults.adapter = adapter;

    await expect(
      apiGet('/settings', { timeoutMs: 8000, noRetry: true })
    ).rejects.toMatchObject({ code: 'NETWORK' });

    expect(adapter).toHaveBeenCalledTimes(1);
    expect(adapter.mock.calls[0][0].timeout).toBe(8000);
  });
});

describe('error messages', () => {
  const originalAdapter = api.defaults.adapter;

  beforeEach(() => i18n.changeLanguage('es'));
  afterEach(async () => {
    api.defaults.adapter = originalAdapter;
    await i18n.changeLanguage('en');
  });

  test.each([
    ['Network Error', AxiosError.ERR_NETWORK, 'Error de red'],
    [
      'timeout of 15000ms exceeded',
      AxiosError.ECONNABORTED,
      'Se agotó el tiempo de espera de la solicitud',
    ],
  ])('%s is reported in the app language', async (raw, code, message) => {
    api.defaults.adapter = async config => {
      throw new AxiosError(raw, code, config);
    };
    await expect(apiGet('/settings', { noRetry: true })).rejects.toMatchObject({
      code: 'NETWORK',
      message,
    });
  });

  test.each([
    [{ error: 'Disk full' }, 'Disk full'],
    [undefined, 'La solicitud falló (500)'],
  ])('a response body of %p gives "%s"', async (data, message) => {
    api.defaults.adapter = async config => {
      const response = { status: 500, statusText: '', data, headers: {}, config };
      throw new AxiosError('raw', AxiosError.ERR_BAD_RESPONSE, config, null, response);
    };
    await expect(apiGet('/settings', { noRetry: true })).rejects.toMatchObject({
      code: 'SERVER',
      message,
    });
  });
});

describe('writes to one target', () => {
  const originalAdapter = api.defaults.adapter;
  const originalBaseUrl = getRuntimeApiBaseUrl();
  let bodies: unknown[];
  let release: () => void;
  let firstSent: Promise<void>;

  beforeEach(() => {
    bodies = [];
    const gate = new Promise<void>(resolve => {
      release = () => resolve();
    });
    let markSent = () => {};
    firstSent = new Promise<void>(resolve => {
      markSent = resolve;
    });
    api.defaults.adapter = async (config: InternalAxiosRequestConfig) => {
      bodies.push(config.data);
      markSent();
      await gate;
      const data = { success: true, data: JSON.parse(config.data) };
      return { status: 200, statusText: '', data, headers: {}, config };
    };
  });

  afterEach(() => {
    api.defaults.adapter = originalAdapter;
    setRuntimeApiBaseUrl(originalBaseUrl);
  });

  const rate = (rating: number) =>
    apiPost('/videos/1/rate', { rating }, 'POST /videos/1/rate');

  test('sends a different body and shares an identical one', async () => {
    const results = Promise.all([rate(3), rate(3), rate(5)]);
    release();
    await expect(results).resolves.toEqual([
      { rating: 3 },
      { rating: 3 },
      { rating: 5 },
    ]);
    expect(bodies).toEqual(['{"rating":3}', '{"rating":5}']);
  });

  test('drops a queued write when the backend changes', async () => {
    const first = rate(3);
    const second = rate(5);
    await firstSent;
    setRuntimeApiBaseUrl('http://other.test:5551/api');
    release();
    await expect(first).resolves.toEqual({ rating: 3 });
    await expect(second).rejects.toMatchObject({ code: 'UNKNOWN' });
    expect(bodies).toHaveLength(1);
  });
});

describe('outbound URL check', () => {
  test('blocks a public cleartext backend in release builds', async () => {
    const globals = globalThis as { __DEV__?: boolean };
    const originalDev = globals.__DEV__;
    const originalAdapter = api.defaults.adapter;
    const originalBaseUrl = getRuntimeApiBaseUrl();
    const adapter = jest.fn();
    api.defaults.adapter = adapter;
    globals.__DEV__ = false;
    try {
      setRuntimeApiBaseUrl('http://example.com/api');
      await expect(apiGet('/settings')).rejects.toMatchObject({
        code: 'NETWORK',
        message: 'Blocked an unencrypted http:// request',
      });
      setRuntimeApiBaseUrl('https://example.com/api');
      await expect(apiGet('http://192.168.1.5/x')).rejects.toMatchObject({
        code: 'NETWORK',
      });
      expect(adapter).not.toHaveBeenCalled();
    } finally {
      globals.__DEV__ = originalDev;
      api.defaults.adapter = originalAdapter;
      setRuntimeApiBaseUrl(originalBaseUrl);
    }
  });
});
