import {
  getStoredBackendApiUrl,
  setStoredBackendApiUrl,
} from '../../../src/core/config/backendUrlStorage';

jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const values = new Map<string, string>();
    return {
      getString: (key: string) => values.get(key),
      set: (key: string, value: string) => values.set(key, value),
      remove: (key: string) => values.delete(key),
    };
  },
}));

const globals = globalThis as { __DEV__?: boolean };
const originalDev = globals.__DEV__;

describe('stored backend URL in release builds', () => {
  beforeEach(() => {
    globals.__DEV__ = false;
  });

  afterEach(() => {
    globals.__DEV__ = originalDev;
    setStoredBackendApiUrl(null);
  });

  test('keeps a LAN HTTP URL', () => {
    setStoredBackendApiUrl('http://192.168.0.20:5551');
    expect(getStoredBackendApiUrl()).toBe('http://192.168.0.20:5551/api');
  });

  test('discards a public HTTP URL saved by an older version', () => {
    setStoredBackendApiUrl('http://mytube.example.com');
    expect(getStoredBackendApiUrl()).toBeNull();
  });
});
