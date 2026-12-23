/* eslint-env jest */

// The native module cannot load under Jest. Without this, every suite that reaches
// storage would warn and use the in-memory fallback of keyValueStorage.ts.
jest.mock('react-native-mmkv', () => ({
  createMMKV: () => {
    const values = new Map();
    return {
      getString: key => values.get(key),
      set: (key, value) => values.set(key, value),
      remove: key => values.delete(key),
    };
  },
}));
