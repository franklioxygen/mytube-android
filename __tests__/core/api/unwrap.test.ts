import { unwrap } from '../../../src/core/api/unwrap';

describe('unwrap', () => {
  test('returns direct payload as-is', () => {
    const payload = [{ id: 'v1', title: 'Video 1' }];
    expect(unwrap(payload)).toEqual(payload);
  });

  test('unwraps { success: true, data } payload', () => {
    const payload = { success: true as const, data: { id: 'v2', title: 'Video 2' } };
    expect(unwrap(payload)).toEqual({ id: 'v2', title: 'Video 2' });
  });

  test('keeps a success body without data', () => {
    const payload = { success: true as const, url: 'https://cdn.example.com/a' };
    expect(unwrap(payload)).toEqual(payload);
  });

  test('throws the backend error for { success: false } with HTTP 200', () => {
    expect(() => unwrap({ success: false, error: 'Nope' })).toThrow(
      expect.objectContaining({ code: 'UNKNOWN', httpStatus: 200, message: 'Nope' })
    );
    expect(() =>
      unwrap({
        success: false,
        message: 'Incorrect password',
        statusCode: 401,
        waitTime: 5000,
      } as any)
    ).toThrow(
      expect.objectContaining({
        code: 'UNAUTHENTICATED',
        message: 'Incorrect password',
        waitTimeMs: 5000,
      })
    );
  });
});
