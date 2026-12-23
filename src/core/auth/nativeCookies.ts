/**
 * Clears the cookies that React Native's networking module keeps in the Android
 * CookieManager. The session cookie is HTTP-only and outlives the process, so a
 * logout request that never reaches the backend would otherwise leave it usable.
 */

import { TurboModuleRegistry } from 'react-native';
import type { TurboModule } from 'react-native';

interface NetworkingModule extends TurboModule {
  clearCookies?: (callback: (removed: boolean) => void) => void;
}

/** The native callback never fires on devices without a WebView provider. */
const CLEAR_TIMEOUT_MS = 1000;

let pendingCleanup: Promise<void> | null = null;

/** Never rejects. */
export function clearNativeCookies(): Promise<void> {
  return new Promise(resolve => {
    const timer = setTimeout(resolve, CLEAR_TIMEOUT_MS);
    const finish = () => {
      clearTimeout(timer);
      resolve();
    };
    try {
      const networking = TurboModuleRegistry.get<NetworkingModule>('Networking');
      if (typeof networking?.clearCookies !== 'function') {
        throw new Error('Networking.clearCookies is unavailable');
      }
      networking.clearCookies(finish);
    } catch (error) {
      console.warn('[auth] Could not clear cookies', error);
      finish();
    }
  });
}

/**
 * Clear cookies once the logout request has settled (it needs them), whether or
 * not it succeeded. Never rejects.
 */
export function clearNativeCookiesAfter(logoutRequest: Promise<unknown>): Promise<void> {
  const cleanup = logoutRequest
    .catch(error => {
      console.warn(
        '[auth] Logout request failed; clearing the local session only',
        (error as { message?: string } | null)?.message
      );
    })
    .then(clearNativeCookies)
    .then(() => {
      if (pendingCleanup === cleanup) pendingCleanup = null;
    });
  pendingCleanup = cleanup;
  return cleanup;
}

/**
 * Resolves when no cleanup is running. Await it before starting a new session,
 * or the cleanup could delete the new session's cookies.
 */
export function waitForCookieCleanup(): Promise<void> {
  return pendingCleanup ?? Promise.resolve();
}
