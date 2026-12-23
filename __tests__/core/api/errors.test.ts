import { parseApiError, shouldRetry } from '../../../src/core/api/errors';

describe('parseApiError', () => {
  test('maps network failures when no response body is present', () => {
    const error = parseApiError(0, null, 'Request timeout');
    expect(error.code).toBe('NETWORK');
    expect(error.message).toBe('Request timeout');
    expect(error.httpStatus).toBeUndefined();
  });

  test('honors body statusCode on auth endpoints returning HTTP 200', () => {
    const error = parseApiError(200, {
      success: false,
      message: 'Too many attempts',
      statusCode: 429,
      waitTime: 120000,
    });

    expect(error.code).toBe('RATE_LIMIT');
    expect(error.httpStatus).toBe(429);
    expect(error.waitTimeMs).toBe(120000);
    expect(error.message).toBe('Too many attempts');
  });

  test('maps backend type and recoverable flags', () => {
    const error = parseApiError(409, {
      error: 'Duplicate',
      type: 'duplicate',
      recoverable: true,
    });

    expect(error.code).toBe('CONFLICT');
    expect(error.backendType).toBe('duplicate');
    expect(error.recoverable).toBe(true);
  });

  test('parses Retry-After seconds into retryAfterMs', () => {
    const error = parseApiError(
      429,
      { error: 'Too many requests' },
      undefined,
      '120'
    );
    expect(error.code).toBe('RATE_LIMIT');
    expect(error.retryAfterMs).toBe(120000);
  });

  test('parses a Retry-After date, and ignores a value it cannot read', () => {
    jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-01-01T00:00:00Z'));
    const retryAfterMs = (value: string) =>
      parseApiError(429, {}, undefined, value).retryAfterMs;
    expect(retryAfterMs('Thu, 01 Jan 2026 00:00:30 GMT')).toBe(30000);
    expect(retryAfterMs('Wed, 31 Dec 2025 23:59:00 GMT')).toBe(0);
    expect(retryAfterMs('soon')).toBeUndefined();
    jest.restoreAllMocks();
  });
});

describe('shouldRetry', () => {
  test('retries network and 5xx errors only', () => {
    expect(
      shouldRetry({
        code: 'NETWORK',
        message: 'offline',
      })
    ).toBe(true);

    expect(
      shouldRetry({
        code: 'SERVER',
        httpStatus: 503,
        message: 'down',
      })
    ).toBe(true);

    expect(
      shouldRetry({
        code: 'UNAUTHENTICATED',
        httpStatus: 401,
        message: 'auth',
      })
    ).toBe(false);

    expect(
      shouldRetry({
        code: 'RATE_LIMIT',
        httpStatus: 429,
        message: 'slow down',
      })
    ).toBe(false);
  });
});
