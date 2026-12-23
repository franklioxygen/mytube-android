import { TurboModuleRegistry } from 'react-native';
import {
  clearNativeCookiesAfter,
  waitForCookieCleanup,
} from '../../../src/core/auth/nativeCookies';

describe('native cookie cleanup', () => {
  const clearCookies = jest.fn();
  let warn: jest.SpyInstance;

  beforeEach(() => {
    clearCookies.mockReset();
    clearCookies.mockImplementation((done: (ok: boolean) => void) => done(true));
    jest.spyOn(TurboModuleRegistry, 'get').mockReturnValue({ clearCookies } as never);
    warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  test('waits for the logout request, which needs the cookies', async () => {
    let finishLogout = () => {};
    const cleanup = clearNativeCookiesAfter(
      new Promise<void>(resolve => {
        finishLogout = resolve;
      })
    );
    let settled = false;
    const waiting = waitForCookieCleanup().then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(clearCookies).not.toHaveBeenCalled();
    expect(settled).toBe(false);

    finishLogout();
    await Promise.all([cleanup, waiting]);
    expect(clearCookies).toHaveBeenCalledTimes(1);
  });

  test('clears cookies when the logout request fails', async () => {
    await clearNativeCookiesAfter(Promise.reject(new Error('offline')));
    expect(clearCookies).toHaveBeenCalledTimes(1);
    expect(warn).toHaveBeenCalled();
  });

  test('does not hang when the native callback never fires', async () => {
    jest.useFakeTimers();
    clearCookies.mockImplementation(() => {});
    const cleanup = clearNativeCookiesAfter(Promise.resolve());
    await jest.advanceTimersByTimeAsync(1000);
    await expect(cleanup).resolves.toBeUndefined();
  });

  test('does not reject when the native module is missing', async () => {
    jest.spyOn(TurboModuleRegistry, 'get').mockReturnValue(null);
    await expect(clearNativeCookiesAfter(Promise.resolve())).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
  });
});
