import { createKeyValueStorage } from '../storage/keyValueStorage';
import { isBlockedCleartextUrl, normalizeApiBaseUrl } from '../utils/env';

const BACKEND_URL_KEY = 'config.backendApiUrl';

const storage = createKeyValueStorage('backend-config-storage');

export function getStoredBackendApiUrl(): string | null {
  let raw: string | undefined;
  try {
    raw = storage.getString(BACKEND_URL_KEY);
  } catch {
    return null;
  }
  if (raw == null) return null;
  const normalized = normalizeApiBaseUrl(raw);
  // v0.0.7 and older could save a public http:// URL; Android then blocked it.
  if (!normalized || isBlockedCleartextUrl(normalized)) {
    try {
      storage.remove(BACKEND_URL_KEY);
    } catch {
      // ignore storage cleanup failure
    }
    return null;
  }
  return normalized;
}

export function setStoredBackendApiUrl(url: string | null): void {
  if (url == null) {
    try {
      storage.remove(BACKEND_URL_KEY);
    } catch {
      // ignore storage delete failure
    }
    return;
  }
  const normalized = normalizeApiBaseUrl(url);
  if (!normalized) {
    try {
      storage.remove(BACKEND_URL_KEY);
    } catch {
      // ignore storage delete failure
    }
    return;
  }
  try {
    storage.set(BACKEND_URL_KEY, normalized);
  } catch {
    // ignore storage set failure
  }
}
