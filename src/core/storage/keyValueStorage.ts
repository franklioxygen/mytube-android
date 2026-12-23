/**
 * MMKV-backed string storage with an in-memory fallback, so a broken native
 * module degrades to "not persisted" instead of crashing at startup.
 */

export interface KeyValueStorage {
  getString: (key: string) => string | undefined;
  set: (key: string, value: string) => void;
  remove: (key: string) => void;
}

function createMemoryStorage(): KeyValueStorage {
  const memory = new Map<string, string>();
  return {
    getString: key => memory.get(key),
    set: (key, value) => {
      memory.set(key, value);
    },
    remove: key => {
      memory.delete(key);
    },
  };
}

export function createKeyValueStorage(id: string): KeyValueStorage {
  try {
    // Runtime import avoids Jest ESM parsing issues in unit tests.
    const { createMMKV } =
      require('react-native-mmkv') as typeof import('react-native-mmkv');
    const mmkv = createMMKV({ id });
    return {
      getString: key => mmkv.getString(key),
      set: (key, value) => mmkv.set(key, value),
      remove: key => {
        mmkv.remove(key);
      },
    };
  } catch (error) {
    console.warn(
      `[storage:${id}] MMKV is unavailable; values will be lost when the app closes.`,
      error instanceof Error ? error.message : error
    );
    return createMemoryStorage();
  }
}
