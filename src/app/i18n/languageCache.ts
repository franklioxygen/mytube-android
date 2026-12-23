import { createKeyValueStorage } from '../../core/storage/keyValueStorage';

const LANGUAGE_KEY = 'language';
const storage = createKeyValueStorage('language-storage');

/** The language last applied from the server, so the next start opens in it. */
export function getCachedLanguage(): string | undefined {
  return storage.getString(LANGUAGE_KEY);
}

export function cacheLanguage(language: string): void {
  if (storage.getString(LANGUAGE_KEY) !== language) storage.set(LANGUAGE_KEY, language);
}
